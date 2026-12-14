/**
 * @file cashlessCaseModel.js
 * @description The per-patient NHCX **Cashless Case** — the spine that threads the
 *   whole cashless story across modules. Instead of a lone policy row, a patient
 *   has ONE case that every surface (registration, policy, admission, OT, labs,
 *   discharge, billing) writes a beat into and reads the current status from.
 *
 *   This file is the pure model: the ordered BEATS, the status vocabulary, and the
 *   helpers that derive "which beat are we on" and "what is the headline status".
 *   No React, no Redux — so it is testable and shared by the slice, the journey
 *   view, and the policy-table status column alike.
 *
 *   Backed today by a contract-driven mock (see cashlessCaseMock.js); the intended
 *   persistence + endpoints are written up in
 *   nhcx-docs/cashless-case-backend-spec.md so the backend can be built to match.
 * @module Features/NHCX/case
 * @copyright 2024-2026 GENEXA CARETECH INNOVATIONS
 */
import { OUTCOME, presentOutcome } from "../integration/nhcxStatus";

/** Generic per-beat progress. Beat-specific detail rides in `outcome` (OUTCOME). */
export const BEAT_STATUS = {
  NOT_STARTED: "not_started", // nothing done yet
  IN_PROGRESS: "in_progress", // started, not complete
  BLOCKED: "blocked", // cannot proceed (e.g. admission waiting on pre-auth)
  DONE: "done", // complete
  SKIPPED: "skipped", // deliberately not applicable (e.g. pre-auth not required)
};

/**
 * The ordered beats of a cashless case. `phase` groups them for the timeline;
 * `auto` marks beats an operator can drive from the journey via the NHCX mock
 * (the rest are fed by their owning module — registration, admission, OT, etc.).
 */
export const BEATS = [
  { key: "registration", label: "Registration & ABHA", short: "ABHA", phase: "Intake", auto: false },
  { key: "discovery", label: "Policy discovery", short: "Discover", phase: "Coverage", auto: true },
  { key: "eligibility", label: "Eligibility check", short: "Eligibility", phase: "Coverage", auto: true },
  { key: "package", label: "Package selection", short: "Package", phase: "Coverage", auto: true },
  { key: "auth_requirements", label: "Auth requirements", short: "Auth req", phase: "Authorisation", auto: true },
  { key: "preauth", label: "Pre-authorisation", short: "Pre-auth", phase: "Authorisation", auto: true },
  { key: "preauth_tracking", label: "Pre-auth adjudication", short: "Adjudication", phase: "Authorisation", auto: true },
  { key: "admission", label: "Admission", short: "Admit", phase: "Encounter", auto: false },
  { key: "cycles", label: "Cyclic visits", short: "Cycles", phase: "Encounter", auto: true },
  { key: "ot_labs", label: "OT & lab records", short: "OT / Labs", phase: "Encounter", auto: false },
  { key: "discharge", label: "Discharge summary", short: "Discharge", phase: "Encounter", auto: false },
  { key: "claim", label: "Final bill & claim", short: "Claim", phase: "Settlement", auto: true },
];

export const BEAT_KEYS = BEATS.map((b) => b.key);
export const beatDef = (key) => BEATS.find((b) => b.key === key) || null;
export const beatIndex = (key) => BEAT_KEYS.indexOf(key);

/** A fresh, empty beat map — every beat NOT_STARTED. */
export function emptyBeats() {
  return BEATS.reduce((acc, b) => {
    acc[b.key] = { status: BEAT_STATUS.NOT_STARTED };
    return acc;
  }, {});
}

/** A fresh case shell for a patient. */
export function newCase({ patientUniqueId, patientName = "", uhid = "", scheme = "" }) {
  return {
    patientUniqueId: String(patientUniqueId ?? ""),
    patientName,
    uhid,
    scheme,
    beats: emptyBeats(),
    meta: {},
    updatedAt: null,
  };
}

/**
 * The beat the operator is currently on: the first beat that is neither DONE nor
 * SKIPPED. If everything is done, the last beat. Blocked beats stop the walk so
 * the timeline highlights the thing that needs attention.
 */
