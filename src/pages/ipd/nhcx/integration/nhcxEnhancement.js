/**
 * Pre-auth enhancement fields from get-patient-preauth-status and patientDetails.
 * Locking follows package_statuses[].editable / removable. This module does not
 * rebuild that table.
 */

const SUBMIT_LABELS = {
  pre_auth: "Submit Pre-Auth",
  pre_auth_resubmission: "Resubmit Pre-Auth",
  pre_auth_query_response: "Submit Query Response",
  enhancement: "Submit Enhancement",
  enhancement_query_response: "Submit Query Response",
};

function isBag(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function statusBags(status) {
  return [status, status?.data].filter(isBag);
}

function pickField(status, key) {
  for (const bag of statusBags(status)) {
    if (bag[key] !== undefined && bag[key] !== null) return bag[key];
  }
  return undefined;
}

export function readEnhancementStatus(status) {
  const packageStatuses = pickField(status, "package_statuses");
  const requests = pickField(status, "requests");
  const canSubmit = pickField(status, "can_submit");
  const total = Number(pickField(status, "total_approved_amount"));
  return {
    known: typeof canSubmit === "boolean" || Array.isArray(packageStatuses),
    canSubmit: typeof canSubmit === "boolean" ? canSubmit : null,
    submitType: pickField(status, "submit_type") || null,
    blockedReason: String(pickField(status, "blocked_reason") || ""),
    enhancementPending: pickField(status, "enhancement_pending") === true,
    packageStatuses: Array.isArray(packageStatuses) ? packageStatuses : [],
    requests: Array.isArray(requests) ? requests : [],
    totalApprovedAmount: Number.isFinite(total) ? total : 0,
  };
}

/** Payer pre-auth number from the latest request. Cancel sends this as intimationNumber. */
export function latestPreAuthNumber(status) {
  const requests = pickField(status, "requests");
  const rows = Array.isArray(requests) ? requests : [];
  const ranked = [...rows].sort((a, b) => Number(a.request_no || 0) - Number(b.request_no || 0));
  const latest = ranked[ranked.length - 1];
  return String(latest?.pre_auth_number || "").trim();
}

export function submitButtonLabel(submitType) {
  return SUBMIT_LABELS[submitType] || "Submit pre-auth";
}

export function needsEnhancementReason(submitType) {
  return submitType === "enhancement" || submitType === "enhancement_query_response";
}

export function isEnhancementSubmit(submitType) {
  return needsEnhancementReason(submitType);
}

/** Resubmit / query-response submit types (same episode, revise form). */
export function isPreauthResubmitSubmit(submitType) {
  return submitType === "pre_auth_resubmission"
    || submitType === "pre_auth_query_response"
    || submitType === "enhancement_query_response";
}

/**
 * Local package add/remove on Pre-auth while claim is not filed.
 * Ignores package_statuses[].removable when true so revise/approve paths can change packages.
 */
export function allowPreauthPackageModify({ enhancementKnown, claimSubmitted } = {}) {
  return Boolean(enhancementKnown) && !claimSubmitted;
}

/** Approved packages are removed through remove_packages, only when the server flags them. */
export function isApprovedPackageRow(row) {
  return String(row?.package_status || "").toLowerCase() === "approved";
}

/** Superseded / cancelled packages are history: no remove, no auth refresh, no docs. */
export function isInactivePackageRow(row) {
  const status = String(row?.package_status || "").toLowerCase();
  return status === "superseded" || status === "cancelled";
}

/** Query / rejection text for a package_statuses row (empty when not queried or rejected). */
export function packageDecisionReason(row = {}) {
  const status = String(row?.package_status || row?.status || "").toLowerCase();
  if (!/(query|queried|reject)/.test(status)) return "";
  return String(
    row.reason
    || row.query
    || row.rejection_reason
    || row.rejectionReason
    || row.blocked_reason
    || row.blockedReason
    || "",
  ).trim();
}

/** Title for per-procedure query/reject banners, e.g. "Procedure 1 · CABG — Query reason". */
export function packageDecisionTitle(row = {}, { index } = {}) {
  const status = String(row?.package_status || row?.status || "").toLowerCase();
  const kind = /reject/.test(status) ? "Rejection reason" : "Query reason";
  const name = String(row.package_name || row.package_code || "Procedure").trim() || "Procedure";
  const code = String(row.package_code || "").trim();
  const label = code && name !== code ? `${name} (${code})` : name;
  const prefix = Number.isFinite(index) && index >= 0 ? `Procedure ${index + 1} · ` : "";
  return `${prefix}${label} — ${kind}`;
}

/** Remove control: server removable, or local modify unlocked. */
export function packageRowRemovable(row, { allowModify } = {}) {
  if (isInactivePackageRow(row)) return false;
  if (isApprovedPackageRow(row)) return row?.approved_removable === true;
  if (allowModify) return Boolean(row?.package_code);
  return Boolean(row?.removable);
}

/**
 * Stays (ward / period segments) of an approved package. The backend sends them on
 * package_statuses[].stays[] and decides what may be done (can_change_ward, can_extend,
 * stay.editable, stay.can_extend). A row without stays is a plain package, as before.
 */
export function staysOf(row) {
  return Array.isArray(row?.stays) ? row.stays : [];
}

export function hasStays(row) {
  return staysOf(row).length > 0;
}

/** Backend decides; the UI only reads the flags. Approved + active rows only. */
export function canChangeWard(row) {
  return row?.can_change_ward === true && !isInactivePackageRow(row);
}

/** Extend a stay: the package allows it and the stay itself is approved. */
export function canExtendStay(row, stay) {
  return row?.can_extend === true && stay?.can_extend === true && !isInactivePackageRow(row);
}

/** A stay that was never approved and is still to be sent: it can be removed (an approved one only changes). */
export function stayRemovable(row, stay) {
  return stay?.editable === true && stay?.approved_days == null && !isInactivePackageRow(row) && staysOf(row).length > 1;
}

function calendarParts(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ""));
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

