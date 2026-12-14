/**
 * crossReferralDisplay: display-only formatting for the v2 Cross Referral preview. Nothing here
 * feeds a payload, a filter or a handler (SPEC.md 8).
 *   - referral / informed dates are stored as "D MMM YYYY" (ReferralInformation.jsx
 *     dateDisplayFormat); shown as dd-MMM-yyyy (kit formatDate) when they parse, else as stored;
 *   - informed time is stored as "h:mm A" (ReferralInformation.jsx timeFormat); shown 12-hour;
 *   - the stepper key "YYYY-MM-DD" becomes the day title "04 Dec'26" (kit formatDateShort);
 *   - custom module content goes through the legacy IpdCustomModule ensureSlateValue rule
 *     (components/IpdCustomModule.jsx:19-35) before the emptiness check.
 */
import moment from "moment";
import { cleanCopy, formatDate, formatDateShort } from "../../kit";

const DATE_FORMATS = ["D MMM YYYY", "DD MMM YYYY", "D MMMM YYYY", "DD-MM-YYYY", "DD/MM/YYYY", "YYYY-MM-DD"];
const TIME_FORMATS = ["h:mm A", "hh:mm A", "h:mm a", "HH:mm", "HH:mm:ss"];

/** "4 Dec 2026" -> "04-Dec-2026"; unknown shapes are shown as stored (em dashes cleaned). */
export function displayDate(value) {
  if (value == null || value === "") return "";
  const parsed = moment(String(value), DATE_FORMATS, true);
  return parsed.isValid() ? formatDate(parsed.toDate()) : cleanCopy(String(value));
}

/** "2:05 PM" / "14:05" -> "2:05 PM"; unknown shapes are shown as stored. */
export function displayTime(value) {
  if (value == null || value === "") return "";
  const parsed = moment(String(value), TIME_FORMATS, true);
  return parsed.isValid() ? parsed.format("h:mm A") : cleanCopy(String(value));
}

/** Stepper day key ("YYYY-MM-DD" or "Unknown") -> day title. */
export function dayTitle(key) {
  const parsed = moment(String(key || ""), "YYYY-MM-DD", true);
  return parsed.isValid() ? formatDateShort(parsed.toDate()) : "Unknown";
}

const DEFAULT_SLATE_VALUE = [
  {
    type: "paragraph",
    children: [{ text: "" }],
  },
];

/** IpdCustomModule ensureSlateValue, copied verbatim (display rule of a read-only module). */
export function ensureSlateValue(value) {
  if (Array.isArray(value) && value.every((node) => node?.children)) {
    return value;
  }

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed) && parsed.every((node) => node?.children)) {
        return parsed;
      }
    } catch (error) {
      return DEFAULT_SLATE_VALUE;
    }
  }

  return DEFAULT_SLATE_VALUE;
}

/** IpdCustomModule title fallback chain (moduleTitle). */
export const customModuleTitle = (module) =>
  module?.moduleName || module?.title || module?.module_name || module?.name || "Custom Module";
