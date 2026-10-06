// Immutable edit helpers for a FormSchema (used by the inspector). Every helper
// returns a new schema; ids stay stable so stored values keep their keys.
import { FIELD_TYPES, coerceValue, toSnake } from "./schema";

export const TYPE_LABELS = {
  text: "Short text",
  number: "Number",
  date: "Date",
  time: "Time",
  datetime: "Date and time",
  select: "Single choice",
  multiselect: "Multi select",
  radio: "Single choice (radio)",
  checkbox: "Tick box",
  toggle: "On/off toggle",
  textarea: "Free text",
  list: "List of items",
  table: "Table",
};

export const TYPE_OPTIONS = Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }));

export const allFieldIds = (schema) => {
  const ids = new Set();
  (schema?.sections || []).forEach((s) => (s.fields || []).forEach((f) => ids.add(f.id)));
  return ids;
};

export const uniqueId = (base, taken) => {
  const root = toSnake(base);
  let id = root;
  let n = 2;
  while (taken.has(id)) id = `${root}_${n++}`;
  return id;
};

export const findField = (schema, fieldId) => {
  const sections = schema?.sections || [];
  for (let si = 0; si < sections.length; si += 1) {
    const fi = (sections[si].fields || []).findIndex((f) => f.id === fieldId);
    if (fi >= 0) return { field: sections[si].fields[fi], section: sections[si], sectionIndex: si, fieldIndex: fi };
  }
  return null;
};

export const findSection = (schema, sectionId) => {
  const index = (schema?.sections || []).findIndex((s) => s.id === sectionId);
  return index >= 0 ? { section: schema.sections[index], index } : null;
};

const mapSections = (schema, fn) => ({ ...schema, sections: schema.sections.map(fn) });

const DEFAULT_OPTIONS = ["Option 1", "Option 2"];
const DEFAULT_COLUMNS = [
  { id: "item", label: "Item", type: "text" },
  { id: "details", label: "Details", type: "text" },
];

// Fill in what a type needs (options, columns) when a field changes type.
export const withTypeDefaults = (field, type) => {
  const next = { ...field, type };
  const needsOptions = [FIELD_TYPES.SELECT, FIELD_TYPES.MULTISELECT, FIELD_TYPES.RADIO].includes(type);
  if (needsOptions) {
    if (!Array.isArray(next.options) || !next.options.length) next.options = [...DEFAULT_OPTIONS];
  } else {
    delete next.options;
    delete next.allowOther;
  }
  if (type === FIELD_TYPES.TABLE) {
    if (!Array.isArray(next.columns) || !next.columns.length) next.columns = DEFAULT_COLUMNS.map((c) => ({ ...c }));
  } else {
    delete next.columns;
  }
  if (type !== FIELD_TYPES.NUMBER) delete next.unit;
  if (type === FIELD_TYPES.TABLE || type === FIELD_TYPES.TEXTAREA) next.span = "full";
  return next;
};

export const newField = (schema, type = FIELD_TYPES.TEXT, label = "New field") =>
  withTypeDefaults({ id: uniqueId(label, allFieldIds(schema)), label }, type);

export const updateField = (schema, fieldId, patch) =>
  mapSections(schema, (s) => ({
    ...s,
    fields: (s.fields || []).map((f) => (f.id === fieldId ? { ...f, ...patch } : f)),
  }));

export const replaceField = (schema, fieldId, field) =>
  mapSections(schema, (s) => ({
    ...s,
    fields: (s.fields || []).map((f) => (f.id === fieldId ? field : f)),
  }));

// Change type and coerce the stored value to the new shape.
export const changeFieldType = (schema, values, fieldId, type) => {
  const hit = findField(schema, fieldId);
  if (!hit) return { schema, values };
  const field = withTypeDefaults(hit.field, type);
  const nextValues = { ...values };
  if (Object.prototype.hasOwnProperty.call(values || {}, fieldId)) {
    const old = values[fieldId];
    const flat = Array.isArray(old)
      ? old.map((x) => (x && typeof x === "object" ? Object.values(x).filter(Boolean).join(" ") : x)).filter(Boolean)
      : old;
    nextValues[fieldId] = coerceValue(field, type === FIELD_TYPES.TABLE ? [] : flat);
  }
  return { schema: replaceField(schema, fieldId, field), values: nextValues };
};