export function currentBeatKey(kase) {
  const beats = kase?.beats || {};
  const open = BEATS.find((b) => {
    const st = beats[b.key]?.status;
    if (st === BEAT_STATUS.DONE || st === BEAT_STATUS.SKIPPED) return false;
    // A DEFERRED pre-auth is deliberately parked ("do it later" / retro): the journey must
    // walk past it to admission and the stay, or the case dead-ends here. It still shows
    // as owed via caseStatus, so nothing is lost by moving on.
    if (beats[b.key]?.meta?.deferred) return false;
    return true;
  });
  return open ? open.key : BEATS[BEATS.length - 1].key;
}

/** How many beats are complete (done or intentionally skipped) — for a progress meter. */
export function completedCount(kase) {
  const beats = kase?.beats || {};
  return BEATS.filter((b) => {
    const st = beats[b.key]?.status;
    return st === BEAT_STATUS.DONE || st === BEAT_STATUS.SKIPPED;
  }).length;
}

/** Tailwind token classes for a status chip. */
export function beatChip(status, outcome) {
  if (outcome) {
    // Reuse the adjudication vocabulary for pre-auth / claim outcomes.
    const tone = presentOutcome(outcome, "preauth").chip;
    const map = {
      // presentOutcome emits ok/idle as well as good/warn/bad/q/wait/info — keep
      // every tone mapped or an APPROVED outcome silently renders as grey "wait".
      ok: "bg-(--color-successLight) text-(--color-tpSuccess700) ring-(--color-tpSuccess200)",
      idle: "bg-(--color-tpSlate100) text-(--color-labelPrimary) ring-(--color-borderColor)",
      good: "bg-(--color-successLight) text-(--color-tpSuccess700) ring-(--color-tpSuccess200)",
      warn: "bg-(--color-warningLight) text-(--color-tpAmber700) ring-(--color-tpAmber200)",
      bad: "bg-(--color-errorLight) text-(--color-tpError700) ring-(--color-tpError200)",
      q: "bg-(--color-primaryLight) text-(--color-primary) ring-(--color-primary)",
      wait: "bg-(--color-tpSlate100) text-(--color-labelPrimary) ring-(--color-borderColor)",
      info: "bg-(--color-tpBlue50) text-(--color-tpBlue700) ring-(--color-tpBlue200)",
    };
    return map[tone] || map.wait;
  }
  switch (status) {
    case BEAT_STATUS.DONE:
      return "bg-(--color-successLight) text-(--color-tpSuccess700) ring-(--color-tpSuccess200)";
    case BEAT_STATUS.IN_PROGRESS:
      return "bg-(--color-primaryLight) text-(--color-primary) ring-(--color-primary)";
    case BEAT_STATUS.BLOCKED:
      return "bg-(--color-errorLight) text-(--color-tpError700) ring-(--color-tpError200)";
    case BEAT_STATUS.SKIPPED:
      return "bg-(--color-tpSlate100) text-(--color-labelPrimary) ring-(--color-borderColor)";
    default:
      return "bg-white text-(--color-tpSlate400) ring-(--color-tpSlate200)";
  }
}

/** Human label for a beat's state (prefers the outcome when present). */
export function beatStatusLabel(beat) {
  if (!beat) return "Not started";
  if (beat.outcome) return presentOutcome(beat.outcome, "preauth").label;
  if (beat.label) return beat.label;
  switch (beat.status) {
    case BEAT_STATUS.DONE:
      return "Done";
    case BEAT_STATUS.IN_PROGRESS:
      return "In progress";
    case BEAT_STATUS.BLOCKED:
      return "Blocked";
    case BEAT_STATUS.SKIPPED:
      return "Not required";
    default:
      return "Not started";
  }
}

/**
 * The one-line headline for the whole case (drives the policy-table column and any
 * list chip): the state of the furthest meaningful beat, phrased for a glance.
 */
