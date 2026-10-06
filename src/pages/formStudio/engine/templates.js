// Value templates: saved sets of values for one form ("every JSON has its own
// templates"). A template covers the whole form or one section.
//
// ValueTemplate
// {
//   id: "tpl_<rand>",
//   formId: string,              // FormSchema.id it belongs to
//   name: string,
//   scope: "form" | "section",
//   sectionId?: string,          // when scope is "section"
//   values: FormValues,          // only filled fields, keyed by field id
//   createdAt: ISO string,
// }
import { eachField, emptyValueFor, isEmptyValue } from "./schema";

const rand = () => Math.random().toString(36).slice(2, 8);

// Fields a template scope covers.
export const scopeFields = (schema, sectionId) => {
  const out = [];
  eachField(schema, (field, section) => {
    if (!sectionId || section.id === sectionId) out.push(field);
  });
  return out;
};

// Only the filled values in scope.
export const pickFilled = (schema, values = {}, sectionId) => {
  const out = {};
  scopeFields(schema, sectionId).forEach((f) => {
    if (!isEmptyValue(f, values[f.id])) out[f.id] = values[f.id];
  });
  return out;
};

export const countFilledIn = (schema, values, sectionId) => Object.keys(pickFilled(schema, values, sectionId)).length;

export const createTemplate = ({ schema, values, name, sectionId }) => ({
  id: `tpl_${rand()}`,
  formId: schema.id,
  name: String(name || "").trim() || defaultTemplateName(schema, values, sectionId),
  scope: sectionId ? "section" : "form",
  ...(sectionId ? { sectionId } : {}),
  values: pickFilled(schema, values, sectionId),
  createdAt: new Date().toISOString(),
});

const preview = (v) => {
  if (Array.isArray(v)) {
    return v
      .map((x) => (x && typeof x === "object" ? Object.values(x).filter(Boolean).join(" ") : x))
      .filter(Boolean)
      .join(", ");
  }
  if (v === true) return "Yes";
  return String(v ?? "");
};

export const defaultTemplateName = (schema, values, sectionId) => {
  const section = sectionId ? (schema.sections || []).find((s) => s.id === sectionId) : null;
  const filled = pickFilled(schema, values, sectionId);
  const first = Object.values(filled).map(preview).find((t) => t.trim());
  const base = section ? section.title : schema.title;
  if (!first) return base;
  const short = first.length > 32 ? `${first.slice(0, 32)}...` : first;
  return `${base}: ${short}`;
};

// Apply a template.
//   mode "fill":    only fields that are empty now get the template value
//   mode "replace": every field in the template's scope takes the template value
//                   (fields the template does not have are emptied)
// Returns { values, changed: string[] } with the ids that changed.
export const applyTemplate = (schema, current = {}, template, mode = "fill") => {
  const next = { ...current };
  const changed = [];
  scopeFields(schema, template.scope === "section" ? template.sectionId : undefined).forEach((field) => {
    const has = Object.prototype.hasOwnProperty.call(template.values || {}, field.id);
    const tplValue = has ? template.values[field.id] : emptyValueFor(field);
    if (mode === "fill") {
      if (!has || !isEmptyValue(field, current[field.id])) return;
    } else if (!has && isEmptyValue(field, current[field.id])) {
      return;
    }
    if (JSON.stringify(current[field.id]) === JSON.stringify(tplValue)) return;
    next[field.id] = tplValue;
    changed.push(field.id);
  });
  return { values: next, changed };
};

// How many fields would be overwritten by "replace".
export const conflictsWith = (schema, current = {}, template) =>
  scopeFields(schema, template.scope === "section" ? template.sectionId : undefined).filter(
    (f) => !isEmptyValue(f, current[f.id]) && JSON.stringify(current[f.id]) !== JSON.stringify(template.values?.[f.id])
  ).length;

// Drop template values for fields that no longer exist in the schema.
export const templateFieldCount = (schema, template) => {
  const ids = new Set(scopeFields(schema, template.scope === "section" ? template.sectionId : undefined).map((f) => f.id));
  return Object.keys(template.values || {}).filter((id) => ids.has(id)).length;
};
