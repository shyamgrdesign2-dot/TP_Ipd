/** @jest-environment node */
/**
 * v2 guard rules (docs/ipd-v2/SPEC.md 1 and 13). Scans every source file under
 * src/pages/ipd/v2 (except __tests__) and fails on:
 *   1. imports of antd, @ant-design/*, react-bootstrap, bootstrap, @mui/*, lucide-react, tailwind
 *   2. .scss imports anywhere, plain (non-module) .css imports, and any .css / .scss import that
 *      resolves outside v2
 *   3. hex / rgb / hsl colours (CSS files and string literals in JS)
 *   4. em dashes in string literals and JSX text (comments are ignored)
 *   5. native <input type="date|time|datetime-local|checkbox|radio">
 *   6. imports that resolve outside v2 and are not listed in a legacyBridges.md under v2
 *   7. odd px values in CSS (1px is allowed)
 *   8. icon names: every name in the kit registry and every literal `name="..."` on
 *      TPLibraryIcon / TPIcon exists in the INSTALLED Tesseract icon library
 */
const fs = require("fs");
const path = require("path");

const V2_DIR = path.resolve(__dirname, "..");
const SRC_DIR = path.resolve(V2_DIR, "../../..");
const REPO_DIR = path.resolve(SRC_DIR, "..");

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "__tests__" || entry.name === "node_modules") continue;
      walk(full, out);
    } else {
      out.push(full);
    }
  }
  return out;
}

const files = walk(V2_DIR);
const codeFiles = files.filter((f) => /\.(js|jsx|ts|tsx)$/.test(f));
const cssFiles = files.filter((f) => /\.(css|scss)$/.test(f));
const rel = (f) => path.relative(REPO_DIR, f);

/** Removes comments, keeps strings, template literals and JSX text. */
function stripJsComments(src) {
  let out = "";
  let i = 0;
  let quote = null;
  while (i < src.length) {
    const c = src[i];
    const n = src[i + 1];
    if (quote) {
      out += c;
      if (c === "\\") {
        out += n ?? "";
        i += 2;
        continue;
      }
      if (c === quote) quote = null;
      i += 1;
      continue;
    }
    if (c === "/" && n === "*") {
      const end = src.indexOf("*/", i + 2);
      i = end === -1 ? src.length : end + 2;
      continue;
    }
    if (c === "/" && n === "/") {
      const end = src.indexOf("\n", i);
      i = end === -1 ? src.length : end;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") quote = c;
    out += c;
    i += 1;
  }
  return out;
}

const stripCssComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

function importsOf(src) {
  const specs = [];
  const re = /(?:import\s[^'"]*?from\s*|import\s*\(\s*|require\s*\(\s*|export\s[^'"]*?from\s*|import\s+)(['"])([^'"]+)\1/g;
  let m;
  while ((m = re.exec(src))) specs.push(m[2]);
  return specs;
}

function bridgeEntries() {
  const entries = new Set();
  files
    .filter((f) => path.basename(f) === "legacyBridges.md")
    .forEach((f) => {
      const md = fs.readFileSync(f, "utf8");
      const re = /`(src\/[^`\s]+)`/g;
      let m;
      while ((m = re.exec(md))) entries.add(m[1].replace(/\.(jsx?|tsx?)$/, ""));
    });
  return entries;
}

const BANNED_PACKAGES = /^(antd|antd\/.*|@ant-design\/.*|react-bootstrap(\/.*)?|bootstrap(\/.*)?|@mui\/.*|lucide-react|tailwindcss(\/.*)?)$/;

describe("v2 kit rules", () => {
  test("there are v2 files to scan", () => {
    expect(codeFiles.length).toBeGreaterThan(10);
  });

  test("no banned UI packages", () => {
    const bad = [];
    codeFiles.forEach((f) => {
      importsOf(stripJsComments(fs.readFileSync(f, "utf8"))).forEach((spec) => {
        if (BANNED_PACKAGES.test(spec)) bad.push(`${rel(f)}: ${spec}`);
      });
    });
    expect(bad).toEqual([]);
  });

  test("stylesheets are v2 CSS Modules only", () => {
    const bad = [];
    codeFiles.forEach((f) => {
      importsOf(stripJsComments(fs.readFileSync(f, "utf8"))).forEach((spec) => {
        if (!/\.(s?css|sass|less)$/.test(spec)) return;
        if (/\.(scss|sass|less)$/.test(spec)) bad.push(`${rel(f)}: ${spec} (scss/sass/less)`);
        // The one global v2 stylesheet (fonts), owner 07-Dec-2026: theme/ipdV2Theme.css.
        else if (!/\.module\.css$/.test(spec) && !(rel(f) === "src/pages/ipd/v2/theme/index.js" && spec === "./ipdV2Theme.css"))
          bad.push(`${rel(f)}: ${spec} (not a CSS Module)`);
        if (!spec.startsWith(".")) {
          bad.push(`${rel(f)}: ${spec} (package stylesheet)`);
          return;
        }
        const target = path.resolve(path.dirname(f), spec);
        if (!target.startsWith(V2_DIR + path.sep)) bad.push(`${rel(f)}: ${spec} (outside v2)`);
      });
    });
    cssFiles.forEach((f) => {
      if (/\.scss$/.test(f)) bad.push(`${rel(f)} (scss file)`);
      const src = stripCssComments(fs.readFileSync(f, "utf8"));
      const re = /@import\s+(?:url\()?['"]?([^'")\s;]+)/g;
      let m;
      while ((m = re.exec(src))) bad.push(`${rel(f)}: @import ${m[1]}`);
    });
    expect(bad).toEqual([]);
  });

  test("no hex, rgb or hsl colours", () => {
    const bad = [];
    const colour = /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/;
    cssFiles.forEach((f) => {
      stripCssComments(fs.readFileSync(f, "utf8"))
        .split("\n")
        .forEach((line, i) => {
          if (colour.test(line)) bad.push(`${rel(f)}:${i + 1}: ${line.trim()}`);
        });
    });
    codeFiles.forEach((f) => {
      const src = stripJsComments(fs.readFileSync(f, "utf8"));
      const re = /(['"`])((?:\\.|(?!\1)[^\\])*)\1/g;
      let m;
      while ((m = re.exec(src))) {
        const value = m[2];
        if (/^#[0-9a-fA-F]{3,8}$/.test(value.trim()) || /(^|[\s:(,])#[0-9a-fA-F]{6}\b/.test(value) || /\brgba?\s*\(|\bhsla?\s*\(/.test(value)) {
          bad.push(`${rel(f)}: ${value}`);
        }
      }
    });
    expect(bad).toEqual([]);
  });

  test("no em dashes in strings or JSX text", () => {
    const bad = [];
    codeFiles.forEach((f) => {
      stripJsComments(fs.readFileSync(f, "utf8"))
        .split("\n")
        .forEach((line, i) => {
          if (line.includes("—")) bad.push(`${rel(f)}:${i + 1}: ${line.trim()}`);
        });
    });
    expect(bad).toEqual([]);
  });

  test("no native date, time, checkbox or radio inputs", () => {
    const bad = [];
    const re = /<input\b[^>]*\btype\s*=\s*\{?\s*['"`](date|time|datetime-local|month|week|checkbox|radio)['"`]/;
    codeFiles.forEach((f) => {
      const src = stripJsComments(fs.readFileSync(f, "utf8"));
      if (re.test(src)) bad.push(rel(f));
    });
    expect(bad).toEqual([]);
  });

  test("every import that leaves v2 is listed in a legacyBridges.md", () => {
    const allowed = bridgeEntries();
    const allowedList = Array.from(allowed);
    const bad = [];
    codeFiles.forEach((f) => {
      importsOf(stripJsComments(fs.readFileSync(f, "utf8"))).forEach((spec) => {
        if (!spec.startsWith(".")) return;
        if (/\.(s?css|svg|png|jpe?g|gif|ttf|woff2?)$/.test(spec)) return;
        const target = path.resolve(path.dirname(f), spec);
        if (target.startsWith(V2_DIR + path.sep) || target === V2_DIR) return;
        const key = path.relative(REPO_DIR, target).split(path.sep).join("/").replace(/\.(jsx?|tsx?)$/, "").replace(/\/index$/, "");
        const ok = allowed.has(key) || allowedList.some((entry) => entry.endsWith("/") && key.startsWith(entry));
        if (!ok) bad.push(`${rel(f)}: ${spec} -> ${key}`);
      });
    });
    expect(bad).toEqual([]);
  });

  test("no odd px values in CSS (1px allowed)", () => {
    const bad = [];
    cssFiles.forEach((f) => {
      stripCssComments(fs.readFileSync(f, "utf8"))
        .split("\n")
        .forEach((line, i) => {
          const re = /(^|[^\d.-])(\d*[13579])px\b/g;
          let m;
          while ((m = re.exec(line))) {
            if (m[2] !== "1") bad.push(`${rel(f)}:${i + 1}: ${line.trim()}`);
          }
        });
    });
    expect(bad).toEqual([]);
  });
});

