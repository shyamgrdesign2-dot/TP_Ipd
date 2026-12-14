/**
 * @file nhcxHelpers.js
 * @description Non-component helpers shared by the embedded NHCX panels: money
 *   formatting, tolerant identifier extraction from host forms, and the
 *   retrospective pre-auth window math. Kept separate from nhcxUi.jsx so that file
 *   only exports components (react-refresh / fast-refresh friendly).
 * @module Features/NHCX/integration
 * @copyright 2024-2026 GENEXA CARETECH INNOVATIONS
 */

import dayjs from "dayjs";

/** Indian-rupee formatter that tolerates null/undefined/empty. */
export const INR = (n) => (n == null || n === "" ? "—" : "₹" + Number(n).toLocaleString("en-IN"));

/** UAT NHCX samples send ABHA as digits only (no hyphens). */
export const digitsAbha = (s) => String(s || "").replace(/\D/g, "");

/** Read the identifiers NHCX needs out of whatever the host form calls them. */
export function readNhcxIdentifiers(formData = {}) {
  const abha = formData.abhaNumber || formData.abha || formData.abhaId || formData.abhaAddress || "";
  const card = formData.schemeCardNumber || formData.schemeCardNo || formData.insuranceCardNo || formData.schemeCard || "";
  const mobile = formData.mobileNo || formData.mobile || formData.contactNumber || "";
  const name = formData.patientName || [formData.firstName, formData.lastName].filter(Boolean).join(" ") || "";
  const payerId = formData.nhcxPayerId || formData.primaryPayerId || formData.payerCode || formData.payerId || "";
  const uniqueId = formData.nhcxUniqueId || formData.unique_id || null;
  const patientUid = formData.patientId ? String(formData.patientId) : "";
  const packageCode = formData.nhcxPackageCode || "";
  return { abha, card, mobile, name, payerId, uniqueId, patientUid, packageCode };
}

