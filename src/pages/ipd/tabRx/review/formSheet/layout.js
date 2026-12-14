// Layout helpers ported from Form Studio (tp-form-studio/apps/web/src/renderer/layout.js).

export const WIDTH_SPAN = {
  quarter: 3,
  third: 4,
  half: 6,
  two_thirds: 8,
  three_quarters: 9,
  full: 12,
};

const SECTION_ICONS = {
  patient_identity: "user",
  vitals: "heart",
  history: "clipboard-text",
  complaints: "note",
  examination: "stethoscope",
  diagnosis: "health",
  investigations: "microscope",
  medications: "capsule",
  procedure: "scissor",
  treatment_plan: "task-square",
  advice: "note-2",
  consent: "document-text",
  signature: "edit",
  billing: "receipt",
  administrative: "document",
  other: "document-text",
  // Portal / mapsTo starter aliases
  root: "document-text",
  chiefComplaint: "note",
  findings: "stethoscope",
  additionalRemarks: "note-2",
};

export const sectionIcon = (mapsTo) => SECTION_ICONS[mapsTo] || "document-text";

/** Turn "auto" into a concrete control using the catalog's fallback rules. */
export function resolveControl(field) {
  const { type, control = "auto", options = [] } = field;
  if (type === "select") {
    if (control !== "auto") return control;
    const isScale =
      options.length <= 11 && options.every((o) => /^\d+$/.test(o));
    const short = options.length <= 4 && options.join("").length <= 48;
    if (isScale || short) return "segmented";
    if (options.length <= 7) return "dropdown";
    return "search";
  }
  if (type === "multiselect") {
    if (control !== "auto") return control;
    return options.length <= 12 ? "checkboxes" : "search";
  }
  if (type === "textarea") return control === "large" ? "large" : "normal";
  return control;
}

function minSpanForChoices(field) {
  if (field.type !== "select" && field.type !== "multiselect") return 1;
  const control = resolveControl(field);
  if (!["segmented", "radio", "checkboxes"].includes(control)) return 1;
  const px = (field.options || []).reduce(
    (sum, o) => sum + o.length * 7 + (control === "segmented" ? 28 : 40),
    24
  );
  return Math.min(12, Math.ceil(px / 76));
}

/** Grid placement: span from width, and start a new line where the paper did. */
export function gridStyle(field) {
  const span = Math.max(WIDTH_SPAN[field.width] || 6, minSpanForChoices(field));
  return field.newRow
    ? { gridColumn: `1 / span ${span}` }
    : { gridColumn: `span ${span}` };
}

export const toOptions = (list = []) =>
  (list || []).map((o) => ({ value: o, label: o }));

export function parseDate(value) {
  if (!value) return undefined;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  const text = String(value).trim();
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2}))?/);
  if (iso) {
    return new Date(
      Number(iso[1]),
      Number(iso[2]) - 1,
      Number(iso[3]),
      Number(iso[4] || 0),
      Number(iso[5] || 0)
    );
  }
  const named = text.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (named) {
    const parsed = new Date(`${named[2]} ${named[1]}, ${named[3]}`);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  const slash = text.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (slash) {
    let day = Number(slash[1]);
    let month = Number(slash[2]);
    if (month > 12 && day <= 12) {
      const swap = day;
      day = month;
      month = swap;
    }
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return new Date(Number(slash[3]), month - 1, day);
    }
  }
  return undefined;
}

const pad = (n) => String(n).padStart(2, "0");
export const formatDate = (date) =>
  date
    ? `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
        date.getDate()
      )}`
    : "";
export const formatDateTime = (date) =>
  date
    ? `${formatDate(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`
    : "";
