import dayjs from "dayjs";

/** Benefit dates from whichever keys a get-policies row uses. */
export function policyPeriod(policy = {}) {
  const period = policy.benefitPeriod || policy.benefit_period || policy.period || {};
  const start = period.start || period.startDate || policy.startDate || policy.policyStartDate || policy.validFrom || policy.coverage_start || "";
  const end = period.end || period.endDate || policy.endDate || policy.policyEndDate || policy.validTo || policy.coverage_end || "";
  const day = (value) => {
    const text = String(value || "").trim();
    if (!text) return "";
    const parsed = dayjs(text);
    return parsed.isValid() ? parsed.format("YYYY-MM-DD") : "";
  };
  return { start: day(start), end: day(end) };
}

/** Empty when Use this is allowed. Inactive or outside the benefit period is blocked. */
export function policyUseBlock(policy = {}, today = dayjs().format("YYYY-MM-DD")) {
  const status = String(policy?.status || "active").trim().toLowerCase();
  if (status && !["active", "in-force", "inforce", "in force"].includes(status)) {
    return `Policy is ${policy.status}`;
  }
  const { start, end } = policyPeriod(policy);
  if (start && today < start) return `Policy starts ${start}`;
  if (end && today > end) return `Policy ended ${end}`;
  return "";
}

export const NO_ACTIVE_SCHEME_MESSAGE = "Not eligible under any active scheme";
export const COVERAGE_PENDING_MESSAGE = "Coverage eligibility response not received yet. Refresh again.";
export const PLAN_PENDING_MESSAGE = "Fetching the plan from the payer…";
export const PLAN_TIMEOUT_MESSAGE = "No answer from the payer, check again in a while";
export const PLAN_EMPTY_MESSAGE = "Insurance plan not found in payer response. Check policyNumber / payer with support.";
export const DISCOVERY_EMPTY_MESSAGE = "No policy found via discovery. Treat as cash or check with the payer.";

/**
 * Value for `policyNumber` on validation / plan / pre-auth.
 * get-policies: use `productid` (live cards send a display string in productname).
 * Discovery: use `policy_number` from the discovery result.
 */
export function policyNumberFromPolicy(row = {}) {
  const fromDiscovery = String(row.policy_number || row.policyNumber || "").trim();
  if (fromDiscovery) return fromDiscovery;
  const productid = String(row.productid || row.productId || "").trim();
  if (productid) return productid;
  return String(row.productname || row.productName || row.plan || "").trim();
}

/** Clinic hfrId when present; otherwise the env/sandbox provider id. */
export function resolveNhcxProviderId(clinic, fallback = "") {
  const fromClinic = String(
    clinic?.hfrId
    || clinic?.hfr_id
    || clinic?.hm_hfr_id
    || clinic?.hm_hfrId
    || clinic?.providerId
    || clinic?.hm_provider_id
    || "",
  ).trim();
  return fromClinic || String(fallback || "").trim();
}

/** Coverage result. `policy_active` wins when the backend sends it. */
export function coverageFromResult(result = {}) {
  const details = Array.isArray(result.eligibility_details) ? result.eligibility_details : [];
  const first = details[0] || {};
  const legacyActive = first.inforce !== false && String(result.status || "active").toLowerCase() !== "inactive";
  const active = typeof result.policy_active === "boolean" ? result.policy_active : legacyActive;
  const day = (value) => {
    const text = String(value || "").trim();
    if (!text) return "";
    const parsed = dayjs(text);
    return parsed.isValid() ? parsed.format("YYYY-MM-DD") : text;
  };
  return {
    active,
    message: active ? "" : (result.message || result.inactive_reason || "Policy Inactive / Expired. Beneficiary is not eligible."),
    planName: result.plan_name || result.plan || "",
    coverageStatus: result.coverage_status || (active ? "active" : ""),
    start: day(result.start_date),
    end: day(result.end_date),
    sumInsured: result.sum_insured ?? result.sumInsured ?? "",
    utilised: result.utilised_amount ?? result.utilisedAmount ?? "",
    balance: result.balance_amount ?? result.balanceAmount ?? "",
  };
}