/** YYYY-MM-DD + whole days -> YYYY-MM-DD. Empty string when the start is not a date. */
export function addCalendarDays(start, days) {
  const parts = calendarParts(start);
  const step = Number(days);
  if (!parts || !Number.isFinite(step)) return "";
  const at = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + Math.trunc(step)));
  return at.toISOString().slice(0, 10);
}

/** Default start of a new stay: end date of the package's last stay, else today. */
export function defaultStayStart(row, today = "") {
  const ends = staysOf(row)
    .map((stay) => String(stay?.end_date || "").slice(0, 10))
    .filter((value) => calendarParts(value))
    .sort();
  return ends[ends.length - 1] || String(today || "").slice(0, 10);
}

/** Whole days >= 1, capped by the backend max when it sent one. Null when not a valid count. */
export function normalizeItemDays(value, maxDays) {
  const days = Math.trunc(Number(value));
  if (!Number.isFinite(days) || days < 1) return null;
  const cap = Number(maxDays);
  if (Number.isFinite(cap) && cap > 0 && days > cap) return null;
  return days;
}

export function itemMaxDays(row, plan) {
  const raw = row?.max_days ?? row?.maxDays ?? plan?.max_days ?? plan?.maxDays ?? plan?.condition?.max_days_per_enhancement_request;
  const cap = Number(raw);
  return Number.isFinite(cap) && cap > 0 ? cap : null;
}

function wardMatches(ward, option) {
  const wanted = String(ward || "").trim().toLowerCase();
  if (!wanted) return false;
  return [option?.code, option?.name].some((value) => String(value || "").trim().toLowerCase() === wanted);
}

/** Whole days between two YYYY-MM-DD dates (end - start). NaN when either is not a date. */
export function daysBetween(start, end) {
  const from = calendarParts(start);
  const to = calendarParts(end);
  if (!from || !to) return NaN;
  return Math.round((Date.UTC(to[0], to[1] - 1, to[2]) - Date.UTC(from[0], from[1] - 1, from[2])) / 86400000);
}

const dayOf = (value) => String(value || "").slice(0, 10);

/** The stay a date falls in (start <= date < end), else null. */
export function stayOnDate(row, date) {
  const day = dayOf(date);
  return staysOf(row).find((stay) => dayOf(stay.start_date) <= day && day < dayOf(stay.end_date)) || null;
}

/** Ward options for a change: the package's rate tiers minus the ward the patient is in on `from`. */
export function wardChangeOptions(options, row, from) {
  const list = Array.isArray(options) ? options : [];
  const stays = staysOf(row);
  const current = from ? stayOnDate(row, from) : stays[stays.length - 1];
  if (!current) return list;
  return list.filter((option) => !wardMatches(current.ward_code, option) && !wardMatches(current.ward_name, option));
}

