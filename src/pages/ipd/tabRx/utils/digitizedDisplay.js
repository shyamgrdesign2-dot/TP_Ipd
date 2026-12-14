/**
 * Display helpers for digitized Presco values.
 * Labels and units come from the published form when we have it.
 * Stored keys are never rewritten.
 */
import { normalizeSchema } from "../review/formSheet/schemaUtils";
import { loadPrescoFormJson } from "../services/writtenEntriesApi";

const IMAGE_PREFIX = [
  ["iVBOR", "image/png"],
  ["/9j/", "image/jpeg"],
  ["R0lGOD", "image/gif"],
  ["UklGR", "image/webp"],
];

const pad2 = (n) => String(n).padStart(2, "0");

const localClock = (date) => {
  let hours = date.getHours();
  const mins = pad2(date.getMinutes());
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${pad2(hours)}:${mins} ${ampm}`;
};

/**
 * A date key prints the calendar day. A time key prints the local clock.
 * A dateTime key keeps both. Other text is unchanged.
 */
export const calendarPartForKey = (key = "") => {
  const name = String(key);
  if (/datetime$/i.test(name)) return undefined;
  if (/date$/i.test(name)) return "date";
  if (/time$/i.test(name)) return "time";
  return undefined;
};

/** YYYY-MM-DD or an ISO datetime → DD/MM/YYYY, in local time when a clock is present. */
export const formatCalendarDate = (value, part) => {
  if (typeof value !== "string") return value;
  const text = value.trim();
  const match = text.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/
  );
  if (!match) return value;
  if (!match[4]) {
    if (part === "time") return value;
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return value;
  const date = `${pad2(parsed.getDate())}/${pad2(parsed.getMonth() + 1)}/${parsed.getFullYear()}`;
  const clock = localClock(parsed);
  if (part === "date") return date;
  if (part === "time") return clock;
  if (parsed.getHours() === 0 && parsed.getMinutes() === 0) return date;
  return `${date} ${clock}`;
};

export const humanizeKey = (key = "") =>
  String(key)
    .replace(/__/g, " ")
    .replace(/_/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (c) => c.toUpperCase());

export const isUnitKey = (key) => String(key).endsWith("__unit");

export const isImageSrc = (value) => {
  if (typeof value !== "string") return false;
  const text = value.trim();
  if (/^data:image\//i.test(text)) return true;
  if (text.length < 80) return false;
  return IMAGE_PREFIX.some(([prefix]) => text.startsWith(prefix));
};

/** data URL for a string or a diagram/signature object. */
export const imageSrcOf = (value) => {
  if (typeof value === "string" && isImageSrc(value)) {
    const text = value.trim();
    if (/^data:image\//i.test(text)) return text;
    const mime =
      IMAGE_PREFIX.find(([prefix]) => text.startsWith(prefix))?.[1] ||
      "image/png";
    return `data:${mime};base64,${text}`;
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const key of ["image", "drawing", "signature", "src", "dataUrl"]) {
      const src = imageSrcOf(value[key]);
      if (src) return src;
    }
  }
  return null;
};

const remember = (map, key, value) => {
  if (!key || value == null || value === "") return;
  map[key] = value;
  map[String(key).toLowerCase()] = value;
};

/** field id → label, field id → unit, section id/mapsTo → title. */
export const displayMetaFromSchema = (schema) => {
  const labels = {};
  const units = {};
  const sections = {};
  for (const section of schema?.sections || []) {
    remember(sections, section.mapsTo, section.title);
    remember(sections, section.id, section.title);
    for (const field of section.fields || []) {
      if (field.type === "info") continue;
      if (field.label && field.label !== "Untitled field") {
        remember(labels, field.id, field.label);
      }
      const unit =
        field.unit ||
        (Array.isArray(field.unitOptions) && field.unitOptions.length
          ? field.unitOptions[0]
          : "");
      if (unit) remember(units, field.id, unit);
    }
  }
  return { labels, units, sections };
};

export const labelFor = (key, meta, fallbacks = {}) => {
  const fromSchema =
    meta?.labels?.[key] || meta?.labels?.[String(key).toLowerCase()];
  if (fromSchema) return fromSchema;
  if (fallbacks[key]) return fallbacks[key];
  return humanizeKey(key);
};

export const sectionTitleFor = (key, meta) => {
  const fromSchema =
    meta?.sections?.[key] || meta?.sections?.[String(key).toLowerCase()];
  if (fromSchema) return fromSchema;
  return humanizeKey(key);
};

export const unitFor = (key, savedUnit, meta, fallbacks = {}) => {
  if (savedUnit != null && String(savedUnit).trim() !== "") {
    return String(savedUnit).trim();
  }
  const fromSchema =
    meta?.units?.[key] || meta?.units?.[String(key).toLowerCase()];
  if (fromSchema) return String(fromSchema);
  return fallbacks[key] ? String(fallbacks[key]).trim() : "";
};

export const withUnit = (text, unit) => {
  const value = text == null ? "" : String(text).trim();
  const suffix = unit == null ? "" : String(unit).trim();
  if (!value || !suffix) return value;
  if (value.toLowerCase().includes(suffix.toLowerCase())) return value;
  if (/^[/%°]/.test(suffix)) return `${value}${suffix}`;
  return `${value} ${suffix}`;
};

const metaCache = new Map();

/** Published form labels/units for a note. Cached per form + template. */
export const loadDisplayMeta = (formKey, templateId) => {
  const cacheKey = `${formKey || ""}:${templateId || ""}`;
  if (!metaCache.has(cacheKey)) {
    const pending = loadPrescoFormJson({ formKey, templateId })
      .then(({ formJson }) =>
        displayMetaFromSchema(
          formJson && Array.isArray(formJson.sections)
            ? normalizeSchema(formJson)
            : null
        )
      )
      .catch((error) => {
        metaCache.delete(cacheKey);
        throw error;
      });
    metaCache.set(cacheKey, pending);
  }
  return metaCache.get(cacheKey);
};
