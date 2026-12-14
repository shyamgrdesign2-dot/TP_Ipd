/**
 * @file cashlessCaseSlice.js
 * @description Redux store for the per-patient NHCX Cashless Case (see
 *   cashlessCaseModel.js). Keyed by patient, like abhaStatus — so every surface
 *   that touches a beat (policy page, admission, OT, discharge, billing) shares
 *   ONE case and the journey view reflects the latest from all of them.
 *
 *   Persistence today is client-side + contract-driven mock; the intended backend
 *   is specced in nhcx-docs/cashless-case-backend-spec.md. When that lands, swap
 *   the mock advance for the real endpoints — the reducers/selectors stay.
 * @module Features/NHCX/case
 * @copyright 2024-2026 GENEXA CARETECH INNOVATIONS
 */
import { createSlice } from "@reduxjs/toolkit";
import { newCase, currentBeatKey, caseHeadline } from "./cashlessCaseModel";
import { loadCases, saveCases, saveResumeIndex, mergeCases, watchCasesAcrossTabs } from "./casePersistence";

const key = (id) => String(id ?? "");

const cashlessCaseSlice = createSlice({
  name: "cashlessCase",
  initialState: {
    /** Rehydrated from localStorage so a half-finished journey survives a reload and
     *  can be resumed from any entry point. @type {Record<string, import('./cashlessCaseModel').CaseShape>} */
    byPatient: loadCases(),
  },
  reducers: {
    /** Append a message to the case's INSURANCE discussion — the thread with the payer
     *  (queries, appeals, documents). Distinct from the internal team chat, and kept on
     *  the case so it persists and travels with it. */
    caseMessageAdded: (state, action) => {
      const { patientUniqueId, message } = action.payload || {};
      const k = key(patientUniqueId);
      if (!k || !message) return;
      if (!state.byPatient[k]) return;
      if (!Array.isArray(state.byPatient[k].discussion)) state.byPatient[k].discussion = [];
      state.byPatient[k].discussion.push(message);
      state.byPatient[k].updatedAt = message.at || state.byPatient[k].updatedAt || null;
    },
    /** Absorb the case map another tab just wrote, newest-per-case wins. */
    casesMergedFromStorage: (state, action) => {
      state.byPatient = mergeCases(state.byPatient, action.payload || {});
    },
    /** Store the EPISODE key returned by /admission. Every wrapper call keys off it, and
     *  it is what separates two admissions for the same patient. */
    caseEpisodeSet: (state, action) => {
      const { patientUniqueId, episodeId } = action.payload || {};
      const k = key(patientUniqueId);
      if (!k || !episodeId || !state.byPatient[k]) return;
      state.byPatient[k].episodeId = String(episodeId);
      state.byPatient[k].meta = { ...(state.byPatient[k].meta || {}), unique_id: String(episodeId) };
    },
    /** Move a case onto its episode key without dropping beats written under the admission key. */
    caseRebound: (state, action) => {
      const { fromKey, toKey } = action.payload || {};
      const from = key(fromKey);
      const to = key(toKey);
      if (!from || !to || from === to || !state.byPatient[from]) return;
      const incoming = state.byPatient[from];
      const existing = state.byPatient[to];
      if (!existing) {
        state.byPatient[to] = incoming;
      } else {
        const a = Date.parse(existing.updatedAt || 0) || 0;
        const b = Date.parse(incoming.updatedAt || 0) || 0;
        if (b >= a) state.byPatient[to] = incoming;
      }
      delete state.byPatient[from];
    },
    /** Merge NHCX id-bag fields (payer/product/correlationId/package) onto the case. */
    caseMetaPatched: (state, action) => {
      const { patientUniqueId, meta } = action.payload || {};
      const k = key(patientUniqueId);
      if (!k || !meta || typeof meta !== "object") return;
      if (!state.byPatient[k]) state.byPatient[k] = newCase({ patientUniqueId });
      state.byPatient[k].meta = { ...(state.byPatient[k].meta || {}), ...meta };
    },
    /** Mark the payer thread read up to now, so the unread badge clears. */
    caseDiscussionRead: (state, action) => {
      const { patientUniqueId, at } = action.payload || {};
      const k = key(patientUniqueId);
      if (!k || !state.byPatient[k]) return;
      state.byPatient[k].discussionReadAt = at || new Date().toISOString();
    },
    /** Create/replace a whole case for a patient (used by the mock seed + a future GET). */
    caseSeeded: (state, action) => {
      const { patientUniqueId, case: kase } = action.payload || {};
      if (!patientUniqueId) return;
      state.byPatient[key(patientUniqueId)] = kase;
    },
    /** Ensure a shell exists so a surface can start writing beats; refresh the
     *  patient identity (name/uhid/scheme) so a re-entered case isn't stale. */
    caseEnsured: (state, action) => {
      const p = action.payload || {};
      const k = key(p.patientUniqueId);
      if (!k) return;
      if (!state.byPatient[k]) {
        state.byPatient[k] = newCase(p);
      } else {
        const c = state.byPatient[k];
        if (p.patientName) c.patientName = p.patientName;
        if (p.uhid) c.uhid = p.uhid;
        if (p.scheme) c.scheme = p.scheme;
      }
    },
    /**
     * Patch one beat (status/outcome/label/meta) and stamp the case.
     *
     * The patch MERGES, with one deliberate exception: a top-level key whose value
     * is explicitly `null` CLEARS that field. Without it a beat could never be
     * un-decided — e.g. "Revise & resubmit" has to wipe the rejected `outcome` on
     * preauth_tracking, and a merge would keep it forever (the case would stay
     * headlined "Pre-auth rejected" and the operator stranded on Adjudication).
     * Use `undefined` (or simply omit the key) to leave a field untouched.
     * Nested objects (e.g. `meta`) are replaced wholesale, as before — pass
     * `meta: null` to drop the meta entirely.
     */
    caseBeatUpdated: (state, action) => {
      const { patientUniqueId, beatKey, patch, at } = action.payload || {};
      const k = key(patientUniqueId);
      if (!k || !beatKey) return;
      if (!state.byPatient[k]) state.byPatient[k] = newCase({ patientUniqueId });
      const beats = state.byPatient[k].beats;
      const prev = beats[beatKey] || {};
      const next = { ...prev };
      // replaceMeta: true → write meta as a fresh object (do not merge). Needed when
      // re-submitting pre-auth so prior Approved amounts / sandbox flags cannot stick.
      const replaceMeta = Boolean(patch?.replaceMeta);
      Object.entries(patch || {}).forEach(([field, value]) => {
        if (field === "replaceMeta") return;
        if (value === null) delete next[field];
        // MERGE meta rather than replacing it: a later poll that carries no figures must
        // not wipe the sanctioned amount ClaimBeat reads back from it (P0-8).
        else if (field === "meta" && value && typeof value === "object") {
          next.meta = replaceMeta ? { ...value } : { ...(prev.meta || {}), ...value };
        } else if (value !== undefined) next[field] = value;
      });
      next.at = at ?? prev.at ?? null;
      beats[beatKey] = next;
      state.byPatient[k].updatedAt = at ?? state.byPatient[k].updatedAt ?? null;
    },
    /** Drop a case (e.g. reset the demo). */
    caseReset: (state, action) => {
      delete state.byPatient[key(action.payload)];
    },
  },
});

