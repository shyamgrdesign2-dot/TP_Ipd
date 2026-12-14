/**
 * Soft-fail network load for NHCX clinical questionnaire prefill.
 * Case Manager / OPD is the clinical source (the IPD assessments API is not called).
 *
 * IPD /patients lookup is intentionally capped (few calls + in-flight cache)
 * so resume does not fan out search × id × discharged combinations.
 */

import ApiCaseManager from "../../../../api/services/ApiCaseManager";
import IpdService from "../../../../api/services/IpdService";
import { buildClinicalPrefill } from "./nhcxClinicalPrefill";
import { NHCX_IPD_DOCTOR_IDS } from "./nhcxHelpers";

function asList(value) {
  return Array.isArray(value) ? value : [];
}

function uniqIds(...values) {
  const out = [];
  values.forEach((value) => {
    const id = String(value || "").trim();
    if (id && !out.includes(id)) out.push(id);
  });
  return out;
}

function rowPatientKeys(row) {
  const details = row?.details || {};
  return [
    row?.patientId,
    row?.patient_unique_id,
    row?.patientUniqueId,
    row?.uhid,
    row?.mrno,
    row?.mrNo,
    row?.patientData?.patientId,
    row?.patientData?.patient_unique_id,
    details?.id,
    details?.patient_unique_id,
    details?.patientUniqueId,
    details?.patientRefId,
    details?.pm_pid,
    details?.uhid,
    details?.contact,
    row?.contactNumber,
  ]
    .map((v) => String(v || "").trim().toLowerCase())
    .filter(Boolean);
}

function patientKeysMatch(row, patientIds) {
  const wanted = (Array.isArray(patientIds) ? patientIds : [patientIds])
    .map((v) => String(v || "").trim().toLowerCase())
    .filter(Boolean);
  if (!wanted.length) return false;
  return rowPatientKeys(row).some((key) => wanted.includes(key));
}

function patientsFromResponse(res) {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.patients)) return res.patients;
  if (Array.isArray(res?.data?.patients)) return res.data.patients;
  if (Array.isArray(res?.data?.data?.patients)) return res.data.data.patients;
  if (Array.isArray(res?.data)) return res.data;
  return [];
}

function rowMatchesSearch(row, needle) {
  const q = String(needle || "").trim().toLowerCase();
  if (!q) return false;
  const name = String(row?.details?.name || row?.patientName || "").toLowerCase();
  const contact = String(row?.details?.contact || row?.contactNumber || "");
  return (name && name.includes(q)) || (contact && contact.includes(q));
}

function listParams({ patientId = "", search = "", isDischarged = false } = {}) {
  return {
    page: 1,
    limit: 100,
    search: search || "",
    ward: "",
    patientId: patientId || "",
    startDate: "",
    endDate: "",
    doctorIdsFilter: NHCX_IPD_DOCTOR_IDS,
    sort: "admittedOn:desc",
    sentForApproval: false,
    isIntimateDischarged: false,
    isDischarged,
  };
}

async function fetchPatientsOnce(params) {
  try {
    return patientsFromResponse(await IpdService.getPatients(params));
  } catch {
    return [];
  }
}

function pickFromList(list, candidates, search) {
  if (candidates.length) {
    const byId = asList(list).find((row) => patientKeysMatch(row, candidates));
    if (byId) return byId;
  }
  if (search) {
    return asList(list).find((row) => rowMatchesSearch(row, search)) || null;
  }
  return null;
}

function primarySearchHint(hints = {}) {
  const mobile = String(hints.mobile || "").trim();
  if (mobile.length >= 8) return mobile;
  const nameToken = String(hints.name || "")
    .replace(/^(miss|mrs|mr|ms)\.?\s+/i, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)[0] || "";
  if (nameToken.length >= 3) return nameToken;
  const search = String(hints.search || "").trim();
  return search.length >= 3 ? search : "";
}

/** In-flight + resolved cache so admission-date + clinical prefill share one lookup. */
const ipdRowCache = new Map();

function cacheKey(candidates, search) {
  return `${candidates.join("|")}::${search || ""}`;
}

/**
 * Find IPD row with at most ~3 /patients calls:
 * 1) admitted + patientId
 * 2) admitted + search (mobile or name token) if still missing
 * 3) discharged + best filter if still missing
 */
export async function findIpdAdmissionRow(patientIds = [], hints = {}) {
  const candidates = uniqIds(...asList(patientIds));
  const search = primarySearchHint(hints);
  if (!candidates.length && !search) return null;

  const key = cacheKey(candidates, search);
  if (ipdRowCache.has(key)) return ipdRowCache.get(key);

  const pending = (async () => {
    const primaryId = candidates[0] || "";

    if (primaryId) {
      const hit = pickFromList(
        await fetchPatientsOnce(listParams({ patientId: primaryId, isDischarged: false })),
        candidates,
        "",
      );
      if (hit) return hit;
    }

    if (search) {
      const hit = pickFromList(
        await fetchPatientsOnce(listParams({ search, isDischarged: false })),
        candidates,
        search,
      );
      if (hit) return hit;
    }

    const dischargedFilter = primaryId
      ? { patientId: primaryId, isDischarged: true }
      : { search, isDischarged: true };
    if (dischargedFilter.patientId || dischargedFilter.search) {
      const hit = pickFromList(
        await fetchPatientsOnce(listParams(dischargedFilter)),
        candidates,
        search,
      );
      if (hit) return hit;
    }

    return null;
  })();

  ipdRowCache.set(key, pending);
  try {
    const row = await pending;
    ipdRowCache.set(key, Promise.resolve(row));
    return row;
  } catch (err) {
    ipdRowCache.delete(key);
    throw err;
  }
}

/** Test helper — clear shared IPD row cache. */
export function clearIpdAdmissionRowCache() {
  ipdRowCache.clear();
}

async function loadCaseManager(candidates) {
  const id = candidates[0];
  if (!id) return null;
  try {
    const cm = await ApiCaseManager.viewCaseManager({
      patient_unique_id: id,
      tcm_id: 0,
    });
    const body = cm?.status && cm?.data ? cm.data : cm;
    return body && typeof body === "object" ? body : null;
  } catch {
    return null;
  }
}

/** Soft-fail fetch. Case Manager clinical data plus the IPD admission row. */
export async function fetchClinicalPrefill({
  patientUniqueId,
  patientId,
  patientIds,
  search,
  mobile,
  name,
} = {}) {
  const candidates = uniqIds(patientUniqueId, patientId, ...asList(patientIds));
  if (!candidates.length && !search && !mobile && !name) return null;

  let admissionRow = null;
  try {
    admissionRow = await findIpdAdmissionRow(candidates, { search, mobile, name });
  } catch {
    admissionRow = null;
  }

  let caseManager = null;
  let medicalHistory = [];
  try {
    caseManager = await loadCaseManager(candidates);
    medicalHistory = asList(caseManager?.medical_history);
  } catch {
    caseManager = null;
    medicalHistory = [];
  }

  return buildClinicalPrefill({
    medicalHistory,
    caseManager,
    admissionRow,
  });
}
