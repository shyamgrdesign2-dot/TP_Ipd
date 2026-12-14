/**
 * Slim Form Studio schema helpers for digitize review.
 * Ported from tp-form-studio/packages/schema + nested↔flat adapters for Presco values.
 */

export const SCHEMA_VERSION = 1;

export const FIELD_TYPES = [
  "text",
  "number",
  "email",
  "phone",
  "textarea",
  "select",
  "multiselect",
  "checkbox",
  "toggle",
  "date",
  "time",
  "datetime",
  "list",
  "table",
  "signature",
  "info",
  "diagram",
];

export const CONTROLS = [
  "auto",
  "normal",
  "large",
  "segmented",
  "radio",
  "checkboxes",
  "dropdown",
  "search",
];

export const CONTROLS_BY_TYPE = {
  textarea: ["normal", "large"],
  select: ["auto", "segmented", "radio", "checkboxes", "dropdown", "search"],
  multiselect: ["auto", "checkboxes", "dropdown", "search"],
};

export const WIDTHS = [
  "quarter",
  "third",
  "half",
  "two_thirds",
  "three_quarters",
  "full",
];

export const COLUMN_TYPES = ["text", "number", "date", "select"];

const OPTION_TYPES = new Set(["select", "multiselect"]);
const FULL_WIDTH_TYPES = new Set([
  "textarea",
  "list",
  "table",
  "info",
  "signature",
  "diagram",
]);

export const DEFAULT_DIAGRAM_COLUMNS = [
  { label: "Location", type: "text" },
  { label: "Finding", type: "text" },
];

export function normalizeBox(box) {
  if (!Array.isArray(box) || box.length !== 4) return null;
  const n = box.map((v) =>
    Math.min(1000, Math.max(0, Math.round(Number(v))))
  );
  if (
    n.some((v) => !Number.isFinite(v)) ||
    n[2] - n[0] < 10 ||
    n[3] - n[1] < 10
  ) {
    return null;
  }
  return n;
}

export function slugify(text, fallback = "field") {
  const slug = String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
  return slug || fallback;
}

export function makeIdFactory(existing = []) {
  const used = new Set(existing);
  const reserve = (id) => {
    const base = String(id || "").trim() || "field";
    let next = base;
    let n = 2;
    while (used.has(next)) next = `${base}_${n++}`;
    used.add(next);
    return next;
  };
  // Generated ids (from a label) are slugified. Published ids are kept, including
  // camelCase, so they still match Presco OCR keys like presentingComplaints.
  const generate = (base, fallback) => reserve(slugify(base, fallback));
  generate.keep = (rawId) => reserve(rawId);
  return generate;
}

const str = (v) =>
  typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim();
const strList = (v) =>
  Array.isArray(v) ? [...new Set(v.map(str).filter(Boolean))] : [];
