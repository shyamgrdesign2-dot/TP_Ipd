/** Unspecified package (`XXU100`). Normal packages do not use these helpers. */
import dayjs from "dayjs";

export const UNSPECIFIED_MAX_AMOUNT = 9999999;
export const BLOCKED_PACKAGE_CODE = "US001A";

export const UNSPECIFIED_DISCHARGE_TYPES = [
  { key: "DTH", code: "DTH", display: "Live discharge" },
  { key: "DTM", code: "DTM", display: "Death" },
  { key: "LAMA", code: "LAMA", display: "Leave Against Medical Advice" },
  { key: "DAMA", code: "DAMA", display: "Discharge Against Medical Advice" },
];

export const UNSPECIFIED_PREAUTH_DOCS = [
  { code: "MAND1045", name: "Clinical notes with planned line of treatment" },
];

export const UNSPECIFIED_PREAUTH_QUESTIONNAIRES = [
  {
    id: "106329",
    name: "Patient Payment Consent",
    url: "https://payer.gov.in/policy/questionnaire/106329",
    items: [
      {
        link_id: "135492",
        question: "Patient Payment Consent",
        type: "attachment",
        required: true,
        options: [],
      },
    ],
  },
];

export function isBlockedPackageCode(code) {
  return String(code || "").toUpperCase() === BLOCKED_PACKAGE_CODE;
}

/** `unspecified: true` from select or eligibility, or an `XXU100` package code. */
export function isUnspecifiedPackage(pkg) {
  if (!pkg || typeof pkg !== "object") return false;
  if (pkg.unspecified === true) return true;
  return /^[A-Z]{2}U100$/i.test(String(pkg.package_code || ""));
}

/** Specialty code on the wire. Never send `US`. `SGU100` becomes `SG`. */
export function specialtyCategoryCode(pkg) {
  const raw = String(pkg?.category_code || pkg?.specialty_code || "").trim().toUpperCase();
  const fromCode = String(pkg?.package_code || "").match(/^([A-Z]{2})U100$/i);
  if (raw && raw !== "US") return raw;
  if (fromCode) return fromCode[1].toUpperCase();
  return raw === "US" ? "" : raw;
}

export function unspecifiedAmountError(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return "Enter a proposed amount greater than 0";
  if (n > UNSPECIFIED_MAX_AMOUNT) return "Proposed amount cannot exceed 9,999,999";
  return "";
}

export function withUnspecifiedPreauthFallback(normalized, unspecified) {
  if (!unspecified) return normalized;
  return {
    mandatoryDocuments: normalized?.mandatoryDocuments?.length
      ? normalized.mandatoryDocuments
      : UNSPECIFIED_PREAUTH_DOCS,
    questionnaires: normalized?.questionnaires?.length
      ? normalized.questionnaires
      : UNSPECIFIED_PREAUTH_QUESTIONNAIRES,
  };
}

/** Select-package row. Unspecified sends specialty category and no stratification. */
export function wirePackageSelection(row) {
  const category_code = specialtyCategoryCode(row);
  if (!isUnspecifiedPackage(row)) {
    return {
      package_code: row.package_code,
      category_code: row.category_code || category_code,
      stratification_allowed: row.stratification_allowed || "N",
      ...(row.stratification_details ? { stratification_details: row.stratification_details } : {}),
    };
  }
  return {
    package_code: row.package_code,
    category_code,
  };
}

/** Pre-auth package. Drops stratification and the local `unspecified` flag. */
export function wirePreAuthPackage(sp, { procedureName, proposedAmount } = {}) {
  if (!isUnspecifiedPackage(sp)) return sp;
  const display = String(
    procedureName
    || sp?.procedures?.[0]?.display
    || "",
  ).trim();
  const amount = Number(proposedAmount != null ? proposedAmount : sp?.proposed_amount);
  return {
    package_code: sp.package_code,
    category_code: specialtyCategoryCode(sp),
    ...(Number.isFinite(amount) && amount > 0 ? { proposed_amount: amount } : {}),
    procedures: [{ ...(display ? { display } : {}), category: "Procedure" }],
    documents: Array.isArray(sp?.documents) ? sp.documents : [],
  };
}

const DEATH_STAGE_SUGGESTION = {
  "Before Surgery/Treatment": "Before surgery",
  "Death on table with incision": "During surgery",
  "Without incision": "During surgery",
  "After Surgery/Treatment": "After surgery",
};

const DEATH_REQUIRED = {
  100011: "Death Stage is mandatory.",
  100098: "Date of Death is mandatory.",
  100099: "Death Certificate is mandatory.",
  100100: "Clinical Note / Death Summary is mandatory.",
  103007: "Mortality audit report is mandatory.",
};

/** Wizard keys and claim codes both become DTH, DTM, LAMA, or DAMA. */
export function claimDischargeCode(key) {
  const raw = String(key || "").trim().toUpperCase();
  if (raw === "HOME") return "DTH";
  if (raw === "DEATH") return "DTM";
  if (["DTH", "DTM", "LAMA", "DAMA"].includes(raw)) return raw;
  return "";
}

/** Suggested claim stage for a death-stage answer. The user can still change it. */
export function suggestedDischargeStage(deathStages, answer) {
  const text = String(answer || "").trim();
  if (!text) return "";
  const rows = Array.isArray(deathStages) ? deathStages : [];
  const match = rows.find((row) => {
    const label = row?.label || row?.option || row?.value || row?.stage || row?.name || "";
    return String(label).trim() === text;
  });
  return match?.dischargeStage || match?.discharge_stage || DEATH_STAGE_SUGGESTION[text] || "";
}