/* ---- Icons -------------------------------------------------------------------------------- */

function installedIconNames() {
  const dist = path.join(REPO_DIR, "node_modules/@dhspl-tatvacare/tesseract-ui/dist/tesseract-ui.cjs");
  const src = fs.readFileSync(dist, "utf8");
  const at = src.indexOf("3-dots-circle,3-dots-more");
  const start = src.lastIndexOf("`", at);
  const end = src.indexOf("`", at);
  return new Set(src.slice(start + 1, end).split(/[,\s]+/).filter(Boolean));
}

/* Library aliases resolved by the icon resolver before the name list (see iconPath). */
const ALIASES = new Set(["chevron-down", "chevron-up", "chevron-left", "chevron-right"]);

describe("v2 icons", () => {
  const installed = installedIconNames();

  test("the installed library list was found", () => {
    expect(installed.size).toBeGreaterThan(4000);
    expect(installed.has("printer")).toBe(true);
  });

  test("every registry icon exists in the installed library", () => {
    const src = fs.readFileSync(path.join(V2_DIR, "kit/icons.js"), "utf8");
    const names = new Set();
    const re = /"([a-z0-9][a-z0-9-]*)"/g;
    let m;
    while ((m = re.exec(src))) names.add(m[1]);
    const missing = Array.from(names).filter((n) => !installed.has(n) && !ALIASES.has(n));
    expect(missing).toEqual([]);
  });

  test("literal icon names in v2 JSX exist in the installed library", () => {
    const bad = [];
    codeFiles.forEach((f) => {
      const src = stripJsComments(fs.readFileSync(f, "utf8"));
      const re = /<(?:TPLibraryIcon|TPIcon)\b[^>]*\bname=\{?\s*["'`]([^"'`]+)["'`]/g;
      let m;
      while ((m = re.exec(src))) {
        const name = m[1].includes("/") ? m[1].split("/").pop() : m[1];
        if (!installed.has(name) && !ALIASES.has(name)) bad.push(`${rel(f)}: ${m[1]}`);
      }
    });
    expect(bad).toEqual([]);
  });
});
