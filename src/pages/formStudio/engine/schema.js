// Form Studio schema: the JSON that describes one paper form (template) so a
// dynamic UI can be rendered from it and handwriting can be digitized into it.
//
// Pipeline (see docs/form-studio/ARCHITECTURE.md):
//   template file (image / PDF)  --Claude-->  FormSchema (stored once per template)
//   FormSchema                   --renderer-> dynamic form (Tesseract, white sheet)
//   handwritten pages + schema   --Claude-->  FormValues (only what was written)
//   schema + values              --renderer-> every field shown, written ones filled
//
// ---------------------------------------------------------------------------
// FormSchema
// {
//   schemaVersion: 1,
//   id: "frm_<slug>_<rand>",          // stable id; value templates hang off it
//   title: "Discharge Summary",
//   description?: string,
//   source?: { fileName, mimeType, pageCount },
//   sections: [Section],
// }
//
// Section
// {
//   id: "patient_information",        // snake_case, unique in the form
//   title: "Patient Information",
//   description?: string,
//   columns?: 1 | 2 | 3,              // grid for the short fields; default 2
//   hideTitle?: boolean,              // a block that needs no heading (e.g. the
//                                     // patient identity strip at the top)
//   purpose?: string,                 // what the section is for, one line (analysis)
//   mapsTo?: string,                  // what clinical record it maps to: SECTION_KINDS
//   fields: [Field],
// }
//
// Field (common)
// {
//   id: "patient_name",               // snake_case, unique in the whole form
//   label: "Patient Name",
//   type: FIELD_TYPES.*,
//   required?: boolean,
//   placeholder?: string,
//   hint?: string,                    // helper text under the field
//   span?: "full" | "half",           // grid width; textarea / table default to full
// }
// Type specific
//   text       { maxLength?, unit?, unitOptions? }   unitOptions -> input with a unit dropdown
//   number     { unit?, unitOptions?, min?, max? }    value "500 mg" when unitOptions
//   date       { }                     value "YYYY-MM-DD"
//   time       { }                     value "HH:mm"
//   select     { options: string[], allowOther?, control? }   value string
//   multiselect{ options: string[], control? }                value string[]
//   radio      { options: string[] }                     value string (tick boxes, one at a time)
//   checkbox   { }                                       value boolean (a tick box)
//   toggle     { }                                       value boolean (an on/off switch, e.g. Smoking)
//
//   control (how the field renders; "auto" or absent lets the renderer decide;
//   the full catalog with rules is docs/form-studio/CONTROL_CATALOG.md):
//     select (and radio): "segmented" | "radio" (printed circles) | "checkboxes"
//                         (printed boxes, one answer) | "dropdown" | "search"
//     multiselect:        "checkboxes" (printed boxes) | "dropdown" (with tick
//                         boxes and chips) | "search" (long lists, chips)
//     textarea:           "normal" | "large" (a big free text area)
//   datetime   { }                                       value "YYYY-MM-DD HH:mm"
//   textarea   { minRows?, control? }                    value string (free text)
//   list       { }                                       value string[] (one item per row,
//                                                         e.g. complaints, allergies)
//   table      { columns: [Column], minRows? }           value Array<{ [columnId]: string }>
//
// Column { id, label, type: "text" | "number" | "select" | "date", options?: string[], unit? }
//
// ---------------------------------------------------------------------------
// FormValues: { [fieldId]: value } with the value shapes above. Fields that were
// not written are absent (or empty); the renderer still shows them.
//
// FillResult (from the digitize step):
// { values: FormValues, confidence?: { [fieldId]: number 0..1 }, unmapped?: string[] }
//   unmapped = text the model read but could not place in any field.
// ---------------------------------------------------------------------------

export const SCHEMA_VERSION = 1;

export const FIELD_TYPES = {
  TEXT: "text",
  NUMBER: "number",
  DATE: "date",
  TIME: "time",
  SELECT: "select",
  MULTISELECT: "multiselect",
  RADIO: "radio",
  CHECKBOX: "checkbox",
  TOGGLE: "toggle",
  DATETIME: "datetime",
  TEXTAREA: "textarea",
  LIST: "list",
  TABLE: "table",
};

export const COLUMN_TYPES = ["text", "number", "select", "date"];