export function findWardOption(options, ward) {
  return (Array.isArray(options) ? options : []).find((option) => wardMatches(ward, option)) || null;
}

/** A stay as the backend takes it: start_date + days + the ward (with its rate). No amount, no key. */
export function stayWire(stay, options) {
  const ward = findWardOption(options, stay?.ward_code) || findWardOption(options, stay?.ward_name);
  const details = ward
    ? { code: ward.code, name: ward.name, amount: Number(ward.amount) || 0, currency: ward.currency || "INR" }
    : (stay?.ward_code ? { code: stay.ward_code, name: stay.ward_name || stay.ward_code } : undefined);
  return {
    start_date: dayOf(stay?.start_date),
    days: Number(stay?.days),
    ...(details ? { stratification_details: details } : {}),
  };
}

/**
 * The stays to send for one package: the open ones it already has, plus the change.
 * Approved stays are never sent (the backend keeps them) unless one is being changed.
 *  - add:     { start_date, days, ward }   a new stay (a ward, with its rate)
 *  - setDays: { stay_key, days }           the stay gets `days` in total (extend, or shortened for a ward change)
 *  - remove:  stay_key                     drop an open stay; the stay before it goes back to its approved days
 */
export function staysPayload(row, options, { add, setDays, remove } = {}) {
  const all = staysOf(row);
  const removed = all.find((stay) => stay.stay_key === remove);
  const restore = removed
    ? all.find((stay) => stay.approved_days != null && stay.approved_days !== stay.days && dayOf(stay.end_date) === dayOf(removed.start_date))
    : null;
  const changes = [setDays, restore ? { stay_key: restore.stay_key, days: restore.approved_days } : null].filter(Boolean);
  const wireOf = (stay) => {
    const change = changes.find((c) => c.stay_key === stay.stay_key);
    return stayWire(change ? { ...stay, days: change.days } : stay, options);
  };
  const result = all
    .filter((stay) => stay.stay_key !== remove && (stay.editable === true || changes.some((c) => c.stay_key === stay.stay_key)))
    .map(wireOf);
  if (add) {
    result.push({
      start_date: dayOf(add.start_date),
      days: Number(add.days),
      ...(add.ward ? {
        stratification_details: {
          code: add.ward.code,
          name: add.ward.name,
          amount: Number(add.ward.amount) || 0,
          currency: add.ward.currency || "INR",
        },
      } : {}),
    });
  }
  return result;
}

/** One rate per stay (the backend's amount, else the ward's rate from the plan). Never days x rate. */
export function stayAmount(stay, options) {
  const own = Number(stay?.amount);
  if (Number.isFinite(own) && own > 0) return own;
  const rate = Number(findWardOption(options, stay?.ward_code || stay?.ward_name)?.amount);
  return Number.isFinite(rate) && rate > 0 ? rate : 0;
}

function previewRow(stay, options, was) {
  return {
    ward: stay.ward_name || stay.ward_code || "",
    start: dayOf(stay.start_date),
    end: dayOf(stay.end_date),
    days: stay.days,
    amount: stayAmount(stay, options),
    ...(was ? { was } : {}),
  };
}

/**
 * Change ward from a date to a date (NHCX): the ward the patient is in on `from` is shortened to
 * `from` (when `from` is inside it), and the new ward runs `from` -> `to`. `from` at or after the
 * last stay's end adds the ward after it (the length of stay grows).
 * Returns { error } or { stays, preview, total, newDays } (stays = what to send).
 */