export function caseHeadline(kase) {
  const beats = kase?.beats || {};
  const claim = beats.claim;
  if (claim?.outcome === OUTCOME.SETTLED) return { text: "Claim settled", tone: "done" };
  if (claim && claim.status === BEAT_STATUS.IN_PROGRESS) return { text: "Claim filed", tone: "in_progress" };

  const adj = beats.preauth_tracking;
  if (adj?.outcome === OUTCOME.APPROVED) return { text: "Pre-auth approved", tone: "done" };
  if (adj?.outcome === OUTCOME.PARTIAL) return { text: "Pre-auth partial", tone: "warn" };
  if (adj?.outcome === OUTCOME.REJECTED) return { text: "Pre-auth rejected", tone: "bad" };
  if (adj?.outcome === OUTCOME.QUERY) return { text: "Payer query", tone: "q" };
  if (beats.preauth?.status === BEAT_STATUS.DONE) return { text: "Pre-auth submitted", tone: "in_progress" };

  if (beats.package?.status === BEAT_STATUS.DONE) return { text: "Package selected", tone: "in_progress" };
  if (beats.eligibility?.status === BEAT_STATUS.DONE) return { text: "Eligible", tone: "in_progress" };
  if (beats.discovery?.status === BEAT_STATUS.DONE) return { text: "Policy found", tone: "in_progress" };
  if (beats.registration?.status === BEAT_STATUS.DONE) return { text: "ABHA verified", tone: "in_progress" };
  return { text: "Not started", tone: "not_started" };
}

/**
 * Richer per-case status for the policy TABLE — the table is where cashless state is
 * managed, so one cell has to carry the whole vocabulary, not just a coarse headline.
 *
 * Returns the label, a tone, and (for anything still in flight) the beat the operator
 * stopped on plus progress, so an unfinished case reads "Pre-auth · 7/10" rather than a
 * vague "in progress".
 *
 * @returns {{text:string, tone:string, beatKey:string|null, beatLabel:string,
 *   done:number, total:number, resumable:boolean}}
 */
/** Payer messages that arrived after the thread was last opened. Hospital messages are
 *  our own, so they never count as unread. */
export function unreadPayerMessages(kase) {
  const msgs = Array.isArray(kase?.discussion) ? kase.discussion : [];
  if (msgs.length === 0) return 0;
  const readAt = kase?.discussionReadAt ? Date.parse(kase.discussionReadAt) : 0;
  return msgs.filter(
    (m) => m.side === "payer" && (!readAt || Date.parse(m.at || 0) > readAt),
  ).length;
}

export const CASE_STATES = [
  // ── nothing yet ────────────────────────────────────────────────────────────
  "Yet to start",        // no case, or no beat has moved
  // ── in the drawer, nothing at the payer yet (suffixed with the step) ───────
  "Unfinished",          // e.g. "Unfinished · Coverage" — names where they stopped
  // ── raised, waiting on the payer ───────────────────────────────────────────
  "Reviewing",           // pre-auth submitted, decision pending (up to 48h)
  "Query raised",        // payer wants more information
  "Deferred",            // "do it later" — admit first, raise afterwards
  "Retro pending",       // emergency scheme case, retro pre-auth inside the window
  // ── payer decided ──────────────────────────────────────────────────────────
  "Approved",
  "Partially approved",
  "Rejected",
  "Expired",
  "Couldn't reach the payer",  // protocol/transport failure, not a payer decision
  "Claim query",             // approval lapsed before it was used
  "On exception",        // proceeded without pre-auth, recorded
  // ── after approval, during the stay ────────────────────────────────────────
  "Admitted",
  "In stay",             // OT / labs being captured
  "Ready to claim",      // discharged, claim not yet filed
  // ── claim ──────────────────────────────────────────────────────────────────
  "Claim under review",
  "Partially settled",
  "Claim rejected",
  "Completed",           // settled in full
];

/**
 * The single source of cashless state for every list and cell. Derived from three
 * things, in order of authority: what the PAYER last said, where the case has got to,
 * and how far along it is. See CASE_STATES for the full vocabulary.
 *
 * @returns {{text:string, tone:string, beatKey:string|null, beatLabel:string,
 *   done:number, total:number, resumable:boolean}}
 */