function answerValue(answers, questionnaireId, linkId) {
  const group = answers?.[questionnaireId] || answers?.[String(questionnaireId)] || {};
  return group[linkId] ?? group[String(linkId)];
}

function answerEmpty(item, value) {
  if (String(item?.type || "") === "attachment") return !(value && value.url);
  return value == null || String(value).trim() === "";
}

/** Blocks a death, LAMA, or DAMA claim before the backend returns the same messages. */
export function claimQuestionnaireError({
  dispositionCode,
  questionnaires,
  answers,
  admissionAt,
  dischargeAt,
  surgeryAt,
} = {}) {
  const code = claimDischargeCode(dispositionCode);
  if (!["DTM", "LAMA", "DAMA"].includes(code)) return "";
  const forms = Array.isArray(questionnaires) ? questionnaires : [];
  if (code === "DTM" && !forms.some((row) => String(row.id) === "100025")) {
    return "Death questionnaire 100025 is required for a death discharge (DTM)";
  }
  const problems = [];
  forms.forEach((form) => {
    (form.items || []).forEach((item) => {
      if (item?.required === false) return;
      const value = answerValue(answers, form.id, item.link_id);
      if (answerEmpty(item, value)) {
        problems.push(DEATH_REQUIRED[String(item.link_id)] || `${item.question || "This answer"} is mandatory.`);
        return;
      }
      const options = Array.isArray(item.options) ? item.options.filter((option) => typeof option === "string" && option) : [];
      if (String(item.type || "") === "choice" && options.length && !options.includes(String(value))) {
        problems.push(`${item.question || "Answer"}: "${value}" is not valid. Allowed: ${options.join(" / ")}`);
      }
    });
  });
  if (problems.length) return problems.join(" ");
  if (code !== "DTM") return "";
  const deathRaw = answerValue(answers, "100025", "100098");
  const deathAt = dayjs(deathRaw);
  if (!deathAt.isValid()) return "Date of Death is not a valid date.";
  if (deathAt.isAfter(dayjs())) return "Date of Death cannot be a future date.";
  if (admissionAt && deathAt.isBefore(dayjs(admissionAt), "day")) return "Date of Death cannot be before the admission date.";
  if (dischargeAt && deathAt.isAfter(dayjs(dischargeAt))) return "Date of Death cannot be after the discharge date.";
  if (surgeryAt && dayjs(surgeryAt).isAfter(deathAt)) return "Date of service cannot be after date of death (surgeryDate).";
  return "";
}

export function unspecifiedDispositionKey(code) {
  const saved = String(code || "").toUpperCase();
  return UNSPECIFIED_DISCHARGE_TYPES.some((row) => row.key === saved) ? saved : "";
}

export function normalizeClaimRequirements(raw) {
  const data = raw && (raw.documents || raw.questionnaires || raw.discharge_type || raw.discharge_consent)
    ? raw
    : (raw?.data || {});
  return {
    dischargeType: data.discharge_type || "",
    unspecified: data.unspecified === true,
    documents: (data.documents || []).map((doc) => ({
      code: doc.code,
      name: doc.name || doc.code,
      package_code: doc.package_code || "",
      required: doc.required !== false,
    })),
    questionnaires: (data.questionnaires || []).map((q) => ({
      id: String(q.questionnaire_id || q.id || ""),
      name: q.title || q.name || q.questionnaire_id,
      url: q.questionnaire_url || q.url || "",
      scope: q.scope || "",
      required: q.required !== false,
      in_insurance_plan: q.in_insurance_plan !== false,
      items: Array.isArray(q.items) ? q.items : [],
    })).filter((q) => q.id),
    consent: data.discharge_consent || null,
    rules: data.rules && typeof data.rules === "object" ? data.rules : {},
  };
}

export function keepPresentDocs(prev, documents) {
  const codes = new Set((documents || []).map((doc) => doc.code));
  const next = {};
  Object.entries(prev || {}).forEach(([code, stored]) => {
    if (codes.has(code)) next[code] = stored;
  });
  return next;
}

export function keepPresentAnswers(prev, questionnaires) {
  const allowed = new Map(
    (questionnaires || []).map((q) => [
      String(q.id),
      new Set((q.items || []).map((item) => String(item.link_id))),
    ]),
  );
  const next = {};
  Object.entries(prev || {}).forEach(([qid, answers]) => {
    const links = allowed.get(String(qid));
    if (!links) return;
    const kept = {};
    Object.entries(answers || {}).forEach(([link, value]) => {
      if (links.has(String(link))) kept[link] = value;
    });
    if (Object.keys(kept).length) next[qid] = kept;
  });
  return next;
}

/**
 * Prune claim-requirement questionnaire answers, but keep pre-auth / other
 * questionnaire bags intact (claim step still shows package forms).
 */
export function keepClaimRequirementAnswers(prev, claimQuestionnaires) {
  const claimIds = new Set((claimQuestionnaires || []).map((q) => String(q.id)));
  const pruned = keepPresentAnswers(prev, claimQuestionnaires);
  const next = { ...pruned };
  Object.entries(prev || {}).forEach(([qid, answers]) => {
    if (!claimIds.has(String(qid))) next[qid] = answers;
  });
  return next;
}
