/**
 * Copy and formatting helpers for v2 (SPEC.md 8, copy rules). Display only: never use these to
 * build a save / print / export payload (payloads stay byte-identical to legacy).
 *
 *   EMPTY_VALUE              "-"
 *   isEmptyValue(v)          null, undefined, "", whitespace, [] and empty rich text are empty
 *   toDate(v)                Date | ISO string | epoch ms | moment / dayjs (toDate()) -> Date|null
 *   formatTime12(v)          "2:05 PM"
 *   formatDate(v)            "04-Dec-2026"
 *   formatDateShort(v)       "04 Dec'26"
 *   formatDateTime12(v)      "04-Dec-2026, 2:05 PM"
 *   formatPatient({name, gender, age})  "Asha Rao (F, 18Y)"; parts that are missing are skipped
 *   cleanCopy(text)          server text for display: em dashes become ", " (or "-" when bare)
 */

export const EMPTY_VALUE = "-";

const RICH_EMPTY = /^(<p>(<br\s*\/?>|\s|&nbsp;)*<\/p>|\s|&nbsp;)*$/i;

export function isEmptyValue(value) {
  if (value == null) return true;
  if (typeof value === "string") return value.trim() === "" || RICH_EMPTY.test(value);
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

export function toDate(value) {
  if (value == null || value === "") return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value?.toDate === "function") {
    const d = value.toDate();
    return d instanceof Date && !Number.isNaN(d.getTime()) ? d : null;
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n) => String(n).padStart(2, "0");

export function formatTime12(value) {
  const d = toDate(value);
  if (!d) return EMPTY_VALUE;
  const h = d.getHours();
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${pad(d.getMinutes())} ${h < 12 ? "AM" : "PM"}`;
}

export function formatDate(value) {
  const d = toDate(value);
  if (!d) return EMPTY_VALUE;
  return `${pad(d.getDate())}-${MONTHS[d.getMonth()]}-${d.getFullYear()}`;
}

export function formatDateShort(value) {
  const d = toDate(value);
  if (!d) return EMPTY_VALUE;
  return `${pad(d.getDate())} ${MONTHS[d.getMonth()]}'${String(d.getFullYear()).slice(-2)}`;
}

export function formatDateTime12(value) {
  const d = toDate(value);
  if (!d) return EMPTY_VALUE;
  return `${formatDate(d)}, ${formatTime12(d)}`;
}

const GENDER_SHORT = { male: "M", female: "F", other: "O", m: "M", f: "F", o: "O" };

export function formatPatient({ name, gender, age } = {}) {
  const g = gender ? GENDER_SHORT[String(gender).trim().toLowerCase()] || String(gender).trim().charAt(0).toUpperCase() : "";
  const a = age == null || age === "" ? "" : String(age).trim().replace(/\s*(years?|yrs?|y)$/i, "Y");
  const ageText = a && /^\d+$/.test(a) ? `${a}Y` : a;
  const parts = [g, ageText].filter(Boolean).join(", ");
  const label = String(name || "").trim();
  if (!label) return parts ? `(${parts})` : EMPTY_VALUE;
  return parts ? `${label} (${parts})` : label;
}

const EM_DASH = String.fromCharCode(0x2014);
const EM_DASH_SPACED = new RegExp(`\\s+${EM_DASH}\\s+`, "g");
const EM_DASH_ANY = new RegExp(EM_DASH, "g");

export function cleanCopy(text) {
  if (typeof text !== "string") return text;
  return text.replace(EM_DASH_SPACED, ", ").replace(EM_DASH_ANY, "-");
}
