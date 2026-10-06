// Form Studio AI proxy: a tiny local server that holds the Anthropic API key and
// turns form templates and handwritten pages into JSON for the playground at
// /form-studio-x. Run with: npm run form-studio:proxy
//
// Contract (see src/pages/formStudio/services/formAiClient.js):
//   GET  /health   -> { ok: true, model, hasKey }
//   POST /schema   { files: [File64], hint? }                    -> { schema, notes }
//   POST /fill     { schema, files: [File64], previousValues? }   -> { values, confidence, unmapped }
//   File64 = { name, mimeType, data }   (data = base64, no data: prefix)
//   Errors: non 2xx with { error }.
//
// No npm dependencies: node:http + global fetch (Node 18+). The Messages API is
// called over raw HTTP with streaming and structured outputs (output_config.format).
// The key is read from <repo>/.env.form-studio.local and is never logged or returned.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  FILL_OUTPUT_SCHEMA,
  FILL_SYSTEM_PROMPT,
  SCHEMA_OUTPUT_SCHEMA,
  SCHEMA_SYSTEM_PROMPT,
  fillUserText,
  schemaUserText,
} from "./prompts.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(here, "..", "..");
// FORM_STUDIO_ENV_FILE points at another env file (used by local smoke tests).
const ENV_FILE = process.env.FORM_STUDIO_ENV_FILE || path.join(REPO_ROOT, ".env.form-studio.local");

// ---- Config -------------------------------------------------------------------
const ENV_KEYS = ["ANTHROPIC_API_KEY", "FORM_STUDIO_MODEL", "FORM_STUDIO_PORT", "FORM_STUDIO_ANTHROPIC_BASE_URL"];

const readEnvFile = (file) => {
  const out = {};
  let text = "";
  try {
    text = fs.readFileSync(file, "utf8");
  } catch (e) {
    return out;
  }
  text.split(/\r?\n/).forEach((line) => {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m) return;
    let value = m[2];
    if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, "");
    out[m[1]] = value;
  });
  return out;
};

const loadConfig = () => {
  const fileEnv = readEnvFile(ENV_FILE);
  const pick = (k) => {
    const v = fileEnv[k] !== undefined && fileEnv[k] !== "" ? fileEnv[k] : process.env[k];
    return v === undefined ? "" : String(v).trim();
  };
  const vals = Object.fromEntries(ENV_KEYS.map((k) => [k, pick(k)]));
  return {
    apiKey: vals.ANTHROPIC_API_KEY,
    model: vals.FORM_STUDIO_MODEL || "claude-opus-5-5",
    port: Number(vals.FORM_STUDIO_PORT) || 4310,
    // Deliberately not the generic ANTHROPIC_BASE_URL.
    baseUrl: (vals.FORM_STUDIO_ANTHROPIC_BASE_URL || "https://api.anthropic.com").replace(/\/+$/, ""),
  };
};

const CONFIG = loadConfig();
const MISSING_KEY = "Add ANTHROPIC_API_KEY to .env.form-studio.local and restart";

const MAX_BODY_BYTES = 40 * 1024 * 1024;
const MAX_FILES = 20;
const ACCEPTED_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf"]);
const SCHEMA_TIMEOUT_MS = 6 * 60 * 1000;
const FILL_TIMEOUT_MS = 5 * 60 * 1000;

// ---- HTTP helpers -------------------------------------------------------------
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const ORIGIN_OK = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const corsHeaders = (req) => {
  const origin = req.headers.origin;
  if (!origin || !ORIGIN_OK.test(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
};

const sendJson = (req, res, status, body) => {
  if (res.headersSent || res.writableEnded) return;
  const text = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...corsHeaders(req),
  });
  res.end(text);
};

const readJsonBody = (req) =>
  new Promise((resolve, reject) => {
    const declared = Number(req.headers["content-length"] || 0);
    if (declared > MAX_BODY_BYTES) {
      reject(new HttpError(413, "The upload is larger than 40 MB. Use fewer or smaller pages."));
      req.resume();
      return;
    }
    const chunks = [];
    let size = 0;
    let failed = false;
    req.on("data", (chunk) => {
      if (failed) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        failed = true;
        reject(new HttpError(413, "The upload is larger than 40 MB. Use fewer or smaller pages."));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (failed) return;
      const text = Buffer.concat(chunks).toString("utf8");
      if (!text.trim()) {
        reject(new HttpError(400, "The request body is empty."));
        return;
      }
      try {
        resolve(JSON.parse(text));
      } catch (e) {
        reject(new HttpError(400, "The request body is not valid JSON."));
      }
    });
    req.on("error", () => reject(new HttpError(400, "Could not read the request.")));
  });

