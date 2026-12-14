/**
 * NHCX Discharge stage (PMJAY, mandatory).
 *
 * Before the final claim the hospital sends the discharge (workflow 14, same
 * body as the claim) to `discharge-submission`. The payer answers 261 approved,
 * 262 rejected (correct and send again) or 263 queried (answered with 141).
 * The discharge biometric / consent goes with the discharge only; the claim is
 * sent after 261 without it.
 *
 * Backend: get-patient-claim-status returns `data.discharge`.
 */

export const DISCHARGE_STATUS = Object.freeze({
  NOT_SUBMITTED: "not_submitted",
  PENDING: "pending",
  QUEUED: "queued",
  APPROVED: "approved",
  REJECTED: "rejected",
  QUERIED: "queried",
  ERROR: "error",
});

const AWAITING = [DISCHARGE_STATUS.PENDING, DISCHARGE_STATUS.QUEUED, "in_process"];

/** The discharge block of a claim status response (any nesting), normalised. */
export function dischargeFromStatus(status) {
  const raw = status?.discharge ?? status?.data?.discharge ?? null;
  if (!raw || typeof raw !== "object") return null;
  return {
    status: String(raw.status || DISCHARGE_STATUS.NOT_SUBMITTED),
    workflowId: raw.workflow_id ?? null,
    correlationId: raw.correlation_id ?? null,
    submittedAt: raw.submitted_at ?? null,
    respondedAt: raw.responded_at ?? null,
    submissionCount: Number(raw.submission_count) || 0,
    disposition: raw.disposition ?? null,
    errors: Array.isArray(raw.errors) ? raw.errors : [],
    items: Array.isArray(raw.items) ? raw.items : [],
  };
}

/**
 * Which submit the Claim step shows.
 * - `phase: "discharge"` until the payer approved the discharge (261): the
 *   biometric is asked and the button sends the discharge.
 * - `phase: "claim"` after 261 (or when the stage is skipped: dummy payer /
 *   mock, or a claim was already sent before this flow): no biometric.
 */
export function dischargeStageView(discharge, { skip = false, claimSent = false } = {}) {
  const status = discharge?.status || DISCHARGE_STATUS.NOT_SUBMITTED;
  if (skip || claimSent || status === DISCHARGE_STATUS.APPROVED) {
    return {
      phase: "claim",
      status,
      awaiting: false,
      isQueryResponse: false,
      canSubmit: true,
      tone: status === DISCHARGE_STATUS.APPROVED ? "success" : null,
      message: status === DISCHARGE_STATUS.APPROVED ? "Discharge approved by the payer (WF 261) - submit the claim with all documents." : "",
    };
  }
  const awaiting = AWAITING.includes(status);
  const errorText = (discharge?.errors || [])
    .map((e) => [e?.code, e?.message].filter(Boolean).join(" - "))
    .filter(Boolean)
    .join("; ");
  const byStatus = {
    [DISCHARGE_STATUS.NOT_SUBMITTED]: { tone: "info", message: "Submit the discharge first. The claim can be sent only after the payer approves it." },
    [DISCHARGE_STATUS.PENDING]: { tone: "info", message: "Discharge submitted. Waiting for the payer's response." },
    [DISCHARGE_STATUS.QUEUED]: { tone: "info", message: "Discharge submitted. Waiting for the payer's response." },
    in_process: { tone: "info", message: "Discharge submitted. Waiting for the payer's response." },
    [DISCHARGE_STATUS.REJECTED]: { tone: "error", message: `Discharge rejected by the payer (WF 262)${errorText ? `: ${errorText}` : ""}. Correct it and submit the discharge again.` },
    [DISCHARGE_STATUS.QUERIED]: { tone: "warning", message: `The payer raised a query on the discharge (WF 263)${errorText ? `: ${errorText}` : ""}. Answer it below.` },
    [DISCHARGE_STATUS.ERROR]: { tone: "error", message: `NHCX did not accept the discharge${errorText ? `: ${errorText}` : ""}. Submit it again.` },
  };
  const view = byStatus[status] || byStatus[DISCHARGE_STATUS.NOT_SUBMITTED];
  return {
    phase: "discharge",
    status,
    awaiting,
    isQueryResponse: status === DISCHARGE_STATUS.QUERIED,
    canSubmit: !awaiting,
    tone: view.tone,
    message: view.message,
  };
}

/**
 * The claim status says no claim went yet (`not_submitted`). normalizeOutcome
 * reads that as pending ("Awaiting adjudication"), which is wrong while only
 * the discharge has gone.
 */
export function claimNotSubmitted(status) {
  const raw = status?.status ?? status?.data?.status ?? "";
  return String(raw).trim().toLowerCase() === "not_submitted";
}

/** Submit button text for the current phase. */
export function dischargeSubmitLabel(view, { claimQuery = false, amountText = "" } = {}) {
  if (view?.phase === "discharge") return view.isQueryResponse ? "Submit discharge query response" : "Submit discharge";
  return claimQuery ? "Submit query response" : `Submit claim${amountText ? ` · ${amountText}` : ""}`;
}

/** Cyclic: the cycles the payer kept at discharge (fewer biometric days), per package. */
export function dischargeApprovedQuantities(discharge) {
  const out = {};
  for (const item of discharge?.items || []) {
    if (item?.package_code && item.approved_quantity != null && item.item_type !== "implant") {
      out[item.package_code] = Number(item.approved_quantity);
    }
  }
  return out;
}
