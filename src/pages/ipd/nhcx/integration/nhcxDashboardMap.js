/**
 * @file nhcxDashboardMap.js
 * @description Normalize NHCX hospital dashboard rows and map patientDetails
 *   progress onto wizard resume targets (beats / step).
 * @module Features/NHCX/integration
 */
import { BEAT_STATUS } from "../case/cashlessCaseModel";
import { OUTCOME } from "./nhcxStatus";
import { NHCX_DUMMY_PAYER } from "../api/nhcxClient";
import {
  claimAlreadySubmitted,
  claimEnhancementBlock,
  hasApprovedPackage,
  normalizePreauthCancelOutcome,
} from "./nhcxEnhancement";
import { cyclicClaimReady, readCyclicSessionStep } from "./nhcxCyclic";

/** Accept array or `{ data|patients|items|rows: [] }` from GET /dashboard. */
export function normalizeDashboardRows(raw) {
  if (Array.isArray(raw)) return raw;
  if (!raw || typeof raw !== "object") return [];
  for (const key of ["data", "patients", "items", "rows", "content", "list"]) {
    if (Array.isArray(raw[key])) return raw[key];
  }
  if (raw.data && typeof raw.data === "object") {
    for (const key of ["patients", "items", "rows", "content", "list"]) {
      if (Array.isArray(raw.data[key])) return raw.data[key];
    }
  }
  return [];
}

/**
 * patientDetails may return selected packages as:
 *   - top-level `selected_package: { "0": pkg, "1": pkg }`
 *   - `selected_package: [pkg]`
 *   - `progress.selected_package.data: [pkg]`
 *   - a single package object with `package_code`
 */
export function extractSelectedPackageList(progress = {}) {
  const candidates = [
    progress.selected_package,
    progress.selectedPackage,
    progress.progress?.selected_package?.data,
    progress.progress?.selected_package,
    progress.progress?.selectedPackage?.data,
  ];
  for (const c of candidates) {
    if (!c) continue;
    if (Array.isArray(c)) return c.filter((x) => x && typeof x === "object");
    if (Array.isArray(c.data)) return c.data.filter((x) => x && typeof x === "object");
    if (typeof c === "object") {
      if (c.package_code || c.packageCode) return [c];
      const vals = Object.values(c).filter(
        (v) => v && typeof v === "object" && (v.package_code || v.packageCode),
      );
      if (vals.length) return vals;
    }
  }
  return [];
}

/** Cart / case-meta rows with amount taken from stratification_details when present. */
export function toCartRowsFromPackages(pkgs = []) {
  return (Array.isArray(pkgs) ? pkgs : [])
    .map((p) => {
      if (!p || typeof p !== "object") return null;
      const strat = p.stratification_details || p.stratificationDetails || null;
      const amount =
        Number(strat?.amount ?? p.amount ?? p.rate ?? 0) || 0;
      const package_code = String(p.package_code || p.packageCode || "").trim();
      if (!package_code) return null;
      return {
        package_code,
        package_name:
          p.package_name ||
          p.package_display ||
          p.packageName ||
          package_code,
        category_code: p.category_code || p.categoryCode || "",
        category_name: p.category_name || p.categoryName || "",
        stratification_allowed:
          p.stratification_allowed ||
          p.condition?.stratification_allowed ||
          (strat ? "Y" : "N"),
        amount,
        ...(strat
          ? {
              stratification_details: {
                code: strat.code || "",
                name: strat.name || "",
                amount: Number(strat.amount) || amount,
                currency: strat.currency || "INR",
              },
            }
          : {}),
        ...(Array.isArray(p.rates) ? { rates: p.rates } : {}),
      };
    })
    .filter(Boolean);
}

/** Re-hydrate a cart row that was persisted without top-level `amount` / `package_name`. */
export function hydrateCartRow(row = {}) {
  if (!row || typeof row !== "object") return null;
  const strat = row.stratification_details || row.stratificationDetails || null;
  const package_code = String(row.package_code || row.packageCode || "").trim();
  if (!package_code) return null;
  const amount =
    Number(row.amount ?? strat?.amount ?? row.rate ?? 0) || 0;
  return {
    ...row,
    package_code,
    package_name:
      row.package_name ||
      row.package_display ||
      row.packageName ||
      package_code,
    category_code: row.category_code || row.categoryCode || "",
    amount,
    ...(strat
      ? {
          stratification_details: {
            code: strat.code || "",
            name: strat.name || "",
            amount: Number(strat.amount) || amount,
            currency: strat.currency || "INR",
          },
        }
      : {}),
  };
}