// ---- Validation ---------------------------------------------------------------
const BASE64 = /^[A-Za-z0-9+/\r\n]+={0,2}\s*$/;

const validateFiles = (files) => {
  if (!Array.isArray(files) || !files.length) throw new HttpError(400, "Add at least one page (files is empty).");
  if (files.length > MAX_FILES) throw new HttpError(400, `Use at most ${MAX_FILES} pages per request.`);
  return files.map((f, i) => {
    const label = (f && typeof f.name === "string" && f.name) || `File ${i + 1}`;
    if (!f || typeof f !== "object") throw new HttpError(400, `${label}: expected { name, mimeType, data }.`);
    if (!ACCEPTED_TYPES.has(f.mimeType)) throw new HttpError(400, `${label}: use a PNG, JPEG, WebP, GIF or PDF.`);
    if (typeof f.data !== "string" || !f.data.length) throw new HttpError(400, `${label}: the file data is empty.`);
    if (f.data.startsWith("data:")) throw new HttpError(400, `${label}: send base64 without the data: prefix.`);
    if (!BASE64.test(f.data.slice(0, 2048))) throw new HttpError(400, `${label}: the file data is not base64.`);
    return { name: label, mimeType: f.mimeType, data: f.data.replace(/\s+/g, "") };
  });
};

const validateSchemaShape = (schema) => {
  if (!schema || typeof schema !== "object" || !Array.isArray(schema.sections) || !schema.sections.length) {
    throw new HttpError(400, "schema must be a form with at least one section.");
  }
  const ids = new Set();
  schema.sections.forEach((s) => (Array.isArray(s?.fields) ? s.fields : []).forEach((f) => f?.id && ids.add(f.id)));
  if (!ids.size) throw new HttpError(400, "schema has no fields.");
};

// ---- Anthropic Messages API (raw HTTP, streaming) -----------------------------
const toContentBlocks = (files) =>
  files.map((f) =>
    f.mimeType === "application/pdf"
      ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: f.data } }
      : { type: "image", source: { type: "base64", media_type: f.mimeType, data: f.data } }
  );

const RETRYABLE = new Set([408, 409, 429, 500, 502, 503, 504, 529]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class UpstreamError extends Error {
  constructor(message, { status = 502, retryable = false, retryAfterMs = 0 } = {}) {
    super(message);
    this.status = status;
    this.retryable = retryable;
    this.retryAfterMs = retryAfterMs;
  }
}

// Reads the SSE stream and returns { text, stopReason, model }. Text from a model
// that declined mid-stream is dropped when a fallback block starts.
const readStream = async (body) => {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  let stopReason = null;
  let model = null;
  let stopDetails = null;
  const handle = (raw) => {
    const dataLines = raw
      .split("\n")
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice(5).trimStart());
    if (!dataLines.length) return;
    let evt;
    try {
      evt = JSON.parse(dataLines.join("\n"));
    } catch (e) {
      return;
    }
    switch (evt.type) {
      case "message_start":
        model = evt.message?.model || model;
        break;
      case "content_block_start":
        if (evt.content_block?.type === "fallback") text = "";
        break;
      case "content_block_delta":
        if (evt.delta?.type === "text_delta") text += evt.delta.text || "";
        break;
      case "message_delta":
        if (evt.delta?.stop_reason) stopReason = evt.delta.stop_reason;
        if (evt.delta?.stop_details) stopDetails = evt.delta.stop_details;
        break;
      case "error": {
        const type = evt.error?.type || "api_error";
        throw new UpstreamError(evt.error?.message || "The AI service failed.", {
          status: type === "overloaded_error" ? 503 : 502,
          retryable: type === "overloaded_error" || type === "api_error",
        });
      }
      default:
        break;
    }
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
    let idx;
    while ((idx = buffer.indexOf("\n\n")) !== -1) {
      const raw = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      handle(raw);
    }
  }
  if (buffer.trim()) handle(buffer);
  return { text, stopReason, stopDetails, model };
};