export const CONTROLS = {
  select: ["auto", "segmented", "radio", "checkboxes", "dropdown", "search"],
  radio: ["auto", "segmented", "radio", "checkboxes", "dropdown", "search"],
  multiselect: ["auto", "checkboxes", "dropdown", "search"],
  textarea: ["auto", "normal", "large"],
};

// What a section maps to in the clinical record (helps icons, mapping and fill).
export const SECTION_KINDS = [
  "patient_identity",
  "vitals",
  "history",
  "complaints",
  "examination",
  "diagnosis",
  "investigations",
  "medications",
  "procedure",
  "treatment_plan",
  "advice",
  "consent",
  "signature",
  "other",
];

const isBoolType = (t) => t === FIELD_TYPES.CHECKBOX || t === FIELD_TYPES.TOGGLE;

const ALL_TYPES = new Set(Object.values(FIELD_TYPES));
const WITH_OPTIONS = new Set([FIELD_TYPES.SELECT, FIELD_TYPES.MULTISELECT, FIELD_TYPES.RADIO]);

export const toSnake = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60) || "field";

// Iterate every field with its section.
export const eachField = (schema, fn) => {
  (schema?.sections || []).forEach((section) => (section.fields || []).forEach((field) => fn(field, section)));
};

export const fieldIds = (schema) => {
  const ids = [];
  eachField(schema, (f) => ids.push(f.id));
  return ids;
};

// The empty value for a field type.
export const emptyValueFor = (field) => {
  switch (field?.type) {
    case FIELD_TYPES.MULTISELECT:
    case FIELD_TYPES.LIST:
      return [];
    case FIELD_TYPES.CHECKBOX:
    case FIELD_TYPES.TOGGLE:
      return false;
    case FIELD_TYPES.TABLE:
      return [];
    default:
      return "";
  }
};

export const isEmptyValue = (field, value) => {
  if (value == null) return true;
  if (isBoolType(field?.type)) return value !== true;
  if (Array.isArray(value)) {
    if (field?.type !== FIELD_TYPES.TABLE) return value.length === 0;
    return value.every((row) => Object.values(row || {}).every((v) => String(v ?? "").trim() === ""));
  }
  return String(value).trim() === "";
};

// Values for every field: the filled ones from `values`, empty for the rest.
export const buildFullValues = (schema, values = {}) => {
  const out = {};
  eachField(schema, (field) => {
    const v = values?.[field.id];
    out[field.id] = v === undefined || v === null ? emptyValueFor(field) : v;
  });
  return out;
};

export const countFilled = (schema, values = {}) => {
  let filled = 0;
  let total = 0;
  eachField(schema, (field) => {
    total += 1;
    if (!isEmptyValue(field, values?.[field.id])) filled += 1;
  });
  return { filled, total };
};

// Coerce one value to the field's shape (model output can drift: "yes" for a
// checkbox, a string for a multiselect, options in another case).
export const coerceValue = (field, raw) => {
  if (raw == null) return emptyValueFor(field);
  const matchOption = (v) => {
    const s = String(v).trim();
    const hit = (field.options || []).find((o) => o.toLowerCase() === s.toLowerCase());
    return hit || s;
  };
  switch (field.type) {
    case FIELD_TYPES.CHECKBOX:
    case FIELD_TYPES.TOGGLE:
      return raw === true || /^(true|yes|y|1|checked|ticked|x|✓)$/i.test(String(raw).trim());
    case FIELD_TYPES.MULTISELECT:
      return (Array.isArray(raw) ? raw : String(raw).split(/[,;]/)).map(matchOption).filter(Boolean);
    case FIELD_TYPES.LIST:
      return (Array.isArray(raw) ? raw : String(raw).split(/\n|;/)).map((v) => String(v).trim()).filter(Boolean);
    case FIELD_TYPES.SELECT:
    case FIELD_TYPES.RADIO:
      return matchOption(raw);
    case FIELD_TYPES.NUMBER:
      return String(raw).trim();
    case FIELD_TYPES.TABLE: {
      const rows = Array.isArray(raw) ? raw : [];
      const cols = (field.columns || []).map((c) => c.id);
      return rows
        .filter((r) => r && typeof r === "object")
        .map((r) => Object.fromEntries(cols.map((c) => [c, r[c] == null ? "" : String(r[c])])));
    }
    default:
      return Array.isArray(raw) ? raw.join(", ") : String(raw);
  }
};

