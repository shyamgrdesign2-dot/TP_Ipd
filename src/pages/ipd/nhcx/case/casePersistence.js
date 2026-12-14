/**
 * @file casePersistence.js
 * @description Client-side persistence for the Cashless Case, so a half-finished
 *   journey survives a reload and can be resumed from ANY entry point (policy list,
 *   admission form, ward list) rather than only from the tab that started it.
 *
 *   Two things are stored:
 *     1. `byPatient` — the full case map, rehydrated into the slice's initialState.
 *     2. A small RESUME INDEX — one row per in-progress case (who, where they stopped,
 *        when) so a list screen can offer "continue where you left off" without
 *        loading every case.
 *
 *   This is deliberately localStorage: the backend spec
 *   (nhcx-docs/cashless-case-backend-spec.md) owns real persistence. When that lands,
 *   swap loadCases/saveCases for the GET/PUT and the rest stays.
 * @module Features/NHCX/case
 * @copyright 2024-2026 GENEXA CARETECH INNOVATIONS
 */
import { BEATS, BEAT_STATUS, currentBeatKey, completedCount, caseHeadline } from "./cashlessCaseModel";

const CASES_KEY = "nhcx_cases_v1";
const INDEX_KEY = "nhcx_resume_index_v1";

/** Cases are small, but never let a corrupt blob take the app down. */
export function loadCases() {
  try {
    const raw = window.localStorage.getItem(CASES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveCases(byPatient) {
  try {
    window.localStorage.setItem(CASES_KEY, JSON.stringify(byPatient || {}));
  } catch {
    /* quota / private mode — persistence is best-effort, never blocking */
  }
}

/** Is this case worth offering as "resume"? Started, but not finished. */
function isResumable(kase) {
  if (!kase) return false;
  const beats = kase.beats || {};
  const touched = Object.values(beats).some(
    (b) => b && b.status && b.status !== BEAT_STATUS.NOT_STARTED,
  );
  if (!touched) return false;
  const last = BEATS[BEATS.length - 1];
  const lastStatus = beats[last.key]?.status;
  return lastStatus !== BEAT_STATUS.DONE && lastStatus !== BEAT_STATUS.SKIPPED;
}

/**
 * Rebuild the resume index from the case map. One row per in-progress case:
 * who it is, which beat they stopped on, how far along, and when.
 * @returns {Array<{patientUniqueId:string,patientName:string,uhid:string,scheme:string,
 *   beatKey:string,beatLabel:string,done:number,total:number,headline:string,updatedAt:number}>}
 */
export function buildResumeIndex(byPatient) {
  const rows = [];
  Object.entries(byPatient || {}).forEach(([id, kase]) => {
    if (!isResumable(kase)) return;
    const beatKey = currentBeatKey(kase);
    const def = BEATS.find((b) => b.key === beatKey);
    let headline = "";
    try {
      headline = caseHeadline(kase)?.text || "";
    } catch {
      headline = "";
    }
    rows.push({
      patientUniqueId: id,
      patientName: kase.patientName || "",
      uhid: kase.uhid || "",
      scheme: kase.scheme || "",
      beatKey,
      beatLabel: def?.label || beatKey || "",
      done: completedCount(kase),
      total: BEATS.length,
      headline,
      updatedAt: kase.updatedAt || Date.now(),
    });
  });
  return rows.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export function saveResumeIndex(byPatient) {
  try {
    window.localStorage.setItem(INDEX_KEY, JSON.stringify(buildResumeIndex(byPatient)));
  } catch {
    /* best-effort */
  }
}

/** Read the index without touching the store — for list screens. */
export function loadResumeIndex() {
  try {
    const raw = window.localStorage.getItem(INDEX_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** One patient's resume row, or null. */
export function resumeRowFor(patientUniqueId) {
  const k = String(patientUniqueId ?? "");
  if (!k) return null;
  return loadResumeIndex().find((r) => String(r.patientUniqueId) === k) || null;
}

/** Drop a case once its record is genuinely finished (or abandoned). */
export function clearCase(patientUniqueId) {
  try {
    const all = loadCases();
    delete all[String(patientUniqueId ?? "")];
    saveCases(all);
    saveResumeIndex(all);
  } catch {
    /* best-effort */
  }
}

/**
 * Two tabs on the same desk are normal — the ward list in one, the drawer in another.
 * Without this, whichever tab writes last replaces the whole map and silently discards
 * the other's work. We merge on the `storage` event, keeping the newer case per key.
 *
 * @param {(byPatient: Record<string, object>) => void} onMerged
 * @returns {() => void} unsubscribe
 */
export function watchCasesAcrossTabs(onMerged) {
  if (typeof window === "undefined") return () => {};
  const handler = (e) => {
    if (e.key !== CASES_KEY || !e.newValue) return;
    try {
      const incoming = JSON.parse(e.newValue) || {};
      onMerged(incoming);
    } catch {
      /* ignore a corrupt write from another tab */
    }
  };
  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
}

/** Merge two case maps, preferring whichever copy of a case was updated later. */
export function mergeCases(mine = {}, theirs = {}) {
  const out = { ...mine };
  Object.entries(theirs).forEach(([k, theirCase]) => {
    const ours = out[k];
    if (!ours) {
      out[k] = theirCase;
      return;
    }
    const a = Date.parse(ours.updatedAt || 0) || 0;
    const b = Date.parse(theirCase?.updatedAt || 0) || 0;
    if (b > a) out[k] = theirCase;
  });
  return out;
}
