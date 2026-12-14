import api from "../axiosService";

export const toIpdError = (error) => {
  const data = error?.response?.data || error?.data || {};
  const details = data?.details || {};
  return {
    status: error?.response?.status || error?.status,
    code: data?.code || details?.reason || data?.reason,
    reason: details?.reason || data?.reason,
    message: data?.message || error?.message || "Request failed",
    raw: error,
  };
};

/**
 * MAHE v2 (contract v0.6) — friendly copy for the discharge-flow 409 conflict codes Pm-IPD
 * answers with. IPD-scoped on purpose (D-008): the mapping is applied in the IPD catch blocks,
 * never in the global axios interceptor.
 *
 * v0.6 note: DISCHARGE_BLOCKED_CLEARANCE_PENDING (v0.4 hard gate) and INTIMATION_OWNED_BY_GENX
 * (v0.5) may no longer be emitted — the hard gate was replaced by outright removal of the TP
 * discharge action. Kept harmlessly for any legacy BE path that still answers with them.
 */
export const IPD_CONFLICT_MESSAGES = Object.freeze({
  DISCHARGE_BLOCKED_CLEARANCE_PENDING:
    "Hospital clearances are not complete yet — discharge is locked until the hospital finishes billing & checks",
  DS_FROZEN_DISCHARGED:
    "Patient already discharged — the summary can no longer be changed",
  INTIMATION_OWNED_BY_GENX:
    "Discharge intimation is raised by the hospital system for this hospital",
  // v0.6 §3 — TP performs no discharge for GENX-2-scoped hospitals; GenX calls /discharge back.
  DISCHARGE_OWNED_BY_GENX:
    "Discharge is completed in the hospital system",
  // v0.6 §2.1 — once billing clears, GenX's CPOE is closed and the DS can no longer change.
  DS_LOCKED_BILLING_CLEARED:
    "Hospital billing is cleared — the summary is locked and can no longer be changed",
  DISCHARGE_DETAILS_NOT_EDITABLE:
    "Discharge details can only be edited after discharge is initiated and before billing is cleared or discharge is completed",
  NOT_INITIATED:
    "Discharge has not been initiated yet",
  LOCKED:
    "Discharge details are locked after billing is cleared or the patient is discharged",
  INITIATE_DISCHARGE_UNSUPPORTED:
    "This discharge workflow is not supported for this hospital",
  // WS-O (#82/#83) — the draft-revision refusals, surfaced as 409 details.reason.
  revision_draft_not_sent:
    "The new version has not been sent for approval yet",
  revision_draft_exists:
    "A new version is already in progress for this summary",
  revision_requires_approved_summary:
    "A new version can only be created from an approved summary",
  revision_draft_not_found:
    "No new-version draft exists for this summary",
});

/**
 * Resolve the friendliest message for an IPD action failure. Accepts either a raw axios error or
 * a `toIpdError()` payload (what the discharge thunks reject with).
 */
export const ipdActionErrorMessage = (error, fallback = "Action failed") => {
  const code =
    error?.code ||
    error?.reason ||
    error?.response?.data?.code ||
    error?.response?.data?.details?.reason;
  const reason = error?.reason || error?.response?.data?.details?.reason;
  if (
    code === "DISCHARGE_DETAILS_NOT_EDITABLE" &&
    reason &&
    IPD_CONFLICT_MESSAGES[reason]
  ) {
    return IPD_CONFLICT_MESSAGES[reason];
  }
  if (code && IPD_CONFLICT_MESSAGES[code]) return IPD_CONFLICT_MESSAGES[code];
  return (
    error?.response?.data?.message || error?.message || fallback
  );
};

const ipdApi = {
  get: (url, config = {}) => api.get(url, config),
  post: (url, data, config = {}) => api.post(url, data, config),
  put: (url, data, config = {}) => api.put(url, data, config),
  delete: (url, config = {}) => api.delete(url, config),
};

export default ipdApi;