// Keep only known fields, coerced to their shapes.
export const sanitizeValues = (schema, values = {}) => {
  const out = {};
  eachField(schema, (field) => {
    if (values && Object.prototype.hasOwnProperty.call(values, field.id)) {
      out[field.id] = coerceValue(field, values[field.id]);
    }
  });
  return out;
};

// Validate and normalise a schema (from the model or pasted by hand). Returns
// { schema, errors }; `schema` is usable when errors is empty.
export const normalizeSchema = (input) => {
  const errors = [];
  const raw = typeof input === "string" ? safeParse(input, errors) : input;
  if (!raw || typeof raw !== "object") {
    if (!errors.length) errors.push("The schema must be a JSON object.");
    return { schema: null, errors };
  }
  const seenSections = new Set();
  const seenFields = new Set();
  const uniq = (base, seen) => {
    let id = toSnake(base);
    let n = 2;
    while (seen.has(id)) id = `${toSnake(base)}_${n++}`;
    seen.add(id);
    return id;
  };
  const sections = (Array.isArray(raw.sections) ? raw.sections : []).map((s, si) => {
    const fields = (Array.isArray(s?.fields) ? s.fields : []).map((f, fi) => {
      let type = String(f?.type || "text").toLowerCase();
      if (!ALL_TYPES.has(type)) {
        errors.push(`Section ${si + 1}, field ${fi + 1}: unknown type "${f?.type}", shown as text.`);
        type = FIELD_TYPES.TEXT;
      }
      const field = {
        ...f,
        id: uniq(f?.id || f?.label || `field_${si}_${fi}`, seenFields),
        label: String(f?.label || f?.id || `Field ${fi + 1}`),
        type,
      };
      if (field.control && !(CONTROLS[type] || []).includes(field.control)) delete field.control;
      if (field.control === "auto") delete field.control;
      if (WITH_OPTIONS.has(type)) {
        field.options = (Array.isArray(f?.options) ? f.options : []).map(String).filter(Boolean);
        if (!field.options.length) {
          errors.push(`"${field.label}": a ${type} needs options, shown as text.`);
          field.type = FIELD_TYPES.TEXT;
        }
      }
      if (type === FIELD_TYPES.TABLE) {
        const seenCols = new Set();
        field.columns = (Array.isArray(f?.columns) ? f.columns : []).map((c, ci) => ({
          ...c,
          id: uniq(c?.id || c?.label || `col_${ci}`, seenCols),
          label: String(c?.label || c?.id || `Column ${ci + 1}`),
          type: COLUMN_TYPES.includes(c?.type) ? c.type : "text",
          ...(c?.type === "select" ? { options: (c.options || []).map(String) } : {}),
        }));
        if (!field.columns.length) {
          errors.push(`"${field.label}": a table needs columns, shown as free text.`);
          field.type = FIELD_TYPES.TEXTAREA;
          delete field.columns;
        }
      }
      return field;
    });
    return {
      ...s,
      id: uniq(s?.id || s?.title || `section_${si + 1}`, seenSections),
      title: String(s?.title || `Section ${si + 1}`),
      columns: [1, 2, 3].includes(s?.columns) ? s.columns : 2,
      ...(s?.hideTitle ? { hideTitle: true } : {}),
      fields,
    };
  });
  if (!sections.length) errors.push("The schema has no sections.");
  const schema = {
    schemaVersion: SCHEMA_VERSION,
    id: raw.id || `frm_${toSnake(raw.title || "form")}_${Math.random().toString(36).slice(2, 7)}`,
    title: String(raw.title || "Untitled form"),
    ...(raw.description ? { description: String(raw.description) } : {}),
    ...(raw.source ? { source: raw.source } : {}),
    sections,
  };
  // Only hard errors block use: a parse failure or no sections.
  const blocking = errors.filter((e) => /JSON|no sections|must be/.test(e));
  return { schema: blocking.length ? null : schema, errors };
};

function safeParse(text, errors) {
  try {
    return JSON.parse(text);
  } catch (e) {
    errors.push(`Not valid JSON: ${e.message}`);
    return null;
  }
}