export const { caseSeeded, caseEnsured, caseBeatUpdated, caseMessageAdded, caseDiscussionRead, caseEpisodeSet, caseMetaPatched, caseRebound, casesMergedFromStorage, caseReset } = cashlessCaseSlice.actions;

/**
 * Store middleware: mirror every case mutation to localStorage and refresh the resume
 * index. Kept out of the reducers so they stay pure.
 */
/** Start listening for other tabs' writes. Call once, from the store. */
export function startCrossTabSync(store) {
  return watchCasesAcrossTabs((incoming) => {
    store.dispatch(casesMergedFromStorage(incoming));
  });
}

export const cashlessCasePersistence = (storeApi) => (next) => (action) => {
  const result = next(action);
  if (
    typeof action?.type === "string" &&
    action.type.startsWith("cashlessCase/") &&
    // A merge came FROM storage — writing it back would ping-pong between tabs.
    action.type !== "cashlessCase/casesMergedFromStorage"
  ) {
    const byPatient = storeApi.getState()?.cashlessCase?.byPatient || {};
    saveCases(byPatient);
    saveResumeIndex(byPatient);
  }
  return result;
};

export const selectCase = (patientUniqueId) => (state) =>
  state?.cashlessCase?.byPatient?.[key(patientUniqueId)] || null;

export const selectCurrentBeat = (patientUniqueId) => (state) => {
  const kase = state?.cashlessCase?.byPatient?.[key(patientUniqueId)];
  return kase ? currentBeatKey(kase) : null;
};

export const selectCaseHeadline = (patientUniqueId) => (state) => {
  const kase = state?.cashlessCase?.byPatient?.[key(patientUniqueId)];
  return kase ? caseHeadline(kase) : null;
};

export default cashlessCaseSlice.reducer;
