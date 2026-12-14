import {
  calendarPartForKey,
  formatCalendarDate,
  imageSrcOf,
  isUnitKey,
  labelFor as schemaLabelFor,
  sectionTitleFor,
  unitFor,
  withUnit,
} from "../utils/digitizedDisplay";

/**
 * digitizedContentHelpers: the pure value rules of the digitized (Digital tab) renderer: which
 * keys are hidden, labels, empty detection, Slate / option-coded / checklist values, units,
 * list item naming, section titles and the form-level wrapper unwrap. Shared by the legacy view
 * (DigitizedContent.jsx) and the v2 view (v2/handwritten/DigitizedContentV2.jsx).
 * Moved VERBATIM from DigitizedContent.jsx lines 17-119, 125-146, 180-206 and 306-323
 * (git HEAD 69d3d75dc); only `export` was added. Do not edit behaviour here.
 */

export const SKIP_KEYS = new Set([
  "_id",
  "id",
  "grounding",
  "groundingData",
  "structuralMedicationData",
  "tmmhst_id",
  "confidence",
  "createdAt",
  "updatedAt",
  "__reviewed",
  "__values",
]);

export const LABEL_OVERRIDES = {
  cvs: "CVS",
  cns: "CNS",
  bp: "BP",
  spo2: "SpO2",
  rbs: "RBS",
  hpi: "HPI",
  investigation_name: "Investigation",
};

export const NAME_KEYS = [
  "name",
  "title",
  "lineItem",
  "refinedName",
  "medicineName",
  "drugName",
  "investigation_name",
  "testName",
  "complaint",
  "diagnosis",
  "label",
];

export const humanize = (key = "") => schemaLabelFor(key, null, LABEL_OVERRIDES);

export const isPrimitive = (v) =>
  v === null || ["string", "number", "boolean"].includes(typeof v);

// Slate rich text ([{ type, children: [{ text }] }]) -> plain lines.
export const slateToText = (value) => {
  if (!Array.isArray(value)) return null;
  const looksLikeSlate = value.every(
    (node) => node && typeof node === "object" && Array.isArray(node.children)
  );
  if (!looksLikeSlate) return null;
  const walk = (node) =>
    typeof node?.text === "string"
      ? node.text
      : (node?.children || []).map(walk).join("");
  const text = value.map(walk).join("\n").trim();
  return text;
};

// Option-coded fields ({ title, value, notes }, e.g. examination "Pallor") carry a
// numeric option code; the readable label is `title`, and value 0 means unset.
export const isOptionCoded = (v) =>
  v && typeof v === "object" && !Array.isArray(v) && "title" in v && "value" in v;

export const optionCodedText = (v) => {
  const notes = slateToText(v.notes) || (typeof v.notes === "string" ? v.notes.trim() : "");
  return [v.title, notes].filter(Boolean).join(". ");
};

// Checklist items (e.g. medical-history tags { name: "DM", enable: "N" }) that are
// switched off are not findings; hide them rather than listing "Enable: N".
export const TOGGLE_KEY = /^(enable|enabled|isenabled|selected|isselected|checked|ischecked)$/i;
export const isSwitchedOff = (v) => {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const key = Object.keys(v).find((k) => TOGGLE_KEY.test(k));
  if (!key) return false;
  return [false, 0, "N", "n", "No", "false", "0"].includes(v[key]);
};

export const isEmptyValue = (value) => {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim() === "";
  if (typeof value === "boolean") return false;
  if (typeof value === "number") return false;
  const slate = slateToText(value);
  if (slate !== null) return slate === "";
  if (isOptionCoded(value)) return optionCodedText(value) === "";
  if (isSwitchedOff(value)) return true;
  if (Array.isArray(value)) return value.every(isEmptyValue);
  if (typeof value === "object") {
    return Object.entries(value)
      .filter(([k]) => !SKIP_KEYS.has(k))
      .every(([, v]) => isEmptyValue(v));
  }
  return false;
};

export const formatPrimitive = (v, key) => {
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "string") return formatCalendarDate(v, calendarPartForKey(key));
  return String(v);
};

export const isDataImage = (value) => !!imageSrcOf(value);

export const visibleEntries = (obj) =>
  Object.entries(obj || {}).filter(
    ([k, v]) => !SKIP_KEYS.has(k) && !isUnitKey(k) && !isEmptyValue(v)
  );

export const FIELD_UNITS = {
  pulse: "/min",
  bloodPressure: "mmHg",
  temperature: "°F",
  spo2: "%",
  respiratoryRate: "/min",
  weight: " kg",
  height: " cm",
  generalRbs: " mg/dl",
};

export const formatField = (key, value, obj, meta) => {
  const text = formatPrimitive(value, key);
  return withUnit(text, unitFor(key, obj?.[`${key}__unit`], meta, FIELD_UNITS));
};

export const fieldLabel = (key, meta) => schemaLabelFor(key, meta, LABEL_OVERRIDES);

export const sectionTitle = (key, value, meta) => {
  if (String(key).toLowerCase() !== "root") return sectionTitleFor(key, meta);
  const keys = visibleEntries(value).map(([name]) => name.toLowerCase());
  if (keys.length && keys.every((name) => name === "date" || name === "time" || name === "period")) {
    return "Date & time";
  }
  return "Details";
};

export const describeItem = (item) => {
  if (isPrimitive(item)) return { name: formatPrimitive(item), rest: [] };
  const slate = slateToText(item);
  if (slate !== null) return { name: slate, rest: [] };
  const entries = visibleEntries(item);
  const nameKey = NAME_KEYS.find(
    (k) => item[k] !== undefined && isPrimitive(item[k]) && !isEmptyValue(item[k])
  );
  const rest = entries.filter(
    ([k, v]) => k !== nameKey && isPrimitive(v) && !TOGGLE_KEY.test(k)
  );
  return {
    name: nameKey ? formatPrimitive(item[nameKey]) : null,
    rest,
    nested: entries.filter(([k, v]) => k !== nameKey && !isPrimitive(v)),
  };
};


// Some schemas wrap everything in one form-level key (e.g. { consultationNotes: {...} }).
export const WRAPPER_KEYS = new Set([
  "consultationNotes",
  "consultantNotes",
  "progressNotes",
  "assessment",
  "assessments",
  "otNotes",
  "crossReferral",
]);

export const unwrap = (data) => {
  const entries = visibleEntries(data);
  if (entries.length === 1 && WRAPPER_KEYS.has(entries[0][0]) && typeof entries[0][1] === "object") {
    return entries[0][1];
  }
  return data;
};