function errMessage(err) {
  return String(err?.response?.data?.message || err?.message || "");
}

function errStatus(err) {
  return Number(err?.response?.status || err?.status || 0);
}

/**
 * get-policies never returns an empty list. When the payer has no scheme for the
 * beneficiary the wrapper answers 400 with NHCX-1016, so that is "none found",
 * not a failed call — the caller falls back to discovery.
 */
export function noPoliciesFound(err) {
  if (!err) return false;
  if (errStatus(err) !== 400) return false;
  const message = errMessage(err);
  return /NHCX-1016/i.test(message) || /no policies found/i.test(message);
}

/** A missing payer callback is pending, not a failed coverage check. */
export function eligibilityResultPending(err) {
  if (!err) return false;
  const status = errStatus(err);
  const message = errMessage(err);
  return status === 404 || /not received yet/i.test(message);
}

/** get-patient-insurance-plan: plan not cached yet — request insurance-plan then poll. */
export function insurancePlanPending(err) {
  if (!err) return false;
  const message = errMessage(err);
  if (/not found in payer response/i.test(message)) return false;
  return errStatus(err) === 404 || /not received yet/i.test(message) || /insurance plan response not received/i.test(message);
}

/** Callback arrived but had no InsurancePlan — do not loop insurance-plan. */
export function insurancePlanEmpty(err) {
  if (!err) return false;
  return /not found in payer response/i.test(errMessage(err));
}

/** Policies from discovery get-coverage-eligibility-result. */
export function discoveryPoliciesFromResult(result = {}) {
  const rows = Array.isArray(result?.policies)
    ? result.policies
    : (Array.isArray(result?.data?.policies) ? result.data.policies : []);
  return rows.map((row) => ({
    policy_number: String(row?.policy_number || row?.policyNumber || "").trim(),
    policy_active: row?.policy_active !== false,
    coverage_status: row?.coverage_status || "",
    start_date: row?.start_date || "",
    end_date: row?.end_date || "",
    inactive_reason: row?.inactive_reason || "",
    disposition: row?.disposition || result?.disposition || "",
  })).filter((row) => row.policy_number);
}

/** Empty unless the selected packages are above the wallet. Null means unknown. */
export function walletLimitMessage(result = {}) {
  if (result?.packages_within_wallet !== false) return "";
  return result.wallet_message || "Selected packages are above the wallet balance.";
}

export function normalizePayerList(payload) {
  const rows = Array.isArray(payload)
    ? payload
    : (payload?.participants || payload?.payers || payload?.data || []);
  if (!Array.isArray(rows)) return [];
  return rows.map((row) => ({
    id: String(row?.payerid || row?.payerId || row?.participantcode || row?.code || ""),
    name: String(row?.name || row?.participantname || row?.payerName || row?.payerid || "Payer"),
  })).filter((row) => row.id);
}

/**
 * Poll an async NHCX getter until it returns or times out.
 * `isPending(err, value)` — when err is set, return true to keep polling; when value is set, return true if still waiting.
 */
export async function pollUntil({
  attempt,
  isPending = eligibilityResultPending,
  intervalMs = 4000,
  maxMs = 90000,
} = {}) {
  if (typeof attempt !== "function") throw new Error("pollUntil requires attempt");
  const started = Date.now();
  let lastErr;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      const value = await attempt();
      if (isPending(null, value)) {
        /* still waiting on a soft pending value */
      } else {
        return value;
      }
    } catch (e) {
      lastErr = e;
      if (!isPending(e)) throw e;
    }
    if (Date.now() - started >= maxMs) {
      const timeout = new Error(PLAN_TIMEOUT_MESSAGE);
      timeout.code = "POLL_TIMEOUT";
      timeout.cause = lastErr;
      throw timeout;
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}