export function cartRowsAmount(rows = []) {
  return (Array.isArray(rows) ? rows : []).reduce(
    (sum, row) => sum + (Number(hydrateCartRow(row)?.amount) || 0),
    0,
  );
}

function savedClinicalFromProgress(progress = {}) {
  const bags = [
    progress.values,
    progress.data?.values,
    progress.progress?.claim?.data?.values,
    progress.progress?.claim?.values,
    progress.progress?.pre_authorization?.data?.values,
    progress.progress?.pre_auth?.data?.values,
    progress.progress?.preauth?.data?.values,
  ];
  return bags.find((v) => (
    v && typeof v === "object" && !Array.isArray(v)
    && (Array.isArray(v.questionnaire_answers) || Array.isArray(v.documents))
  )) || null;
}

/** Case meta fields to seed when opening a wizard from patientDetails. */
export function metaFromProgress(progress = {}) {
  const cart = toCartRowsFromPackages(extractSelectedPackageList(progress));
  const payer = progress.payer || progress.progress?.policy?.data || {};
  const packageEstimate = cartRowsAmount(cart);
  const first = cart[0];
  const cov = progress.progress?.coverage_eligibility || progress.coverage_eligibility;
  const covData = cov?.data && typeof cov.data === "object" ? cov.data : null;
  const saved = savedClinicalFromProgress(progress);
  return {
    // NHCX already has an admission (is_admit 1); the wizard checks IPD against it on the Admission step.
    nhcxIsAdmit: progress.is_admit === 1 || progress.is_admit === true,
    memberid: payer.memberid || progress.pmjayMemberId || "",
    payerid: payer.payerid || "",
    productid: payer.productid || "",
    productname: payer.productname || "",
    processingid: payer.processingid || "",
    policyNumber: payer.productid || progress.policyNumber || "",
    ...(Array.isArray(covData?.eligibility_details) ? { authRequirements: covData } : {}),
    ...(Array.isArray(saved?.questionnaire_answers) ? { questionnaire_answers: saved.questionnaire_answers } : {}),
    ...(Array.isArray(saved?.documents) ? { prefilledDocuments: saved.documents } : {}),
    ...(saved?.admissionDate ? { admissionDate: saved.admissionDate } : {}),
    ...(newbornFromProgress(progress) ? { newborn: newbornFromProgress(progress) } : {}),
    /* Newborn: the case's patientName is the beneficiary parent (the child is in newborn). */
    ...(newbornFromProgress(progress)?.is_newborn && (progress.patientName || progress.patient_name)
      ? { beneficiaryName: progress.patientName || progress.patient_name }
      : {}),
    ...(first
      ? {
          package_code: first.package_code,
          selectedPackages: cart,
          packageEstimate,
          selectedPlanPackages: extractSelectedPackageList(progress),
        }
      : {}),
    ...preauthEnhancementMeta(progress),
    ...cyclicMetaFromProgress(progress),
  };
}

function cyclicMetaFromProgress(progress = {}) {
  const step = readCyclicSessionStep(progress);
  if (!step) return {};
  const bio = progress.bio_auth || progress.data?.bio_auth || null;
  return {
    cyclicSession: step,
    ...(bio ? { cyclicBioAuth: bio } : {}),
  };
}

/** NHCX admission beat only — not IPD HIS ward/bed/admissionId. */
function admissionDoneFromProgress(progress = {}) {
  if (progress.is_admit === 1 || progress.is_admit === true) return true;
  const status = String(progress.steps?.admission?.status || "").toLowerCase();
  return status === "completed" || status === "done";
}

function preauthStep(progress) {
  return progress?.steps?.pre_authorization
    || progress?.progress?.pre_authorization
    || {};
}