export function planWardChange({ row, options, ward, from, to }) {
  const start = dayOf(from);
  const end = dayOf(to);
  const days = daysBetween(start, end);
  if (!ward) return { error: "Pick a ward" };
  if (!calendarParts(start)) return { error: "Pick the date the new ward starts" };
  if (!Number.isFinite(days) || days < 1) return { error: "The end date must be after the start date" };
  const stays = staysOf(row);
  const last = stays[stays.length - 1];
  const inside = stayOnDate(row, start);
  let setDays = null;
  let was = null;
  if (inside) {
    if (inside !== last) return { error: "Pick a date inside the last stay, or after it" };
    if (dayOf(inside.start_date) === start) return { error: "The new ward cannot start on the same day as the current one" };
    setDays = { stay_key: inside.stay_key, days: daysBetween(inside.start_date, start) };
    was = `${dayOf(inside.start_date)} to ${dayOf(inside.end_date)}`;
  } else if (last && start < dayOf(last.end_date)) {
    return { error: "The new ward cannot start before the current stay" };
  }
  const added = { start_date: start, days, ward };
  const payload = staysPayload(row, options, { add: added, ...(setDays ? { setDays } : {}) });
  const preview = stays
    .filter((stay) => stay.stay_key === setDays?.stay_key || stay.editable === true || stay.status === "approved")
    .map((stay) => (stay.stay_key === setDays?.stay_key
      ? previewRow({ ...stay, days: setDays.days, end_date: start }, options, was)
      : previewRow(stay, options)));
  preview.push({ ward: ward.name || ward.code, start, end, days, amount: Number(ward.amount) || 0 });
  return {
    stays: payload,
    preview,
    total: preview.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
    newDays: days,
  };
}

/**
 * Same ward, later end date. The payer wants a NEW item for the added days (an edited approved item
 * is "no new requested item"), so this adds the same ward as a new stay from the current end to the
 * new end: two items, one rate each. Only the last stay can be extended.
 */
export function planExtend({ row, options, stay, to }) {
  const end = dayOf(to);
  if (!stay) return { error: "No stay to extend" };
  const stays = staysOf(row);
  if (stays.some((item) => dayOf(item.start_date) >= dayOf(stay.end_date))) {
    return { error: "Only the last stay can be extended" };
  }
  const days = daysBetween(stay.end_date, end);
  if (!Number.isFinite(days) || days < 1) return { error: "The new end date must be after the current end date" };
  const ward = findWardOption(options, stay.ward_code) || findWardOption(options, stay.ward_name)
    || (stay.ward_code ? { code: stay.ward_code, name: stay.ward_name || stay.ward_code, amount: stayAmount(stay, options) } : null);
  const payload = staysPayload(row, options, { add: { start_date: stay.end_date, days, ward } });
  const preview = stays
    .filter((item) => item.editable === true || item.status === "approved")
    .map((item) => previewRow(item, options));
  preview.push({
    ward: stay.ward_name || stay.ward_code || "",
    start: dayOf(stay.end_date),
    end,
    days,
    amount: stayAmount(stay, options),
  });
  return {
    stays: payload,
    preview,
    total: preview.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
    newDays: days,
  };
}

/** The backend allows editing the stays of an approved package (a wrong ward or dates): it goes as a resubmission. */
export function canEditStays(row) {
  return row?.can_edit_stays === true && hasStays(row) && !isInactivePackageRow(row);
}

/** Rows of the edit form, from the stays the package has now: { ward (option value), from, to }. */
export function editRowsFromStays(row) {
  return staysOf(row).map((stay) => ({
    key: stay.stay_key,
    ward_code: stay.ward_code || "",
    ward_name: stay.ward_name || "",
    from: dayOf(stay.start_date),
    to: dayOf(stay.end_date),
  }));
}

/**
 * Edit the stays of an approved package: the full list the package should have. It replaces what
 * was approved and goes to the payer as a resubmission. rows = [{ ward_code, from, to }].
 * Returns { error } or { stays, preview, total }.
 */
export function planEditStays({ options, rows, admissionDay }) {
  const list = Array.isArray(rows) ? rows : [];
  if (!list.length) return { error: "At least one stay is needed" };
  const stays = [];
  for (const item of list) {
    const ward = findWardOption(options, item.ward_code);
    if (!ward) return { error: "Pick a ward for every stay" };
    const days = daysBetween(item.from, item.to);
    if (!Number.isFinite(days) || days < 1) return { error: "Every stay needs an end date after its start date" };
    if (admissionDay && dayOf(item.from) < dayOf(admissionDay)) return { error: "A stay cannot start before the admission date" };
    stays.push({ ward, start: dayOf(item.from), end: dayOf(item.to), days });
  }
  const ordered = [...stays].sort((a, b) => a.start.localeCompare(b.start));
  for (let i = 1; i < ordered.length; i += 1) {
    if (ordered[i].start < ordered[i - 1].end) return { error: "Stays cannot overlap (they may touch)" };
  }
  return {
    stays: ordered.map((stay) => ({
      start_date: stay.start,
      days: stay.days,
      stratification_details: {
        code: stay.ward.code,
        name: stay.ward.name,
        amount: Number(stay.ward.amount) || 0,
        currency: stay.ward.currency || "INR",
      },
    })),
    preview: ordered.map((stay) => ({
      ward: stay.ward.name || stay.ward.code,
      start: stay.start,
      end: stay.end,
      days: stay.days,
      amount: Number(stay.ward.amount) || 0,
    })),
    total: ordered.reduce((sum, stay) => sum + (Number(stay.ward.amount) || 0), 0),
  };
}