const callClaudeOnce = async ({ system, content, outputSchema, maxTokens, signal }) => {
  const res = await fetch(`${CONFIG.baseUrl}/v1/messages`, {
    method: "POST",
    signal,
    headers: {
      "content-type": "application/json",
      "x-api-key": CONFIG.apiKey,
      "anthropic-version": "2023-06-01",
      // Server-side refusal fallback, routed by refusal category.
      "anthropic-beta": "server-side-fallback-2026-07-01",
    },
    body: JSON.stringify({
      model: CONFIG.model,
      max_tokens: maxTokens,
      stream: true,
      fallbacks: "default",
      thinking: { type: "adaptive" },
      output_config: { effort: "high", format: { type: "json_schema", schema: outputSchema } },
      system,
      messages: [{ role: "user", content }],
    }),
  });
  if (!res.ok) {
    let message = `The AI service returned ${res.status}.`;
    try {
      const j = await res.json();
      if (j?.error?.message) message = j.error.message;
    } catch (e) {
      // keep the generic message
    }
    if (res.status === 401 || res.status === 403) {
      message = "The API key was rejected. Check ANTHROPIC_API_KEY in .env.form-studio.local and restart.";
    }
    const retryAfter = Number(res.headers.get("retry-after"));
    throw new UpstreamError(message, {
      status: res.status === 429 ? 429 : res.status >= 500 ? 502 : res.status === 401 || res.status === 403 ? 502 : 400,
      retryable: RETRYABLE.has(res.status),
      retryAfterMs: Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 15000) : 0,
    });
  }
  const { text, stopReason, stopDetails } = await readStream(res.body);
  if (stopReason === "refusal") {
    const why = stopDetails?.explanation ? ` ${stopDetails.explanation}` : "";
    throw new UpstreamError(`The AI declined to read this document.${why}`, { status: 422 });
  }
  if (stopReason === "max_tokens") {
    throw new UpstreamError("The form is too long for one pass. Try fewer pages at a time.", { status: 422 });
  }
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new UpstreamError("The AI returned an unreadable answer. Try again.", { status: 502, retryable: true });
  }
};

// One retry on 429 / 5xx / overloaded / network errors; overall timeout per call.
const callClaude = async (opts, { timeoutMs, clientSignal }) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("timeout")), timeoutMs);
  const onClientAbort = () => controller.abort(new Error("client-closed"));
  clientSignal?.addEventListener("abort", onClientAbort);
  try {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await callClaudeOnce({ ...opts, signal: controller.signal });
      } catch (e) {
        if (controller.signal.aborted) {
          const reason = controller.signal.reason?.message;
          throw new UpstreamError(
            reason === "client-closed" ? "Request cancelled." : "The AI took too long. Try again with fewer pages.",
            { status: 504 }
          );
        }
        const network = !(e instanceof UpstreamError);
        const retryable = network || e.retryable;
        if (attempt >= 1 || !retryable) {
          if (network) throw new UpstreamError("Could not reach the AI service. Check the network and try again.");
          throw e;
        }
        await sleep(e.retryAfterMs || 1500);
      }
    }
  } finally {
    clearTimeout(timer);
    clientSignal?.removeEventListener("abort", onClientAbort);
  }
};

// ---- Model output -> app shapes -----------------------------------------------
const clean = (s) => (typeof s === "string" ? s.trim() : "");