export function caseStatus(kase) {
  const total = BEATS.length;
  const beats = kase?.beats || {};
  const touched = Object.values(beats).some(
    (b) => b && b.status && b.status !== BEAT_STATUS.NOT_STARTED,
  );
  const done = kase ? completedCount(kase) : 0;
  const beatKey = kase ? currentBeatKey(kase) : null;
  const beatLabel = BEATS.find((b) => b.key === beatKey)?.label || "";
  const base = { beatKey, beatLabel, done, total, resumable: true };
  const at = (text, tone, extra = {}) => ({ ...base, text, tone, ...extra });

  if (!kase || !touched) return at("Yet to start", "not_started", { done: 0, resumable: false });

  // ── the claim has the last word ──────────────────────────────────────────
  const claim = beats.claim;
  if (claim?.outcome === OUTCOME.SETTLED) return at("Completed", "done", { resumable: false });
  if (claim?.outcome === OUTCOME.PARTIAL) return at("Partially settled", "warn", { resumable: false });
  if (claim?.outcome === OUTCOME.REJECTED) return at("Claim rejected", "bad");
  if (claim?.outcome === OUTCOME.QUERY) return at("Claim query", "q");
  if (claim?.status === BEAT_STATUS.IN_PROGRESS) return at("Claim under review", "in_progress");

  // ── then whatever the payer said about the pre-auth ──────────────────────
  const adj = beats.preauth_tracking;
  // A good decision is the START of the stay, not the end of the story — report where
  // the patient actually is, so Admitted/In stay/Ready to claim stay reachable.
  const cleared = adj?.outcome === OUTCOME.APPROVED || adj?.outcome === OUTCOME.PARTIAL;
  if (cleared) {
    const tone = adj.outcome === OUTCOME.PARTIAL ? "warn" : "done";
    if (beats.discharge?.status === BEAT_STATUS.DONE) return at("Ready to claim", "in_progress");
    if (beats.ot_labs?.status === BEAT_STATUS.DONE) return at("In stay", "in_progress");
    if (beats.admission?.status === BEAT_STATUS.DONE) return at("Admitted", "in_progress");
    return at(adj.outcome === OUTCOME.PARTIAL ? "Partially approved" : "Approved", tone);
  }
  if (adj?.outcome === OUTCOME.ERROR) return at("Couldn't reach the payer", "bad");
  if (adj?.outcome === OUTCOME.REJECTED) return at("Rejected", "bad");
  if (adj?.outcome === OUTCOME.EXPIRED) return at("Expired", "bad");
  if (adj?.outcome === OUTCOME.QUERY) return at("Query raised", "q");

  // ── raised but undecided, including the deferred/retro variants ──────────
  const pre = beats.preauth;
  if (pre?.meta?.exception) return at("On exception", "warn");
  if (pre?.meta?.retro) return at("Retro pending", "warn");
  if (pre?.meta?.deferred) return at("Deferred", "warn");
  if (pre?.status === BEAT_STATUS.DONE || adj?.status === BEAT_STATUS.IN_PROGRESS) {
    return at("Reviewing", "in_progress");
  }

  // ── cleared the payer, now moving through the stay ───────────────────────
  if (beats.discharge?.status === BEAT_STATUS.DONE) return at("Ready to claim", "in_progress");
  if (beats.ot_labs?.status === BEAT_STATUS.DONE) return at("In stay", "in_progress");
  if (beats.admission?.status === BEAT_STATUS.DONE) return at("Admitted", "in_progress");

  // ── started, nothing at the payer — the step names itself ────────────────
  return at("Unfinished", "warn");
}

/** Chip classes for a caseHeadline tone (list/table use). */
export function headlineChip(tone) {
  const map = {
    done: "bg-(--color-successLight) text-(--color-tpSuccess700) ring-(--color-tpSuccess200)",
    in_progress: "bg-(--color-primaryLight) text-(--color-primary) ring-(--color-primary)",
    warn: "bg-(--color-warningLight) text-(--color-tpAmber700) ring-(--color-tpAmber200)",
    bad: "bg-(--color-errorLight) text-(--color-tpError700) ring-(--color-tpError200)",
    q: "bg-(--color-primaryLight) text-(--color-primary) ring-(--color-primary)",
    not_started: "bg-(--color-tpSlate100) text-(--color-labelPrimary) ring-(--color-borderColor)",
  };
  return map[tone] || map.not_started;
}