/** True when NHCX pre-auth has not been started/submitted yet (ignore IPD admission). */
export function isPreauthNotStarted(progress = {}) {
  const step = preauthStep(progress);
  const nested = progress?.progress?.pre_auth || progress?.pre_auth || {};
  const status = String(step.status || nested.status || "").toLowerCase();
  if (status === "not_started") return true;
  const requests = Array.isArray(step.requests) ? step.requests : [];
  const packages = Array.isArray(step.packages) ? step.packages : [];
  const hasApprovedPackage = packages.some((row) => {
    const st = String(row?.package_status || row?.status || "").toLowerCase();
    return st === "approved" || st === "partially_approved";
  });
  const approvedAmount = Number(
    step.total_approved_amount
    ?? progress.financials?.pre_auth_approved_amount
    ?? 0,
  );
  const hasActivity = requests.length > 0 || hasApprovedPackage || approvedAmount > 0;
  if (hasActivity) return false;
  return !status || status === "not_started";
}

/** patientDetails fields the claim step and resume use for a pending enhancement. */
function preauthEnhancementMeta(progress = {}) {
  const step = preauthStep(progress);
  const packages = Array.isArray(step.packages) ? step.packages : [];
  const requests = Array.isArray(step.requests) ? step.requests : [];
  const total = Number(step.total_approved_amount ?? progress.financials?.pre_auth_approved_amount);
  const pending = progress.enhancement_pending === true || step.enhancement_pending === true;
  const submitType = step.submit_type || null;
  const blockedReason = String(step.blocked_reason || "");
  if (!packages.length && !requests.length && !pending && !(total > 0) && !submitType && !blockedReason) return {};
  return {
    enhancementPending: pending || claimEnhancementBlock(step) !== "",
    preauthPackages: packages,
    preauthRequests: requests,
    ...(submitType ? { submitType } : {}),
    ...(blockedReason ? { blockedReason } : {}),
    ...(Number.isFinite(total) && total > 0 ? { totalApprovedAmount: total } : {}),
  };
}

function newbornFromProgress(progress = {}) {
  if (progress.newborn && typeof progress.newborn === "object") return progress.newborn;
  if (progress.is_newborn === true) return { is_newborn: true };
  return null;
}

/**
 * True only when the backend sent a real boolean true.
 * Dashboard row: can_acknowledge.
 * patientDetails: steps.payment or progress.payment_notice.
 * Payment status: data.can_acknowledge (also the unwrapped object).
 */
export function canAcknowledgePayment(source) {
  if (!source || typeof source !== "object") return false;
  if (source.can_acknowledge === true) return true;
  if (source.data?.can_acknowledge === true) return true;
  if (source.steps?.payment?.can_acknowledge === true) return true;
  if (source.progress?.payment_notice?.can_acknowledge === true) return true;
  return false;
}

/** `erroneous` from claim status, payment status, or payment acknowledgment. */
export function readErroneous(source) {
  if (!source || typeof source !== "object") return null;
  const bag = source.erroneous || source.data?.erroneous;
  if (!bag || typeof bag !== "object" || Array.isArray(bag)) return null;
  return bag;
}

/** Supporting document code for an erroneous claim (category INF / code INF in the Task bundle). */
export const ERRONEOUS_DOCUMENT_CODE = "INF";

/** The balance form is open only when the backend says this claim can be raised. */
export function canRaiseErroneous(erroneous) {
  if (!erroneous || erroneous.eligible !== true) return false;
  const status = String(erroneous.status || "not_raised").toLowerCase();
  return status === "not_raised" || status === "error";
}

/** Empty string when the balance is inside 0 and max_amount. */
export function erroneousAmountError(erroneous, amount) {
  const value = Number(amount);
  const max = Number(erroneous?.max_amount);
  if (!Number.isFinite(value) || value <= 0) return "Enter a balance amount greater than 0";
  if (Number.isFinite(max) && value > max) {
    return `Amount cannot be more than ${max} (claimed ${erroneous.claimed_amount} - approved ${erroneous.approved_amount})`;
  }
  return "";
}

/** Empty string when a supporting document is picked - it is mandatory for an erroneous claim. */
export function erroneousDocumentError(file) {
  return file ? "" : "Upload a supporting document";
}