const toFormSchema = (raw, files, hint) => {
  const sections = (raw?.sections || []).map((s) => ({
    id: clean(s.id),
    title: clean(s.title),
    ...(clean(s.description) ? { description: clean(s.description) } : {}),
    columns: Math.min(3, Math.max(1, Number(s.columns) || 2)),
    ...(s.hideTitle ? { hideTitle: true } : {}),
    ...(clean(s.purpose) ? { purpose: clean(s.purpose) } : {}),
    ...(s.mapsTo && s.mapsTo !== "other" ? { mapsTo: s.mapsTo } : {}),
    fields: (s.fields || []).map((f) => {
      const field = { id: clean(f.id), label: clean(f.label), type: f.type };
      if (f.required) field.required = true;
      if (clean(f.placeholder)) field.placeholder = clean(f.placeholder);
      if (clean(f.hint)) field.hint = clean(f.hint);
      if (f.span === "full" || f.span === "half") field.span = f.span;
      if (["number", "text"].includes(f.type) && clean(f.unit)) field.unit = clean(f.unit);
      const unitOptions = (f.unitOptions || []).map(clean).filter(Boolean);
      if (["number", "text"].includes(f.type) && unitOptions.length) field.unitOptions = unitOptions;
      if (["select", "multiselect", "radio"].includes(f.type)) {
        field.options = (f.options || []).map(clean).filter(Boolean);
        if (f.allowOther && f.type === "select") field.allowOther = true;
      }
      const controls = {
        select: ["segmented", "radio", "checkboxes", "dropdown", "search"],
        radio: ["segmented", "radio", "checkboxes", "dropdown", "search"],
        multiselect: ["checkboxes", "dropdown", "search"],
        textarea: ["normal", "large"],
      };
      if ((controls[f.type] || []).includes(f.control)) field.control = f.control;
      if (f.type === "table") {
        field.columns = (f.columns || []).map((c) => ({
          id: clean(c.id),
          label: clean(c.label),
          type: c.type,
          ...(c.type === "select" ? { options: (c.options || []).map(clean).filter(Boolean) } : {}),
          ...(clean(c.unit) ? { unit: clean(c.unit) } : {}),
        }));
        if (Number(f.minRows) > 0) field.minRows = Math.min(30, Number(f.minRows));
      }
      if (["textarea"].includes(f.type) && Number(f.minRows) > 0) field.minRows = Math.min(20, Number(f.minRows));
      return field;
    }),
  }));
  return {
    schemaVersion: 1,
    title: clean(raw?.title) || "Untitled form",
    ...(clean(raw?.description) ? { description: clean(raw.description) } : {}),
    source: {
      fileName: files[0]?.name || "",
      mimeType: files[0]?.mimeType || "",
      pageCount: files.length,
      ...(hint ? { hint } : {}),
    },
    sections,
  };
};

const indexFields = (schema) => {
  const map = new Map();
  schema.sections.forEach((s) => (s.fields || []).forEach((f) => f?.id && map.set(f.id, f)));
  return map;
};

// The parts of the schema the model needs to place writing in fields.
const compactSchema = (schema) => ({
  title: schema.title,
  sections: schema.sections.map((s) => ({
    id: s.id,
    title: s.title,
    fields: (s.fields || []).map((f) => ({
      id: f.id,
      label: f.label,
      type: f.type,
      ...(f.unit ? { unit: f.unit } : {}),
      ...(Array.isArray(f.options) && f.options.length ? { options: f.options } : {}),
      ...(Array.isArray(f.columns) && f.columns.length
        ? { columns: f.columns.map((c) => ({ id: c.id, label: c.label, type: c.type, ...(c.options ? { options: c.options } : {}) })) }
        : {}),
    })),
  })),
});

const toFillResult = (raw, schema) => {
  const fields = indexFields(schema);
  const values = {};
  const confidence = {};
  const unmapped = (raw?.unmapped || []).map(clean).filter(Boolean);
  (raw?.entries || []).forEach((e) => {
    const field = fields.get(e.fieldId);
    if (!field) {
      const t = clean(e.text) || (e.selected || []).join(", ");
      if (t) unmapped.push(t);
      return;
    }
    let value;
    switch (field.type) {
      case "checkbox":
      case "toggle":
        value = e.checked === true ? true : undefined;
        break;
      case "multiselect": {
        const sel = (e.selected || []).map(clean).filter(Boolean);
        value = sel.length ? sel : undefined;
        break;
      }
      case "table": {
        const colIds = new Set((field.columns || []).map((c) => c.id));
        const rows = (e.rows || [])
          .map((r) => {
            const row = {};
            (r.cells || []).forEach((c) => {
              if (colIds.has(c.columnId) && clean(c.value)) row[c.columnId] = clean(c.value);
            });
            return row;
          })
          .filter((r) => Object.keys(r).length);
        value = rows.length ? rows : undefined;
        break;
      }
      default: {
        const t = typeof e.text === "string" ? e.text.trim() : "";
        value = t || undefined;
      }
    }
    if (value === undefined) return;
    values[field.id] = value;
    if (typeof e.confidence === "number") confidence[field.id] = Math.max(0, Math.min(1, e.confidence));
  });
  return { values, confidence, unmapped };
};

// ---- Routes -------------------------------------------------------------------
const requireKey = () => {
  if (!CONFIG.apiKey) throw new HttpError(503, MISSING_KEY);
};