/**
 * Per-package Collapse for docs/questionnaires whenever status exposes packages.
 * Keeps first-submit flat UI until enhancement.known (unchanged).
 */
export function enhancementPackageSplit({
  enhancementKnown,
  packageCount = 0,
  submitType,
  hasNonEditablePackage = false,
} = {}) {
  if (!enhancementKnown || !(Number(packageCount) > 0)) return false;
  if (packageCount > 1) return true;
  if (hasNonEditablePackage) return true;
  if (isEnhancementSubmit(submitType)) return true;
  // Single known package: still split so docs/questionnaires stay in that panel.
  return true;
}

/**
 * Submit/Resubmit disabled only when the payer blocks and the form is clean.
 * Local package/doc/questionnaire edits re-enable resubmit without changing other gates.
 */
export function preauthSubmitDisabled({ canSubmit, formDirty } = {}) {
  if (formDirty) return false;
  return canSubmit === false;
}

/** Guard used inside submitPreAuthorization (mirrors button enable rules). */
export function preauthSubmitBlocked({ canSubmit, formDirty, preauthDone } = {}) {
  if (formDirty) return false;
  if (canSubmit === false) return true;
  if (preauthDone && canSubmit !== true) return true;
  return false;
}

/** 400 that means the page must reload status instead of treating submit as done. */
export function isSubmitRefreshError(message) {
  const text = String(message || "");
  return /please refresh/i.test(text) || /state has changed/i.test(text);
}

export function packageStatusTag(status) {
  const key = String(status || "new").toLowerCase();
  const color = {
    approved: "green",
    partially_approved: "gold",
    pending: "blue",
    queried: "orange",
    rejected: "red",
    cancelled: "default",
    superseded: "default",
    suspended: "default",
    new: "default",
  }[key] || "default";
  // Backend "superseded" is shown as suspended (read-only history row).
  const label = key === "superseded" ? "suspended" : key.replace(/_/g, " ");
  return { key, label, color };
}

/** Claim stays blocked while the latest pre-auth or enhancement request is pending or queried. */
export function claimAlreadySubmitted(source = {}) {
  if (!source || typeof source !== "object") return false;
  const reason = [
    source.blocked_reason,
    source.blockedReason,
    source.steps?.pre_authorization?.blocked_reason,
  ].filter(Boolean).join(" ");
  if (/claim already submitted/i.test(reason)) return true;
  if (source.claimCorrelationId || source.claimNumber || source.claim_number) return true;
  const status = String(
    source.steps?.claim?.status
    || source.progress?.claim?.status
    || source.claimStatus
    || ""
  ).toLowerCase();
  return Boolean(status) && status !== "not_started";
}

function requestRows(source) {
  const requests = source.preauthRequests
    || source.requests
    || source.steps?.pre_authorization?.requests
    || [];
  return Array.isArray(requests) ? requests : [];
}

function latestRequest(requests) {
  if (!requests.length) return null;
  const ranked = [...requests].sort((a, b) => Number(a.request_no || 0) - Number(b.request_no || 0));
  return ranked[ranked.length - 1];
}

const CANCELLABLE_PREAUTH = new Set(["pending", "query", "approved", "partial"]);

/** Shared cancel-reason options for wizard + dashboard. */
export const PREAUTH_CANCEL_REASONS = [
  { code: "TRT_NOT_REQUIRED", display: "Treatment not required" },
  { code: "BENEFICIARY_OPTED_OUT", display: "Beneficiary opted out" },
  { code: "DUPLICATE_REQUEST", display: "Duplicate request" },
  { code: "INCORRECT_PACKAGE", display: "Incorrect package selected" },
];