/** Retrospective pre-auth window (hours) + formatting, shared by ER/admission. */
export const WINDOW_H = 24;
export function windowLeftMs(admittedAtMs, preAuthDone) {
  if (!admittedAtMs || preAuthDone) return null;
  return admittedAtMs + WINDOW_H * 3600 * 1000 - Date.now();
}
export function fmtWindow(ms) {
  if (ms == null) return "";
  if (ms <= 0) return "BREACHED";
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

export const DATE_TIME_FORMAT = "YYYY-MM-DD HH:mm";
export const HOUR_MINUTE = { format: "HH:mm" };

/** IST wire time with the seconds cleared. Date-time pickers stop at the minute. */
export function toIstWire(value) {
  if (!value) return undefined;
  if (typeof value.format === "function") {
    return `${value.format("YYYY-MM-DDTHH:mm")}:00.000+05:30`;
  }
  const raw = String(value);
  if (/[+-]\d{2}:\d{2}$/.test(raw) || raw.endsWith("Z")) {
    return raw.replace(/T(\d{2}:\d{2}):\d{2}(?:\.\d+)?/, "T$1:00.000");
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) return `${raw}:00.000+05:30`;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(raw)) {
    return `${raw.slice(0, 16)}:00.000+05:30`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  return raw;
}

export function claimDateError({ admissionAt, dischargeAt, surgeryAt, now } = {}) {
  const clock = now ? dayjs(now) : dayjs();
  const admission = admissionAt ? dayjs(admissionAt) : null;
  const discharge = dischargeAt ? dayjs(dischargeAt) : null;
  const surgery = surgeryAt ? dayjs(surgeryAt) : null;
  const valid = (value) => Boolean(value && value.isValid());
  if (valid(discharge) && discharge.isAfter(clock, "day")) return "Discharge date cannot be in the future";
  if (valid(surgery) && surgery.isAfter(clock, "day")) return "Surgery date cannot be in the future";
  if (valid(discharge) && valid(admission) && discharge.isBefore(admission, "day")) {
    return "Discharge date cannot be before admission";
  }
  // Surgery must sit on/between admission and discharge when both are known.
  if (valid(surgery) && valid(admission) && valid(discharge)) {
    if (surgery.isBefore(admission, "day") || surgery.isAfter(discharge, "day")) {
      return "Surgery date must be between admission and discharge";
    }
    return "";
  }
  if (valid(surgery) && valid(admission) && surgery.isBefore(admission, "day")) {
    return "Surgery date cannot be before admission";
  }
  if (valid(surgery) && valid(discharge) && surgery.isAfter(discharge, "day")) {
    return "Surgery date cannot be after discharge";
  }
  return "";
}

/** DatePicker: when both admission + discharge exist, only that inclusive window is enabled. */
export function surgeryDateDisabled(current, { admissionAt, dischargeAt } = {}) {
  if (!current) return false;
  const admission = admissionAt ? dayjs(admissionAt) : null;
  const discharge = dischargeAt ? dayjs(dischargeAt) : null;
  const hasAdmission = Boolean(admission?.isValid());
  const hasDischarge = Boolean(discharge?.isValid());
  if (hasAdmission && hasDischarge) {
    return current.isBefore(admission, "day") || current.isAfter(discharge, "day");
  }
  if (current.isAfter(dayjs(), "day")) return true;
  if (hasAdmission && current.isBefore(admission, "day")) return true;
  if (hasDischarge && current.isAfter(discharge, "day")) return true;
  return false;
}

/** Surgery / treatment / LAMA / DAMA date questions — bound to admission…discharge. */
export function isAdmissionDischargeBoundDateQuestion(item = {}) {
  const q = String(item?.question || item?.text || "")
    .replace(/\*/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  if (!q) return false;
  return (
    /surgery\s*\/\s*treatment/.test(q)
    || /surgery|treatment\s*start|treatment\s*date/.test(q)
    || /\blama\s*date\b/.test(q)
    || /\bdama\s*date\b/.test(q)
    || /leaving against medical advice.*date/.test(q)
  );
}

export function dischargeDateDisabled(current, { admissionAt } = {}) {
  if (!current) return false;
  if (current.isAfter(dayjs(), "day")) return true;
  if (admissionAt && dayjs(admissionAt).isValid() && current.isBefore(dayjs(admissionAt), "day")) return true;
  return false;
}

/** Service period for a claim that has more than one package. A single package is unchanged. */
export function claimServicePackages(packages, admissionAt, dischargeAt) {
  const rows = (Array.isArray(packages) ? packages : []).filter((row) => row?.package_code);
  if (rows.length < 2) return [];
  const start = toIstWire(admissionAt);
  const end = toIstWire(dischargeAt);
  if (!start || !end) return [];
  if (dayjs(dischargeAt).isBefore(dayjs(admissionAt))) return [];
  return rows.map((row) => ({
    package_code: row.package_code,
    serviced_start: start,
    serviced_end: end,
  }));
}

export function claimServicePeriodError(packages, admissionAt, dischargeAt) {
  const count = (Array.isArray(packages) ? packages : []).filter((row) => row?.package_code).length;
  if (count < 2) return "";
  if (claimServicePackages(packages, admissionAt, dischargeAt).length) return "";
  return "Enter admission and discharge dates for each package's service period";
}

export function packageClaimReasons(source = {}) {
  const rows = Array.isArray(source?.packages) ? source.packages : [];
  return rows.map((row) => {
    // A voided package (e.g. replaced by LM100) is not a payer decision. package_code can be null.
    if (String(row?.status || "").toLowerCase() === "cancelled") {
      return `${row.package_code || "Pre-authorized package (cancelled)"}: Replaced by LM100`;
    }
    const text = String(row?.reason || "").trim();
    if (!text) return "";
    return row.package_code ? `${row.package_code}: ${text}` : text;
  }).filter(Boolean);
}

/** NHCX admission date window: today − N days through today (no future). */
export const NHCX_ADMISSION_BACK_DAYS = 3;

export function nhcxAdmissionDateDisabled(current, { backDays = NHCX_ADMISSION_BACK_DAYS, allowOutsideWindow = false } = {}) {
  if (!current) return false;
  const today = dayjs().startOf("day");
  if (current.isAfter(today, "day")) return true;
  if (allowOutsideWindow) return false;
  const min = today.subtract(Number(backDays) || NHCX_ADMISSION_BACK_DAYS, "day");
  return current.isBefore(min, "day");
}

/**
 * Validate NHCX form admission date. Future dates are always rejected.
 * When allowOutsideWindow (IPD Admitted On), skip the today−N back-window.
 */
export function nhcxAdmissionDateError(value, { backDays = NHCX_ADMISSION_BACK_DAYS, allowOutsideWindow = false } = {}) {
  if (value == null || value === "") return "";
  const parsed = dayjs(value);
  if (!parsed.isValid()) return "Enter a valid admission date";
  if (parsed.isAfter(dayjs(), "day")) return "Admission date cannot be in the future";
  if (!allowOutsideWindow
    && parsed.isBefore(dayjs().subtract(Number(backDays) || NHCX_ADMISSION_BACK_DAYS, "day"), "day")) {
    return `Admission date must be within the last ${Number(backDays) || NHCX_ADMISSION_BACK_DAYS} days`;
  }
  return "";
}

export function questionLabelKey(text) {
  return String(text || "").replace(/\*/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}

export function collectAnswersByQuestion(questionnaires, bag) {
  const known = new Map();
  (questionnaires || []).forEach((q) => {
    const group = (bag || {})[q.id] || (bag || {})[String(q.id)] || {};
    (q.items || []).forEach((item) => {
      const value = group[item.link_id] ?? group[String(item.link_id)];
      if (value == null || value === "" || typeof value === "object") return;
      const key = questionLabelKey(item.question);
      if (key && !known.has(key)) known.set(key, value);
    });
  });
  return known;
}

export function fillEmptyQuestionnaireAnswers(questionnaires, bag, known) {
  const next = { ...(bag || {}) };
  let changed = false;
  (questionnaires || []).forEach((q) => {
    (q.items || []).forEach((item) => {
      const group = next[q.id] || {};
      const current = group[item.link_id] ?? group[String(item.link_id)];
      if (current != null && current !== "") return;
      const key = questionLabelKey(item.question);
      let value = known.get(key);
      if (value == null || value === "") return;
      if (/date/.test(key)) {
        const wired = toIstWire(value);
        if (wired) value = wired;
      }
      next[q.id] = { ...group, [item.link_id]: value };
      changed = true;
    });
  });
  return changed ? next : bag;
}

/** Keep a questionnaire date aligned with the field above until the questionnaire itself is edited. */
export function syncQuestionAnswer(questionnaires, bag, { pattern, value, previous }) {
  if (!value) return bag;
  const next = { ...(bag || {}) };
  let changed = false;
  (questionnaires || []).forEach((q) => {
    (q.items || []).forEach((item) => {
      if (!pattern.test(questionLabelKey(item.question))) return;
      const group = next[q.id] || {};
      const current = group[item.link_id];
      if (current && current !== previous) return;
      if (current === value) return;
      next[q.id] = { ...group, [item.link_id]: value };
      changed = true;
    });
  });
  return changed ? next : bag;
}

/** Static doctor filter for every NHCX call to the IPD /patients list (temporary, until it is made dynamic). */
export const NHCX_IPD_DOCTOR_IDS = "992,790,796,793,806,794,1016,797,918";
