/**
 * Claim-step IPD discharge gate (minimal).
 * Prefill + submit block only — draft stays open without a discharge date.
 */

import { isDischargedByDischargeInfo } from "../../inPatients/dischargeStatusUtils";

/** Pick a usable discharge datetime from an IPD patient row. */
export function pickIpdDischargeDate(patient = {}) {
  const raw =
    patient.dateOfDischarge
    || patient.dischargedAt
    || patient.patientData?.dateOfDischarge
    || patient.patientData?.dischargedAt
    || patient.dischargeDetails?.dateOfDischarge
    || patient.dischargeInfo?.dateOfDischarge
    || "";
  return raw ? String(raw) : "";
}

/** Real IPD Admitted On — not NHCX episode / pre-auth admissionDate. */
export function pickIpdAdmittedOn(patient = {}) {
  const raw =
    patient.admittedOn
    || patient.admitted_on
    || patient.patientData?.admittedOn
    || patient.details?.admittedOn
    || "";
  return raw ? String(raw) : "";
}

/** IPD Reason for Discharge (masters / dischargeDetails). Falls back to discharge type. */
export function pickIpdDischargeReason(patient = {}) {
  const raw =
    patient.dischargeReason
    || patient.reasonForDischarge
    || patient.reason_for_discharge
    || patient.dischargeDetails?.dischargeReason
    || patient.patientData?.dischargeReason
    || patient.dischargeInfo?.dischargeReason
    // Disposition aligns with IPD discharge type when reason is missing (Normal / LAMA / Death).
    || patient.dischargeType
    || patient.dischargeSummaryType
    || patient.dischargeDetails?.dischargeType
    || patient.dischargeDetails?.dischargeSummaryType
    || patient.patientData?.dischargeType
    || "";
  return raw ? String(raw).trim() : "";
}

/**
 * Map IPD Reason for Discharge → Claim Disposition select value.
 * Prefer exact match on claimRules.discharge_types; else label heuristics.
 * Returns "" when unknown. Caller must not overwrite a saved disposition.
 */
export function mapIpdDischargeReasonToDisposition(reason, {
  dischargeTypes = [],
  unspecified = false,
} = {}) {
  const text = String(reason || "").trim();
  if (!text) return "";
  const lower = text.toLowerCase();

  const types = Array.isArray(dischargeTypes) ? dischargeTypes : [];
  const exact = types.find((row) => {
    const label = String(row?.label || row?.display || "").trim().toLowerCase();
    const code = String(row?.code || "").trim().toLowerCase();
    return (label && label === lower) || (code && code === lower);
  });
  const fuzzy = exact || types.find((row) => {
    const label = String(row?.label || row?.display || "").trim().toLowerCase();
    return Boolean(label) && (lower.includes(label) || label.includes(lower));
  });

  const codeOf = (row) => String(row?.code || "").trim().toUpperCase();
  const toSelectValue = (code, label = "") => {
    if (unspecified) {
      if (code === "LAMA" || code === "DAMA" || code === "DTM" || code === "DTH") return code;
      if (/death/i.test(label)) return "DTM";
      if (/leaving against|\blama\b/i.test(label)) return "LAMA";
      if (/discharge against|\bdama\b/i.test(label)) return "DAMA";
      if (/normal discharge|home/i.test(label)) return "DTH";
      return code || "";
    }
    if (code === "LAMA") return "LAMA";
    if (code === "DAMA") return "DAMA";
    if (code === "DTM" || code === "DEATH") return "death";
    if (code === "DTH" || code === "HOME") return "home";
    if (/death/i.test(label)) return "death";
    if (/discharge against|\bdama\b/i.test(label)) return "DAMA";
    if (/leaving against|\blama\b|against medical advice/i.test(label)) return "LAMA";
    if (/normal discharge|\bnormal\b|\brecovered\b|home|daycare/i.test(label)) return "home";
    return "";
  };

  if (fuzzy) {
    const mapped = toSelectValue(codeOf(fuzzy), fuzzy.label || fuzzy.display || text);
    if (mapped) return mapped;
  }

  // Prefer DAMA before the broader "against medical advice" / LAMA match.
  if (/\bdischarge against\b|\bdama\b/i.test(text)) return unspecified ? "DAMA" : "DAMA";
  if (/\bleaving against\b|\blama\b|\bagainst medical advice\b|\b\ama\b/i.test(text)) {
    return unspecified ? "LAMA" : "LAMA";
  }
  if (/\bdeath\b|\bexpired\b|\bmortality\b/i.test(text)) return unspecified ? "DTM" : "death";
  // IPD masters often store "Normal" / "Regular" / "Recovered" rather than "Normal discharge".
  if (/\bnormal discharge\b|\bdischarge to home\b|\brecovered\b|\bcured\b|\bdth\b|\bnormal\b|\bregular\b|\bhome\b|\bdaycare\b/i.test(text)) {
    return unspecified ? "DTH" : "home";
  }
  return "";
}