/** Cancel is offered only before a claim, and only when the payer reference exists. */
export function canOfferPreauthCancel({ outcome, authReference, claimSubmitted, cancelInFlight } = {}) {
  if (cancelInFlight) return false;
  if (claimSubmitted) return false;
  if (!String(authReference || "").trim()) return false;
  return CANCELLABLE_PREAUTH.has(String(outcome || ""));
}

/** Normalize payer/status strings into canOfferPreauthCancel outcome keys. */
export function normalizePreauthCancelOutcome(raw) {
  const text = String(raw || "").toLowerCase().replace(/[\s-]+/g, "_");
  if (!text) return "";
  if (/partial/.test(text)) return "partial";
  if (/approv/.test(text)) return "approved";
  if (/quer/.test(text) || /pended_for_information/.test(text)) return "query";
  if (/pend/.test(text)) return "pending";
  if (/cancel/.test(text)) return "cancelled";
  if (/reject/.test(text)) return "rejected";
  if (/not_submit|not_started/.test(text)) return "not_submitted";
  return text;
}

/** Intimation / auth reference from get-patient-preauth-status (or equivalent). */
export function preauthCancelIntimation(status) {
  return latestPreAuthNumber(status)
    || String(status?.authReference || status?.auth_reference || status?.intimationNumber || "").trim();
}

export function preauthCancelledClaimBlock(outcome) {
  return outcome === "cancelled" ? "Claim cannot be submitted: pre-auth was cancelled" : "";
}

/** True when some package of the pre-auth is approved (package_statuses rows). */
export function hasApprovedPackage(source = {}) {
  // patientDetails steps.pre_authorization carries the same rows as `packages`.
  const rows = source?.preauthPackages || source?.packageStatuses || source?.package_statuses || source?.packages || [];
  return (Array.isArray(rows) ? rows : []).some((row) => (
    ["approved", "partially_approved"].includes(String(row?.package_status || "").toLowerCase())
  ));
}

/**
 * Why the claim cannot go yet, or "". An enhancement still with the payer
 * (pending / queried) does not hold up the approved packages: they go to the
 * claim and the pending package stays behind. A pre-auth still open does block.
 */
export function claimEnhancementBlock(source = {}) {
  if (!source || typeof source !== "object") return "";
  const approvedGoesAhead = hasApprovedPackage(source);
  const open = latestRequest(requestRows(source));
  const status = String(open?.status || "").toLowerCase();
  if (open && (status === "pending" || status === "queried")) {
    const kind = String(open.submission_type || open.submit_type || open.type || "pre_auth").toLowerCase();
    const isEnhancement = kind.includes("enhancement");
    if (isEnhancement && approvedGoesAhead) return "";
    const label = isEnhancement ? "enhancement" : "pre-auth";
    return `Claim cannot be submitted: ${label} request ${open.request_no ?? ""} is still ${open.status}`.replace(/\s+/g, " ").trim();
  }
  if (approvedGoesAhead) return "";
  if (source.enhancement_pending === true || source.enhancementPending === true) {
    return "An enhancement request is still pending";
  }
  const submitType = String(
    source.submit_type || source.submitType || source.steps?.pre_authorization?.submit_type || ""
  );
  if (submitType === "enhancement_query_response") {
    return "An enhancement query is still open";
  }
  return "";
}

function storedDocUrl(uploads, code, packageCode) {
  const prefixed = packageCode ? uploads?.[`${packageCode}:${code}`] : null;
  const plain = uploads?.[code];
  return prefixed?.url || plain?.url || "";
}

/**
 * Documents still required before pre-auth submit.
 * An enhancement upload is stored as `packageCode:documentCode`.
 * Every selected package is checked so approved packages can be re-uploaded and resubmitted.
 */
export function missingPreAuthDocuments({
  enhancementSplit = false,
  mandatoryDocs = [],
  packageRows = [],
  packageAuth = {},
  docUploads = {},
} = {}) {
  if (!enhancementSplit) {
    return (mandatoryDocs || []).filter((doc) => doc?.code && !storedDocUrl(docUploads, doc.code));
  }
  const missing = [];
  const seen = new Set();
  (packageRows || [])
    .filter((row) => row?.package_code && !isInactivePackageRow(row))
    .forEach((row) => {
      const docs = packageAuth?.[row.package_code]?.mandatoryDocuments || [];
      docs.forEach((doc) => {
        if (!doc?.code || seen.has(doc.code)) return;
        if (storedDocUrl(docUploads, doc.code, row.package_code)) return;
        seen.add(doc.code);
        missing.push(doc);
      });
    });
  return missing;
}