/** Map one dashboard row into a stable list-row shape for the policy table. */
export function mapDashboardRow(row = {}, index = 0) {
  const uniqueId = row.unique_id || row.uniqueId || row.episodeId || "";
  const patientId = row.patient_unique_id || row.patientUniqueId || row.patientId || "";
  const overall = String(row.overall_status || row.overallStatus || row.status || "").toLowerCase();
  const stage = String(row.current_stage || row.currentStage || row.stage || "").toLowerCase();
  const pkgs = extractSelectedPackageList(row);
  /* Newborn case: shown under the child; patientName is the beneficiary parent. */
  const newborn = row.newborn?.is_newborn === true ? row.newborn : null;
  const caseName = row.patientName || row.patient_name || row.name || "";
  return {
    id: uniqueId || `nhcx-${patientId || index}`,
    source: "nhcx",
    unique_id: String(uniqueId || ""),
    patientId: patientId != null ? String(patientId) : "",
    patientName: (newborn?.child_name || caseName) || "—",
    beneficiaryName: newborn ? caseName || null : null,
    uhid: row.uhid || row.uhidNumber || "",
    abhaNumber: row.abhaNumber || row.abhanumber || row.abha || "",
    mobile: row.mobile || row.mobileNo || row.mobilenumber || "",
    age: row.age,
    gender: row.gender,
    pmjayMemberId: row.pmjayMemberId || row.memberid || "",
    policyNo: row.policyNo || row.policyNumber || row.pmjayMemberId || uniqueId || "—",
    payerName: row.payer?.name || row.payerName || row.productname || "NHCX",
    planName: pkgs[0]?.package_name || row.selected_package?.package_name || row.planName || stage || "Cashless",
    policyType: "Government Scheme",
    relation: newborn
      ? (newborn.parent_relation ? `Child of ${newborn.parent_relation}` : "Child")
      : "Self",
    current_stage: stage,
    overall_status: overall,
    admitted_at: row.admitted_at || row.admittedAt || row.updatedAt || null,
    updatedAt: row.admitted_at || row.admittedAt || row.updatedAt || null,
    isActive: overall !== "closed" && overall !== "rejected",
    can_acknowledge: row.can_acknowledge === true,
    enhancement_pending: row.enhancement_pending === true,
    pending_communications: Number(row.pending_communications ?? row.pendingCommunications) || 0,
    newborn: row.newborn?.is_newborn === true || row.is_newborn === true,
    child_index: row.newborn?.child_index ?? row.child_index,
    newbornParentId: row.newborn?.parent_patient_unique_id ?? null,
    approved_amount: row.approved_amount ?? null,
    tat: Array.isArray(row.tat) ? row.tat : [],
    is_delete: row.is_delete === 1 || row.is_delete === true || row.is_delete === "1" ? 1 : 0,
    can_delete: row.can_delete === true,
    raw: row,
  };
}

/** Soft-deleted dashboard row (`is_delete === 1`). */
export function isDeletedDashboardRow(row = {}) {
  const value = row?.is_delete ?? row?.raw?.is_delete;
  return value === 1 || value === true || value === "1";
}

/**
 * The whole case is cancelled: the dashboard says so, or every live package is cancelled.
 * Rejected is not cancelled (a rejected pre-auth can still be resubmitted).
 */
export function isCancelledEpisode(row = {}) {
  const raw = row?.raw && typeof row.raw === "object" ? { ...row.raw, ...row } : (row || {});
  if (/cancel/.test(String(raw.overall_status || "").toLowerCase())) return true;
  if (claimAlreadySubmitted(raw)) return false;
  const step = raw.steps?.pre_authorization || raw.pre_authorization || {};
  const packages = Array.isArray(step.packages) ? step.packages : [];
  const live = packages.filter((p) => String(p?.package_status || p?.status || "").toLowerCase() !== "superseded");
  if (live.length) {
    return live.every((p) => /cancel/.test(String(p?.package_status || p?.status || "").toLowerCase()));
  }
  const explicit = String(
    raw.pre_auth_status || raw.preauth_status || raw.pre_authorization_status || step.status || "",
  ).toLowerCase();
  return /cancel/.test(explicit);
}

/** Cashless chip category from dashboard overall_status / stage. */
export function dashboardCashlessCategory(row) {
  const overall = String(row?.overall_status || "").toLowerCase();
  const stage = String(row?.current_stage || "").toLowerCase();
  if (!overall && !stage && !(Number(row?.pending_communications) > 0)) return "not_started";
  if (Number(row?.pending_communications) > 0) return "attention";
  if (overall === "cancelled") return "cancelled";
  if (/settled|paid|completed|done|closed/.test(overall) || /payment|settled/.test(stage)) return "done";
  if (/reject|fail|error|query|attention|pend/.test(overall)) return "attention";
  if (/progress|in_progress|active/.test(overall) || stage) return "in_progress";
  return "not_started";
}

