// Local persistence for the Form Studio playground. Every key is prefixed with
// "formStudio." and every read / write is guarded: storage can be full, blocked
// or unavailable, and the playground must keep working in memory.
//
// Keys
//   formStudio.forms              [{ schema, meta }]   saved forms (FormSchema + meta)
//   formStudio.lastFormId         string               last opened form
//   formStudio.values.<formId>    ValuesRecord         values draft per form
//   formStudio.templates.<formId> [ValueTemplate]      value templates per form
//   formStudio.thumb.<formId>     data URL             template thumbnail (images only)
//   formStudio.seeded             true                 built-in samples were added once
//
// meta = { createdAt, updatedAt, builtIn?, hasThumb? }
// ValuesRecord = { values, filledIds: string[], confidence: {}, unmapped: string[], digitizedAt? }

const P = "formStudio.";

export const KEYS = {
  forms: `${P}forms`,
  last: `${P}lastFormId`,
  seeded: `${P}seeded`,
  values: (id) => `${P}values.${id}`,
  templates: (id) => `${P}templates.${id}`,
  thumb: (id) => `${P}thumb.${id}`,
};

export const readJson = (key, fallback) => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
};

// Returns false when the write failed (quota, private mode).
export const writeJson = (key, value) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
};

export const removeKey = (key) => {
  try {
    window.localStorage.removeItem(key);
  } catch (e) {
    // ignore
  }
};

export const loadForms = () => {
  const list = readJson(KEYS.forms, null);
  return Array.isArray(list) ? list.filter((f) => f && f.schema && f.schema.id) : null;
};

export const saveForms = (list) => writeJson(KEYS.forms, list);

export const loadLastFormId = () => readJson(KEYS.last, null);
export const saveLastFormId = (id) => writeJson(KEYS.last, id);

export const isSeeded = () => readJson(KEYS.seeded, false) === true;
export const markSeeded = () => writeJson(KEYS.seeded, true);

export const EMPTY_RECORD = { values: {}, filledIds: [], confidence: {}, unmapped: [] };

export const loadValues = (formId) => {
  const rec = readJson(KEYS.values(formId), null);
  if (!rec || typeof rec !== "object") return { ...EMPTY_RECORD };
  return {
    values: rec.values && typeof rec.values === "object" ? rec.values : {},
    filledIds: Array.isArray(rec.filledIds) ? rec.filledIds : [],
    confidence: rec.confidence && typeof rec.confidence === "object" ? rec.confidence : {},
    unmapped: Array.isArray(rec.unmapped) ? rec.unmapped : [],
    ...(rec.digitizedAt ? { digitizedAt: rec.digitizedAt } : {}),
  };
};

export const saveValues = (formId, record) => writeJson(KEYS.values(formId), record);

export const loadTemplates = (formId) => {
  const list = readJson(KEYS.templates(formId), []);
  return Array.isArray(list) ? list : [];
};

export const saveTemplates = (formId, list) => writeJson(KEYS.templates(formId), list);

export const loadThumb = (formId) => {
  try {
    return window.localStorage.getItem(KEYS.thumb(formId));
  } catch (e) {
    return null;
  }
};

export const saveThumb = (formId, dataUrl) => {
  try {
    window.localStorage.setItem(KEYS.thumb(formId), dataUrl);
    return true;
  } catch (e) {
    return false;
  }
};

export const deleteFormData = (formId) => {
  removeKey(KEYS.values(formId));
  removeKey(KEYS.templates(formId));
  removeKey(KEYS.thumb(formId));
};

// Copies values, templates and thumbnail from one form id to another (duplicate).
export const copyFormData = (fromId, toId, { values = true } = {}) => {
  if (values) {
    const rec = readJson(KEYS.values(fromId), null);
    if (rec) writeJson(KEYS.values(toId), rec);
  }
  const tpl = loadTemplates(fromId);
  if (tpl.length) saveTemplates(toId, tpl.map((t) => ({ ...t, formId: toId })));
  const thumb = loadThumb(fromId);
  if (thumb) saveThumb(toId, thumb);
};