export function isBiometricReauthError(err = {}) {
  const code = String(err.code || err.response?.data?.code || "");
  const message = String(err.message || err.response?.data?.message || "");
  return code === "BIOMETRIC_REAUTH_REQUIRED" || /BIOMETRIC_REAUTH_REQUIRED/i.test(message);
}

/**
 * Package codes the payer can take on a claim: approved or partially approved.
 * Superseded, cancelled, rejected and pending packages are not claimable.
 * Returns null when status has no package list yet (do not filter).
 * Returns an empty Set when packages exist but none are claimable (filter all coded rows out).
 */
export function claimablePackageCodes(packageStatuses) {
  const rows = Array.isArray(packageStatuses) ? packageStatuses : [];
  if (!rows.length) return null;
  const codes = rows
    .filter((row) => row?.package_code && /^(approved|partially_approved)$/.test(String(row.package_status || "").toLowerCase()))
    .map((row) => String(row.package_code));
  return new Set(codes);
}

/** Keep only claimable rows. Rows without a package_code (shared docs) are kept. */
export function keepClaimable(rows, codes) {
  const list = Array.isArray(rows) ? rows : [];
  if (!codes) return list;
  return list.filter((row) => !row?.package_code || codes.has(String(row.package_code)));
}

function positiveMoney(value) {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

function statusForm(status) {
  const nested = status?.values ?? status?.data?.values ?? null;
  if (nested && typeof nested === "object" && !Array.isArray(nested)) return nested;
  return {};
}

/**
 * Claim prefill from get-patient-preauth-status.
 * `approvedAmount` is the latest request. `total_approved_amount` is every approved package.
 */
export function preauthClaimSeed(status) {
  const form = statusForm(status);
  // The last submitted form can still list a removed / superseded package; the claim must not.
  const claimable = claimablePackageCodes(pickField(status, "package_statuses"));
  const packages = keepClaimable(
    (Array.isArray(form.selectedPackages) ? form.selectedPackages : []).filter((row) => row?.package_code),
    claimable,
  );
  const total = positiveMoney(status?.total_approved_amount ?? status?.data?.total_approved_amount);
  const packageSum = packages.reduce((sum, row) => sum + (Number(row.approved_amount) || 0), 0);
  const latest = positiveMoney(status?.approvedAmount ?? status?.approved ?? status?.data?.approvedAmount);
  const stay = Number(form.expectedLengthOfStayDays ?? form.lengthOfStay ?? form.actualLengthOfStayDays);
  return {
    bill: total ?? (packageSum > 0 ? packageSum : null) ?? latest,
    stay: Number.isFinite(stay) && stay > 0 ? stay : null,
    packages: packages.map((row) => ({
      package_code: row.package_code,
      package_name: row.procedures?.[0]?.display || row.package_name || row.package_code,
      category_code: row.category_code || "",
      stratification_allowed: row.stratification_allowed || "N",
      documents: (Array.isArray(row.documents) ? row.documents : []).filter((doc) => doc?.code || doc?.url),
    })),
    questionnaireAnswers: Array.isArray(form.questionnaire_answers) ? form.questionnaire_answers : [],
  };
}

export function enhancementCanResumePreauth(progress = {}) {
  if (claimAlreadySubmitted(progress)) return false;
  if (progress.enhancement_pending === true) return true;
  const pre = progress.steps?.pre_authorization || {};
  if (pre.enhancement_pending === true) return true;
  return claimEnhancementBlock(pre) !== "" || claimEnhancementBlock(progress) !== "";
}

/**
 * The latest pre-auth / enhancement request is with the payer (no answer yet):
 * nothing on the pre-auth page can be sent, so draft and authentication stay off.
 */
export function preauthRequestWithPayer(status = {}) {
  const rows = Array.isArray(status?.requests) ? status.requests : [];
  const last = rows[rows.length - 1];
  if (String(last?.status || "").toLowerCase() === "pending") return true;
  return status?.canSubmit === false && /still pending/i.test(String(status?.blockedReason || ""));
}