/**
 * Whether the dashboard row may show Cancel (pre-auth already sent, claim not filed).
 * Final gate still uses get-patient-preauth-status + canOfferPreauthCancel on click.
 */
export function dashboardRowMayCancelPreauth(row = {}) {
  if (!String(row?.unique_id || "").trim()) return false;
  const source = row.raw && typeof row.raw === "object" ? { ...row, ...row.raw } : row;
  if (claimAlreadySubmitted(source)) return false;
  const cat = dashboardCashlessCategory(row);
  if (cat === "not_started" || cat === "cancelled" || cat === "done") return false;
  const explicit = normalizePreauthCancelOutcome(
    source.pre_auth_status
    || source.preauth_status
    || source.pre_authorization_status
    || source.steps?.pre_authorization?.status
    || source.pre_authorization?.status
    || "",
  );
  if (explicit === "not_submitted" || explicit === "cancelled" || explicit === "rejected") return false;
  if (explicit === "approved" || explicit === "partial" || explicit === "pending" || explicit === "query") {
    return true;
  }
  const stage = String(row.current_stage || source.current_stage || "").toLowerCase();
  if (/payment|settled/.test(stage)) return false;
  return cat === "in_progress" || cat === "attention";
}

/**
 * Which cashless beat to land on after patientDetails.
 * Record steps (Patient/Plan/Coverage) are treated as done when resuming an episode.
 */
export function resumeBeatFromProgress(progress = {}) {
  const stage = String(progress.current_stage || progress.currentStage || "").toLowerCase();
  const timeline = Array.isArray(progress.timeline) ? progress.timeline : [];
  const financials = progress.financials || {};
  const pkgs = extractSelectedPackageList(progress);
  const pkgDone =
    pkgs.length > 0 ||
    progress.progress?.selected_package?.success === true ||
    String(progress.progress?.selected_package?.status || "").toLowerCase() === "completed";
  const hasTimeline = (needle, status) =>
    timeline.some((t) => {
      const type = String(t.request_type || t.type || "").toLowerCase();
      const st = String(t.status || "").toLowerCase();
      if (!type.includes(needle)) return false;
      return status ? st === status || st.includes(status) : true;
    });

  if (/payment/.test(stage) || /settled/.test(stage) || financials.fully_received) return "payment";
  // Approval sets current_stage to claim before the claim is submitted. Resume
  // stays on claim only after the claim request itself has been sent.
  if (claimAlreadySubmitted(progress)) return "claim";
  const preauth = preauthStep(progress);
  const preauthSubmitType = String(preauth.submit_type || preauth.submitType || "");
  // An enhancement still with the payer keeps the case on Pre-auth only when
  // nothing is approved yet: approved packages go ahead (admission, cycles, claim).
  if (
    !hasApprovedPackage(preauth)
    && (progress.enhancement_pending === true
    || preauth.enhancement_pending === true
    || preauthSubmitType === "enhancement"
    || preauthSubmitType === "enhancement_query_response"
    || claimEnhancementBlock(progress)
    || claimEnhancementBlock(preauth))
  ) {
    return "preauth";
  }
  const preauthOpen = isPreauthNotStarted(progress);
  const cyclicStep = readCyclicSessionStep(progress);
  const admitted = NHCX_DUMMY_PAYER || admissionDoneFromProgress(progress);
  // Do not jump to claim/cycles from IPD or NHCX admission while pre-auth is still open.
  if (cyclicStep && admitted && !claimAlreadySubmitted(progress) && !preauthOpen) {
    if (!cyclicClaimReady(cyclicStep)) return "cycles";
    if (/claim/.test(stage) || String(progress.current_step || "").toLowerCase() === "claim") return "claim";
    return "claim";
  }
  if (/discharge/.test(stage)) return preauthOpen ? "preauth" : (NHCX_DUMMY_PAYER ? "claim" : "discharge");
  if (/ot|lab|in_?stay|encounter/.test(stage)) return preauthOpen ? "preauth" : (NHCX_DUMMY_PAYER ? "claim" : "ot_labs");
  if (
    hasTimeline("pre_auth", "approved") ||
    hasTimeline("preauth", "approved") ||
    Number(financials.pre_auth_approved_amount) > 0
  ) {
    // Dummy payer: no HIS admission/OT/discharge — cyclic packages open Cycles.
    if (NHCX_DUMMY_PAYER) return cyclicStep ? "cycles" : "claim";
    return admissionDoneFromProgress(progress) && cyclicStep
      ? (cyclicClaimReady(cyclicStep) ? "claim" : "cycles")
      : "admission";
  }
  if (/pre_?auth/.test(stage) || (/claim/.test(stage) && preauthOpen)) return "preauth";
  // Auth-requirements coverage already completed → Pre-auth form (skip Auth requirements UI).
  const covElig = progress.progress?.coverage_eligibility || progress.coverage_eligibility;
  const covDone =
    covElig &&
    (covElig.success === true || String(covElig.status || "").toLowerCase() === "completed");
  if (covDone) {
    const purpose = String(covElig.data?.purpose || covElig.purpose || "").toLowerCase();
    const hasDetails = Array.isArray(covElig.data?.eligibility_details) && covElig.data.eligibility_details.length > 0;
    if (!purpose || purpose === "auth-requirements" || hasDetails) return "preauth";
  }
  // Package confirmed on the server → land on Auth requirements (coverage-eligibility auth-requirements).
  if (pkgDone || /package|insurance_?plan|auth.?req/.test(stage)) return "auth_requirements";
  // Coverage validation not started yet → Coverage, not Package.
  const coveragePending = [
    progress.progress?.validation_coverage_eligibility,
    progress.progress?.coverage_eligibility,
    progress.steps?.coverage_eligibility,
  ].every((node) => {
    const status = String(node?.status || "").toLowerCase();
    return !node || !status || status === "not_started";
  });
  if (!pkgDone && coveragePending) return "eligibility";
  if (/coverage|eligib|discover|policy/.test(stage)) return "package";
  return "package";
}

