/**
 * Display rules of the v2 Progress Notes preview. Display only: nothing here feeds a payload,
 * a print or a download (those stay in useProgressNotesViewController).
 *
 * Each rule mirrors what the legacy screen showed:
 *   - periodOf: the period label of a typed card header (tabRx/components/PeriodTitle.jsx and the
 *     shared ReusableProgressCard header: Morning 04:00-11:59, Afternoon 12:00-16:59,
 *     Evening 17:00-20:59, Night otherwise).
 *   - vitalFacts: the vitals line of ReusableProgressCard (formatVitals: labels BP, HR, Pulse,
 *     Temp, SpO2, RR, Weight, Height, RBS and their units; empty, "" and "--" are skipped).
 *   - readableExamination: PNExaminationSection's read-only list (enabled items that have a
 *     title, a non-zero value or notes) and useCheckExaminationData (hidden when nothing to show).
 *   - customSections: groupIpdCustomModulesById, without empty rich text (progressNotesView.jsx).
 *   - richValue / isEmptyRich: ReusableProgressCard safeParseSlate + its empty check.
 *   - groupDateOf: the day of a timeline group key ("YYYY-MM-DD"), parsed as a local date.
 */
import { groupIpdCustomModulesById, isEmptyRichText } from "../../../../../utils/utils";

const PERIODS = [
  [4 * 60, 11 * 60 + 59, "Morning"],
  [12 * 60, 16 * 60 + 59, "Afternoon"],
  [17 * 60, 20 * 60 + 59, "Evening"],
];

const asDate = (value) => {
  if (value == null || value === "") return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** "Morning" | "Afternoon" | "Evening" | "Night" from an explicit period or a time. */
export function periodOf(period, at) {
  const raw = String(period || "").trim();
  if (raw) return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
  const d = asDate(at);
  if (!d) return "";
  const minutes = d.getHours() * 60 + d.getMinutes();
  const hit = PERIODS.find(([from, to]) => minutes >= from && minutes <= to);
  return hit ? hit[2] : "Night";
}

const VITAL_LABELS = {
  bloodPressure: "BP",
  heartRate: "HR",
  pulse: "Pulse",
  temperature: "Temp",
  spo2: "SpO2",
  respiratoryRate: "RR",
  weight: "Weight",
  height: "Height",
  generalRbs: "RBS",
};

const VITAL_UNITS = {
  bloodPressure: " mmHg",
  heartRate: " bpm",
  pulse: " bpm",
  temperature: "°F",
  spo2: "%",
  respiratoryRate: " /min",
  weight: " kg",
  height: " cm",
  generalRbs: " mg/dL",
};

/**
 * Vitals as [{ id, label, value }] (value includes the unit exactly as legacy printed it), or
 * a plain string when the stored vitals are not an object, or [] when nothing was recorded.
 */
export function vitalFacts(vitals) {
  if (typeof vitals === "object" && vitals !== null) {
    return Object.entries(vitals)
      .filter(([, value]) => value && value !== "" && value !== "--")
      .map(([key, value]) => ({
        id: key,
        label: VITAL_LABELS[key] || key,
        value: `${value}${VITAL_UNITS[key] || ""}`,
      }));
  }
  const text = vitals == null ? "" : String(vitals);
  return text && text !== "--" ? text : [];
}

/** useCheckExaminationData: true when any item has a title or notes. */
export function hasReadableExamination(examinationData) {
  return Boolean(
    examinationData &&
      typeof examinationData === "object" &&
      !Array.isArray(examinationData) &&
      Object.values(examinationData).some(
        (item) =>
          item &&
          typeof item === "object" &&
          ((item.title && `${item.title}`.trim() !== "") || !isEmptyRichText(item.notes))
      )
  );
}

/** PNExaminationSection read-only rows: [{ id, title, value, notes }]. */
export function readableExamination(examinationData, sectionData) {
  if (!hasReadableExamination(examinationData)) return [];
  return (sectionData?.children || [])
    .filter((item) => item.enabled)
    .map((item) => {
      const data = examinationData[item.id];
      if (
        !data?.title &&
        (data?.value === undefined || data?.value == null || data?.value === 0) &&
        isEmptyRichText(data?.notes)
      ) {
        return null;
      }
      return {
        id: item.id,
        title: item.title,
        value: data.title,
        notes: isEmptyRichText(data?.notes) ? null : data.notes,
      };
    })
    .filter(Boolean);
}

/**
 * ReusableProgressCard safeParseSlate: a JSON string holding Slate nodes becomes the nodes; any
 * other string stays text (RichTextView shows it as a paragraph); null stays null.
 */
export function richValue(data) {
  if (typeof data === "string") {
    try {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) return parsed;
    } catch (_) {
      /* plain text */
    }
    return data;
  }
  return Array.isArray(data) ? data : null;
}

/** True when a rich text section has nothing to show (legacy printed "--"). */
export function isEmptyRich(data) {
  const value = richValue(data);
  if (typeof value === "string") return value.trim() === "";
  return isEmptyRichText(value);
}

/** Custom modules with content, in the legacy order: [{ key, title, data }]. */
export function customSections(customModules) {
  return (groupIpdCustomModulesById(customModules || undefined) || [])
    .filter((module) => !isEmptyRichText(module.content))
    .map((mod) => ({ key: mod.moduleId, title: mod.moduleName, data: mod.content }));
}

/** A timeline group key ("YYYY-MM-DD") as a local Date, or null ("Unknown" groups). */
export function groupDateOf(groupKey) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(groupKey || ""));
  if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return asDate(groupKey);
}
