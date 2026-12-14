/**
 * @file nhcxStatus.js
 * @description The one place that knows the NHCX adjudication state machine.
 *
 *   NHCX / HCX responses arrive with a payer- and version-dependent vocabulary —
 *   FHIR ClaimResponse.outcome ("queued" | "complete" | "partial" | "error"), a
 *   free-text disposition, and PM-JAY status strings ("Approved", "Partially
 *   Approved", "Rejected", "Query", "Settled", "Pended for information"…). Panels
 *   must not each re-guess these. `normalizeOutcome` folds any of them into a small
 *   canonical set; `presentOutcome` maps a canonical state to on-brand chip/note
 *   tones + a label; `readOutcomeAmounts` pulls requested/approved/reason out of the
 *   many shapes a payer may use.
 *
 *   Canonical states cover the lifecycle the prototype models end to end:
 *   pending → (query ⇄ pending) → approved | partial | rejected, and for claims
 *   → settled | partial | rejected, plus expired / cancelled.
 * @module Features/NHCX/integration
 * @copyright 2024-2026 GENEXA CARETECH INNOVATIONS
 */

/** Canonical adjudication states, shared by pre-auth and claim. */
export const OUTCOME = {
  PENDING: "pending", // submitted, awaiting the payer
  QUERY: "query", // payer raised a query / needs more info (FHIR Communication)
  APPROVED: "approved", // pre-auth sanctioned in full
  PARTIAL: "partial", // approved / settled for less than requested
  REJECTED: "rejected", // declined
  SETTLED: "settled", // claim paid in full
  EXPIRED: "expired", // approval lapsed before use
  ERROR: "error", // NHCX/protocol failure — the PAYER never saw it
  CANCELLED: "cancelled", // withdrawn
};

/**
 * Fold a raw payer status/outcome/disposition into a canonical OUTCOME.
 * @param {unknown} raw   any status string the payer/backend returned
 * @param {"preauth"|"claim"} [kind]  disambiguates "approved/complete"
 * @returns {string} an OUTCOME value
 */
export function normalizeOutcome(raw, kind = "preauth") {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s) return OUTCOME.PENDING;
  // Order matters: check compound/negative cases before their substrings.
  if (/(quer|communication|addl|additional info|pended|need.?info|more info)/.test(s)) return OUTCOME.QUERY;
  if (/expir/.test(s)) return OUTCOME.EXPIRED;
  if (/cancel|withdraw/.test(s)) return OUTCOME.CANCELLED;
  // A protocol/transport failure (HCX-* / ProtocolResponse status "error") must never be
  // shown as a payer decision — nobody declined anything; the bundle didn't get through.
  if (/^error$|protocol|hcx-\d|x-hcx-error/.test(s)) return OUTCOME.ERROR;
  // "closed": the payer closed the claim itself (no outcome, nothing paid) -
  // a decision like a rejection: the claim can be corrected and sent again.
  if (/reject|deni|declin|not ?approved|\bclosed\b/.test(s)) return OUTCOME.REJECTED;
  if (/partial/.test(s)) return OUTCOME.PARTIAL;
  if (/settl|\bpaid\b|disburs/.test(s)) return OUTCOME.SETTLED;
  if (/approv|sanction|complete|\bactive\b/.test(s)) {
    return kind === "claim" ? OUTCOME.SETTLED : OUTCOME.APPROVED;
  }
  if (/pending|submit|queued|process|review|await|progress|in.?flight/.test(s)) return OUTCOME.PENDING;
  return OUTCOME.PENDING;
}

/**
 * Presentation for a canonical outcome: chip tone (nhcxUi Chip), note tone
 * (nhcxUi Note), and a human label. `kind` tunes the wording.
 * @param {string} outcome  an OUTCOME value
 * @param {"preauth"|"claim"} [kind]
 */
export function presentOutcome(outcome, kind = "preauth") {
  const claim = kind === "claim";
  switch (outcome) {
    case OUTCOME.APPROVED:
      return { chip: "ok", note: "good", label: claim ? "Claim approved" : "Pre-auth approved", terminal: true, good: true };
    case OUTCOME.SETTLED:
      return { chip: "ok", note: "good", label: claim ? "Settled in full" : "Approved", terminal: true, good: true };
    case OUTCOME.PARTIAL:
      return { chip: "warn", note: "warn", label: claim ? "Partially settled" : "Partially approved", terminal: true, good: false };
    case OUTCOME.REJECTED:
      return { chip: "bad", note: "bad", label: claim ? "Claim rejected" : "Pre-auth rejected", terminal: true, good: false };
    case OUTCOME.QUERY:
      return { chip: "q", note: "q", label: "Payer query raised", terminal: false, good: false };
    case OUTCOME.ERROR:
      return { chip: "bad", note: "bad", label: "Couldn't reach the payer", terminal: false, good: false };
    case OUTCOME.EXPIRED:
      return { chip: "bad", note: "bad", label: "Approval expired", terminal: true, good: false };
    case OUTCOME.CANCELLED:
      return { chip: "idle", note: "warn", label: "Cancelled", terminal: true, good: false };
    default:
      return { chip: "wait", note: "warn", label: claim ? "Awaiting adjudication" : "Awaiting payer", terminal: false, good: false };
  }
}

/**
 * Pull requested / approved amounts + reason out of a status payload, tolerant of
 * the many field names a payer or the wrapper may use.
 * @param {object} res
 * @returns {{ requested: number|null, approved: number|null, reason: string }}
 */
export function readOutcomeAmounts(input = {}) {
  // NOTE: a default parameter only applies to `undefined`. Callers legitimately hand us
  // `null` when the payer returned an empty body, and that used to throw straight into a
  // silent catch — the Refresh button spun and did nothing.
  const res = input || {};
  const num = (v) => {
    if (v == null || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const requested = num(
    res.requested ?? res.requestedAmount ?? res.claimed ?? res.claimedAmount ?? res.billedAmount ?? res.preauthAmount,
  );
  const approved = num(
    res.approved ?? res.approvedAmount ?? res.settled ?? res.settledAmount ?? res.sanctionedAmount ?? res.paidAmount,
  );
  const reason =
    res.reason || res.disposition || res.remark || res.remarks || res.note || res.rejectionReason || res.queryText || "";
  return { requested, approved, reason: String(reason || "") };
}