const clientAbortSignal = (req, res) => {
  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableFinished) controller.abort();
  });
  return controller.signal;
};

const handleSchema = async (req, res) => {
  const body = await readJsonBody(req);
  const files = validateFiles(body?.files);
  const hint = typeof body?.hint === "string" ? body.hint.trim().slice(0, 2000) : "";
  requireKey();
  const raw = await callClaude(
    {
      system: SCHEMA_SYSTEM_PROMPT,
      content: [...toContentBlocks(files), { type: "text", text: schemaUserText(hint) }],
      outputSchema: SCHEMA_OUTPUT_SCHEMA,
      maxTokens: 32000,
    },
    { timeoutMs: SCHEMA_TIMEOUT_MS, clientSignal: clientAbortSignal(req, res) }
  );
  const schema = toFormSchema(raw, files, hint);
  if (!schema.sections.length) throw new HttpError(422, "No form fields were found on these pages.");
  sendJson(req, res, 200, { schema, notes: (raw?.notes || []).map(clean).filter(Boolean) });
};

const handleFill = async (req, res) => {
  const body = await readJsonBody(req);
  validateSchemaShape(body?.schema);
  const files = validateFiles(body?.files);
  const previousValues =
    body?.previousValues && typeof body.previousValues === "object" && !Array.isArray(body.previousValues)
      ? body.previousValues
      : null;
  requireKey();
  const raw = await callClaude(
    {
      system: FILL_SYSTEM_PROMPT,
      content: [...toContentBlocks(files), { type: "text", text: fillUserText(compactSchema(body.schema), previousValues) }],
      outputSchema: FILL_OUTPUT_SCHEMA,
      maxTokens: 16000,
    },
    { timeoutMs: FILL_TIMEOUT_MS, clientSignal: clientAbortSignal(req, res) }
  );
  sendJson(req, res, 200, toFillResult(raw, body.schema));
};

const handler = async (req, res) => {
  const started = Date.now();
  const url = new URL(req.url || "/", "http://localhost");
  const route = `${req.method} ${url.pathname}`;
  res.on("finish", () => {
    // Method, path, status and time only: never bodies or headers.
    console.log(`[form-studio] ${route} ${res.statusCode} ${Date.now() - started}ms`);
  });

  const origin = req.headers.origin;
  if (origin && !ORIGIN_OK.test(origin)) {
    sendJson(req, res, 403, { error: "Origin not allowed. Open the app on localhost." });
    return;
  }
  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders(req));
    res.end();
    return;
  }
  try {
    if (route === "GET /health") {
      sendJson(req, res, 200, { ok: true, model: CONFIG.model, hasKey: Boolean(CONFIG.apiKey) });
    } else if (route === "POST /schema") {
      await handleSchema(req, res);
    } else if (route === "POST /fill") {
      await handleFill(req, res);
    } else if (["/health", "/schema", "/fill"].includes(url.pathname)) {
      sendJson(req, res, 405, { error: `Use ${url.pathname === "/health" ? "GET" : "POST"} for ${url.pathname}.` });
    } else {
      sendJson(req, res, 404, { error: "Not found." });
    }
  } catch (e) {
    const status = e instanceof HttpError || e instanceof UpstreamError ? e.status : 500;
    const message = status === 500 ? "Something went wrong in the Form Studio proxy." : e.message;
    if (status === 500) console.error("[form-studio] error:", e?.message || e);
    sendJson(req, res, status, { error: message });
  }
};

// Loopback only: IPv4, plus IPv6 when available ("localhost" may resolve to ::1).
const listen = (host, required) => {
  const server = http.createServer(handler);
  server.requestTimeout = 0; // long model calls; our own timeouts apply.
  server.on("error", (e) => {
    if (required) {
      console.error(`[form-studio] could not listen on ${host}:${CONFIG.port}: ${e.code || e.message}`);
      process.exit(1);
    }
  });
  server.listen(CONFIG.port, host, () => {
    if (!required) return;
    console.log(`[form-studio] proxy on http://localhost:${CONFIG.port}  model=${CONFIG.model}  key=${CONFIG.apiKey ? "set" : "missing"}`);
    if (!CONFIG.apiKey) console.log(`[form-studio] ${MISSING_KEY}`);
  });
  return server;
};

listen("127.0.0.1", true);
listen("::1", false);
