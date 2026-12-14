/**
 * dischargeEditorHelpers: pure functions of the Discharge Summary editor sections, shared by the
 * legacy views (components/*.jsx) and the v2 view (v2/discharge/editor/**).
 * Moved VERBATIM from components/PatientInformation.jsx lines 38-56 (git HEAD 69d3d75dc):
 * the "Date of Discharge" display format and the date normaliser of renderSection.
 * Do not edit behaviour here.
 */
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";

dayjs.extend(customParseFormat);

export const dateDisplayFormat = "D MMM YYYY";

export const normalizeDate = (value) => {
  if (!value) return "";
  const formats = [
    "D MMM YYYY",
    "Do MMM YYYY",
    "Do MMMM YYYY",
    "D MMMM YYYY",
    "YYYY-MM-DD",
    "D-M-YYYY",
    "DD-MM-YYYY",
    "D/M/YYYY",
    "DD/MM/YYYY",
  ];
  const parsed = dayjs(value, formats, true);
  if (parsed.isValid()) return parsed.format(dateDisplayFormat);
  const fallback = dayjs(value);
  return fallback.isValid() ? fallback.format(dateDisplayFormat) : "";
};