/** Build beat patches so the meter shows completed work from patientDetails. */
export function beatPatchesFromProgress(progress = {}) {
  const target = resumeBeatFromProgress(progress);
  const order = [
    "registration",
    "discovery",
    "eligibility",
    "package",
    "auth_requirements",
    "preauth",
    "preauth_tracking",
    "admission",
    "cycles",
    "ot_labs",
    "discharge",
    "claim",
    "payment",
  ];
  const targetIdx = order.indexOf(target);
  const patches = {};
  const approved =
    Number(progress.financials?.pre_auth_approved_amount) > 0
      ? Number(progress.financials.pre_auth_approved_amount)
      : undefined;
  const cart = toCartRowsFromPackages(extractSelectedPackageList(progress));
  const packageEstimate = cartRowsAmount(cart);
  const first = cart[0];

  order.forEach((key, idx) => {
    if (idx < targetIdx) {
      patches[key] = {
        status: BEAT_STATUS.DONE,
        label:
          key === "preauth_tracking" && approved != null
            ? `Sanctioned · ₹${approved}`
            : key === "package" && first
              ? first.package_name || first.package_code
              : undefined,
        outcome: key === "preauth_tracking" ? OUTCOME.APPROVED : undefined,
        meta:
          key === "preauth_tracking" && approved != null
            ? { approved }
            : key === "package" && first
              ? {
                  packageCode: first.package_code,
                  packageName: first.package_name,
                  rate: packageEstimate,
                  selectedPackages: cart,
                  cart,
                }
              : undefined,
      };
    } else if (idx === targetIdx) {
      patches[key] = { status: BEAT_STATUS.IN_PROGRESS, label: "In progress" };
    }
  });
  return { targetBeat: target, patches };
}

export function prefillFromProgress(progress = {}) {
  return {
    patientId: String(progress.patient_unique_id || progress.patientUniqueId || ""),
    patientName: progress.patientName || "",
    uhid: progress.uhid || "",
    gender: progress.gender == null ? "" : String(progress.gender),
    age: progress.age == null ? "" : String(progress.age),
    patientMobile: progress.mobile || "",
    abhaNumber: progress.abhaNumber || progress.abhanumber || "",
    memberId: progress.pmjayMemberId || progress.payer?.memberid || "",
    cashless: true,
    nhcxPolicySelected: true,
    provisionalDiagnosis: progress.provisionalDiagnosis || "",
  };
}