const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);
const clampInt = (v, min, max, fallback) => {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

export function defaultControl(type) {
  if (type === "textarea") return "normal";
  if (OPTION_TYPES.has(type)) return "auto";
  return "auto";
}

export function normalizeColumn(col, nextId) {
  const type = oneOf(col?.type, COLUMN_TYPES, "text");
  const out = {
    id: str(col?.id) ? nextId.keep(str(col.id)) : nextId(col?.label, "column"),
    label: str(col?.label) || "Column",
    type,
  };
  if (type === "select") out.options = strList(col?.options);
  return out;
}

export function normalizeField(raw, nextId) {
  let type = oneOf(raw?.type, FIELD_TYPES, "text");
  const label = str(raw?.label);
  const field = {
    id: str(raw?.id)
      ? nextId.keep(str(raw.id))
      : nextId(label, type === "info" ? "note" : "field"),
    label: label || (type === "info" ? "" : "Untitled field"),
    type,
    control: defaultControl(type),
    required: Boolean(raw?.required),
    width: FULL_WIDTH_TYPES.has(type)
      ? "full"
      : oneOf(raw?.width, WIDTHS, "half"),
    newRow: Boolean(raw?.newRow),
  };

  const placeholder = str(raw?.placeholder);
  if (placeholder) field.placeholder = placeholder;
  const helpText = str(raw?.helpText);
  if (helpText) field.helpText = helpText;

  const allowed = CONTROLS_BY_TYPE[type];
  if (allowed) field.control = oneOf(raw?.control, allowed, field.control);

  if (OPTION_TYPES.has(type)) {
    field.options = strList(raw?.options);
    if (raw?.allowOther) field.allowOther = true;
    if (!field.options.length) {
      field.type = type = "text";
      field.control = "auto";
      delete field.options;
      delete field.allowOther;
    }
  }

  if (type === "number" || type === "text") {
    const unit = str(raw?.unit);
    if (unit) field.unit = unit;
    const unitOptions = strList(raw?.unitOptions);
    if (unitOptions.length > 1) field.unitOptions = unitOptions;
  }

  if (type === "textarea") {
    field.minRows = clampInt(
      raw?.minRows,
      2,
      20,
      field.control === "large" ? 6 : 3
    );
  }
  if (type === "list") field.minRows = clampInt(raw?.minRows, 1, 20, 3);

  if (type === "table") {
    const colId = makeIdFactory();
    field.columns = (Array.isArray(raw?.columns) ? raw.columns : []).map((c) =>
      normalizeColumn(c, colId)
    );
    if (!field.columns.length) {
      field.columns = [normalizeColumn({ label: "Item" }, colId)];
    }
    field.rows = clampInt(raw?.rows, 1, 30, 3);
  }

  if (type === "diagram") {
    const box = normalizeBox(raw?.image?.box ?? raw?.box);
    const page = clampInt(raw?.image?.page ?? raw?.page, 1, 50, 1);
    if (box) field.image = { page, box };
    field.text = str(raw?.text);
    const colId = makeIdFactory();
    const cols =
      Array.isArray(raw?.columns) && raw.columns.length
        ? raw.columns
        : DEFAULT_DIAGRAM_COLUMNS;
    field.columns = cols.map((c) => normalizeColumn(c, colId));
  }

  if (type === "info") {
    field.text = str(raw?.text) || label;
    field.width = "full";
  }

  return field;
}

/**
 * Preserve published mapsTo as-is (including portal "root" / clinical keys).
 * Form Studio's closed MAPS_TO list would otherwise force unknown keys to "other".
 */
export function normalizeSection(raw, nextSectionId, nextFieldId) {
  const title = str(raw?.title);
  const mapsToRaw = str(raw?.mapsTo);
  return {
    id: raw?.id ? nextSectionId(raw.id) : nextSectionId(title, "section"),
    title: title || "Section",
    hideTitle: Boolean(raw?.hideTitle),
    purpose: str(raw?.purpose),
    mapsTo: mapsToRaw || "other",
    fields: (Array.isArray(raw?.fields) ? raw.fields : []).map((f) =>
      normalizeField(f, nextFieldId)
    ),
  };
}

export function normalizeSchema(raw = {}) {
  const nextSectionId = makeIdFactory();
  const nextFieldId = makeIdFactory();
  const sections = (Array.isArray(raw.sections) ? raw.sections : [])
    .map((s) => normalizeSection(s, nextSectionId, nextFieldId))
    .filter((s) => s.fields.length || s.title);
  return {
    schemaVersion: SCHEMA_VERSION,
    id:
      str(raw.id) ||
      `frm_${slugify(raw.title, "form")}_${Math.random()
        .toString(36)
        .slice(2, 7)}`,
    title: str(raw.title) || "Untitled form",
    titleAlign: oneOf(raw.titleAlign, ["left", "center"], "left"),
    subtitle: str(raw.subtitle),
    sections,
    meta: raw.meta && typeof raw.meta === "object" ? raw.meta : {},
  };
}

/** Empty value for a field, used when rendering a blank form. */
export function emptyValue(field) {
  switch (field?.type) {
    case "multiselect":
    case "list":
    case "table":
      return [];
    case "checkbox":
    case "toggle":
      return false;
    case "diagram":
      return { marks: [] };
    default:
      return "";
  }
}

export function allFieldIds(schema) {
  return (schema?.sections || []).flatMap((s) => s.fields.map((f) => f.id));
}

const categoryForSection = (section) => {
  const m = str(section?.mapsTo);
  if (!m || m === "root") return "root";
  return m;
};

const isBlankValue = (v) => {
  if (v === undefined || v === null || v === "") return true;
  if (Array.isArray(v) && v.length === 0) return true;
  if (
    v &&
    typeof v === "object" &&
    Array.isArray(v.marks) &&
    v.marks.length === 0 &&
    !v.image &&
    !v.drawing
  ) {
    return true;
  }
  return false;
};

const OCR_SKIP_KEYS = new Set([
  "_id",
  "id",
  "grounding",
  "groundingData",
  "confidence",
  "__reviewed",
  "__values",
]);

const humanizeKey = (key = "") =>
  String(key)
    .replace(/_/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (c) => c.toUpperCase());

const sameKey = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

// Exact key wins when it has a value. A blank exact key must not hide the same
// key written in different case (bloodpressure: "" vs bloodPressure: "120/80").
const readKey = (bag, key) => {
  if (!bag || typeof bag !== "object" || Array.isArray(bag)) return undefined;
  const keys = Object.keys(bag).filter((k) => sameKey(k, key));
  if (!keys.length) return undefined;
  const exact = keys.find((k) => k === key);
  const valued = keys.find((k) => !isBlankValue(bag[k]));
  if (exact !== undefined && !isBlankValue(bag[exact])) return bag[exact];
  if (valued !== undefined) return bag[valued];
  return exact !== undefined ? bag[exact] : bag[keys[0]];
};

const compactKey = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const wordKey = (key) =>
  String(key || "")
    .replace(/[_-]/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase();

const isDateKey = (key) => {
  const word = wordKey(key);
  return /(^|\s)datetime$/.test(word) || /(^|\s)date$/.test(word);
};
const isTimeKey = (key) => {
  const word = wordKey(key);
  if (/(^|\s)datetime$/.test(word)) return false;
  return /(^|\s)time$/.test(word);
};

/** YYYY-MM-DD (or datetime) so the date picker can read an OCR string. */
const normalizeDateString = (value) => {
  if (value == null || value === "") return value;
  const text = String(value).trim();
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const named = text.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (named) {
    const parsed = new Date(`${named[2]} ${named[1]}, ${named[3]}`);
    if (!Number.isNaN(parsed.getTime())) {
      const pad = (n) => String(n).padStart(2, "0");
      return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`;
    }
  }
  const slash = text.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (slash) {
    let day = Number(slash[1]);
    let month = Number(slash[2]);
    const year = slash[3];
    if (month > 12 && day <= 12) {
      const swap = day;
      day = month;
      month = swap;
    }
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const pad = (n) => String(n).padStart(2, "0");
      return `${year}-${pad(month)}-${pad(day)}`;
    }
  }
  return text;
};

/**
 * A section often has one date picker whose id is not the OCR key `date`
 * (Follow-up date vs followUp.date). When there is only one of each, use it.
 */
const fillLoneDateAndTime = (section, bucket, flat, writeField) => {
  if (!bucket) return;
  const fields = (section.fields || []).filter((field) => field.type !== "info");
  const taken = new Set(
    fields.filter((field) => !isBlankValue(flat[field.id])).map((field) => compactKey(field.id))
  );
  const free = Object.entries(bucket).filter(
    ([key, value]) =>
      !isBlankValue(value) &&
      !OCR_SKIP_KEYS.has(key) &&
      !taken.has(compactKey(key))
  );

  const dateFields = fields.filter(
    (field) =>
      (field.type === "date" || field.type === "datetime") &&
      isBlankValue(flat[field.id])
  );
  const dateValues = free.filter(([key]) => isDateKey(key));
  if (dateFields.length === 1 && dateValues.length === 1) {
    writeField(dateFields[0], dateValues[0][1]);
  }

  const timeFields = fields.filter(
    (field) => field.type === "time" && isBlankValue(flat[field.id])
  );
  const timeValues = free.filter(([key]) => isTimeKey(key));
  if (timeFields.length === 1 && timeValues.length === 1) {
    writeField(timeFields[0], timeValues[0][1]);
  }
};

const bucketFor = (src, cat) => {
  const direct = src?.[cat];
  if (direct && typeof direct === "object" && !Array.isArray(direct)) return direct;
  const key = Object.keys(src || {}).find(
    (k) => k.toLowerCase() === String(cat || "").toLowerCase()
  );
  const bag = key ? src[key] : null;
  return bag && typeof bag === "object" && !Array.isArray(bag) ? bag : null;
};

const listItemText = (item) => {
  if (item == null) return "";
  if (typeof item !== "object") return String(item);
  const named =
    item.complaint || item.name || item.title || item.text || item.label;
  if (named != null && typeof named !== "object") return String(named);
  return Object.entries(item)
    .filter(
      ([k, v]) => !OCR_SKIP_KEYS.has(k) && v != null && typeof v !== "object"
    )
    .map(([, v]) => String(v))
    .join(", ");
};

const TRUTHY_FLAG = /^(true|yes|y|1|on|checked|signed)$/i;
const FALSY_FLAG = /^(false|no|n|0|off|unchecked)$/i;

const coerceBooleanFlag = (value) => {
  if (typeof value === "boolean") return value;
  if (value == null || value === "") return false;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return false;
    if (TRUTHY_FLAG.test(trimmed)) return true;
    if (FALSY_FLAG.test(trimmed)) return false;
    // Non-empty unknown OCR text: show checked so the doctor can correct it.
    return true;
  }
  return Boolean(value);
};

const matchOption = (options, value) => {
  const list = Array.isArray(options) ? options : [];
  if (!list.length || value == null || value === "") return value;
  const raw = String(value).trim();
  const exact = list.find((opt) => String(opt) === raw);
  if (exact !== undefined) return exact;
  const lower = raw.toLowerCase();
  const ci = list.find((opt) => String(opt).toLowerCase() === lower);
  return ci !== undefined ? ci : value;
};

/** Fit an OCR value into the control the form field already uses. */
const coerceFieldValue = (field, value) => {
  if (value === undefined || !field) return value;
  if (field.type === "checkbox" || field.type === "toggle") {
    return coerceBooleanFlag(value);
  }
  if (field.type === "multiselect") {
    const options = field.options || [];
    const items = Array.isArray(value)
      ? value
      : value == null || value === ""
        ? []
        : typeof value === "string"
          ? value.split(/,\s*/).map((part) => part.trim()).filter(Boolean)
          : [value];
    return items
      .map((item) =>
        typeof item === "string" || typeof item === "number"
          ? matchOption(options, item)
          : listItemText(item)
      )
      .filter((item) => item != null && item !== "");
  }
  if (field.type === "select") {
    if (value == null || value === "") return "";
    if (typeof value === "boolean") return value ? "Yes" : "No";
    if (Array.isArray(value)) {
      const first = value.map(listItemText).filter(Boolean)[0] || "";
      return matchOption(field.options || [], first);
    }
    if (typeof value === "object") {
      return matchOption(
        field.options || [],
        value.name || value.title || value.label || ""
      );
    }
    return matchOption(field.options || [], value);
  }
  if (field.type === "list") {
    const items = Array.isArray(value)
      ? value
      : value == null || value === ""
        ? []
        : [value];
    return items.map(listItemText);
  }
  if (field.type === "table" && Array.isArray(value)) {
    const columns = field.columns || [];
    const cellText = (cell) =>
      cell == null || typeof cell !== "object" ? (cell ?? "") : JSON.stringify(cell);
    return value.map((row) => {
      if (!row || typeof row !== "object" || Array.isArray(row)) {
        return { value: row == null ? "" : String(row) };
      }
      const out = {};
      if (columns.length) {
        for (const col of columns) {
          const cell = readKey(row, col.id);
          if (cell !== undefined) {
            out[col.id] =
              col.type === "date" ? normalizeDateString(cellText(cell)) : cellText(cell);
          }
        }
        const dateCols = columns.filter((col) => col.type === "date");
        if (dateCols.length === 1 && isBlankValue(out[dateCols[0].id])) {
          const hit = Object.entries(row).find(
            ([key, cell]) =>
              isDateKey(key) &&
              !isBlankValue(cell) &&
              !columns.some((col) => sameKey(col.id, key))
          );
          if (hit) out[dateCols[0].id] = normalizeDateString(cellText(hit[1]));
        }
      } else {
        for (const [k, v] of Object.entries(row)) {
          if (OCR_SKIP_KEYS.has(k)) continue;
          out[k] = cellText(v);
        }
      }
      return out;
    });
  }
  if (
    (field.type === "date" || field.type === "datetime") &&
    value != null &&
    value !== "" &&
    typeof value !== "object"
  ) {
    return normalizeDateString(value);
  }
  if (
    (field.type === "text" ||
      field.type === "textarea" ||
      field.type === "number") &&
    value &&
    typeof value === "object"
  ) {
    if (Array.isArray(value)) return value.map(listItemText).filter(Boolean).join(", ");
    return Object.entries(value)
      .filter(([k, v]) => !OCR_SKIP_KEYS.has(k) && v != null && v !== "")
      .map(([k, v]) => `${humanizeKey(k)}: ${typeof v === "object" ? JSON.stringify(v) : v}`)
      .join("\n");
  }
  return value;
};

const isEmptyExtra = (value) => {
  if (value == null || value === "") return true;
  if (Array.isArray(value)) return value.length === 0 || value.every(isEmptyExtra);
  if (typeof value === "object") {
    return Object.entries(value)
      .filter(([k]) => !OCR_SKIP_KEYS.has(k))
      .every(([, v]) => isEmptyExtra(v));
  }
  return false;
};

const syntheticRawField = (id, value) => {
  const raw = { id, label: humanizeKey(id) };
  if (typeof value === "boolean") raw.type = "toggle";
  else if (typeof value === "number") raw.type = "number";
  else if (typeof value === "string") {
    raw.type = value.length > 80 || value.includes("\n") ? "textarea" : "text";
    if (raw.type === "textarea") raw.width = "full";
  } else if (
    Array.isArray(value) &&
    value.every(
      (item) => item == null || ["string", "number", "boolean"].includes(typeof item)
    )
  ) {
    raw.type = "list";
  } else if (
    Array.isArray(value) &&
    value.every((item) => item && typeof item === "object" && !Array.isArray(item))
  ) {
    raw.type = "table";
    const cols = [];
    for (const item of value) {
      for (const key of Object.keys(item)) {
        if (!OCR_SKIP_KEYS.has(key) && !cols.includes(key)) cols.push(key);
      }
    }
    raw.columns = (cols.length ? cols : ["value"]).map((key) => ({
      id: key,
      label: humanizeKey(key),
      type: "text",
    }));
  } else {
    raw.type = "textarea";
    raw.width = "full";
  }
  return normalizeField(raw, makeIdFactory());
};

const fieldCoversKey = (schema, key) =>
  (schema?.sections || []).some((section) =>
    section.fields.some(
      (field) =>
        field.id === key || field.id.toLowerCase() === String(key).toLowerCase()
    )
  );

/**
 * Add a field for every OCR value the published form does not already have.
 * Same path for every form: the form is whatever the template plus the OCR returns.
 */
export function augmentSchemaWithValues(schema, nested = {}) {
  if (!schema?.sections || !nested || typeof nested !== "object" || Array.isArray(nested)) {
    return schema;
  }
  const sections = schema.sections.map((section) => ({
    ...section,
    fields: [...section.fields],
  }));
  const next = { ...schema, sections };
  const entries = Object.entries(nested).filter(([key]) => !OCR_SKIP_KEYS.has(key));
  const nestedBuckets = entries.filter(
    ([, value]) => value && typeof value === "object" && !Array.isArray(value)
  );

  const extraFields = (pairs) =>
    pairs
      .filter(([key]) => !OCR_SKIP_KEYS.has(key) && !key.endsWith("__unit"))
      .filter(([key]) => !fieldCoversKey(next, key))
      .filter(([, value]) => !isEmptyExtra(value))
      .map(([key, value]) => syntheticRawField(key, value));

  if (!nestedBuckets.length) {
    let section = sections.find((item) => item.mapsTo === "additional");
    if (!section) {
      section = {
        id: "ocr_additional",
        title: "Additional details",
        hideTitle: false,
        purpose: "",
        mapsTo: "additional",
        fields: [],
      };
      sections.push(section);
    }
    const fields = extraFields(entries);
    if (!fields.length) {
      if (section.id === "ocr_additional") {
        next.sections = sections.filter((item) => item !== section);
      }
      return next;
    }
    section.fields.push(...fields);
    return next;
  }

  for (const [bucketKey, bucket] of nestedBuckets) {
    let section = sections.find(
      (item) =>
        categoryForSection(item).toLowerCase() === bucketKey.toLowerCase()
    );
    const dateKeys = Object.keys(bucket).filter((key) => isDateKey(key) && !isEmptyExtra(bucket[key]));
    const timeKeys = Object.keys(bucket).filter((key) => isTimeKey(key) && !isEmptyExtra(bucket[key]));
    const dateFields = (section?.fields || []).filter(
      (field) => field.type === "date" || field.type === "datetime"
    );
    const timeFields = (section?.fields || []).filter((field) => field.type === "time");
    const covered = new Set();
    if (dateFields.length === 1 && dateKeys.length === 1) covered.add(dateKeys[0]);
    if (timeFields.length === 1 && timeKeys.length === 1) covered.add(timeKeys[0]);
    const fields = extraFields(
      Object.entries(bucket).filter(([key]) => !covered.has(key))
    );
    if (!fields.length) continue;
    if (!section) {
      section = {
        id: `ocr_${bucketKey}`,
        title: humanizeKey(bucketKey),
        hideTitle: false,
        purpose: "",
        mapsTo: bucketKey,
        fields: [],
      };
      sections.push(section);
    }
    section.fields.push(...fields);
  }
  return next;
}

/**
 * Lay reviewed values over OCR. A blank key that differs only by case does not
 * hide the OCR value. The same key, including a blank the doctor saved, wins.
 */
export function mergeDigitizedValues(ocr, reviewed) {
  if (!reviewed || typeof reviewed !== "object" || Array.isArray(reviewed)) {
    return ocr && typeof ocr === "object" && !Array.isArray(ocr) ? ocr : {};
  }
  if (!ocr || typeof ocr !== "object" || Array.isArray(ocr)) return reviewed;
  const out = { ...ocr };
  for (const [key, value] of Object.entries(reviewed)) {
    const existingKey = Object.keys(out).find((k) => sameKey(k, key));
    const prev = existingKey !== undefined ? out[existingKey] : undefined;
    const bothObjects =
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      prev &&
      typeof prev === "object" &&
      !Array.isArray(prev);
    if (bothObjects) {
      out[existingKey] = mergeDigitizedValues(prev, value);
      if (existingKey !== key) delete out[key];
      continue;
    }
    if (
      existingKey &&
      existingKey !== key &&
      isBlankValue(value) &&
      !isBlankValue(prev)
    ) {
      delete out[key];
      continue;
    }
    const dest = existingKey || key;
    if (existingKey && existingKey !== dest) delete out[existingKey];
    if (key !== dest) delete out[key];
    out[dest] = value;
  }
  return out;
}

/**
 * Nested Presco digitize values `{ [mapsTo]: { [fieldId]: value } }` → flat FormSheet map.
 * Also accepts already-flat `{ [fieldId]: value }`.
 */
export function nestedToFlat(schema, nested = {}) {
  const flat = {};
  const src = nested && typeof nested === "object" ? nested : {};
  const sections = schema?.sections || [];
  const fieldById = new Map(
    sections.flatMap((s) => s.fields.map((f) => [f.id, f]))
  );
  const fieldIds = new Set(fieldById.keys());

  for (const field of fieldById.values()) {
    if (field.type === "info") continue;
    flat[field.id] = emptyValue(field);
    if (field.unitOptions?.length) {
      flat[`${field.id}__unit`] = field.unitOptions[0];
    }
  }

  const topKeys = Object.keys(src);
  const looksFlat =
    topKeys.length > 0 &&
    topKeys.every(
      (k) => fieldIds.has(k) || k.endsWith("__unit") || k === "unmapped"
    );

  const writeField = (field, value) => {
    if (value === undefined) return;
    flat[field.id] = coerceFieldValue(field, value);
  };

  if (looksFlat) {
    for (const [k, v] of Object.entries(src)) {
      if (k === "unmapped") continue;
      const field =
        fieldById.get(k) ||
        [...fieldById.values()].find(
          (item) => item.id.toLowerCase() === k.toLowerCase()
        );
      if (field) writeField(field, v);
      else if (v !== undefined) flat[k] = v;
    }
    return flat;
  }

  // Prefer section.mapsTo buckets. Match camelCase OCR keys to the field id.
  for (const section of sections) {
    const bucket = bucketFor(src, categoryForSection(section));
    if (!bucket) continue;
    for (const field of section.fields) {
      if (field.type === "info") continue;
      writeField(field, readKey(bucket, field.id));
      const unit = readKey(bucket, `${field.id}__unit`);
      if (unit !== undefined) flat[`${field.id}__unit`] = unit;
    }
    fillLoneDateAndTime(section, bucket, flat, writeField);
  }

  // Fill remaining blanks from any category bag (mismatched mapsTo).
  for (const field of fieldById.values()) {
    if (field.type === "info") continue;
    if (!isBlankValue(flat[field.id])) continue;
    for (const bag of Object.values(src)) {
      if (!bag || typeof bag !== "object" || Array.isArray(bag)) continue;
      const value = readKey(bag, field.id);
      if (value !== undefined && !isBlankValue(value)) {
        writeField(field, value);
        break;
      }
    }
  }

  return flat;
}

/**
 * Flat FormSheet values → nested Presco reviewedData by section.mapsTo.
 */
export function flatToNested(schema, flat = {}) {
  const nested = {};
  const src = flat && typeof flat === "object" ? flat : {};
  for (const section of schema?.sections || []) {
    const cat = categoryForSection(section);
    if (!nested[cat]) nested[cat] = {};
    for (const field of section.fields) {
      if (field.type === "info") continue;
      if (src[field.id] !== undefined) nested[cat][field.id] = src[field.id];
      const unitKey = `${field.id}__unit`;
      if (src[unitKey] !== undefined) nested[cat][unitKey] = src[unitKey];
    }
  }
  return nested;
}

/** Build blank flat values for every field on the schema. */
export function emptyFlatValues(schema) {
  return nestedToFlat(schema, {});
}