function rowPatientIdKeys(row) {
  return [
    row?.patientId,
    row?.patient_unique_id,
    row?.patientUniqueId,
    row?.uhid,
    row?.mrno,
    row?.patientData?.patientId,
    row?.patientData?.patient_unique_id,
    row?.details?.id,
  ]
    .map((v) => String(v || "").trim().toLowerCase())
    .filter(Boolean);
}

function matchIpdPatientRow(patients = [], patientId = "") {
  const wanted = String(patientId || "").trim().toLowerCase();
  const list = Array.isArray(patients) ? patients : [];
  if (!wanted) return list[0] || null;
  return list.find((row) => rowPatientIdKeys(row).includes(wanted)) || null;
}

/** Normalize GET /patients (isDischarged=true) into a claim-step discharge view. */
export function resolveIpdDischargeFromList(patients = [], patientId = "") {
  const list = Array.isArray(patients) ? patients : [];
  const discharged = list.filter((row) => isDischargedByDischargeInfo(row));
  // Prefer a discharged row; fall back to any matching row so reason/type still resolve.
  const match = matchIpdPatientRow(discharged, patientId)
    || matchIpdPatientRow(list, patientId)
    || (!String(patientId || "").trim()
      ? discharged[0] || list[0] || null
      : null);

  if (!match) {
    return {
      known: true,
      isDischarged: false,
      dateOfDischarge: "",
      admittedOn: "",
      dischargeReason: "",
    };
  }
  const dischargedMatch = isDischargedByDischargeInfo(match);
  return {
    known: true,
    isDischarged: dischargedMatch,
    dateOfDischarge: dischargedMatch ? pickIpdDischargeDate(match) : "",
    // Full timestamp exactly as the list returns it (date and time).
    dischargedAt: dischargedMatch
      ? (String(match.dischargedAt || match.patientData?.dischargedAt || "") || pickIpdDischargeDate(match))
      : "",
    admittedOn: pickIpdAdmittedOn(match),
    dischargeReason: pickIpdDischargeReason(match),
  };
}

/**
 * Discharge as patientDetails reports it (live IPD value, set by the backend).
 * Null when the response has no is_discharged flag (old backend).
 */
export function dischargeFromProgress(progress = {}) {
  const body = progress?.data && typeof progress.data === "object" && progress.is_discharged === undefined
    ? progress.data
    : progress;
  if (body?.is_discharged === undefined || body?.is_discharged === null) return null;
  const isDischarged = Number(body.is_discharged) === 1 || body.is_discharged === true;
  const dischargedAt = isDischarged && body.dischargedAt ? String(body.dischargedAt) : "";
  return {
    known: true,
    isDischarged,
    dateOfDischarge: dischargedAt,
    dischargedAt,
    ...(body.ipd_dischargeType ? { ipdDischargeType: String(body.ipd_dischargeType) } : {}),
  };
}

/**
 * Admission date as patientDetails reports it. Only trusted when NHCX holds an
 * admission (is_admit 1); otherwise "".
 */
export function admissionDateFromProgress(progress = {}) {
  const body = progress?.data && typeof progress.data === "object" && progress.is_admit === undefined
    ? progress.data
    : progress;
  if (!(Number(body?.is_admit) === 1 || body?.is_admit === true)) return "";
  const raw = body.admissionDate
    || body.admission_date
    || body.admittedOn
    || body.admitted_on
    || body.admitted_at
    || "";
  return raw ? String(raw) : "";
}

/** Find admittedOn on an in-patient (not yet discharged) list row. */
export function resolveIpdAdmittedOnFromList(patients = [], patientId = "") {
  const match = matchIpdPatientRow(patients, patientId);
  return match ? pickIpdAdmittedOn(match) : "";
}

/**
 * Submit gate from IPD discharge lookup.
 * - skipGate (dummy/mock): never block
 * - known=false (lookup failed): soft-fail, do not block
 * - known && !isDischarged: block submit
 */
export function claimIpdDischargeGate({ known, isDischarged, skipGate } = {}) {
  if (skipGate) {
    return { blockSubmit: false, message: "" };
  }
  if (known !== true) {
    return { blockSubmit: false, message: "" };
  }
  if (isDischarged === true) {
    return { blockSubmit: false, message: "" };
  }
  return {
    blockSubmit: true,
    message: "Patient must be discharged before submitting the claim.",
  };
}