export const addField = (schema, sectionId, afterFieldId, type) => {
  const field = newField(schema, type);
  const next = mapSections(schema, (s) => {
    if (s.id !== sectionId) return s;
    const fields = [...(s.fields || [])];
    const at = afterFieldId ? fields.findIndex((f) => f.id === afterFieldId) + 1 : fields.length;
    fields.splice(at > 0 ? at : fields.length, 0, field);
    return { ...s, fields };
  });
  return { schema: next, field };
};

export const duplicateField = (schema, fieldId) => {
  const hit = findField(schema, fieldId);
  if (!hit) return { schema, field: null };
  const field = { ...JSON.parse(JSON.stringify(hit.field)), id: uniqueId(`${hit.field.id}_copy`, allFieldIds(schema)) };
  field.label = `${hit.field.label} (copy)`;
  const next = mapSections(schema, (s) => {
    if (s.id !== hit.section.id) return s;
    const fields = [...s.fields];
    fields.splice(hit.fieldIndex + 1, 0, field);
    return { ...s, fields };
  });
  return { schema: next, field };
};

export const removeField = (schema, fieldId) =>
  mapSections(schema, (s) => ({ ...s, fields: (s.fields || []).filter((f) => f.id !== fieldId) }));

// Move up / down inside its section; at the edge it moves to the next section.
export const moveField = (schema, fieldId, dir) => {
  const hit = findField(schema, fieldId);
  if (!hit) return schema;
  const { sectionIndex: si, fieldIndex: fi, field } = hit;
  const sections = schema.sections.map((s) => ({ ...s, fields: [...(s.fields || [])] }));
  const target = fi + dir;
  if (target >= 0 && target < sections[si].fields.length) {
    const list = sections[si].fields;
    [list[fi], list[target]] = [list[target], list[fi]];
  } else {
    const nsi = si + dir;
    if (nsi < 0 || nsi >= sections.length) return schema;
    sections[si].fields.splice(fi, 1);
    if (dir < 0) sections[nsi].fields.push(field);
    else sections[nsi].fields.unshift(field);
  }
  return { ...schema, sections };
};

export const canMoveField = (schema, fieldId, dir) => {
  const hit = findField(schema, fieldId);
  if (!hit) return false;
  const target = hit.fieldIndex + dir;
  if (target >= 0 && target < hit.section.fields.length) return true;
  const nsi = hit.sectionIndex + dir;
  return nsi >= 0 && nsi < schema.sections.length;
};

export const updateSection = (schema, sectionId, patch) =>
  mapSections(schema, (s) => (s.id === sectionId ? { ...s, ...patch } : s));

export const addSection = (schema, afterSectionId) => {
  const taken = new Set(schema.sections.map((s) => s.id));
  const section = { id: uniqueId("new_section", taken), title: "New section", columns: 2, fields: [] };
  const sections = [...schema.sections];
  const at = afterSectionId ? sections.findIndex((s) => s.id === afterSectionId) + 1 : sections.length;
  sections.splice(at > 0 ? at : sections.length, 0, section);
  const withField = { ...schema, sections };
  const { schema: next, field } = addField(withField, section.id, null, FIELD_TYPES.TEXT);
  return { schema: next, section, field };
};

export const removeSection = (schema, sectionId) => ({
  ...schema,
  sections: schema.sections.filter((s) => s.id !== sectionId),
});

export const moveSection = (schema, sectionId, dir) => {
  const i = schema.sections.findIndex((s) => s.id === sectionId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= schema.sections.length) return schema;
  const sections = [...schema.sections];
  [sections[i], sections[j]] = [sections[j], sections[i]];
  return { ...schema, sections };
};

export const blankSchema = () => ({
  schemaVersion: 1,
  id: `frm_blank_${Math.random().toString(36).slice(2, 7)}`,
  title: "Untitled form",
  sections: [
    {
      id: "section_1",
      title: "Section 1",
      columns: 2,
      fields: [
        { id: "field_1", label: "Field 1", type: "text" },
        { id: "notes", label: "Notes", type: "textarea", span: "full" },
      ],
    },
  ],
});

// A fresh id for a copy of a form.
export const newFormId = (title) => `frm_${toSnake(title || "form").slice(0, 30)}_${Math.random().toString(36).slice(2, 7)}`;
