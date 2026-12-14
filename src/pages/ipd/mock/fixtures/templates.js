/**
 * Presco (Write Form) template records for the stylus patient's written entries.
 * The interceptor APPENDS these to the real GET /api/v1/presco/templates list (never
 * prepends), so a real patient's new note still resolves the clinic's own template first.
 *
 * Assessment ships a hand-written form. The other forms get a formJson generated from the
 * stylus reviewedData, so the review sheet has a schema and the Digital view has labels.
 */
import { buildAssessment, buildAssessmentTemplate } from "./assessment";
import { buildProgressNotes } from "./progressNotes";
import { buildConsultantNotes } from "./consultantNotes";
import { buildOtNotes } from "./otNotes";
import { buildCrossReferrals } from "./crossReferral";
import { buildDischargeSummary } from "./dischargeSummary";

export const templateIdFor = (formKey) => `ipdmock-tpl-${formKey}`;

const TITLES = {
  progress: "Progress Notes (Demo)",
  consultantNotes: "Consultant Notes (Demo)",
  otNotes: "OT Notes (Demo)",
  crossReferral: "Cross Referral (Demo)",
  dischargeSummary: "Discharge Summary (Demo)",
};

const humanize = (key = "") =>
  String(key)
    .replace(/__/g, " ")
    .replace(/_/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (c) => c.toUpperCase());

const isPlainObject = (v) => v && typeof v === "object" && !Array.isArray(v);

/** Merge several reviewedData objects so the schema covers every key any entry uses. */
const unionValues = (list) => {
  const out = {};
  list.filter(isPlainObject).forEach((values) => {
    Object.entries(values).forEach(([key, value]) => {
      if (isPlainObject(value) && isPlainObject(out[key])) {
        out[key] = unionValues([out[key], value]);
      } else if (out[key] === undefined) {
        out[key] = value;
      }
    });
  });
  return out;
};

const fieldFor = (id, value) => {
  if (Array.isArray(value)) {
    const objects = value.filter(isPlainObject);
    if (!objects.length) return { id, label: humanize(id), type: "list" };
    const columns = Array.from(new Set(objects.flatMap((row) => Object.keys(row)))).map(
      (col) => ({ id: col, label: humanize(col), type: "text" })
    );
    return { id, label: humanize(id), type: "table", columns, rows: Math.max(3, objects.length) };
  }
  const text = isPlainObject(value) ? "" : String(value ?? "");
  return { id, label: humanize(id), type: text.length > 40 || isPlainObject(value) ? "textarea" : "text" };
};

/**
 * reviewedData -> formJson. Top-level primitives go to a "root" section, each object bucket
 * becomes a section (mapsTo = its key). Field ids are unique across the form (FormSheet keys
 * its flat values by field id), so a repeated key keeps its first section only.
 */
export const formJsonFromValues = (formKey, values) => {
  const used = new Set();
  const take = (id) => {
    if (used.has(id)) return false;
    used.add(id);
    return true;
  };
  const sections = [];
  const rootFields = Object.entries(values || {})
    .filter(([, v]) => !isPlainObject(v))
    .filter(([k]) => take(k))
    .map(([k, v]) => fieldFor(k, v));
  if (rootFields.length) {
    sections.push({ id: "root", title: "Details", mapsTo: "root", fields: rootFields });
  }
  Object.entries(values || {})
    .filter(([, v]) => isPlainObject(v))
    .forEach(([bucket, bucketValues]) => {
      const fields = Object.entries(bucketValues)
        .filter(([k]) => !k.endsWith("__unit"))
        .filter(([k]) => take(k))
        .map(([k, v]) => fieldFor(k, v));
      if (fields.length) {
        sections.push({ id: `sec_${bucket}`, title: humanize(bucket), mapsTo: bucket, fields });
      }
    });
  return { id: templateIdFor(formKey), title: TITLES[formKey] || humanize(formKey), sections };
};

const reviewedFromRows = (rows, bagKey) =>
  (rows || []).map((row) => (row?.[bagKey] || row || {}).reviewedData).filter(Boolean);

const valuesForAssessment = () => buildAssessment("stylus")?.assessment?.reviewedData || {};

const valuesFor = (formKey) => {
  switch (formKey) {
    case "progress":
      return unionValues(reviewedFromRows(buildProgressNotes("stylus"), "progressNotes"));
    case "consultantNotes":
      return unionValues(reviewedFromRows(buildConsultantNotes("stylus"), "consultationNotes"));
    case "otNotes":
      return unionValues(reviewedFromRows(buildOtNotes("stylus"), "otNotes"));
    case "crossReferral":
      return unionValues(reviewedFromRows(buildCrossReferrals("stylus"), "crossReferral"));
    case "dischargeSummary": {
      const doc = buildDischargeSummary("stylus");
      return unionValues([doc?.reviewedData, doc?.revisionDraft?.dischargedSummary?.reviewedData]);
    }
    default:
      return {};
  }
};

/** One template record per formKey (fresh each call), same shape as Presco's records. */
export const buildPrescoTemplate = (formKey) => {
  if (formKey === "assessment") return buildAssessmentTemplate();
  const id = templateIdFor(formKey);
  const title = TITLES[formKey] || humanize(formKey);
  return {
    id,
    _id: id,
    title,
    name: title,
    type: "ipd",
    formKey,
    status: "published",
    formJson: formJsonFromValues(formKey, valuesFor(formKey)),
  };
};

export const MOCK_TEMPLATE_FORM_KEYS = Object.freeze([
  "progress",
  "consultantNotes",
  "otNotes",
  "assessment",
  "crossReferral",
  "dischargeSummary",
]);

/** Templates to append for a list request (all forms when formKey is not given). */
export const buildPrescoTemplates = (formKey) =>
  (formKey ? [formKey] : MOCK_TEMPLATE_FORM_KEYS)
    .filter((key) => MOCK_TEMPLATE_FORM_KEYS.includes(key))
    .map(buildPrescoTemplate);

/**
 * Canned POST /presco/digitize values for a page written in mock mode: the first stylus
 * entry's digitized values for that form (progress when the form is unknown).
 */
export const sampleDigitizedValues = (formKey) => {
  const first = (rows, bagKey) => reviewedFromRows(rows, bagKey)[0] || {};
  switch (formKey) {
    case "consultantNotes":
      return first(buildConsultantNotes("stylus"), "consultationNotes");
    case "otNotes":
      return first(buildOtNotes("stylus"), "otNotes");
    case "crossReferral":
      return first(buildCrossReferrals("stylus"), "crossReferral");
    case "assessment":
      return valuesForAssessment();
    case "dischargeSummary":
      return buildDischargeSummary("stylus")?.reviewedData || {};
    default:
      return first(buildProgressNotes("stylus"), "progressNotes");
  }
};

/** formKey for a mock template id, or null. */
export const formKeyForTemplateId = (templateId) => {
  const match = String(templateId || "").match(/^ipdmock-tpl-(.+)$/);
  return match && MOCK_TEMPLATE_FORM_KEYS.includes(match[1]) ? match[1] : null;
};
