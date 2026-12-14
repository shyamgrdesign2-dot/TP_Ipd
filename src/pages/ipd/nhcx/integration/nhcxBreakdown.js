/**
 * @file nhcxBreakdown.js
 * @description Pure mapper for the dashboard "Breakdown" drawer. Folds patientDetails,
 *   claim status, payment status and the document list into one summary of a cashless
 *   episode (patient, packages, documents, money, timeline). Tolerant of the many
 *   field names the backend uses; every value may be missing.
 * @module Features/NHCX/integration
 */
import { extractSelectedPackageList, isCancelledEpisode, readErroneous, toCartRowsFromPackages } from "./nhcxDashboardMap";

const num = (v) => {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const unwrap = (res) => (
  res?.data && typeof res.data === "object" && !Array.isArray(res.data) ? res.data : (res || {})
);

const lower = (v) => String(v || "").toLowerCase();

/** Friendly label for a timeline request_type such as "pre_auth_onsubmit". */
export function timelineLabel(type) {
  const t = lower(type);
  if (t.includes("coverage")) return "Coverage / eligibility";
  if (t.includes("enhancement")) return "Pre-auth enhancement";
  if (t.includes("pre_auth") || t.includes("preauth")) return "Pre-authorisation";
  if (t.includes("claim_arbitration") || t.includes("erroneous")) return "Erroneous claim";
  if (t.includes("claim")) return "Claim";
  if (t.includes("payment")) return "Payment notice";
  if (t.includes("communication") || t.includes("query")) return "Query / communication";
  if (t.includes("cancel")) return "Pre-auth cancelled";
  return String(type || "Event").replace(/_/g, " ");
}

export function timelineTone(status) {
  const s = lower(status);
  if (/approv|settled|paid|complete|success|acknowledg|recorded/.test(s)) return "green";
  if (/reject|fail|error|cancel/.test(s)) return "red";
  if (/query|pending|process|partial/.test(s)) return "orange";
  return "blue";
}

function findTimeline(timeline, needle, statusRe) {
  const hits = timeline.filter((t) => {
    const type = lower(t.request_type || t.type);
    return type.includes(needle) && (!statusRe || statusRe.test(lower(t.status)));
  });
  return hits.length ? hits[hits.length - 1] : null;
}

function documentRows(progress, listed) {
  const rows = [];
  const seen = new Set();
  const push = (d, stage) => {
    if (!d || typeof d !== "object") return;
    // Document name first; the file name only when the name is blank.
    const name = [d.name, d.title, d.document_name, d.fileName, d.file_name, d.type]
      .map((v) => String(v ?? "").trim())
      .find(Boolean) || "Document";
    const key = `${d.preview_url || d.previewUrl || d.url || d.id || ""}|${name}`;
    if (seen.has(key)) return;
    seen.add(key);
    // documents/list sends a viewable `preview_url`; older sources only carry `url`.
    const viewUrl = [d.preview_url, d.previewUrl, d.url]
      .map((v) => String(v ?? "").trim())
      .find((v) => /^https?:/i.test(v)) || "";
    rows.push({
      key,
      name: String(name),
      type: String(d.document_type || d.documentType || d.category || d.label || d.purpose || ""),
      stage: String(d.stage || stage || ""),
      url: viewUrl,
      at: d.uploaded_at || d.uploadedAt || d.created_at || d.createdAt || null,
    });
  };
  (Array.isArray(listed) ? listed : []).forEach((d) => push(d));
  [
    ["claim", progress.progress?.claim?.data?.values?.documents],
    ["pre-auth", progress.progress?.pre_authorization?.data?.values?.documents],
    ["", progress.values?.documents],
  ].forEach(([stage, arr]) => (Array.isArray(arr) ? arr.forEach((d) => push(d, stage)) : null));
  return rows;
}

/**
 * @param {{ progress?: object, claim?: object, payment?: object, documents?: object[], row?: object }} input
 */
export function buildBreakdown({ progress = {}, claim = null, payment = null, documents = [], row = {} } = {}) {
  const fin = progress.financials || {};
  const claimData = unwrap(claim);
  const payData = unwrap(payment);
  const step = progress.steps?.pre_authorization || progress.progress?.pre_authorization || {};
  const timeline = (Array.isArray(progress.timeline) ? progress.timeline : [])
    .filter((t) => t && typeof t === "object")
    .slice()
    .sort((a, b) => (new Date(a.at || 0).getTime() || 0) - (new Date(b.at || 0).getTime() || 0));

  const cart = toCartRowsFromPackages(extractSelectedPackageList(progress));
  const approvedByCode = {};
  (Array.isArray(step.packages) ? step.packages : []).forEach((p) => {
    const code = String(p?.package_code || p?.packageCode || "").trim();
    if (code) approvedByCode[code] = p;
  });
  const packages = cart.map((p) => {
    const hit = approvedByCode[p.package_code] || {};
    return {
      code: p.package_code,
      name: p.package_name,
      category: p.category_name || p.category_code || "",
      requested: num(p.amount) || 0,
      approved: num(hit.approved_amount ?? hit.approvedAmount ?? hit.amount_approved),
      status: String(hit.package_status || hit.status || ""),
      removed: false,
    };
  });
  // Packages the payer saw earlier but that are no longer in the selection.
  const inCart = new Set(cart.map((p) => String(p.package_code)));
  const removedPackages = Object.entries(approvedByCode)
    .filter(([code]) => !inCart.has(code))
    .map(([code, p]) => ({
      code,
      name: String(p.package_name || p.packageName || p.name || code),
      category: String(p.category_name || p.category_code || ""),
      requested: num(p.requested_amount ?? p.amount) || 0,
      approved: num(p.approved_amount ?? p.approvedAmount ?? p.amount_approved),
      status: String(p.package_status || p.status || ""),
      removed: true,
    }));

  const preauthRequested = num(fin.estimated_amount) ?? (packages.reduce((s, p) => s + p.requested, 0) || null);
  const preauthApproved = num(step.total_approved_amount ?? fin.pre_auth_approved_amount);
  // Amount the payer received on the claim; older cases fall back to the hospital's claimed amount.
  const claimed = num(fin.payer_submitted_amount ?? fin.claimed_amount ?? claimData.claimed ?? claimData.claimedAmount);
  const claimApproved = num(fin.claim_approved_amount ?? claimData.settled ?? claimData.approvedAmount ?? claimData.approved);
  const received = num(fin.received_amount ?? payData.amount ?? payData.receivedAmount ?? payData.paidAmount);

  const erroneous = readErroneous(payment) || readErroneous(claim) || readErroneous(progress);
  const erroneousStatus = lower(erroneous?.status);
  const erroneousOpen = Boolean(erroneous) && erroneousStatus !== "" && !["not_raised", "approved", "rejected"].includes(erroneousStatus);
  const canRaiseErroneous = erroneous?.eligible === true && (erroneousStatus === "" || erroneousStatus === "not_raised" || erroneousStatus === "error");

  const fullyReceived = fin.fully_received === true;
  const payAcknowledged = payData.acknowledged === true
    || lower(payData.acknowledged) === "true"
    || lower(payData.acknowledged) === "yes";
  const stepAcknowledged = lower(progress.steps?.payment?.status) === "acknowledged"
    || (progress.stages || []).some((s) => lower(s.stage) === "payment" && lower(s.status) === "acknowledged");
  const acknowledged = payAcknowledged || stepAcknowledged;
  const settled = fullyReceived || acknowledged;
  const closed = settled && !canRaiseErroneous && !erroneousOpen;

  const claimEvent = findTimeline(timeline, "claim", /approv|settled|partial/) || findTimeline(timeline, "claim");
  const payEvent = findTimeline(timeline, "payment");
  const preauthEvent = findTimeline(timeline, "pre", /approv|partial/) || findTimeline(timeline, "pre_auth");

  const cancelled = isCancelledEpisode({ ...(row?.raw || {}), ...row, ...progress });

  return {
    complete: closed,
    cancelled,
    state: cancelled ? "cancelled" : closed ? "closed" : erroneousOpen ? "erroneous" : canRaiseErroneous ? "short_paid" : settled ? "settled" : "open",
    patient: {
      name: progress.patientName || row.patientName || "—",
      admissionId: [progress, progress.admission, row.raw, row].map((o) => (
        o?.admissionId || o?.admission_id || o?.admissionNo || o?.admission_no || ""
      )).find(Boolean) || "",
      abha: progress.abhaNumber || progress.abhanumber || row.abhaNumber || "",
      mobile: progress.mobile || row.mobile || "",
      age: progress.age ?? row.age ?? "",
      gender: progress.gender || row.gender || "",
      memberId: progress.pmjayMemberId || row.pmjayMemberId || "",
      payer: progress.payer?.name || progress.payer?.productname || row.payerName || "",
      diagnosis: progress.provisionalDiagnosis || "",
      admittedAt: progress.admitted_at || row.admitted_at || null,
      ward: progress.ward || "",
      bed: progress.bed || "",
      episodeId: progress.unique_id || row.unique_id || "",
    },
    packages: [...packages, ...removedPackages],
    documents: documentRows(progress, documents),
    money: {
      preauthRequested,
      preauthApproved,
      claimed,
      claimApproved,
      received,
      balance: claimApproved != null && received != null ? Math.max(claimApproved - received, 0) : null,
      shortfall: claimed != null && claimApproved != null ? Math.max(claimed - claimApproved, 0) : null,
      currency: fin.currency || payData.currency || "INR",
    },
    events: {
      preauthApprovedAt: preauthEvent?.at || null,
      claimDecidedAt: claimEvent?.at || null,
      paymentNoticeAt: payEvent?.at || payData.paymentDate || payData.paidOn || payData.at || null,
    },
    claim: {
      number: claimData.claimNumber || progress.claimNumber || progress.claim_number || payData.claimNumber || "",
      status: String(claimData.status || progress.steps?.claim?.status || ""),
      reason: String(claimData.reason || ""),
    },
    payment: {
      status: String(payData.status || progress.steps?.payment?.status || ""),
      bankTransferNumber: String(
        payData.bankTransferNumber
        || payData.bank_transfer_number
        || "",
      ),
      acknowledged,
    },
    erroneous: erroneous
      ? {
          status: erroneousStatus || "not_raised",
          amount: num(erroneous.request?.difference_amount),
          claimed: num(erroneous.claimed_amount),
          approved: num(erroneous.approved_amount),
          max: num(erroneous.max_amount),
          eligible: erroneous.eligible === true,
        }
      : null,
    timeline: timeline.map((t, i) => ({
      key: `${t.request_type || t.type}-${i}`,
      label: timelineLabel(t.request_type || t.type),
      status: String(t.status || ""),
      at: t.at || null,
      tone: timelineTone(t.status),
    })),
  };
}
