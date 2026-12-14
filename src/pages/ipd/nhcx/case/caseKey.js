/**
 * @file caseKey.js
 * @description ONE resolver for the cashless case key. Every surface must derive the key
 *   the same way or writes land under a key the readers never look at — a case written by
 *   the drawer becomes invisible to the policy table and the ward list, which then show
 *   "Yet to start" forever.
 *
 *   Order: the episode id when we have one (the contract's `unique_id`, and the only key
 *   that separates two admissions for the same patient), then the platform patient id,
 *   then the UHID.
 * @module Features/NHCX/case
 * @copyright 2024-2026 GENEXA CARETECH INNOVATIONS
 */

/**
 * A case belongs to an ADMISSION, not to a patient: the same person can be admitted twice
 * and each stay has its own sanction, spend and claim. So the key is scoped by admission
 * whenever we know which one we are in, and falls back to the patient otherwise.
 *
 * @param {{episodeId?:string|number, admissionNo?:string, patientId?:string|number,
 *   uhid?:string}} src
 */
export function resolveCaseKey(src = {}) {
  const patient = [src.patientId, src.uhid].find(
    (v) => v != null && String(v).trim() !== "",
  );
  // The wrapper's episode id is the truest scope once /admission has answered.
  if (src.episodeId != null && String(src.episodeId).trim() !== "") {
    return `epi:${String(src.episodeId)}`;
  }
  // Before that, the hospital's own admission number separates concurrent stays.
  if (src.admissionNo != null && String(src.admissionNo).trim() !== "" && patient != null) {
    return `adm:${String(patient)}:${String(src.admissionNo)}`;
  }
  return patient == null ? "" : String(patient);
}

/**
 * Read a case for a patient however it was keyed. A case written before the key was
 * unified (or written by a surface that only knows the UHID) must still be found.
 * @param {Record<string, object>} byPatient
 * @param {{episodeId?:string|number, patientId?:string|number, uhid?:string}} src
 */
function caseCandidates(src = {}) {
  const patient = [src.patientId, src.uhid].find((v) => v != null && String(v).trim() !== "");
  return [
    src.episodeId != null && String(src.episodeId).trim() !== "" ? `epi:${src.episodeId}` : null,
    src.admissionNo && patient != null ? `adm:${patient}:${src.admissionNo}` : null,
    // Plain patient keys — what earlier builds wrote, still readable.
    src.patientId,
    src.uhid,
  ]
    .filter((v) => v != null && String(v).trim() !== "")
    .map(String);
}

/**
 * Same lookup as findCase, plus the storage key so a case can be rebound
 * from `adm:` / a plain patient id onto `epi:` once /admission returns.
 * @returns {{ key: string, kase: object } | null}
 */
export function locateCase(byPatient = {}, src = {}) {
  for (const k of caseCandidates(src)) {
    if (byPatient[k]) return { key: k, kase: byPatient[k] };
  }
  const uhid = src.uhid ? String(src.uhid) : "";
  if (uhid) {
    const hit = Object.entries(byPatient).find(([, c]) => c && String(c.uhid || "") === uhid);
    if (hit) return { key: hit[0], kase: hit[1] };
  }
  return null;
}

export function findCase(byPatient = {}, src = {}) {
  return locateCase(byPatient, src)?.kase || null;
}
