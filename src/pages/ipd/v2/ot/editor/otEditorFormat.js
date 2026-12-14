/**
 * Display glue between the legacy OT Notes values and the kit date / time fields. Presentation
 * only: the stored values keep their legacy formats because every change goes back through the
 * shared controller handlers with the same dayjs object shape the legacy antd pickers produced.
 *
 *   surgeryDate        stored "D MMM YYYY" (e.g. "4 Dec 2026")   kit DateField works with a Date
 *   surgeryStart/End   stored "h:mm A"     (e.g. "2:05 PM")      kit TimeField works with "HH:mm"
 */
import dayjs from "dayjs";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** "4 Dec 2026" -> local Date at midnight; null when empty or not in the legacy format. */
export function parseSurgeryDate(text) {
  const match = /^(\d{1,2})\s+([A-Za-z]{3})[A-Za-z]*\s+(\d{4})$/.exec(String(text || "").trim());
  if (!match) return null;
  const month = MONTHS.indexOf(match[2].toLowerCase());
  if (month < 0) return null;
  const date = new Date(Number(match[3]), month, Number(match[1]));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "2:05 PM" -> "14:05"; null when empty or not in the legacy format. */
export function parseSurgeryTime(text) {
  const match = /^(\d{1,2}):(\d{2})\s*([AaPp][Mm])$/.exec(String(text || "").trim());
  if (!match) return null;
  let hours = Number(match[1]) % 12;
  if (match[3].toUpperCase() === "PM") hours += 12;
  return `${String(hours).padStart(2, "0")}:${match[2]}`;
}

/** Kit DateField Date -> the dayjs the legacy DatePicker handed to the handler (or null). */
export const dateToLegacyPick = (date) => (date ? dayjs(date) : null);

/** Kit TimeField "HH:mm" -> the dayjs the legacy TimePicker handed to the handler (or null). */
export function timeToLegacyPick(hhmm) {
  if (hhmm == null || hhmm === "") return null;
  const [h, m] = String(hhmm).split(":").map((part) => Number(part));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return dayjs().hour(h).minute(m).second(0).millisecond(0);
}

/**
 * Filled By date pick: the picked day placed on the current filledDate's clock time (the legacy
 * FilledByCard date picker kept the time of day), handed over as dayjs like the remote card did.
 */
export function pickedDayOnBase(date, base) {
  if (!date) return null;
  const source = dayjs(base);
  const picked = dayjs(date);
  if (!source.isValid()) return picked;
  return source.year(picked.year()).month(picked.month()).date(picked.date());
}

/** Filled By time pick: "HH:mm" placed on the current filledAtTime (date and seconds kept). */
export function pickedTimeOnBase(hhmm, base) {
  if (hhmm == null || hhmm === "") return null;
  const [h, m] = String(hhmm).split(":").map((part) => Number(part));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  const source = dayjs(base);
  return (source.isValid() ? source : dayjs()).hour(h).minute(m);
}
