/**
 * NHCX cashless wizard for Doctor Portal IPD (Ant Design).
 * Steps: Policy → Coverage → Package → Auth requirements → Pre-auth → Adjudication
 * → Admission (skipped when dummy payer) → Claim settlement.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Button,
  Card,
  Collapse,
  DatePicker,
  Input,
  InputNumber,
  Popover,
  Radio,
  Modal,
  Select,
  Skeleton,
  Space,
  Spin,
  Steps,
  Tag,
  Typography,
  Upload,
  message,
} from "antd";
import { InfoCircleOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import {
  admitPatient,
  getPolicies,
  listPayers,
  selectPolicy,
  discoveryCoverageEligibility,
  validateCoverageEligibility,
  getEligibilityResult,
  getInsurancePlan,
  requestInsurancePlan,
  selectPackage,
  checkEligibility,
  submitPreAuth,
  saveDraftPreAuth,
  getPreAuthStatus,
  searchPackageMaster,
  uploadNhcxDocument,
  downloadMangalKamnaPatra,
  listNhcxDocuments,
  submitClaim,
  submitDischarge,
  saveDraftClaim,
  getClaimStatus,
  getTatStatus,
  getPatientCommunications,
  cancelPreAuth,
  getClaimRequirements,
  getPatientPaymentStatus,
  getPatientProgress,
  updateNhcxAdmission,
  acknowledgePayment,
  raiseClaimArbitration,
  simulatePayerDecision,
  simulatePaymentNotice,
  readNhcxError,
} from "./api/nhcxService";
import { getClinic } from "../../../utils/utils";
import {
  NHCX_PROVIDER_ID,
  NHCX_PRACTITIONER_HPR_ID,
  NHCX_SANDBOX_ABHA,
  NHCX_DUMMY_PAYER,
  isNhcxMock,
} from "./api/nhcxClient";
import {
  caseEnsured,
  caseEpisodeSet,
  caseMetaPatched,
  caseBeatUpdated,
  caseRebound,
  selectCase,
} from "./case/cashlessCaseSlice";
import { BEAT_STATUS, currentBeatKey } from "./case/cashlessCaseModel";
import { locateCase, resolveCaseKey } from "./case/caseKey";
import {
  digitsAbha,
  NHCX_IPD_DOCTOR_IDS,
  INR,
  DATE_TIME_FORMAT,
  HOUR_MINUTE,
  toIstWire,
  collectAnswersByQuestion,
  fillEmptyQuestionnaireAnswers,
  syncQuestionAnswer,
  claimDateError,
  claimServicePackages,
  claimServicePeriodError,
  packageClaimReasons,
  nhcxAdmissionDateDisabled,
  nhcxAdmissionDateError,
  surgeryDateDisabled,
  dischargeDateDisabled,
  isAdmissionDischargeBoundDateQuestion,
} from "./integration/nhcxHelpers";
import { clinicalPrefillKnownMap } from "./integration/nhcxClinicalPrefill";
import { fetchClinicalPrefill, findIpdAdmissionRow } from "./integration/nhcxClinicalPrefillFetch";
import { normalizeMedicalRecordDocs } from "./integration/nhcxMedicalRecords";
import NhcxMedicalRecordAttach from "./integration/NhcxMedicalRecordAttach";
import ApiMedicalRecords from "../../../api/services/ipd/ApiMedicalRecords";
import {
  COVERAGE_PENDING_MESSAGE,
  DISCOVERY_EMPTY_MESSAGE,
  NO_ACTIVE_SCHEME_MESSAGE,
  noPoliciesFound,
  PLAN_EMPTY_MESSAGE,
  PLAN_PENDING_MESSAGE,
  PLAN_TIMEOUT_MESSAGE,
  coverageFromResult,
  discoveryPoliciesFromResult,
  eligibilityResultPending,
  insurancePlanEmpty,
  insurancePlanPending,
  normalizePayerList,
  policyNumberFromPolicy,
  policyPeriod,
  policyUseBlock,
  pollUntil,
  resolveNhcxProviderId,
  walletLimitMessage,
} from "./integration/nhcxPolicy";
import {
  admissionNewbornBody,
  beneficiaryAdmissionFields,
  beneficiaryLabel,
  birthProofError,
  isLinkedNewborn,
  isNewbornCase,
  relationLabel,
  wireBirthProof,
  wirePatientDob,
} from "./integration/nhcxNewborn";
import { checkPatientAdmitted } from "../../../redux/ipd/ipdSlice";
import {
  ERRONEOUS_DOCUMENT_CODE,
  canAcknowledgePayment,
  canRaiseErroneous,
  erroneousAmountError,
  erroneousDocumentError,
  readErroneous,
} from "./integration/nhcxDashboardMap";
import NhcxFaceAuth from "./integration/NhcxFaceAuth";
import NhcxFingerprintAuth from "./integration/NhcxFingerprintAuth";
import NhcxIrisAuth from "./integration/NhcxIrisAuth";
import NhcxCyclicSessions from "./integration/NhcxCyclicSessions";
import { readClaimPayment } from "./integration/nhcxClaimPayment";
import {
  LM100_STAGE_ANSWER,
  isLm100Case,
  lm100ClaimFields,
  lm100Days,
  lm100Error,
  lm100StayAmount,
  lm100Total,
  lm100TotalDays,
  nextLm100Stay,
  pruneLm100Tiers,
  readLm100Rules,
  restoreLm100,
  wireLm100,
} from "./integration/nhcxLm100";
import {
  cyclicClaimBlockers,
  cyclicClaimError,
  cyclicClaimReady,
  cyclicPackages,
  approvedCyclicPackages,
  cycleCount,
  cycleInputRange,
  cyclesOfRow,
  cyclesStepReady,
  isCyclicPackage,
  maxCyclesAllowed,
  readCyclicSessionStep,
  withCycles,
} from "./integration/nhcxCyclic";
import {
  biometricFromStatus,
  consentFromBiometric,
  isFaceAuthConsent,
  isFingerprintConsent,
  isIrisConsent,
  reauthRequired,
  wireAuthConsent,
} from "./integration/nhcxAuthConsent";
import {
  canOfferPreauthCancel,
  claimAlreadySubmitted,
  latestPreAuthNumber,
  claimEnhancementBlock,
  hasApprovedPackage,
  preauthRequestWithPayer,
  preauthCancelledClaimBlock,
  isBiometricReauthError,
  missingPreAuthDocuments,
  allowPreauthPackageModify,
  enhancementPackageSplit,
  isEnhancementSubmit,
  isSubmitRefreshError,
  needsEnhancementReason,
  packageRowRemovable,
  isInactivePackageRow,
  packageDecisionReason,
  packageDecisionTitle,
  claimablePackageCodes,
  keepClaimable,
  isApprovedPackageRow,
  packageStatusTag,
  staysOf,
  hasStays,
  canChangeWard,
  canExtendStay,
  stayRemovable,
  addCalendarDays,
  defaultStayStart,
  normalizeItemDays,
  itemMaxDays,
  daysBetween,
  wardChangeOptions,
  planWardChange,
  canEditStays,
  editRowsFromStays,
  planEditStays,
  stayAmount,
  planExtend,
  staysPayload,
  PREAUTH_CANCEL_REASONS,
  preauthSubmitBlocked,
  preauthSubmitDisabled,
  readEnhancementStatus,
  preauthClaimSeed,
  submitButtonLabel,
} from "./integration/nhcxEnhancement";
import {
  claimDischargeCode,
  claimQuestionnaireError,
  isBlockedPackageCode,
  isUnspecifiedPackage,
  keepClaimRequirementAnswers,
  keepPresentDocs,
  normalizeClaimRequirements,
  suggestedDischargeStage,
  specialtyCategoryCode,
  unspecifiedAmountError,
  unspecifiedDispositionKey,
  UNSPECIFIED_DISCHARGE_TYPES,
  UNSPECIFIED_MAX_AMOUNT,
  wirePackageSelection,
  wirePreAuthPackage,
  withUnspecifiedPreauthFallback,
} from "./integration/nhcxUnspecified";
import { normalizeOutcome, presentOutcome, readOutcomeAmounts, OUTCOME } from "./integration/nhcxStatus";
import {
  approvalNotRequiredNote,
  enhancementHidden,
  packageCartError,
  defaultImplantSelection,
  dischargeSettlementEstimate,
  findParentPackageSuggestions,
  childrenDependingOnParent,
  implantCatalog,
  implantCountLimit,
  implantLines,
  implantLiveTotal,
  implantReviewError,
  implantSectionVisible,
  wireImplantLines,
  withImplantLines,
  packageCombineError,
  packageConditionEntries,
  packageRuleSnapshot,
  parentMissingError,
  parentProcedureCodes,
  reservedPackageNote,
} from "./integration/nhcxPackageRules";
import { splitQueryViews, respondToQueryVisible, emptyQueryView } from "./integration/nhcxCommunications";
import {
  claimTatGate,
  queryTatTimers,
  readClaimTatError,
  tatEntityLabel,
  tatFlagColor,
  tatRemainingLabel,
} from "./integration/nhcxTat";
import {
  claimIpdDischargeGate,
  dischargeFromProgress,
  mapIpdDischargeReasonToDisposition,
  pickIpdAdmittedOn,
  resolveIpdAdmittedOnFromList,
  resolveIpdDischargeFromList,
} from "./integration/nhcxClaimDischarge";
import {
  buildQueryResponsePayload,
  isClaimQueryResponseSubmit,
  isPreauthQueryResponseSubmit,
  mapListedQueryResponseDocs,
} from "./integration/nhcxQueryResponse";
import {
  dischargeFromStatus,
  dischargeStageView,
  dischargeSubmitLabel,
  dischargeApprovedQuantities,
  claimNotSubmitted,
} from "./integration/nhcxDischargeStage";
import {
  ADMISSION_DETAILS_QUESTIONNAIRE_ID,
  emergencyDocumentError,
  emergencyUploadFields,
  isEmergencyAdmission,
  pickEmergencyDocument,
} from "./integration/nhcxEmergency";
import {
  MEDICO_LEGAL_LINK_ID,
  MEDICO_LEGAL_NO,
  MEDICO_LEGAL_YES,
  isMedicoLegalCase,
  medicoLegalAnswer,
  mlcForPackages,
  mlcPreAuthError,
  mlcUploadOf,
  planPackagesOf,
  withMlcDocuments,
} from "./integration/nhcxMlc";
import IpdService from "../../../api/services/IpdService";
import CreateAdmission from "../createAdmission/CreateAdmission";
import "./nhcx.css";

const { Text, Paragraph } = Typography;
const DEFAULT_PMJAY = "SBXSTG090";
const DX_SEARCH_MS = 300;
/** Package-step category select: show every package across specialties. */
const ALL_CATEGORY_KEY = "__all__";
const PACKAGE_SELECT_PLACEHOLDER = "search and select packages here";
const DISCHARGE_STAGES = ["Before surgery", "During surgery", "After surgery"];
const DISCHARGE_DISPOSITIONS = [
  { key: "LAMA", code: "LAMA", display: "Leave Against Medical Advice" },
  { key: "DAMA", code: "DAMA", display: "Discharge Against Medical Advice" },
  { key: "death", code: "DTM", display: "Death" },
  { key: "home", code: "DTH", display: "DischargeToHome (Discharge disposition status)" },
];
const LAMA_DISABLED_STAGE = "During surgery";
const LAMA_FALLBACK_STAGE = "Before surgery";

function dispositionByKey(key) {
  return DISCHARGE_DISPOSITIONS.find((row) => row.key === key) || null;
}

/** LAMA cannot use "During surgery" — option is disabled; falls back to Before surgery. */
function isLamaDisposition(key) {
  return claimDischargeCode(key) === "LAMA" || String(key || "").trim().toUpperCase() === "LAMA";
}

function isDuringSurgeryStage(stage) {
  return String(stage || "").trim().toLowerCase().startsWith("during");
}

/**
 * Dropdown value. Normal discharge is DTH (DischargeToHome). Death is DTM.
 * Older saves stored Death as DTH, and sometimes as the key "DTM".
 */
function dispositionKeyFromSaved(code, display, key) {
  if (key === "DTM" || key === "death") return "death";
  if (key && DISCHARGE_DISPOSITIONS.some((row) => row.key === key)) return key;
  const shown = String(display || "");
  const byDisplay = DISCHARGE_DISPOSITIONS.find((row) => row.display === shown);
  if (byDisplay) return byDisplay.key;
  const saved = String(code || "");
  if (!saved) return "home";
  if (saved === "home") return "home";
  if (saved === "DTM" || saved === "death") return "death";
  if (saved === "DTH" && /death/i.test(shown)) return "death";
  if (saved === "DTH" && !shown) return "death";
  if (saved === "DTH") return "home";
  const byKey = DISCHARGE_DISPOSITIONS.find((row) => row.key === saved);
  if (byKey) return byKey.key;
  return saved;
}

function paymentBag(details) {
  if (!details || typeof details !== "object") return {};
  const nested = details.data && typeof details.data === "object" && !Array.isArray(details.data) ? details.data : null;
  if (nested && (nested.status != null || nested.paymentStatus != null || nested.paymentAmount != null)) return nested;
  return details;
}

function paymentIsCleared(details) {
  const bags = [details, paymentBag(details)];
  return bags.some((bag) => String(bag?.status || bag?.paymentStatus || "").toLowerCase() === "cleared");
}

function showSandboxSimulator() {
  return NHCX_DUMMY_PAYER || isNhcxMock();
}

function stratificationAllowed(pkg) {
  const raw = pkg?.condition?.stratification_allowed ?? pkg?.stratification_allowed ?? "N";
  return String(raw).toUpperCase() === "Y";
}

function stratRateOptions(pkg) {
  const rates = Array.isArray(pkg?.rates) ? pkg.rates : [];
  const strat = rates.filter((r) => String(r?.code || "").startsWith("STRAT"));
  return strat.length ? strat : rates;
}

function stratOptionValue(rate, index) {
  return `${rate?.code || "rate"}@@${index}`;
}

function fixedRateAmount(pkg) {
  const rates = Array.isArray(pkg?.rates) ? pkg.rates : [];
  const nonStrat = rates.find((r) => !String(r?.code || "").startsWith("STRAT"));
  if (nonStrat) return Number(nonStrat.amount) || 0;
  if (rates[0]) return Number(rates[0].amount) || 0;
  return Number(pkg?.rate) || 0;
}

function isUndertakingConsent(consent) {
  return String(consent?.method || "") === "undertaking_exemption";
}

function exemptionBundle(doc, remarks) {
  const note = String(remarks || "").trim();
  if (!doc?.url || !note) return null;
  return {
    consent: {
      verified: false,
      method: "undertaking_exemption",
      verified_at: new Date().toISOString(),
      reference_id: `consent-100024-${Date.now()}`,
    },
    questionnaire_answers: [
      {
        questionnaire_id: "100024",
        questionnaire_url: "https://payer.gov.in/policy/questionnaire/100024",
        answers: [
          {
            link_id: "100093",
            file: {
              contentType: doc.contentType,
              fileName: doc.fileName,
              url: doc.url,
            },
          },
          { link_id: "100095", value: note },
        ],
      },
    ],
  };
}

function isStorageUrl(url) {
  return Boolean(url) && !/^https?:/i.test(String(url));
}

function PayerQueryCard({ view, fallbackReason, capNote }) {
  const lines = (view?.queryLines || []).filter(Boolean);
  const reasons = (view?.reasons || []).filter(Boolean);
  const fallback = String(fallbackReason || "").trim();
  if (!lines.length && !reasons.length && !fallback && !view?.pending) return null;
  return (
    <Card type="inner" size="small" title="Payer query">
      <Space direction="vertical" size={4}>
        {view?.payerCode ? <Text type="secondary">Payer {view.payerCode}</Text> : null}
        {view?.raisedAt ? <Text type="secondary">Raised {view.raisedAt}</Text> : null}
        {lines.map((line) => <Text key={line}>{line}</Text>)}
        {reasons.filter((line) => !lines.includes(line)).map((line) => (
          <Text key={line} type="secondary">{line}</Text>
        ))}
        {!lines.length && !reasons.length && fallback ? <Text>{fallback}</Text> : null}
        {capNote ? <Text type="secondary">{capNote}</Text> : null}
      </Space>
    </Card>
  );
}

const BEAT_TO_STEP = {
  registration: "policy",
  discovery: "policy",
  eligibility: "coverage",
  package: "package",
  auth_requirements: "auth",
  preauth: "preauth",
  preauth_tracking: "status",
  admission: "admission",
  cycles: "cycles",
  ot_labs: "claim",
  discharge: "claim",
  claim: "claim",
  payment: "payment",
};

function questionnaireAnswerText(item, value, dateFormat) {
  if (dateFormat !== "DD-MM-YYYY") return String(value);
  const question = String(item?.question || "");
  const typed = String(item?.type || "");
  if (typed !== "date" && typed !== "dateTime" && !/date/i.test(question)) return String(value);
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format("DD-MM-YYYY") : String(value);
}

function answersFromQuestionnaires(questionnaires, bag, { includeConsent = false, dateFormat } = {}) {
  return (questionnaires || [])
    .filter((q) => includeConsent || String(q.id) !== "100024")
    .map((q) => {
      const answers = (q.items || [])
        .map((item) => {
          const v = (bag || {})[q.id]?.[item.link_id];
          if (v == null || v === "") return null;
          if (item.type === "attachment") {
            if (typeof v !== "object" || !isStorageUrl(v.url)) return null;
            return {
              link_id: item.link_id,
              file: {
                contentType: v.contentType,
                fileName: v.fileName,
                url: v.url,
              },
            };
          }
          return { link_id: item.link_id, value: questionnaireAnswerText(item, v, dateFormat) };
        })
        .filter(Boolean);
      if (!answers.length) return null;
      return {
        questionnaire_id: String(q.id),
        questionnaire_url: q.url,
        ...(q.scope ? { scope: q.scope } : {}),
        answers,
      };
    })
    .filter(Boolean);
}

function normalizeAuthRequirements(r) {
  const details = Array.isArray(r?.eligibility_details) ? r.eligibility_details : [];
  const docMap = new Map();
  const qMap = new Map();
  details.forEach((d) => {
    (d.mandatory_documents || []).forEach((doc) => {
      if (doc?.code && !docMap.has(doc.code)) docMap.set(doc.code, { code: doc.code, name: doc.name || doc.code });
    });
    (d.questionnaires || []).forEach((q) => {
      const id = String(q?.id || q?.questionnaire_id || "");
      if (id && !qMap.has(id)) {
        qMap.set(id, {
          id,
          name: q.name || q.title || id,
          url: q.url || `https://payer.gov.in/policy/questionnaire/${id}`,
          items: Array.isArray(q.items) ? q.items : [],
        });
      }
    });
  });
  return {
    mandatoryDocuments: [...docMap.values()],
    questionnaires: [...qMap.values()],
  };
}

function authFormFromEligibility(r, alreadyUnspecified = false) {
  const unspecified = alreadyUnspecified
    || (r?.eligibility_details || []).some((detail) => isUnspecifiedPackage(detail));
  return {
    unspecified,
    normalized: withUnspecifiedPreauthFallback(normalizeAuthRequirements(r), unspecified),
  };
}

/** Auth-requirements result split by package_code. Untagged details use "*". */
function authRequirementsByPackage(r) {
  const details = Array.isArray(r?.eligibility_details) ? r.eligibility_details : [];
  const out = {};
  details.forEach((detail) => {
    const code = String(detail?.package_code || detail?.packageCode || "").trim() || "*";
    out[code] = normalizeAuthRequirements({ eligibility_details: [detail] });
  });
  return out;
}

/** Untagged auth-requirements apply to every selected package (approved or open). */
function assignAuthToPackages(byPackage, rows) {
  const tagged = { ...byPackage };
  const shared = tagged["*"];
  delete tagged["*"];
  if (!shared || Object.keys(tagged).length) return tagged;
  (rows || [])
    .filter((row) => row?.package_code)
    .forEach((row) => {
      tagged[row.package_code] = shared;
    });
  return tagged;
}

function savedDocsByPackage(values) {
  const map = {};
  (values?.selectedPackages || []).forEach((pkg) => {
    const code = pkg?.package_code;
    if (!code || !Array.isArray(pkg.documents)) return;
    map[code] = pkg.documents;
  });
  (Array.isArray(values?.documents) ? values.documents : []).forEach((doc) => {
    const code = doc?.package_code;
    if (!code) return;
    map[code] = [...(map[code] || []), doc];
  });
  return map;
}

function normalizeStoredFile(file) {
  if (!file || typeof file !== "object") return file;
  const storage = String(file.url || "");
  const httpUrl = /^https?:\/\//i.test(storage) ? storage : "";
  const preview = /^https?:\/\//i.test(String(file.preview_url || ""))
    ? file.preview_url
    : httpUrl;
  if (!httpUrl && !preview) return file;
  return {
    ...file,
    url: httpUrl ? "" : storage,
    ...(preview ? { preview_url: preview } : {}),
  };
}

function bagFromAnswerBlocks(blocks) {
  const bag = {};
  (Array.isArray(blocks) ? blocks : []).forEach((q) => {
    const qid = String(q?.questionnaire_id || q?.id || "");
    if (!qid) return;
    bag[qid] = { ...(bag[qid] || {}) };
    (q.answers || []).forEach((a) => {
      if (!a?.link_id) return;
      if (a.file && typeof a.file === "object") bag[qid][a.link_id] = normalizeStoredFile(a.file);
      else if (a.value != null) bag[qid][a.link_id] = a.value;
    });
  });
  return bag;
}

function docsMapFromList(docs) {
  const next = {};
  (Array.isArray(docs) ? docs : []).forEach((d) => {
    const code = d?.code || d?.document_code;
    if (!code) return;
    const storage = String(d.url || "");
    const httpUrl = /^https?:/i.test(storage) ? storage : "";
    const preview = /^https?:/i.test(String(d.preview_url || "")) ? d.preview_url : httpUrl;
    next[code] = {
      code,
      name: d.name || code,
      contentType: d.contentType || "application/pdf",
      fileName: d.fileName || `${code}.pdf`,
      url: httpUrl ? "" : storage,
      preview_url: preview || "",
    };
  });
  return next;
}

/** Openable URL for an uploaded NH CX file (`preview_url`, or https `url`). */
function nhcxFilePreviewUrl(file) {
  if (!file || typeof file !== "object") return "";
  const preview = String(file.preview_url || "").trim();
  if (/^https?:\/\//i.test(preview)) return preview;
  const url = String(file.url || "").trim();
  if (/^https?:\/\//i.test(url)) return url;
  return "";
}

function positiveAmount(value) {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function asDay(value) {
  if (value == null || value === "" || typeof value === "object") return null;
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed : null;
}

/** Pre-auth status keeps the submitted form on `values`, or on the status body itself. */
function preauthFormFromStatus(status) {
  const nested = status?.values ?? status?.data?.values ?? null;
  if (nested && typeof nested === "object" && !Array.isArray(nested)) return nested;
  if (
    status
    && (status.admissionDate || status.expectedLengthOfStayDays || status.questionnaire_answers || status.documents)
  ) {
    return status;
  }
  return {};
}

function answerForQuestion(questionnaires, bag, pattern) {
  const groups = Object.values(bag || {});
  for (const q of questionnaires || []) {
    for (const item of q.items || []) {
      if (!pattern.test(String(item.question || ""))) continue;
      const candidates = [bag?.[String(q.id)]?.[item.link_id]];
      groups.forEach((group) => candidates.push(group?.[item.link_id]));
      const value = candidates.find((entry) => entry != null && entry !== "" && typeof entry !== "object");
      if (value != null) return value;
    }
  }
  return null;
}

/**
 * Claim fields that already exist on the pre-auth. A saved claim draft still wins;
 * discharge date, disposition, and consent stay empty when pre-auth never had them.
 */
function claimSeedFromPreauth(status, questionnaires) {
  const form = preauthFormFromStatus(status);
  const amounts = readOutcomeAmounts({
    ...(status?.data && typeof status.data === "object" && !Array.isArray(status.data) ? status.data : {}),
    ...(status && typeof status === "object" ? status : {}),
  });
  const bag = bagFromAnswerBlocks(form.questionnaire_answers);
  const surgeryRaw = form.surgeryDate
    || form.treatmentStartDate
    || answerForQuestion(questionnaires, bag, /surgery|treatment\s*start/i);
  const dischargeRaw = form.dischargeDate
    || status?.dischargeDate
    || status?.data?.dischargeDate
    || answerForQuestion(questionnaires, bag, /discharge\s*date/i);
  const uploaded = Array.isArray(form.documents) && form.documents.length
    ? form.documents
    : (form.selectedPackages || []).flatMap((pkg) => (pkg.documents || []).map((doc) => ({
      ...doc,
      package_code: doc.package_code || pkg.package_code,
    })));
  const mapped = preauthClaimSeed(status);
  return {
    bill: mapped.bill ?? positiveAmount(amounts.approved) ?? positiveAmount(form.estimatedAmount) ?? positiveAmount(form.finalBillAmount) ?? positiveAmount(form.requestedAmount),
    stay: mapped.stay ?? positiveAmount(status?.expectedLengthOfStayDays),
    packages: mapped.packages,
    surgery: asDay(surgeryRaw),
    discharge: asDay(dischargeRaw),
    dispositionCode: form.dischargeDispositionCode || "",
    dispositionDisplay: form.dischargeDispositionDisplay || "",
    stage: form.dischargeStage ? String(form.dischargeStage) : "",
    note: form.dischargeDispositionNote ? String(form.dischargeDispositionNote) : "",
    bag,
    docs: docsMapFromList(uploaded),
  };
}

function questionnairePlaceholder(item) {
  const type = String(item?.type || "");
  if (type === "choice") return "Select";
  if (type === "date") return "Select date";
  if (type === "dateTime") return "Select date and time";
  if (type === "integer" || type === "decimal") return "Enter a number";
  return "Enter details";
}

/** Shown inside a text box when a string question also lists short options such as Yes / No. */
function stringOptionHint(item) {
  if (String(item?.type || "").toLowerCase() !== "string") return "";
  const options = Array.isArray(item?.options) ? item.options : [];
  const labels = options.map((option) => {
    if (typeof option === "string") return option;
    return option?.label || option?.display || option?.value || "";
  }).map((label) => String(label).trim()).filter((label) => label && !label.includes("{") && label.length < 40);
  return labels.join(" / ");
}

function RequiredMark() {
  return <span className="nhcx-required">*</span>;
}

function QuestionLabel({ text, required }) {
  const raw = String(text || "");
  const match = raw.match(/^(.*?)(?:\s*\*)+\s*$/);
  const label = match ? match[1] : raw;
  const starred = Boolean(match) || required;
  return (
    <Text style={{ fontSize: 12 }}>
      {label}
      {starred ? <RequiredMark /> : null}
    </Text>
  );
}

/** Feedback Form (Mangal Kamna Patra) — match by question text, never by hard-coded ids. */
function isFeedbackFormItem(item) {
  return /feedback\s*form/i.test(String(item?.question || ""));
}

function isFeedbackFormDischarge(code) {
  return code === "DTH" || code === "DAMA";
}

function asCalendarDay(value) {
  if (!value) return "";
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format("YYYY-MM-DD") : "";
}

function openDownloadedBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename || "Mangal_Kamna_Patra.pdf";
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Prefill empty Feedback Form slots from documents/list without overwriting a fresh upload. */
function mergeListedClaimAttachments(prev, questionnaires, listed) {
  const rows = Array.isArray(listed) ? listed : [];
  if (!rows.length) return prev;
  let changed = false;
  const next = { ...(prev || {}) };
  (questionnaires || []).forEach((q) => {
    (q.items || []).forEach((item) => {
      if (String(item?.type || "") !== "attachment" || !isFeedbackFormItem(item)) return;
      const qid = String(q.id);
      const link = String(item.link_id);
      if (next[qid]?.[link]?.url) return;
      const match = rows.find((row) => {
        const rowQ = String(row?.questionnaire_id || row?.questionnaireId || "");
        const rowLink = String(row?.link_id || row?.linkId || "");
        const file = row?.file && typeof row.file === "object" ? row.file : row;
        return rowQ === qid && rowLink === link && Boolean(file?.url);
      });
      if (!match) return;
      const file = match.file && typeof match.file === "object" ? match.file : match;
      next[qid] = {
        ...(next[qid] || {}),
        [link]: {
          url: file.url,
          fileName: file.fileName || file.name || "Feedback Form",
          contentType: file.contentType || "application/pdf",
        },
      };
      changed = true;
    });
  });
  return changed ? next : prev;
}

const LM100_STAGE_LINKS = ["100115", "103020"];
const lm100StageLink = (item) => LM100_STAGE_LINKS.includes(String(item?.link_id));

/**
 * LAMA / DAMA before surgery (LM100). One row per room / ward stay: tier, period, days, amount.
 * The total is a preview. The backend recomputes rate x days.
 */
function Lm100StaysCard({
  loading, options, stays, admissionAt, dischargeAt, disabled, error, onChange, onAdd, onRemove,
}) {
  if (loading) return <Skeleton active paragraph={{ rows: 3 }} />;
  const outsideStay = (current) => {
    if (!current) return false;
    if (admissionAt && current.isBefore(dayjs(admissionAt), "day")) return true;
    if (dischargeAt && current.isAfter(dayjs(dischargeAt), "day")) return true;
    return false;
  };
  const rowLabel = (i) => (stays.length > 1 ? `Stay #${i + 1} ` : "");
  return (
    <Card type="inner" size="small" className="nhcx-lm100" title="Stay charges for early discharge (LM100)"
      extra={<Button size="small" type="primary" ghost onClick={onAdd} disabled={disabled || !options.length}>+ Add room / ward stay</Button>}>
      <Alert
        type="info"
        showIcon
        message="The patient left before surgery. The approved packages are not claimed. Only the days stayed are claimed, at the ward tier rate."
      />
      {!options.length ? (
        <Alert
          type="error"
          showIcon
          style={{ marginTop: 8 }}
          message="Ward tier rates are not available for this patient's plan. Please contact support."
        />
      ) : null}
      {stays.map((stay, i) => {
        const max = lm100Days(stay.start, stay.end);
        return (
          <div key={stay.key} className="nhcx-lm100-row">
            <div className="nhcx-lm100-grid">
              <div className="nhcx-field">
                <Text strong>{rowLabel(i)}Ward / stratification <span className="nhcx-required">*</span></Text>
                <Select
                  style={{ width: "100%" }}
                  placeholder="Select ward tier"
                  value={stay.code || undefined}
                  disabled={disabled}
                  options={options.map((o) => ({ value: o.code, label: `${o.name} (${INR(o.amount)}/day)` }))}
                  onChange={(v) => onChange(stay.key, { code: v })}
                />
              </div>
              <div className="nhcx-field">
                <Text strong>From date/time <span className="nhcx-required">*</span></Text>
                <DatePicker
                  showTime={HOUR_MINUTE}
                  format={DATE_TIME_FORMAT}
                  style={{ width: "100%" }}
                  value={stay.start}
                  disabled={disabled}
                  disabledDate={outsideStay}
                  onChange={(d) => onChange(stay.key, { start: d })}
                />
              </div>
              <div className="nhcx-field">
                <Text strong>To date/time <span className="nhcx-required">*</span></Text>
                <DatePicker
                  showTime={HOUR_MINUTE}
                  format={DATE_TIME_FORMAT}
                  style={{ width: "100%" }}
                  value={stay.end}
                  disabled={disabled}
                  disabledDate={outsideStay}
                  onChange={(d) => onChange(stay.key, { end: d })}
                />
              </div>
              <div className="nhcx-field">
                <Text strong>Days</Text>
                <InputNumber
                  min={1}
                  max={max || undefined}
                  precision={0}
                  style={{ width: "100%" }}
                  value={stay.days || null}
                  disabled={disabled || !max}
                  onChange={(v) => onChange(stay.key, { days: v })}
                />
              </div>
              <div className="nhcx-field nhcx-lm100-amount">
                <Text strong>Amount</Text>
                <Text>{INR(lm100StayAmount(stay, options))}</Text>
                {stays.length > 1 ? (
                  <Button type="text" size="small" aria-label={`Remove stay ${i + 1}`} disabled={disabled} onClick={() => onRemove(stay.key)}>
                    ✕
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        );
      })}
      <div className="nhcx-lm100-total">
        <div>
          <Text strong>Total claim submission amount</Text>
          <div><Text type="secondary">Sum of {stays.length} LM100 room stay(s), {lm100TotalDays(stays)} day(s). Estimate: the backend confirms the amount.</Text></div>
        </div>
        <Text strong className="nhcx-lm100-total-value">{INR(lm100Total(stays, options))}</Text>
      </div>
      {error ? <Alert type="warning" showIcon role="alert" style={{ marginTop: 8 }} message={error} /> : null}
    </Card>
  );
}

function QuestionnaireAnswerField({
  item, value, onChange, disabled, lockedOption, hint, admissionAt, dischargeAt,
}) {
  const type = String(item?.type || "");
  if (type === "date" || type === "dateTime") {
    const parsed = value ? dayjs(value) : null;
    const boundToStay = isAdmissionDischargeBoundDateQuestion(item);
    return (
      <DatePicker
        showTime={type === "dateTime" ? HOUR_MINUTE : false}
        format={type === "dateTime" ? DATE_TIME_FORMAT : "YYYY-MM-DD"}
        style={{ width: "100%" }}
        placeholder={type === "dateTime" ? "Select date and time" : "Select date"}
        value={parsed && parsed.isValid() ? parsed : null}
        disabled={disabled}
        disabledDate={boundToStay
          ? ((current) => surgeryDateDisabled(current, { admissionAt, dischargeAt }))
          : undefined}
        onChange={(d) => onChange(d ? (type === "dateTime" ? toIstWire(d) : d.format("YYYY-MM-DD")) : "")}
      />
    );
  }
  if (type === "choice" && Array.isArray(item.options) && item.options.length) {
    const options = item.options
      .filter((o) => typeof o === "string" && o.length < 40 && !String(o).includes("{"))
      .map((o) => ({ value: o, label: o, disabled: o === lockedOption }));
    return (
      <>
        <Select
          style={{ width: "100%" }}
          allowClear
          placeholder="Select"
          value={typeof value === "string" && value ? value : undefined}
          options={options}
          disabled={disabled}
          onChange={(v) => onChange(v || "")}
        />
        {hint ? <Text type="secondary" style={{ fontSize: 12 }}>{hint}</Text> : null}
      </>
    );
  }
  return (
    <Input
      placeholder={stringOptionHint(item) || questionnairePlaceholder(item)}
      value={typeof value === "string" ? value : ""}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function toDiagnosisWire(list) {
  return (Array.isArray(list) ? list : []).map((d, i) => {
    if (d && typeof d === "object") {
      return {
        code: d.code || d.display || `DX-${i + 1}`,
        display: d.display || d.code || "",
        type: d.type || (i === 0 ? "admitting" : "other"),
      };
    }
    const s = String(d || "").trim();
    const m = s.match(/^([A-TV-Z]\d[\w.]*)\s*[—\-:]?\s*(.+)$/i);
    if (m) return { code: m[1], display: m[2].trim(), type: i === 0 ? "admitting" : "other" };
    return { code: s.slice(0, 32) || `DX-${i + 1}`, display: s, type: i === 0 ? "admitting" : "other" };
  });
}

function NhcxUploadCta({ children }) {
  return (
    <span className="nhcx-upload-link">
      <i className="icon-upload" aria-hidden="true" />
      <span className="nhcx-upload-link-text">{children}</span>
    </span>
  );
}

/** File name plus View when the backend gave a preview URL. */
function NhcxUploadedFile({ file }) {
  const name = file?.fileName || file?.name || "";
  const href = nhcxFilePreviewUrl(file);
  if (!name && !href) return null;
  return (
    <span className="nhcx-uploaded-file">
      {name ? <span className="nhcx-uploaded-file-name">{name}</span> : null}
      {href ? (
        <Button
          className="nhcx-uploaded-file-view"
          type="link"
          size="small"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
        >
          View
        </Button>
      ) : null}
    </span>
  );
}

/**
 * Attachment field layout:
 *  row 1 — Upload/Change document (left) + uploaded record (right)
 *  row 2 — medical-records dropdown
 */
function NhcxAttachmentSources({
  uploadNode,
  file,
  onPickRecord,
  records,
  recordsBusy,
  disabled,
}) {
  return (
    <div className="nhcx-attachment-sources">
      <div className="nhcx-attachment-row">
        <div className="nhcx-attachment-upload">{uploadNode}</div>
        <NhcxUploadedFile file={file} />
      </div>
      <NhcxMedicalRecordAttach
        records={records}
        loading={recordsBusy}
        disabled={disabled}
        onPick={onPickRecord}
      />
    </div>
  );
}

function BiometricMethodPicker({ value, onChange, disabled }) {
  const options = [
    { key: "face", label: "Face Auth" },
    { key: "fingerprint", label: "Fingerprint" },
    { key: "iris", label: "Iris" },
  ];
  return (
    <Space wrap>
      {options.map((opt) => (
        <Button
          key={opt.key}
          type={value === opt.key ? "primary" : "default"}
          disabled={disabled}
          onClick={() => onChange(value === opt.key ? "" : opt.key)}
        >
          {opt.label}
        </Button>
      ))}
    </Space>
  );
}

function ImplantPicker({ pkg, value, onChange }) {
  if (!implantSectionVisible(pkg)) return null;
  const catalog = implantCatalog(pkg);
  const limit = implantCountLimit(pkg);
  const saved = Array.isArray(value) ? value : [];
  const lines = saved.length
    ? saved
    : (defaultImplantSelection(pkg).length ? defaultImplantSelection(pkg) : [{ code: "", quantity: 1 }]);
  const used = lines.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);
  const multiple = limit == null || limit > 1;
  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      <Text strong>Implants</Text>
      {lines.map((line, index) => (
        <Space key={`${line.code || "implant"}-${index}`} direction="vertical" style={{ width: "100%" }}>
          <Select
            style={{ width: "100%" }}
            placeholder="Select implant"
            value={line.code || undefined}
            options={catalog.map((row) => ({
              value: row.code,
              label: `${row.name || row.code} · ${INR(row.unit_cost)}`,
            }))}
            onChange={(code) => onChange(lines.map((row, i) => (i === index ? { ...row, code } : row)))}
          />
          <InputNumber
            min={1}
            precision={0}
            max={limit == null ? undefined : Math.max(1, limit - (used - (Number(line.quantity) || 0)))}
            value={line.quantity}
            style={{ width: "100%" }}
            placeholder="Quantity"
            onChange={(quantity) => onChange(lines.map((row, i) => (i === index ? { ...row, quantity } : row)))}
          />
        </Space>
      ))}
      <Text>Implant total {INR(implantLiveTotal(pkg, lines))}</Text>
      {multiple && used < (limit || Number.MAX_SAFE_INTEGER) && catalog.some((row) => !lines.some((line) => line.code === row.code)) ? (
        <Button
          onClick={() => {
            const next = catalog.find((row) => !lines.some((line) => line.code === row.code));
            if (next) onChange([...lines, { code: next.code, quantity: 1 }]);
          }}
        >
          Add implant
        </Button>
      ) : null}
    </Space>
  );
}

function implantSelection(pkg, drafts) {
  const saved = implantLines(drafts?.[pkg?.package_code]);
  return saved.length ? saved : defaultImplantSelection(pkg);
}

export default function NhcxCashlessWizard({ patient, restartStepsRef }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { profile } = useSelector((state) => state.doctors || {});
  const platformPatientId = String(patient.patientUniqueId || patient.id || "");
  const byPatient = useSelector((s) => s.cashlessCase?.byPatient || {});
  const [knownEpisode, setKnownEpisode] = useState(() => String(patient.episodeId || "").trim());
  const located = locateCase(byPatient, {
    episodeId: knownEpisode,
    admissionNo: patient.admissionNo,
    patientId: platformPatientId,
    uhid: patient.uhid,
  });
  const locatedEpisode = located?.kase?.episodeId || located?.kase?.meta?.unique_id || "";
  const episodeId = knownEpisode || locatedEpisode || "";
  const caseKey =
    resolveCaseKey({
      episodeId,
      admissionNo: patient.admissionNo,
      patientId: platformPatientId,
      uhid: patient.uhid,
    }) || located?.key || platformPatientId;
  const storedCase = useSelector(selectCase(caseKey));
  const kase = storedCase || located?.kase || null;

  const [step, setStepIndex] = useState(0);
  const [maxReached, setMaxReached] = useState(0);
  const setStep = (value) => {
    setStepIndex((cur) => {
      const next = typeof value === "function" ? value(cur) : value;
      const index = Number(next);
      if (!Number.isFinite(index)) return cur;
      setMaxReached((reached) => Math.max(reached, index));
      return index;
    });
  };

  useEffect(() => {
    if (!restartStepsRef) return undefined;
    restartStepsRef.current = () => setStep(0);
    return () => {
      restartStepsRef.current = null;
    };
  }, [restartStepsRef]);
  const [busy, setBusy] = useState(false);
  /** Package add/remove only — keeps Save draft / Submit from showing a spinner. */
  const [packageBusy, setPackageBusy] = useState(false);
  // Cyclic: cycles typed on a package row of the pre-auth page, not saved yet.
  const [cycleDrafts, setCycleDrafts] = useState({});
  const [err, setErr] = useState("");

  // Policy
  const [identType, setIdentType] = useState("MemberId");
  const [identValue, setIdentValue] = useState(DEFAULT_PMJAY);
  const [policies, setPolicies] = useState([]);
  const [payers, setPayers] = useState([]);
  const [payersBusy, setPayersBusy] = useState(false);
  const [showDiscovery, setShowDiscovery] = useState(false);
  const [discoveryPayerId, setDiscoveryPayerId] = useState("");
  const [discoveryPolicies, setDiscoveryPolicies] = useState([]);
  const [discoveryBusy, setDiscoveryBusy] = useState(false);
  const [birthProof, setBirthProof] = useState(() => kase?.meta?.newborn_birth_proof || null);
  // Emergency admission notes (MAND0408): read from documents/list, never sent in a payload.
  const [emergencyDoc, setEmergencyDoc] = useState(null);
  // Packages from the plan, fetched when the page opens without an MLC answer for them.
  const [mlcPlanPackages, setMlcPlanPackages] = useState([]);
  // Pre-auth answers seen on the claim step (Admission Type is answered at pre-auth).
  const [preauthAnswerBag, setPreauthAnswerBag] = useState({});
  const [picked, setPicked] = useState(null);
  const [planBusy, setPlanBusy] = useState(false);
  const [planTimedOut, setPlanTimedOut] = useState(false);

  // Coverage
  const [covWaiting, setCovWaiting] = useState(false);
  const [coverageReady, setCoverageReady] = useState(false);
  const [sumInsured, setSumInsured] = useState("");
  const [balance, setBalance] = useState("");
  const [utilised, setUtilised] = useState("");
  const [planName, setPlanName] = useState("");
  const [coverageDetail, setCoverageDetail] = useState(null);

  // Package
  const [categories, setCategories] = useState([]);
  const [categoryCode, setCategoryCode] = useState("");
  const [categoryKey, setCategoryKey] = useState("");
  const [packageCode, setPackageCode] = useState("");
  const [packageRowKey, setPackageRowKey] = useState("");
  const [stratCode, setStratCode] = useState("");
  const [cart, setCart] = useState([]);
  /** Child package waiting for parent pick when parent_procedures has more than one code. */
  const [parentPick, setParentPick] = useState(null);
  const [implantDrafts, setImplantDrafts] = useState(() => kase?.meta?.implantReviews || {});

  // Auth req
  const [authWaiting, setAuthWaiting] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authSumInsured, setAuthSumInsured] = useState("");
  const [authBalance, setAuthBalance] = useState("");
  const [authUtilised, setAuthUtilised] = useState("");
  const [walletBalance, setWalletBalance] = useState("");
  const [walletBlock, setWalletBlock] = useState("");
  const [mandatoryDocs, setMandatoryDocs] = useState([]);
  const [questionnaires, setQuestionnaires] = useState([]);
  const [preauthSchemaLoading, setPreauthSchemaLoading] = useState(
    () => currentBeatKey(kase) === "preauth",
  );
  const [enhancement, setEnhancement] = useState(null);
  const [enhanceReason, setEnhanceReason] = useState("");
  /** Local pre-auth edits (packages / docs / answers) — re-enables Resubmit when payer can_submit is false. */
  const [preauthFormDirty, setPreauthFormDirty] = useState(false);
  const [docUploads, setDocUploads] = useState({});
  const [packageAuth, setPackageAuth] = useState({});
  const [savedPackageDocs, setSavedPackageDocs] = useState({});
  const [openPackages, setOpenPackages] = useState([]);
  // Change-ward / extend form for one approved package: { mode, row, stay, plan, ward, from, to }.
  const [itemDraft, setItemDraft] = useState(null);
  // Edit the stays of an approved package (resubmission): { row, plan, rows: [{ key, ward_code, from, to }] }.
  const [editDraft, setEditDraft] = useState(null);
  const [qAnswers, setQAnswers] = useState({});

  // Pre-auth — admission date comes from IPD Admitted On (not "now").
  const [admissionDate, setAdmissionDate] = useState(null);
  const [los, setLos] = useState(null);
  const [diagnoses, setDiagnoses] = useState([]);
  const [dxRows, setDxRows] = useState([]);
  const [dxLoading, setDxLoading] = useState(false);
  const dxReqRef = useRef(0);
  const dxTimerRef = useRef(null);
  const [authConsent, setAuthConsent] = useState(null);
  const [authExpired, setAuthExpired] = useState(false);
  // Backend rejected the stored biometric on submit; don't restore it from status until a new scan.
  const reauthBlockedRef = useRef(false);
  // Blocks a second updateNhcxAdmission for the same episode (Strict Mode remount / effect re-entry).
  const ipdDischargePostRef = useRef("");
  // Package-step status reload once per episode (manual reloadEnhancement still works).
  const packageStatusReloadRef = useRef("");
  const [preauthBio, setPreauthBio] = useState("");
  const [exemptionRemarks, setExemptionRemarks] = useState("");
  const [exemptionDoc, setExemptionDoc] = useState(null);

  // Status
  const [adjOutcome, setAdjOutcome] = useState(null);
  const [adjLabel, setAdjLabel] = useState("");
  const [adjReason, setAdjReason] = useState("");
  const [adjNextAction, setAdjNextAction] = useState("");
  const [authReference, setAuthReference] = useState(
    () => kase?.beats?.preauth_tracking?.meta?.authReference || "",
  );
  const [cancelInFlight, setCancelInFlight] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelRemarks, setCancelRemarks] = useState("");
  const [preauthQueryView, setPreauthQueryView] = useState(() => emptyQueryView("preauth"));
  const [claimQueryView, setClaimQueryView] = useState(() => emptyQueryView("claim"));
  const [claimEditable, setClaimEditable] = useState(null);
  const [claimBlockedReason, setClaimBlockedReason] = useState("");
  const [simBusy, setSimBusy] = useState("");
  const [tatStatus, setTatStatus] = useState(null);
  const [lateJustification, setLateJustification] = useState("");
  const [lateJustificationDoc, setLateJustificationDoc] = useState(null);
  const [ipdDischarge, setIpdDischarge] = useState({
    known: false,
    isDischarged: false,
    dateOfDischarge: "",
    admittedOn: "",
    dischargeReason: "",
  });
  const ipdDispositionPrefillRef = useRef("");
  /** IPD Admitted On when known; otherwise the NHCX form / draft admission date. */
  const [ipdAdmittedOn, setIpdAdmittedOn] = useState(null);
  const claimAdmissionAt = useMemo(() => {
    if (ipdAdmittedOn && dayjs(ipdAdmittedOn).isValid()) return ipdAdmittedOn;
    if (admissionDate && dayjs(admissionDate).isValid()) return admissionDate;
    return null;
  }, [ipdAdmittedOn, admissionDate]);
  const [medicalRecords, setMedicalRecords] = useState([]);
  const [medicalRecordsBusy, setMedicalRecordsBusy] = useState(false);
  const medicalRecordsLoadRef = useRef("");
  const mlcPlanFetchRef = useRef("");
  const [queryRemarks, setQueryRemarks] = useState("");
  const [queryResponseDocs, setQueryResponseDocs] = useState([]);

  // Claim
  const [finalBill, setFinalBill] = useState(null);
  const finalBillRef = useRef(null);
  finalBillRef.current = finalBill;
  // Backend amount for the claim page (patientDetails.claim_submit_payment). Once known, it
  // replaces the approved total the seeds below carry (the approved total has the payer's uplift).
  const claimPaymentRef = useRef(null);
  const seedFinalBill = useCallback((amount) => {
    setFinalBill(claimPaymentRef.current?.amount ?? amount);
  }, []);
  const [stayDays, setStayDays] = useState(null);
  const [dischargeAt, setDischargeAt] = useState(null);
  const [surgeryAt, setSurgeryAt] = useState(null);
  const [dispositionKey, setDispositionKey] = useState("");
  const dispositionKeyRef = useRef("");
  dispositionKeyRef.current = dispositionKey;
  const [claimReqLoading, setClaimReqLoading] = useState(false);
  const [claimDraftLoading, setClaimDraftLoading] = useState(false);
  const [ipdDischargeLoading, setIpdDischargeLoading] = useState(false);
  const claimPrefillBusy = claimDraftLoading || ipdDischargeLoading;
  const [dischargeStage, setDischargeStage] = useState("After surgery");
  const [dispositionNote, setDispositionNote] = useState("");
  const [consentDoc, setConsentDoc] = useState(null);
  const [claimDocs, setClaimDocs] = useState([]);
  const [claimQuestionnaires, setClaimQuestionnaires] = useState([]);
  const [claimDocUploads, setClaimDocUploads] = useState({});
  const [claimQAnswers, setClaimQAnswers] = useState({});
  const [dischargeConsent, setDischargeConsent] = useState(null);
  const [dischargeBio, setDischargeBio] = useState("");
  const [dischargeExemptionDoc, setDischargeExemptionDoc] = useState(null);
  const [dischargeExemptionRemarks, setDischargeExemptionRemarks] = useState("");
  const [procedureName, setProcedureName] = useState("");
  const [proposedAmount, setProposedAmount] = useState(null);
  const [authHospitalProposed, setAuthHospitalProposed] = useState(false);
  const [unspecifiedFromResult, setUnspecifiedFromResult] = useState(false);
  const [claimConsentSpec, setClaimConsentSpec] = useState(null);
  const [claimRules, setClaimRules] = useState(null);
  const [lm100Stays, setLm100Stays] = useState([]);
  const lm100PrevRef = useRef(null);
  // True only when the user picked LAMA/DAMA or the stage in this session, not when a saved claim loaded.
  const lm100UserSwitchRef = useRef(false);
  const [cycleLists, setCycleLists] = useState({});
  const [cyclicStep, setCyclicStep] = useState(null);
  const [cyclicBioAuth, setCyclicBioAuth] = useState(null);
  const [preauthReview, setPreauthReview] = useState({ packages: [], questionnaires: [] });
  const rememberCycles = useCallback((code, bag) => {
    setCycleLists((prev) => ({ ...prev, [code]: bag }));
  }, []);
  const hydratedRef = useRef(false);
  const claimDraftLoaded = useRef(false);
  const claimAnswersReady = useRef(false);
  const admissionSeedRef = useRef("");
  const surgerySeedRef = useRef("");
  const dischargeSeedRef = useRef("");
  const preauthResumeRef = useRef("");
  const clinicalPrefillRef = useRef("");
  const ipdAdmissionDatePrefillRef = useRef(false);
  const enhancePlanRef = useRef("");
  const [claimCorr, setClaimCorr] = useState("");
  const [claimNumber, setClaimNumber] = useState("");
  const [claimOutcome, setClaimOutcome] = useState(null);
  // Discharge stage (WF 14 -> 261/262/263): the claim waits for 261.
  const [dischargeAck, setDischargeAck] = useState(null);
  const [claimLabel, setClaimLabel] = useState("");
  const [claimSettled, setClaimSettled] = useState(null);
  const [paymentNoticeDone, setPaymentNoticeDone] = useState(false);
  const [paymentDetails, setPaymentDetails] = useState(null);
  const [canAcknowledge, setCanAcknowledge] = useState(false);
  const [ackBusy, setAckBusy] = useState(false);
  const [erroneous, setErroneous] = useState(null);
  const [erroneousAmount, setErroneousAmount] = useState(null);
  const [erroneousRemarks, setErroneousRemarks] = useState("");
  const [erroneousFile, setErroneousFile] = useState(null);
  const [hospitalAdmission, setHospitalAdmission] = useState(null);
  const [pendingNhcxAdmission, setPendingNhcxAdmission] = useState(null);
  const [admissionGate, setAdmissionGate] = useState("pending");
  const [admissionCheckNonce, setAdmissionCheckNonce] = useState(0);
  const [dischargeSync, setDischargeSync] = useState("idle");
  const paymentReadGen = useRef(0);

  const flowSteps = useMemo(() => {
    const caseMeta = kase?.meta || {};
    const hasCyclic = cyclicPackages(
      caseMeta.selectedPackages,
      caseMeta.selectedPlanPackages,
      caseMeta.packageConditions,
    ).length > 0 || caseMeta.cyclicSession?.is_cyclic === true;
    const steps = [
      { key: "policy", title: "Policy" },
      { key: "coverage", title: "Coverage" },
      { key: "package", title: "Package" },
      { key: "auth", title: "Auth req" },
      { key: "preauth", title: "Pre-auth" },
      { key: "status", title: "Status" },
    ];
    if (!NHCX_DUMMY_PAYER) steps.push({ key: "admission", title: "Admission" });
    if (hasCyclic) steps.push({ key: "cycles", title: "Cycles" });
    steps.push({ key: "claim", title: "Claim" });
    steps.push({ key: "payment", title: "Payment" });
    return steps;
  }, [kase?.meta]);
  const stepKey = flowSteps[step]?.key || "policy";
  /* Payers are only needed by the discovery panel, so do not spend the call
   * on every visit to the policy step.
   * Do not put payersBusy in deps — setPayersBusy(true) would re-run the effect,
   * clear alive, and skip setPayers / setPayersBusy(false) → stuck "Loading payers…". */
  useEffect(() => {
    if (!showDiscovery) return undefined;
    let alive = true;
    setPayersBusy(true);
    listPayers({ role: "payer" })
      .then((rows) => {
        if (alive) setPayers(normalizePayerList(rows));
      })
      .catch(() => {
        if (alive) setPayers([]);
      })
      .finally(() => {
        if (alive) setPayersBusy(false);
      });
    return () => {
      alive = false;
    };
  }, [showDiscovery]);

  const goTo = (key) => {
    const index = flowSteps.findIndex((s) => s.key === key);
    if (index >= 0) setStep(index);
  };
  const admissionPatientId = String(
    patient?.raw?.patient_unique_id
    || patient?.patientUniqueId
    || patient?.id
    || patient?.raw?.pm_pid
    || patient?.uhid
    || ""
  ).trim();

  useEffect(() => {
    const nhcxAdmissionDone = hospitalAdmission?.done || kase?.beats?.admission?.status === BEAT_STATUS.DONE;
    // is_admit 1 is reconciled with IPD by the discharge-sync effect below; never open the form for it.
    if (stepKey !== "admission" || nhcxAdmissionDone || kase?.meta?.nhcxIsAdmit) return undefined;
    if (!admissionPatientId) {
      setAdmissionGate("error");
      return undefined;
    }
    let alive = true;
    setAdmissionGate("pending");
    (async () => {
      try {
        const body = await dispatch(checkPatientAdmitted({ patientId: admissionPatientId })).unwrap();
        if (!alive) return;
        const admitted = body?.alreadyAdmitted === true || body?.data?.alreadyAdmitted === true;
        setAdmissionGate(admitted ? "admitted" : "open");
      } catch {
        if (alive) setAdmissionGate("error");
      }
    })();
    return () => {
      alive = false;
    };
  }, [stepKey, admissionPatientId, admissionCheckNonce, hospitalAdmission?.done, kase?.beats?.admission?.status, kase?.meta?.nhcxIsAdmit, dispatch]);

  const meta = kase?.meta || {};
  const newbornCase = isNewbornCase(meta);
  /* Newborn: the beneficiary parent whose card, ABHA and biometric the case uses. */
  const beneficiaryNote = newbornCase ? beneficiaryLabel(meta.newborn, meta.beneficiaryName) : "";
  const beneficiaryWho = newbornCase && meta.beneficiaryName
    ? `${meta.beneficiaryName}${meta.newborn?.parent_relation ? ` (${relationLabel(meta.newborn.parent_relation)})` : ""}`
    : "";
  const authTitle = (base) => (beneficiaryWho ? `${base} · ${beneficiaryWho}` : base);
  const unspecifiedCase = (meta.selectedPackages || []).some(isUnspecifiedPackage)
    || (meta.selectedPlanPackages || []).some(isUnspecifiedPackage)
    || unspecifiedFromResult;
  const lm100Rules = useMemo(() => readLm100Rules(claimRules), [claimRules]);
  const lm100Active = !unspecifiedCase
    && lm100Rules.present
    && isLm100Case(claimDischargeCode(dispositionKey), dischargeStage);
  const lm100ActiveRef = useRef(false);
  lm100ActiveRef.current = lm100Active;

  useEffect(() => {
    if (!unspecifiedCase) return;
    if (dispositionKey === "home" || dispositionKey === "death") setDispositionKey("");
  }, [unspecifiedCase, dispositionKey]);

  // LAMA: "During surgery" is not allowed — clear it if it was already selected.
  useEffect(() => {
    if (!isLamaDisposition(dispositionKey)) return undefined;
    if (!isDuringSurgeryStage(dischargeStage)) return undefined;
    lm100UserSwitchRef.current = true;
    setDischargeStage(LAMA_FALLBACK_STAGE);
    return undefined;
  }, [dispositionKey, dischargeStage]);
  const claimSent = claimAlreadySubmitted({
    ...meta,
    blockedReason: enhancement?.blockedReason || meta.blockedReason,
  });
  const docPackage = useMemo(() => {
    const row = meta.selectedPackages?.[0] || cart[0] || {};
    const plan =
      (meta.selectedPlanPackages || []).find((p) => p?.package_code === row.package_code) || {};
    return {
      package_code: row.package_code || "",
      specialty_code:
        row.specialty_code || plan.specialty_code || row.category_code || plan.category_code || "",
    };
  }, [meta.selectedPackages, meta.selectedPlanPackages, cart]);
  const ids = useMemo(
    () => ({
      patient_unique_id: meta.patient_unique_id || platformPatientId,
      unique_id: episodeId || kase?.episodeId || meta.unique_id || "",
      abhanumber: digitsAbha(patient.abhaNumber || meta.abhanumber) || NHCX_SANDBOX_ABHA,
      memberid: meta.memberid || "",
      payerid: meta.payerid || "",
      policyNumber: meta.policyNumber || "",
      providerId: meta.providerId || NHCX_PROVIDER_ID,
    }),
    [platformPatientId, episodeId, kase, meta, patient.abhaNumber],
  );

  const emergencyAdmission = isEmergencyAdmission(qAnswers)
    || (stepKey === "claim" && isEmergencyAdmission(preauthAnswerBag));
  const emergencyStage = stepKey === "claim" ? "claim" : "pre_auth";

  // Medico Legal Case: Yes only when a selected package is an MLC package. An
  // enhancement or query response keeps the answer already given.
  const mlcPackageCodes = (meta.selectedPackages || []).map((p) => p?.package_code).filter(Boolean).join(",");
  const mlc = useMemo(
    () => mlcForPackages(mlcPackageCodes.split(","), [
      ...mlcPlanPackages,
      ...(meta.selectedPlanPackages || []),
      ...categories.flatMap((cat) => cat.packages || []),
    ]),
    [mlcPackageCodes, mlcPlanPackages, meta.selectedPlanPackages, categories],
  );
  const isMlcCase = isMedicoLegalCase(qAnswers);
  const mlcYesLocked = mlc.known && !mlc.allowed
    && !isEnhancementSubmit(enhancement?.submitType)
    && !isPreauthQueryResponseSubmit(enhancement?.submitType);
  const medicoLegalValue = medicoLegalAnswer(qAnswers);

  useEffect(() => {
    if (stepKey !== "preauth" || !mlcYesLocked || medicoLegalValue === MEDICO_LEGAL_NO) return;
    setQAnswers((prev) => ({
      ...prev,
      [ADMISSION_DETAILS_QUESTIONNAIRE_ID]: {
        ...(prev[ADMISSION_DETAILS_QUESTIONNAIRE_ID] || {}),
        [MEDICO_LEGAL_LINK_ID]: MEDICO_LEGAL_NO,
      },
    }));
    if (medicoLegalValue === MEDICO_LEGAL_YES) setPreauthFormDirty(true);
  }, [stepKey, mlcYesLocked, medicoLegalValue]);

  // A page opened without select-patient-package-plan has no MLC answer for its
  // packages: read them from the plan, once for this selection.
  useEffect(() => {
    if (stepKey !== "preauth" || mlc.known || !mlcPackageCodes || !ids.policyNumber) return undefined;
    if (mlcPlanFetchRef.current === mlcPackageCodes) return undefined;
    mlcPlanFetchRef.current = mlcPackageCodes;
    let alive = true;
    getInsurancePlan({
      patient_unique_id: ids.patient_unique_id,
      abhanumber: ids.abhanumber,
      unique_id: ids.unique_id,
      policyNumber: ids.policyNumber,
      providerId: ids.providerId,
    })
      .then((plan) => {
        if (alive) setMlcPlanPackages(planPackagesOf(plan));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [stepKey, mlc.known, mlcPackageCodes, ids]);

  // The emergency document lives in documents (package "Emergency"); load it on the
  // pre-auth / claim step so a refresh still shows it.
  useEffect(() => {
    const episode = ids.unique_id;
    if (!episode || (stepKey !== "preauth" && stepKey !== "claim")) return undefined;
    let alive = true;
    listNhcxDocuments({ unique_id: episode })
      .then((docs) => {
        if (alive) setEmergencyDoc(pickEmergencyDocument(docs, emergencyStage));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [ids.unique_id, stepKey, emergencyStage]);

  // NHCX already holds an admission (is_admit 1) but IPD no longer lists the patient as
  // admitted: treat it as discharged in IPD, never reopen the admission form, and tell NHCX.
  useEffect(() => {
    const nhcxAdmitted = (kase?.beats?.admission?.status === BEAT_STATUS.DONE || kase?.meta?.nhcxIsAdmit === true)
      && !hospitalAdmission?.done;
    if (stepKey !== "admission" || !nhcxAdmitted) return undefined;
    if (!admissionPatientId || !ids.unique_id) return undefined;
    let alive = true;
    setDischargeSync("busy");
    (async () => {
      try {
        // The backend reports the live IPD discharge in patientDetails (is_discharged / dischargedAt).
        const progress = await getPatientProgress({ unique_id: ids.unique_id });
        if (!alive) return;
        const found = dischargeFromProgress(progress);
        if (!found?.isDischarged) {
          // A discharge saved earlier no longer holds (patientDetails says not discharged): drop the stale card.
          if (kase?.meta?.ipdDischargeSynced) {
            dispatch(caseMetaPatched({
              patientUniqueId: caseKey,
              meta: { ipdDischargeSynced: false, ipdDischargedAt: "" },
            }));
          }
          const body = await dispatch(checkPatientAdmitted({ patientId: admissionPatientId })).unwrap();
          if (!alive) return;
          const admitted = body?.alreadyAdmitted === true || body?.data?.alreadyAdmitted === true;
          if (admitted || found) {
            setAdmissionGate("admitted");
            setDischargeSync("idle");
          } else {
            setDischargeSync("error");
          }
          return;
        }
        // Discharge already sent to NHCX earlier: only refresh the shown time.
        if (kase?.meta?.ipdDischargeSynced) {
          if (kase.meta.ipdDischargedAt !== found.dischargedAt) {
            dispatch(caseMetaPatched({
              patientUniqueId: caseKey,
              meta: { ipdDischargeSynced: true, ipdDischargedAt: found.dischargedAt },
            }));
          }
          if (alive) setDischargeSync("idle");
          return;
        }
        // Same episode already posted (Strict Mode remount) — only sync local meta if needed.
        if (ipdDischargePostRef.current === ids.unique_id) {
          dispatch(caseMetaPatched({
            patientUniqueId: caseKey,
            meta: { ipdDischargeSynced: true, ipdDischargedAt: found.dischargedAt },
          }));
          if (alive) setDischargeSync("idle");
          return;
        }
        ipdDischargePostRef.current = ids.unique_id;
        try {
          await updateNhcxAdmission({
            unique_id: ids.unique_id,
            is_discharged: 1,
            dischargedAt: found.dischargedAt,
          });
        } catch (postErr) {
          ipdDischargePostRef.current = "";
          throw postErr;
        }
        // Patch even if unmounted so a remount sees ipdDischargeSynced and does not POST again.
        dispatch(caseMetaPatched({
          patientUniqueId: caseKey,
          meta: { ipdDischargeSynced: true, ipdDischargedAt: found.dischargedAt },
        }));
        if (alive) setDischargeSync("idle");
      } catch {
        if (alive) setDischargeSync("error");
      }
    })();
    return () => {
      alive = false;
    };
  }, [stepKey, admissionPatientId, admissionCheckNonce, hospitalAdmission?.done, kase?.beats?.admission?.status, kase?.meta?.ipdDischargeSynced, kase?.meta?.nhcxIsAdmit, ids.unique_id, caseKey, dispatch]);

  // Prefill Admission date from IPD Admitted On only (never NHCX patientDetails.admissionDate).
  useEffect(() => {
    if (ipdAdmissionDatePrefillRef.current) return undefined;
    const candidates = [
      admissionPatientId,
      ids.patient_unique_id,
      platformPatientId,
      patient?.uhid,
      patient?.id,
      patient?.patientUniqueId,
      patient?.raw?.patient_unique_id,
      patient?.raw?.pm_pid,
      patient?.raw?.patient_id,
    ].map((v) => String(v || "").trim()).filter(Boolean);
    const name = String(patient?.name || patient?.patientName || "").trim();
    const mobile = String(patient?.mobile || patient?.mobileNo || "").trim();
    if (!candidates.length && !name && !mobile) return undefined;
    let alive = true;
    (async () => {
      try {
        const row = await findIpdAdmissionRow(candidates, { name, mobile });
        if (!alive) return;
        const raw = pickIpdAdmittedOn(row || {});
        const parsed = raw ? dayjs(raw) : null;
        if (parsed && parsed.isValid()) {
          ipdAdmissionDatePrefillRef.current = true;
          setIpdAdmittedOn(parsed);
          setAdmissionDate(parsed);
        }
      } catch {
        /* keep draft/meta value */
      }
    })();
    return () => {
      alive = false;
    };
  }, [
    admissionPatientId,
    ids.patient_unique_id,
    platformPatientId,
    patient?.uhid,
    patient?.id,
    patient?.patientUniqueId,
    patient?.raw?.patient_unique_id,
    patient?.raw?.pm_pid,
    patient?.raw?.patient_id,
    patient?.name,
    patient?.patientName,
    patient?.mobile,
    patient?.mobileNo,
  ]);

  // Soft-fail load of IPD medical records for attachment pickers (once per patient).
  useEffect(() => {
    const candidates = [
      admissionPatientId,
      ids.patient_unique_id,
      platformPatientId,
      patient?.uhid,
      patient?.id,
    ].map((v) => String(v || "").trim()).filter(Boolean);
    if (!candidates.length) return undefined;
    const loadKey = candidates.join("|");
    if (medicalRecordsLoadRef.current === loadKey) return undefined;
    medicalRecordsLoadRef.current = loadKey;
    let alive = true;
    setMedicalRecordsBusy(true);
    (async () => {
      try {
        const row = await findIpdAdmissionRow(candidates, {
          name: patient?.name || patient?.patientName,
          mobile: patient?.mobile || patient?.mobileNo,
        });
        const assessmentPatientId = String(
          row?.details?.id
          || row?.patientId
          || row?.patient_unique_id
          || candidates[0]
          || "",
        ).trim();
        const admissionId = String(
          row?.admissionId
          || row?.admission_id
          || row?.patientData?.admissionId
          || "",
        ).trim();
        if (!assessmentPatientId) {
          if (alive) setMedicalRecords([]);
          return;
        }
        const res = await ApiMedicalRecords.getDocuments({
          patientId: assessmentPatientId,
          ...(admissionId ? { admissionId } : {}),
          category: "medical_records",
        });
        if (!alive) return;
        setMedicalRecords(normalizeMedicalRecordDocs(res));
      } catch {
        if (alive) setMedicalRecords([]);
      } finally {
        if (alive) setMedicalRecordsBusy(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [
    admissionPatientId,
    ids.patient_unique_id,
    platformPatientId,
    patient?.uhid,
    patient?.id,
    patient?.name,
    patient?.patientName,
    patient?.mobile,
    patient?.mobileNo,
  ]);

  useEffect(() => {
    if (locatedEpisode && !knownEpisode) setKnownEpisode(String(locatedEpisode));
  }, [locatedEpisode, knownEpisode]);

  useEffect(() => {
    if (!episodeId || !located?.key || located.key === caseKey) return;
    dispatch(caseRebound({ fromKey: located.key, toKey: caseKey }));
  }, [dispatch, episodeId, located?.key, caseKey]);

  useEffect(() => {
    if (hydratedRef.current || !kase) return;
    hydratedRef.current = true;
    const beat = currentBeatKey(kase);
    let stepName = BEAT_TO_STEP[beat] || "policy";
    if (stepName === "admission" && NHCX_DUMMY_PAYER) {
      stepName = kase.meta?.cyclicSession?.is_cyclic ? "cycles" : "claim";
    }
    if (stepName === "claim" && kase.meta?.cyclicSession?.is_cyclic && !cyclicClaimReady(kase.meta.cyclicSession)) {
      stepName = "cycles";
    }
    const paymentBeat = kase.beats?.payment?.status;
    if (paymentBeat && paymentBeat !== BEAT_STATUS.NOT_STARTED) stepName = "payment";
    const index = flowSteps.findIndex((s) => s.key === stepName);
    if (index > 0) setStep(index);
    if (kase.meta?.cyclicSession) setCyclicStep(kase.meta.cyclicSession);
    if (kase.meta?.cyclicBioAuth) setCyclicBioAuth(kase.meta.cyclicBioAuth);

    const m = kase.meta || {};
    if (m.memberid) {
      setIdentType("MemberId");
      setIdentValue(m.memberid);
      setPicked({
        memberid: m.memberid,
        payerid: m.payerid,
        productid: m.policyNumber,
        productname: m.productname,
      });
    }
    const elig = kase.beats?.eligibility?.meta || {};
    if (elig.limit != null) setSumInsured(String(elig.limit));
    if (elig.balance != null) setBalance(String(elig.balance));
    if (elig.utilised != null) setUtilised(String(elig.utilised));
    if (elig.plan) setPlanName(String(elig.plan));
    if (Array.isArray(m.selectedPackages) && m.selectedPackages.length) {
      const names = m.selectedPlanPackages || [];
      setCart(
        m.selectedPackages.map((sp) => {
          const plan = names.find((p) => p.package_code === sp.package_code) || {};
          return {
            ...sp,
            ...packageRuleSnapshot(plan),
            ...(m.packageConditions?.[sp.package_code] || {}),
            package_name: plan.package_name || plan.package_display || sp.package_code,
            amount: plan.rate || plan.amount || 0,
          };
        }),
      );
      setPackageCode(m.package_code || m.selectedPackages[0].package_code || "");
    }
    if (Array.isArray(m.diagnosis) && m.diagnosis.length) setDiagnoses(m.diagnosis);
    // Prefer IPD Admitted On (applied below). Keep saved date only until IPD loads.
    if (m.admissionDate && !ipdAdmissionDatePrefillRef.current) {
      setAdmissionDate(dayjs(m.admissionDate));
    }
    if (m.authentication_consent) setAuthConsent(m.authentication_consent);
    if (m.discharge_authentication_consent) setDischargeConsent(m.discharge_authentication_consent);
    const claimForm = m.claimDischarge || {};
    const filed = kase.beats?.claim?.meta || {};
    const billed = claimForm.finalBillAmount ?? filed.billed;
    const sanctioned = Number(kase.beats?.preauth_tracking?.meta?.approved || 0);
    const totalApproved = Number(m.totalApprovedAmount || 0);
    // Prefer sanctioned / approved total (updates after enhancement or resubmission).
    if (totalApproved > 0) seedFinalBill(totalApproved);
    else if (sanctioned > 0) seedFinalBill(sanctioned);
    else if (billed != null && billed !== "") setFinalBill(Number(billed));
    if (claimForm.actualLengthOfStayDays) setStayDays(Number(claimForm.actualLengthOfStayDays));
    if (claimForm.dischargeDate) setDischargeAt(dayjs(claimForm.dischargeDate));
    if (claimForm.surgeryDate) setSurgeryAt(dayjs(claimForm.surgeryDate));
    if (claimForm.dischargeDispositionCode || claimForm.dischargeDispositionKey || claimForm.dischargeDispositionDisplay) {
      setDispositionKey(dispositionKeyFromSaved(
        claimForm.dischargeDispositionCode,
        claimForm.dischargeDispositionDisplay,
        claimForm.dischargeDispositionKey,
      ));
    }
    if (claimForm.dischargeStage) setDischargeStage(claimForm.dischargeStage);
    if (claimForm.dischargeDispositionNote) setDispositionNote(claimForm.dischargeDispositionNote);
    if (filed.correlationId || m.claimCorrelationId) setClaimCorr(filed.correlationId || m.claimCorrelationId);
    if (filed.claimNumber || m.claimNumber) setClaimNumber(String(filed.claimNumber || m.claimNumber));
    if (kase.beats?.claim?.outcome) setClaimOutcome(kase.beats.claim.outcome);
    setCanAcknowledge(m.paymentCanAcknowledge === true);
    if (filed.paymentNotice) setPaymentNoticeDone(true);
    const claimSubmitted = Boolean(
      filed.correlationId || m.claimCorrelationId || filed.claimNumber || m.claimNumber
      || kase.beats?.claim?.status === BEAT_STATUS.DONE,
    );
    if (claimSubmitted) {
      const payIndex = flowSteps.findIndex((s) => s.key === "payment");
      if (payIndex > 0) setMaxReached((reached) => Math.max(reached, payIndex));
    }
  }, [kase, flowSteps]);

  useEffect(() => {
    const episode = ids.unique_id;
    if (!episode || currentBeatKey(kase) !== "preauth" || preauthResumeRef.current === episode) return undefined;
    preauthResumeRef.current = episode;
    let alive = true;
    setPreauthSchemaLoading(true);
    const identity = {
      patient_unique_id: ids.patient_unique_id,
      abhanumber: ids.abhanumber,
      unique_id: episode,
    };
    (async () => {
      try {
        let gate = null;
        try {
          const status = await getPreAuthStatus(identity);
          if (!alive) return;
          const values = status?.values ?? status?.data?.values ?? null;
          if (values && typeof values === "object" && !Array.isArray(values)) {
            if (values.admissionDate && !ipdAdmissionDatePrefillRef.current) {
              setAdmissionDate(dayjs(values.admissionDate));
            }
            const losValue = values.expectedLengthOfStayDays ?? values.lengthOfStay;
            if (losValue != null && String(losValue).trim() !== "" && Number.isFinite(Number(losValue))) {
              setLos(Number(losValue));
            }
            if (Array.isArray(values.diagnosis) && values.diagnosis.length) setDiagnoses(values.diagnosis);
            const firstPackage = (values.selectedPackages || [])[0];
            if (isUnspecifiedPackage(firstPackage)) {
              setUnspecifiedFromResult(true);
              const named = firstPackage.procedures?.[0]?.display;
              if (named) setProcedureName((cur) => cur || String(named));
              if (firstPackage.proposed_amount != null && firstPackage.proposed_amount !== "") {
                setProposedAmount((cur) => (cur == null || cur === "" ? Number(firstPackage.proposed_amount) : cur));
              }
            }
            const answers = bagFromAnswerBlocks(values.questionnaire_answers);
            if (Object.keys(answers).length) setQAnswers((prev) => ({ ...prev, ...answers }));
            const byPackage = savedDocsByPackage(values);
            if (Object.keys(byPackage).length) setSavedPackageDocs((prev) => ({ ...prev, ...byPackage }));
            const uploaded = Array.isArray(values.documents)
              ? values.documents
              : (values.selectedPackages || []).flatMap((p) => p.documents || []);
            const docMap = docsMapFromList(uploaded);
            Object.entries(byPackage).forEach(([code, docs]) => {
              Object.entries(docsMapFromList(docs)).forEach(([docCode, stored]) => {
                docMap[`${code}:${docCode}`] = stored;
              });
            });
            if (Object.keys(docMap).length) setDocUploads((prev) => ({ ...prev, ...docMap }));
            if (values.query_response?.remarks) {
              setQueryRemarks((cur) => cur || String(values.query_response.remarks));
            }
            if (Array.isArray(values.query_response?.documents) && values.query_response.documents.length) {
              setQueryResponseDocs((cur) => (
                cur.length ? cur : mapListedQueryResponseDocs(values.query_response.documents)
              ));
            }
          }
          const biometric = biometricFromStatus(status);
          // Same-day biometric is sent as-is; the backend refreshes or rejects it on submit.
          {
            const consent = reauthBlockedRef.current ? null : consentFromBiometric(biometric);
            if (consent) {
              setAuthConsent(consent);
              setAuthExpired(false);
              dispatch(caseMetaPatched({
                patientUniqueId: caseKey,
                meta: { authentication_consent: consent },
              }));
            } else if (biometric && biometric.taken === false) {
              setAuthExpired(false);
              if (isFaceAuthConsent(kase?.meta?.authentication_consent) || isFingerprintConsent(kase?.meta?.authentication_consent) || isIrisConsent(kase?.meta?.authentication_consent)) {
                setAuthConsent(null);
                dispatch(caseMetaPatched({
                  patientUniqueId: caseKey,
                  meta: { authentication_consent: null },
                }));
              }
            }
          }
          gate = readEnhancementStatus(status);
          if (alive) setEnhancement(gate);
        } catch {
          /* draft may not exist yet */
        }
        if (!alive) return;
        const elig = await getEligibilityResult({ ...identity, purpose: "auth-requirements" });
        if (!alive || !elig) return;
        const authForm = authFormFromEligibility(elig, unspecifiedCase);
        if (authForm.unspecified) setUnspecifiedFromResult(true);
        const normalized = authForm.normalized;
        setMandatoryDocs(normalized.mandatoryDocuments);
        setQuestionnaires(normalized.questionnaires);
        const assigned = assignAuthToPackages(authRequirementsByPackage(elig), gate?.packageStatuses);
        if (Object.keys(assigned).length) setPackageAuth((prev) => ({ ...prev, ...assigned }));
      } catch {
        /* auth-requirements result may still be pending */
      } finally {
        if (alive) setPreauthSchemaLoading(false);
      }
    })();
    return () => {
      alive = false;
      preauthResumeRef.current = "";
    };
    // Once per episode when the pre-auth step is open. Patient-details coverage is not the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids.unique_id, ids.patient_unique_id, ids.abhanumber]);

  useEffect(() => {
    const episode = ids.unique_id;
    if (stepKey !== "preauth" || !episode || currentBeatKey(kase) === "preauth") return undefined;
    let alive = true;
    (async () => {
      try {
        const status = await getPreAuthStatus({
          patient_unique_id: ids.patient_unique_id,
          abhanumber: ids.abhanumber,
          unique_id: episode,
        });
        if (!alive) return;
        setEnhancement(readEnhancementStatus(status));
        const values = status?.values ?? status?.data?.values ?? null;
        if (values && typeof values === "object" && !Array.isArray(values)) {
          const answers = bagFromAnswerBlocks(values.questionnaire_answers);
          if (Object.keys(answers).length) setQAnswers((prev) => ({ ...prev, ...answers }));
          const saved = savedDocsByPackage(values);
          if (Object.keys(saved).length) {
            setSavedPackageDocs((prev) => ({ ...prev, ...saved }));
            const docMap = {};
            Object.entries(saved).forEach(([code, docs]) => {
              Object.entries(docsMapFromList(docs)).forEach(([docCode, stored]) => {
                docMap[`${code}:${docCode}`] = stored;
              });
            });
            if (Object.keys(docMap).length) setDocUploads((prev) => ({ ...prev, ...docMap }));
          }
        }
        const elig = await getEligibilityResult({
          patient_unique_id: ids.patient_unique_id,
          abhanumber: ids.abhanumber,
          unique_id: episode,
          purpose: "auth-requirements",
        });
        if (!alive || !elig) return;
        const authForm = authFormFromEligibility(elig, unspecifiedCase);
        if (authForm.unspecified) setUnspecifiedFromResult(true);
        const normalized = authForm.normalized;
        setMandatoryDocs(normalized.mandatoryDocuments);
        setQuestionnaires(normalized.questionnaires);
        const assigned = assignAuthToPackages(
          authRequirementsByPackage(elig),
          readEnhancementStatus(status).packageStatuses,
        );
        if (Object.keys(assigned).length) setPackageAuth((prev) => ({ ...prev, ...assigned }));
      } catch {
        /* status is loaded again from Raise enhancement */
      }
    })();
    return () => {
      alive = false;
    };
    // Returning to Pre-auth after approval. The first-submit effect covers the open pre-auth beat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepKey, ids.unique_id]);

  // Pre-auth questionnaires only — claim uses IPD Admitted On (see effect below).
  useEffect(() => {
    const wire = admissionDate && dayjs(admissionDate).isValid() ? toIstWire(admissionDate) : "";
    const previous = admissionSeedRef.current;
    if (wire) admissionSeedRef.current = wire;
    if (!wire || !questionnaires.length) return undefined;
    setQAnswers((prev) => syncQuestionAnswer(questionnaires, prev, {
      pattern: /admission date/,
      value: wire,
      previous,
    }));
    return undefined;
  }, [admissionDate, questionnaires]);

  // Claim questionnaires: seed Admission date from IPD when known, else NHCX form/draft.
  useEffect(() => {
    const wire = claimAdmissionAt && dayjs(claimAdmissionAt).isValid() ? toIstWire(claimAdmissionAt) : "";
    if (!wire || !claimAnswersReady.current || !claimQuestionnaires.length) return undefined;
    const previous = admissionSeedRef.current;
    admissionSeedRef.current = wire;
    setClaimQAnswers((prev) => syncQuestionAnswer(claimQuestionnaires, prev, {
      pattern: /admission date/,
      value: wire,
      previous,
    }));
    return undefined;
  }, [claimAdmissionAt, claimQuestionnaires]);

  useEffect(() => {
    if (!questionnaires.length) return undefined;
    setQAnswers((prev) => fillEmptyQuestionnaireAnswers(
      questionnaires,
      prev,
      collectAnswersByQuestion(questionnaires, prev),
    ));
    return undefined;
  }, [questionnaires, qAnswers]);

  // Soft-fail clinical prefill: Admission Assessment (primary) → Case Manager (fallback).
  useEffect(() => {
    const onPreauth = stepKey === "preauth";
    const onClaim = stepKey === "claim";
    if (!onPreauth && !onClaim) return undefined;
    const packageForms = onPreauth
      ? Object.values(packageAuth || {}).flatMap((form) => form?.questionnaires || [])
      : [];
    const forms = onPreauth
      ? [...questionnaires, ...packageForms]
      : [...(preauthReview?.questionnaires || []), ...claimQuestionnaires];
    const patientIds = [
      admissionPatientId,
      ids.patient_unique_id,
      platformPatientId,
      patient?.uhid,
      patient?.id,
      patient?.patientUniqueId,
      patient?.raw?.patient_unique_id,
      patient?.raw?.pm_pid,
      patient?.raw?.patient_id,
    ].map((v) => String(v || "").trim()).filter(Boolean)
      .filter((id, index, arr) => arr.indexOf(id) === index);
    const name = String(patient?.name || patient?.patientName || "").trim();
    const mobile = String(patient?.mobile || patient?.mobileNo || "").trim();
    if (!forms.length || (!patientIds.length && !name && !mobile)) return undefined;
    // Stable key — do not include formKey churn that re-triggers IPD fan-out.
    const runKey = `${stepKey}:${ids.unique_id || ""}:${patientIds[0] || ""}:${mobile || name}`;
    if (clinicalPrefillRef.current === runKey) return undefined;
    let alive = true;
    (async () => {
      try {
        const clinical = await fetchClinicalPrefill({
          patientUniqueId: patientIds[0],
          patientId: patientIds[0],
          patientIds,
          name,
          mobile,
        });
        if (!alive || !clinical) return;
        // IPD Admitted On always wins over draft/meta / NHCX policy admission.
        if (clinical.admittedOn) {
          const parsed = dayjs(clinical.admittedOn);
          if (parsed.isValid()) {
            ipdAdmissionDatePrefillRef.current = true;
            setIpdAdmittedOn(parsed);
            setAdmissionDate(parsed);
          }
        }
        const known = clinicalPrefillKnownMap(forms, clinical);
        // Lock only when Assessment/CM produced usable values (allow retry if IPD row was missing).
        const hasAnyClinical = Boolean(
          clinical.temperature
          || clinical.pulse
          || clinical.height
          || clinical.weight
          || clinical.cyanosis
          || clinical.pallor
          || clinical.knownAllergies
          || clinical.habitsAddictions
          || clinical.admittedOn
          || (clinical.family && Object.values(clinical.family).some((v) => v && v !== "None")),
        );
        if (hasAnyClinical || known.size) {
          clinicalPrefillRef.current = runKey;
        }
        if (!known.size) return;
        if (onPreauth) {
          setQAnswers((prev) => fillEmptyQuestionnaireAnswers(forms, prev, known));
        } else {
          setClaimQAnswers((prev) => fillEmptyQuestionnaireAnswers(forms, prev, known));
        }
      } catch {
        /* clinical sources optional — leave questionnaire empty */
      }
    })();
    return () => {
      alive = false;
    };
  }, [
    stepKey,
    questionnaires,
    packageAuth,
    preauthReview,
    claimQuestionnaires,
    ids.unique_id,
    ids.patient_unique_id,
    platformPatientId,
    admissionPatientId,
    patient?.uhid,
    patient?.id,
    patient?.patientUniqueId,
    patient?.raw?.patient_unique_id,
    patient?.raw?.pm_pid,
    patient?.raw?.patient_id,
    patient?.name,
    patient?.patientName,
    patient?.mobile,
    patient?.mobileNo,
  ]);

  useEffect(() => {
    const wire = surgeryAt && dayjs(surgeryAt).isValid() ? toIstWire(surgeryAt) : "";
    const previous = surgerySeedRef.current;
    if (wire) surgerySeedRef.current = wire;
    if (!wire || !claimAnswersReady.current || !claimQuestionnaires.length) return undefined;
    setClaimQAnswers((prev) => syncQuestionAnswer(claimQuestionnaires, prev, {
      pattern: /surgery|treatment start/,
      value: wire,
      previous,
    }));
    return undefined;
  }, [surgeryAt, claimQuestionnaires]);

  useEffect(() => {
    const wire = dischargeAt && dayjs(dischargeAt).isValid() ? toIstWire(dischargeAt) : "";
    const previous = dischargeSeedRef.current;
    if (wire) dischargeSeedRef.current = wire;
    if (!wire || !claimAnswersReady.current || !claimQuestionnaires.length) return undefined;
    setClaimQAnswers((prev) => syncQuestionAnswer(claimQuestionnaires, prev, {
      pattern: /discharge date|date of discharge/,
      value: wire,
      previous,
    }));
    return undefined;
  }, [dischargeAt, claimQuestionnaires]);

  // LM100: seed one stay, drop saved tiers the plan no longer offers, clear everything when the case changes.
  useEffect(() => {
    if (!lm100Active) {
      setLm100Stays((cur) => (cur.length ? [] : cur));
      return;
    }
    setLm100Stays((cur) => {
      if (!cur.length) {
        if (!lm100Rules.options.length) return cur;
        return [nextLm100Stay([], claimAdmissionAt, dischargeAt, lm100Rules.options)];
      }
      return pruneLm100Tiers(cur, lm100Rules.options);
    });
  }, [lm100Active, lm100Rules.options, claimAdmissionAt, dischargeAt]);

  // LM100: the bill and the length of stay follow the stays. They are not typed separately.
  useEffect(() => {
    if (!lm100Active) {
      // Back to a normal discharge: restore the bill and stay the user had before LM100 took over.
      const saved = lm100PrevRef.current;
      if (!saved) return;
      lm100PrevRef.current = null;
      const approved = Number(meta.totalApprovedAmount || kase?.beats?.preauth_tracking?.meta?.approved || 0);
      setFinalBill(claimPaymentRef.current?.packageAmount
        ?? (saved.bill != null && saved.bill !== "" ? saved.bill : (approved > 0 ? approved : null)));
      const calendarDays = claimAdmissionAt && dischargeAt
        ? Math.max(1, dayjs(dischargeAt).startOf("day").diff(dayjs(claimAdmissionAt).startOf("day"), "day"))
        : null;
      setStayDays(saved.days || calendarDays);
      return;
    }
    if (!lm100Stays.length) return;
    if (!lm100PrevRef.current) {
      // A reopened LAMA draft already carries the LM100 total, so it is not a normal bill to come back to.
      lm100PrevRef.current = lm100UserSwitchRef.current ? { bill: finalBill, days: stayDays } : { bill: null, days: null };
      lm100UserSwitchRef.current = false;
    }
    const fields = lm100ClaimFields(lm100Stays, lm100Rules.options);
    setFinalBill(fields.finalBillAmount);
    if (fields.actualLengthOfStayDays > 0) setStayDays(fields.actualLengthOfStayDays);
    // finalBill / stayDays are read once, to remember the pre-LM100 values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lm100Active, lm100Stays, lm100Rules.options]);

  // LM100: stage answer is locked to the discharge stage. LAMA date and surgery/treatment date are prefilled.
  useEffect(() => {
    if (!lm100Active || !claimQuestionnaires.length) return;
    const dischargeWire = dischargeAt && dayjs(dischargeAt).isValid() ? toIstWire(dischargeAt) : "";
    const firstStart = lm100Stays[0]?.start && dayjs(lm100Stays[0].start).isValid() ? toIstWire(lm100Stays[0].start) : "";
    setClaimQAnswers((prev) => {
      let next = prev;
      claimQuestionnaires.forEach((q) => {
        (q.items || []).forEach((item) => {
          const link = String(item.link_id);
          const current = next[q.id]?.[link];
          let want;
          if (lm100StageLink(item)) want = LM100_STAGE_ANSWER;
          else if (link === "103044") want = dischargeWire;
          else if (link === "100101" && !current) want = firstStart;
          if (want && current !== want) {
            next = { ...next, [q.id]: { ...(next[q.id] || {}), [link]: want } };
          }
        });
      });
      return next;
    });
  }, [lm100Active, claimQuestionnaires, dischargeAt, lm100Stays]);

  const updateLm100Stay = (key, patch) => {
    setLm100Stays((rows) => rows.map((row) => {
      if (row.key !== key) return row;
      const next = { ...row, ...patch };
      if ("start" in patch || "end" in patch) next.days = lm100Days(next.start, next.end);
      else if ("days" in patch) next.days = Math.min(Number(patch.days) || 0, lm100Days(next.start, next.end) || 0);
      return next;
    }));
  };
  const addLm100Stay = () => setLm100Stays((rows) => [...rows, nextLm100Stay(rows, claimAdmissionAt, dischargeAt, lm100Rules.options)]);
  const removeLm100Stay = (key) => setLm100Stays((rows) => rows.filter((row) => row.key !== key));
  const lm100FormError = () => (lm100Active
    ? lm100Error({
      stays: lm100Stays,
      options: lm100Rules.options,
      admissionAt: claimAdmissionAt,
      dischargeAt,
      allowMultiple: true,
    })
    : "");

  const applyClaimRequirements = (raw) => {
    const next = normalizeClaimRequirements(raw);
    setClaimRules(next.rules);
    setClaimConsentSpec(next.consent);
    setClaimDocs(next.documents);
    setClaimQuestionnaires(next.questionnaires);
    setClaimDocUploads((prev) => keepPresentDocs(prev, next.documents));
    // Keep pre-auth questionnaire answers; only prune claim-requirement forms.
    setClaimQAnswers((prev) => keepClaimRequirementAnswers(prev, next.questionnaires));
    if (next.unspecified) setUnspecifiedFromResult(true);
    return next;
  };

  const seedFeedbackFormFromList = async (questionnaires, dischargeType) => {
    const type = claimDischargeCode(dischargeType);
    if (!ids.unique_id || !isFeedbackFormDischarge(type)) return;
    const hasFeedback = (questionnaires || []).some((q) =>
      (q.items || []).some((item) => String(item?.type || "") === "attachment" && isFeedbackFormItem(item)),
    );
    if (!hasFeedback) return;
    try {
      const listed = await listNhcxDocuments({ unique_id: ids.unique_id, stage: "claim" });
      setClaimQAnswers((prev) => mergeListedClaimAttachments(prev, questionnaires, listed));
    } catch {
      /* list is best-effort for resubmit prefill */
    }
  };

  const loadClaimRequirements = async (dischargeType) => {
    const type = claimDischargeCode(dischargeType);
    if (!type || !ids.unique_id) return null;
    const raw = await getClaimRequirements({
      unique_id: ids.unique_id,
      discharge_type: type,
    });
    const next = applyClaimRequirements(raw);
    await seedFeedbackFormFromList(next?.questionnaires, type);
    return next;
  };

  const downloadFeedbackForm = async () => {
    if (!ids.unique_id) return;
    setBusy(true);
    setErr("");
    try {
      const clinic = getClinic(profile?.hospital_data);
      const hospital_name = String(clinic?.hm_name || "").trim();
      const doctor_name = String(profile?.um_name || "").trim();
      const result = await downloadMangalKamnaPatra({
        unique_id: ids.unique_id,
        ...(hospital_name ? { hospital_name } : {}),
        ...(doctor_name ? { doctor_name } : {}),
        ...(asCalendarDay(claimAdmissionAt || admissionDate) ? {
          admission_date: asCalendarDay(claimAdmissionAt || admissionDate),
        } : {}),
        ...(asCalendarDay(dischargeAt) ? { discharge_date: asCalendarDay(dischargeAt) } : {}),
      });
      openDownloadedBlob(result.blob, result.filename);
      message.success("Mangal Kamna Patra downloaded");
    } catch (e) {
      const msg = readNhcxError(e).message || e?.message || "Could not download Mangal Kamna Patra";
      setErr(msg);
      message.error(msg);
    } finally {
      setBusy(false);
    }
  };

  // Final bill follows the backend amount on every visit to the claim step (cycles may have changed).
  // A bill typed here stays until that amount changes. LM100 bills follow the stays.
  useEffect(() => {
    if (stepKey !== "claim" || !ids.unique_id) return undefined;
    let alive = true;
    (async () => {
      try {
        const progress = await getPatientProgress({ unique_id: ids.unique_id });
        if (!alive) return;
        const payment = readClaimPayment(progress);
        const changed = payment && payment.amount !== claimPaymentRef.current?.amount;
        claimPaymentRef.current = payment;
        if (changed && !lm100ActiveRef.current) setFinalBill(payment.amount);
      } catch {
        /* keep the seeded bill */
      }
    })();
    return () => {
      alive = false;
    };
  }, [stepKey, ids.unique_id]);

  useEffect(() => {
    if (stepKey !== "claim" || !ids.unique_id || claimDraftLoaded.current) return undefined;
    claimDraftLoaded.current = true;
    let alive = true;
    setClaimDraftLoading(true);
    (async () => {
      let schema = [];
      let caseUnspecified = unspecifiedCase;
      let savedDischargeType = "";
      let resumedDisposition = "";
      let packageForms = [];
      try {
        try {
          const elig = await getEligibilityResult({
            patient_unique_id: ids.patient_unique_id,
            abhanumber: ids.abhanumber,
            unique_id: ids.unique_id,
            purpose: "auth-requirements",
          });
          if (!alive) return;
          const fromElig = (elig?.eligibility_details || []).some((detail) => detail?.unspecified === true);
          if (fromElig) {
            caseUnspecified = true;
            setUnspecifiedFromResult(true);
          }
          const normalized = withUnspecifiedPreauthFallback(normalizeAuthRequirements(elig), caseUnspecified);
          schema = normalized.questionnaires;
          // Auth-requirements questionnaires belong on preauthReview (package forms).
          // Discharge questionnaires come from getClaimRequirements after disposition.
          if (!caseUnspecified) {
            setClaimDocs(normalized.mandatoryDocuments);
          }
        } catch {
          /* auth-requirements callback may still be pending */
        }
      let drafted = false;
      let claimHasBill = false;
      let claimHasStay = false;
      let claimFormIds = new Set();
      try {
        const status = await getClaimStatus({
          patient_unique_id: ids.patient_unique_id,
          abhanumber: ids.abhanumber,
          unique_id: ids.unique_id,
        });
        if (!alive) return;
        const values = status?.values ?? status?.data?.values ?? null;
        setDischargeAck(dischargeFromStatus(status));
        const dischargeBiometric = biometricFromStatus(status);
        if (reauthRequired(dischargeBiometric)) {
          setDischargeConsent(null);
          setDischargeBio("");
          dispatch(caseMetaPatched({
            patientUniqueId: caseKey,
            meta: { discharge_authentication_consent: null },
          }));
        } else {
          const dischargeSaved = consentFromBiometric(dischargeBiometric);
          if (dischargeSaved) {
            setDischargeConsent(dischargeSaved);
            dispatch(caseMetaPatched({
              patientUniqueId: caseKey,
              meta: { discharge_authentication_consent: dischargeSaved },
            }));
          }
        }
        const draftBag = bagFromAnswerBlocks(values?.questionnaire_answers);
        const fetchedDischarge = asDay(
          values?.dischargeDate
          || status?.dischargeDate
          || status?.data?.dischargeDate
          || answerForQuestion([...schema, ...questionnaires], draftBag, /discharge\s*date/i),
        );
        if (fetchedDischarge) setDischargeAt((cur) => cur || fetchedDischarge);
        const hasClaimForm = values
          && typeof values === "object"
          && !Array.isArray(values)
          && (
            (values.finalBillAmount != null && values.finalBillAmount !== "")
            || values.actualLengthOfStayDays
            || values.dischargeDate
            || values.surgeryDate
            || values.dischargeDispositionCode
            || values.dischargeDispositionDisplay
            || values.dischargeStage
            || values.lm100
            || values.dischargeDispositionNote
            || (Array.isArray(values.questionnaire_answers) && values.questionnaire_answers.length)
            || (Array.isArray(values.documents) && values.documents.length)
            || (Array.isArray(values.discharge_consent) && values.discharge_consent.length)
          );
        if (hasClaimForm) {
          drafted = true;
          if (values.finalBillAmount != null && values.finalBillAmount !== "") {
            claimHasBill = true;
            if (finalBillRef.current == null || finalBillRef.current === "") setFinalBill(Number(values.finalBillAmount));
          }
          if (values.actualLengthOfStayDays) {
            claimHasStay = true;
            setStayDays((cur) => cur || Number(values.actualLengthOfStayDays));
          }
          if (values.dischargeDate) setDischargeAt((cur) => cur || dayjs(values.dischargeDate));
          if (values.surgeryDate) setSurgeryAt((cur) => cur || dayjs(values.surgeryDate));
          if (values.query_response?.remarks) {
            setQueryRemarks((cur) => cur || String(values.query_response.remarks));
          }
          if (Array.isArray(values.query_response?.documents) && values.query_response.documents.length) {
            setQueryResponseDocs((cur) => (
              cur.length ? cur : mapListedQueryResponseDocs(values.query_response.documents)
            ));
          }
          if (values.dischargeDispositionCode || values.dischargeDispositionDisplay) {
            if (caseUnspecified) {
              savedDischargeType = unspecifiedDispositionKey(values.dischargeDispositionCode);
              resumedDisposition = savedDischargeType;
              if (savedDischargeType) setDispositionKey(savedDischargeType);
            } else {
              const saved = kase?.meta?.claimDischarge || {};
              resumedDisposition = dispositionKeyFromSaved(
                values.dischargeDispositionCode,
                values.dischargeDispositionDisplay || saved.dischargeDispositionDisplay,
                values.dischargeDispositionDisplay ? undefined : saved.dischargeDispositionKey,
              );
              setDispositionKey(resumedDisposition);
            }
          }
          if (values.dischargeStage) setDischargeStage(String(values.dischargeStage));
          if (values.lm100) setLm100Stays(restoreLm100(values.lm100));
          if (values.dischargeDispositionNote) setDispositionNote(String(values.dischargeDispositionNote));
          const fileAns = (Array.isArray(values.discharge_consent) ? values.discharge_consent : [])[0]?.answers?.[0];
          if (fileAns?.fileName || fileAns?.url) {
            setConsentDoc((cur) => cur || {
              url: fileAns.url,
              fileName: fileAns.fileName || fileAns.title,
              contentType: fileAns.contentType,
            });
          }
          const draftAnswers = bagFromAnswerBlocks(values.questionnaire_answers);
          if (Object.keys(draftAnswers).length) {
            setClaimQAnswers((prev) => {
              const next = { ...prev };
              Object.entries(draftAnswers).forEach(([qid, group]) => {
                next[qid] = { ...group, ...(prev[qid] || {}) };
              });
              return next;
            });
          }
          const draftDocs = docsMapFromList(
            Array.isArray(values.documents)
              ? values.documents
              : (values.selectedPackages || []).flatMap((p) => p.documents || []),
          );
          if (Object.keys(draftDocs).length) {
            setClaimDocUploads((prev) => ({ ...draftDocs, ...prev }));
          }
        }
      } catch {
        /* no saved claim draft yet */
      }
      if (!resumedDisposition) {
        const local = kase?.meta?.claimDischarge || {};
        const hasLocal = Boolean(
          local.dischargeDispositionKey
          || local.dischargeDispositionCode
          || local.dischargeDispositionDisplay,
        );
        if (hasLocal) {
          resumedDisposition = caseUnspecified
            ? unspecifiedDispositionKey(local.dischargeDispositionCode || local.dischargeDispositionKey)
            : (local.dischargeDispositionKey || dispositionKeyFromSaved(
              local.dischargeDispositionCode,
              local.dischargeDispositionDisplay,
            ));
        }
      }
      if (alive) {
        const code = claimDischargeCode(resumedDisposition);
        if (code) {
          setClaimReqLoading(true);
          try {
            const loaded = await loadClaimRequirements(code);
            if (loaded?.questionnaires) {
              claimFormIds = new Set(loaded.questionnaires.map((q) => String(q.id)));
            }
          } catch {
            /* discharge requirements can be loaded again when the type is picked */
          } finally {
            if (alive) setClaimReqLoading(false);
          }
        }
      }
      let seedBag = {};
      let seedSurgery = null;
      try {
        const preauth = await getPreAuthStatus({
          patient_unique_id: ids.patient_unique_id,
          abhanumber: ids.abhanumber,
          unique_id: ids.unique_id,
        });
        if (!alive) return;
        const seed = claimSeedFromPreauth(preauth, [...schema, ...questionnaires]);
        seedBag = seed.bag || {};
        setPreauthAnswerBag(seedBag);
        seedSurgery = seed.surgery;
        rememberEnhancement(preauth);
        // Always seed Final bill from the latest approved / sanctioned total.
        if (seed.bill != null) seedFinalBill(seed.bill);
        if (seed.stay && !claimHasStay) setStayDays(seed.stay);
        if (seed.packages.length) {
          const knownQuestionnaires = [...schema, ...questionnaires];
          const knownIds = new Set(knownQuestionnaires.map((q) => String(q.id)));
          // Full package questionnaires from auth-requirements (not only previously answered).
          packageForms = knownQuestionnaires.filter((q) => !claimFormIds.has(String(q.id)));
          Object.keys(seed.bag || {}).forEach((id) => {
            if (knownIds.has(String(id)) || claimFormIds.has(String(id))) return;
            const group = seed.bag[id] || {};
            packageForms.push({
              id: String(id),
              name: `Questionnaire ${id}`,
              items: Object.keys(group).map((link) => ({
                link_id: link,
                question: link,
                type: group[link] && typeof group[link] === "object" ? "attachment" : "string",
              })),
            });
          });
          setPreauthReview({ packages: seed.packages, questionnaires: packageForms });
          dispatch(caseMetaPatched({
            patientUniqueId: caseKey,
            meta: {
              ...(seed.bill != null ? { totalApprovedAmount: seed.bill } : {}),
              selectedPackages: seed.packages.map((pkg) => {
                const prior = (meta.selectedPackages || []).find((row) => row.package_code === pkg.package_code) || {};
                return {
                  ...prior,
                  package_code: pkg.package_code,
                  category_code: pkg.category_code || prior.category_code || "",
                  stratification_allowed: prior.stratification_allowed || pkg.stratification_allowed || "N",
                  package_name: pkg.package_name || prior.package_name,
                };
              }),
            },
          }));
        }
        if (seed.surgery) setSurgeryAt((cur) => cur || seed.surgery);
        if (seed.discharge) setDischargeAt((cur) => cur || seed.discharge);
        if (!drafted && (seed.dispositionCode || seed.dispositionDisplay)) {
          setDispositionKey(dispositionKeyFromSaved(seed.dispositionCode, seed.dispositionDisplay));
        }
        if (!drafted && seed.stage) setDischargeStage(seed.stage);
        if (!drafted && seed.note) setDispositionNote(seed.note);
        // Prefer non-empty saved/draft answers; fill gaps from pre-auth status + session answers.
        const metaBag = bagFromAnswerBlocks(meta.questionnaire_answers);
        setClaimQAnswers((prev) => {
          const next = { ...prev };
          const mergeBag = (bag) => {
            Object.entries(bag || {}).forEach(([qid, group]) => {
              const cur = next[qid] || {};
              const merged = { ...(group || {}) };
              Object.entries(cur).forEach(([link, val]) => {
                if (val != null && val !== "") merged[link] = val;
              });
              next[qid] = merged;
            });
          };
          mergeBag(seed.bag);
          mergeBag(metaBag);
          mergeBag(qAnswers);
          return next;
        });
        if (Object.keys(seed.docs).length) {
          setClaimDocUploads((prev) => ({ ...seed.docs, ...prev }));
        }
      } catch {
        /* pre-auth status is optional when the claim draft already has the form */
      }
      if (!alive) return;
      const known = collectAnswersByQuestion(questionnaires, qAnswers);
      collectAnswersByQuestion(schema, seedBag).forEach((value, key) => {
        if (!known.has(key)) known.set(key, value);
      });
      collectAnswersByQuestion(questionnaires, seedBag).forEach((value, key) => {
        if (!known.has(key)) known.set(key, value);
      });
      collectAnswersByQuestion(packageForms, seedBag).forEach((value, key) => {
        if (!known.has(key)) known.set(key, value);
      });
      const allClaimForms = [...schema, ...packageForms];
      // Prefer IPD Admitted On for claim questionnaire admission date; skip NHCX-only value.
      const admissionWire = claimAdmissionAt && dayjs(claimAdmissionAt).isValid()
        ? toIstWire(claimAdmissionAt)
        : "";
      const surgeryWire = surgeryAt && dayjs(surgeryAt).isValid()
        ? toIstWire(surgeryAt)
        : (seedSurgery ? toIstWire(seedSurgery) : "");
      const dischargeWire = dischargeAt && dayjs(dischargeAt).isValid() ? toIstWire(dischargeAt) : "";
      if (surgeryWire) surgerySeedRef.current = surgeryWire;
      if (dischargeWire) dischargeSeedRef.current = dischargeWire;
      setClaimQAnswers((prev) => {
        let next = fillEmptyQuestionnaireAnswers(allClaimForms, prev, known);
        next = syncQuestionAnswer(allClaimForms, next, {
          pattern: /admission date/,
          value: admissionWire,
          previous: "",
        });
        next = syncQuestionAnswer(allClaimForms, next, {
          pattern: /surgery|treatment start/,
          value: surgeryWire,
          previous: "",
        });
        return syncQuestionAnswer(allClaimForms, next, {
          pattern: /discharge date|date of discharge/,
          value: dischargeWire,
          previous: "",
        });
      });
      claimAnswersReady.current = true;
      } finally {
        if (alive) setClaimDraftLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [stepKey, ids.unique_id, ids.patient_unique_id, ids.abhanumber]);

  const ensureCase = useCallback(() => {
    dispatch(
      caseEnsured({
        patientUniqueId: caseKey,
        patientName: patient.name || patient.patientName || "",
        uhid: patient.uhid || "",
        scheme: "NHCX",
      }),
    );
    dispatch(
      caseMetaPatched({
        patientUniqueId: caseKey,
        meta: {
          patient_unique_id: platformPatientId,
          ...(patient.admissionNo ? { admissionNo: patient.admissionNo } : {}),
          ...(patient.ward ? { ward: patient.ward } : {}),
          ...(patient.bed ? { bed: patient.bed } : {}),
          ...(patient.mobile || patient.mobileNo ? { mobile: patient.mobile || patient.mobileNo } : {}),
          ...(patient.gender ? { gender: patient.gender } : {}),
          ...(patient.age != null ? { age: patient.age } : {}),
          ...(digitsAbha(patient.abhaNumber) ? { abhanumber: digitsAbha(patient.abhaNumber) } : {}),
        },
      }),
    );
  }, [dispatch, caseKey, patient, platformPatientId]);

  const ensureEpisode = async () => {
    const sessionEpisode = String(patient.episodeId || "").trim();
    if (sessionEpisode) {
      ensureCase();
      if (!knownEpisode) setKnownEpisode(sessionEpisode);
      return sessionEpisode;
    }
    ensureCase();
    setBusy(true);
    setErr("");
    /* Linked newborn: the case is the baby's (platformPatientId); the identity is the beneficiary parent's. */
    const linkedBeneficiary = isLinkedNewborn(meta.newborn) && meta.beneficiary ? meta.beneficiary : null;
    const newbornBody = isNewbornCase(meta) ? admissionNewbornBody(meta.newborn) : null;
    try {
      const r = await admitPatient({
        patient_unique_id: platformPatientId,
        ...(linkedBeneficiary
          ? beneficiaryAdmissionFields(linkedBeneficiary)
          : {
            patientName: patient.name || patient.patientName || "IPD Patient",
            mobile: patient.mobile || patient.mobileNo || "",
            age: patient.age ? Number(String(patient.age).match(/\d+/)?.[0]) : undefined,
            gender: patient.gender || "",
            ...(wirePatientDob(patient) ? { dob: wirePatientDob(patient) } : {}),
          }),
        abhaNumber: ids.abhanumber,
        pmjayMemberId: identValue || DEFAULT_PMJAY,
        ...(newbornBody ? { newborn: newbornBody } : {}),
        ward: patient.ward || "",
        bed: patient.bed || "",
        admissionNo: patient.admissionNo || "",
        provisionalDiagnosis: diagnoses[0]?.display || "",
      });
      const episode = r?.unique_id || r?.data?.unique_id;
      if (!episode) throw new Error("No unique_id from admission");
      dispatch(caseEpisodeSet({ patientUniqueId: caseKey, episodeId: episode }));
      dispatch(
        caseMetaPatched({
          patientUniqueId: caseKey,
          meta: { unique_id: episode, patient_unique_id: platformPatientId },
        }),
      );
      dispatch(
        caseBeatUpdated({
          patientUniqueId: caseKey,
          beatKey: "registration",
          patch: { status: BEAT_STATUS.DONE, label: "Episode opened" },
          at: new Date().toISOString(),
        }),
      );
      setKnownEpisode(String(episode));
      return episode;
    } catch (e) {
      setErr(e?.message || "Admission failed");
      throw e;
    } finally {
      setBusy(false);
    }
  };

  const clinicProviderId = () => {
    const clinic = getClinic(profile?.hospital_data);
    return resolveNhcxProviderId(clinic, NHCX_PROVIDER_ID) || NHCX_PROVIDER_ID;
  };

  const offerDiscovery = () => {
    setShowDiscovery(true);
    setErr(`${NO_ACTIVE_SCHEME_MESSAGE}. Try another identifier, or discover via payer below.`);
  };

  const runDiscover = async () => {
    setBusy(true);
    setErr("");
    setDiscoveryPolicies([]);
    try {
      const episode = await ensureEpisode();
      const rows = (await getPolicies({
        identifiertype: identType,
        identifiervalue: identType === "AbhaNumber" ? digitsAbha(identValue) : identValue,
        unique_id: episode,
      })) || [];
      setPolicies(Array.isArray(rows) ? rows : []);
      if (!rows?.length) {
        offerDiscovery();
      } else {
        setShowDiscovery(false);
      }
    } catch (e) {
      /* NHCX-1016 is "no scheme for this beneficiary", not a broken call. */
      if (noPoliciesFound(e)) {
        setPolicies([]);
        offerDiscovery();
        return;
      }
      setErr(readNhcxError(e).message || e?.message || "Discover failed");
    } finally {
      setBusy(false);
    }
  };

  const applySelectedPolicy = async (p, { providerId } = {}) => {
    const planCode = policyNumberFromPolicy(p);
    const productid = String(p.productid || planCode || "").trim();
    const productname = String(p.productname || planCode || productid).trim();
    await selectPolicy({
      memberid: p.memberid,
      abhanumber: digitsAbha(p.abhanumber) || ids.abhanumber,
      mobilenumber: p.mobilenumber || patient.mobile || "",
      payerid: p.payerid,
      productid,
      productname,
      ...(p.processingid ? { processingid: p.processingid } : {}),
      unique_id: ids.unique_id || kase?.episodeId,
    });
    setPicked({ ...p, productid, productname, policy_number: planCode });
    setShowDiscovery(false);
    dispatch(
      caseMetaPatched({
        patientUniqueId: caseKey,
        meta: {
          memberid: p.memberid,
          payerid: p.payerid,
          payername: p.payername || "",
          policyNumber: planCode || productname,
          productid,
          productname,
          providerId: providerId || clinicProviderId(),
          abhanumber: digitsAbha(p.abhanumber) || ids.abhanumber,
        },
      }),
    );
    dispatch(
      caseBeatUpdated({
        patientUniqueId: caseKey,
        beatKey: "discovery",
        patch: { status: BEAT_STATUS.DONE, label: productname || planCode },
        at: new Date().toISOString(),
      }),
    );
    message.success("Policy selected");
    setStep(1);
  };

  const runSelectPolicy = async (p) => {
    setBusy(true);
    setErr("");
    try {
      await applySelectedPolicy(p);
    } catch (e) {
      setErr(e?.message || "Select policy failed");
    } finally {
      setBusy(false);
    }
  };

  const runDiscoveryEligibility = async () => {
    const payer = payers.find((row) => row.id === discoveryPayerId);
    if (!payer?.id) {
      setErr("Select a payer for discovery");
      return;
    }
    if (!String(identValue || "").trim()) {
      setErr("Enter the member id / ABHA / mobile used on the card");
      return;
    }
    setDiscoveryBusy(true);
    setBusy(true);
    setErr("");
    setDiscoveryPolicies([]);
    try {
      const episode = ids.unique_id || await ensureEpisode();
      await discoveryCoverageEligibility({
        identifiertype: identType,
        identifiervalue: identType === "AbhaNumber" ? digitsAbha(identValue) : identValue,
        unique_id: episode,
        payerid: payer.id,
        payername: payer.name,
        purpose: "discovery",
      });
      message.info("Discovery sent — waiting for the payer");
      const result = await pollUntil({
        attempt: () => getEligibilityResult({
          patient_unique_id: ids.patient_unique_id,
          abhanumber: ids.abhanumber,
          unique_id: episode,
          purpose: "discovery",
        }),
        isPending: (err) => Boolean(err && eligibilityResultPending(err)),
        intervalMs: 4000,
        maxMs: 90000,
      });
      const found = discoveryPoliciesFromResult(result);
      setDiscoveryPolicies(found);
      if (!found.length) setErr(DISCOVERY_EMPTY_MESSAGE);
      else message.success("Discovery policies loaded");
    } catch (e) {
      if (e?.code === "POLL_TIMEOUT") {
        setErr(PLAN_TIMEOUT_MESSAGE);
      } else {
        setErr(readNhcxError(e).message || e?.message || "Discovery failed");
      }
    } finally {
      setDiscoveryBusy(false);
      setBusy(false);
    }
  };

  const runSelectDiscoveryPolicy = async (row) => {
    const payer = payers.find((p) => p.id === discoveryPayerId);
    const policyNumber = String(row?.policy_number || "").trim();
    if (!policyNumber || !payer?.id) {
      setErr("Pick a discovery policy and payer");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const memberid = identType === "MemberId"
        ? String(identValue || "").trim()
        : (ids.memberid || String(identValue || "").trim());
      const abhanumber = identType === "AbhaNumber"
        ? digitsAbha(identValue)
        : ids.abhanumber;
      await applySelectedPolicy({
        memberid,
        abhanumber,
        mobilenumber: identType === "MobileNo" ? String(identValue || "").trim() : (patient.mobile || ""),
        payerid: payer.id,
        payername: payer.name,
        productid: policyNumber,
        productname: policyNumber,
        policy_number: policyNumber,
      });
    } catch (e) {
      setErr(e?.message || "Select discovery policy failed");
    } finally {
      setBusy(false);
    }
  };

  const applyCoverageResult = (r) => {
    const coverage = coverageFromResult(r);
    setCoverageDetail(coverage);
    setSumInsured(String(coverage.sumInsured ?? ""));
    setBalance(String(coverage.balance ?? ""));
    setUtilised(String(coverage.utilised ?? ""));
    setPlanName(coverage.planName || "");
    return coverage;
  };

  const runVerifyCoverage = async () => {
    setBusy(true);
    setErr("");
    try {
      await validateCoverageEligibility({
        memberid: ids.memberid,
        patient_unique_id: ids.patient_unique_id,
        abhanumber: ids.abhanumber,
        payerid: ids.payerid,
        purpose: "validation",
        unique_id: ids.unique_id,
        policyNumber: ids.policyNumber,
        providerId: ids.providerId || clinicProviderId(),
      });
      setCovWaiting(true);
      setCoverageReady(false);
      message.info("Request sent — refresh when the payer callback is ready");
    } catch (e) {
      setErr(e?.message || "Validate failed");
    } finally {
      setBusy(false);
    }
  };

  const runRefreshCoverage = async () => {
    setBusy(true);
    setErr("");
    try {
      const r = await getEligibilityResult({
        patient_unique_id: ids.patient_unique_id,
        abhanumber: ids.abhanumber,
        unique_id: ids.unique_id,
        purpose: "validation",
      });
      const coverage = applyCoverageResult(r);
      setCovWaiting(false);
      if (!coverage.active) {
        setCoverageReady(false);
        setErr("");
        dispatch(
          caseBeatUpdated({
            patientUniqueId: caseKey,
            beatKey: "eligibility",
            patch: {
              status: BEAT_STATUS.BLOCKED,
              label: "Not in force",
              meta: {
                limit: coverage.sumInsured,
                balance: coverage.balance,
                utilised: coverage.utilised,
                plan: coverage.planName,
                inForce: false,
              },
            },
            at: new Date().toISOString(),
          }),
        );
        return;
      }
      dispatch(
        caseBeatUpdated({
          patientUniqueId: caseKey,
          beatKey: "eligibility",
          patch: {
            status: BEAT_STATUS.DONE,
            label: "In force",
            meta: {
              limit: coverage.sumInsured,
              balance: coverage.balance,
              utilised: coverage.utilised,
              plan: coverage.planName,
              inForce: true,
            },
          },
          at: new Date().toISOString(),
        }),
      );
      setCoverageReady(true);
      message.success("Coverage loaded");
    } catch (e) {
      if (eligibilityResultPending(e)) {
        setCovWaiting(true);
        setCoverageReady(false);
        setErr(COVERAGE_PENDING_MESSAGE);
        return;
      }
      setErr(e?.message || "Coverage result not ready — try Refresh again");
    } finally {
      setBusy(false);
    }
  };

  const applyInsurancePlan = (plan) => {
    const cats = [];
    (plan?.insurance_plans || []).forEach((ip) =>
      (ip.categories || []).forEach((c) => {
        const code = c.category_code || `cat-${cats.length}`;
        const catKey = `${code}@@${cats.length}`;
        cats.push({
          catKey,
          category_code: code,
          category_name: c.category_name,
          packages: (c.packages || [])
            .filter((p) => !isBlockedPackageCode(p.package_code))
            .map((p, pi) => ({
              ...p,
              category_code: specialtyCategoryCode({ ...p, category_code: p.category_code || code }),
              category: c.category_name,
              rowKey: `${catKey}@@${pi}@@${p.package_code || pi}`,
            })),
        });
      }),
    );
    setCategories(cats);
    // Default category = All; package stays empty until the user picks one.
    setCategoryKey(cats.length ? ALL_CATEGORY_KEY : "");
    setCategoryCode("");
    setPackageRowKey("");
    setPackageCode("");
    setStratCode("");
    if (!cats.length) setErr("No packages on this plan.");
    return cats;
  };

  const loadPlan = async ({ forceRequest = false } = {}) => {
    setBusy(true);
    setPlanBusy(true);
    setErr("");
    setPlanTimedOut(false);
    const providerId = ids.providerId || clinicProviderId();
    const planIds = {
      patient_unique_id: ids.patient_unique_id,
      abhanumber: ids.abhanumber,
      unique_id: ids.unique_id,
      policyNumber: ids.policyNumber,
      providerId,
    };
    const fetchPlanOnce = () => getInsurancePlan(planIds);
    try {
      let plan;
      try {
        plan = await fetchPlanOnce();
      } catch (firstErr) {
        if (insurancePlanEmpty(firstErr)) {
          setErr(PLAN_EMPTY_MESSAGE);
          return;
        }
        if (!forceRequest && !insurancePlanPending(firstErr)) throw firstErr;
        message.info(PLAN_PENDING_MESSAGE);
        await requestInsurancePlan({
          payerid: ids.payerid,
          policyNumber: ids.policyNumber,
          providerId,
          unique_id: ids.unique_id,
          patient_unique_id: ids.patient_unique_id,
        });
        plan = await pollUntil({
          attempt: fetchPlanOnce,
          isPending: (err) => Boolean(err && insurancePlanPending(err)),
          intervalMs: 4000,
          maxMs: 90000,
        });
      }
      applyInsurancePlan(plan);
      message.success("Insurance plan loaded");
    } catch (e) {
      if (e?.code === "POLL_TIMEOUT") {
        setPlanTimedOut(true);
        setErr(PLAN_TIMEOUT_MESSAGE);
      } else if (insurancePlanEmpty(e)) {
        setErr(PLAN_EMPTY_MESSAGE);
      } else if (insurancePlanPending(e)) {
        setErr(PLAN_PENDING_MESSAGE);
      } else {
        setErr(readNhcxError(e).message || e?.message || "Load plan failed");
      }
    } finally {
      setPlanBusy(false);
      setBusy(false);
    }
  };

  useEffect(() => {
    if (stepKey !== "preauth" || !enhancement?.known || categories.length) return;
    if (!ids.unique_id || enhancePlanRef.current === ids.unique_id) return;
    enhancePlanRef.current = ids.unique_id;
    loadPlan();
    // Load the insurance plan once so enhancement can reuse category, package, and rate picks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepKey, enhancement?.known, categories.length, ids.unique_id]);

  // Pre-auth add-package pickers: always start empty (All + placeholder), even after Package step.
  useEffect(() => {
    if (stepKey !== "preauth") return;
    setCategoryKey(categories.length ? ALL_CATEGORY_KEY : "");
    setCategoryCode("");
    setPackageRowKey("");
    setPackageCode("");
    setStratCode("");
  }, [stepKey, categories.length]);

  const activeCat = categoryKey === ALL_CATEGORY_KEY
    ? null
    : (categories.find((c) => c.catKey === categoryKey)
      || categories.find((c) => c.category_code === categoryCode));
  const packages = categoryKey === ALL_CATEGORY_KEY
    ? categories.flatMap((c) => c.packages || [])
    : (activeCat?.packages || []);
  const allPackageCount = categories.reduce((n, c) => n + (c.packages || []).length, 0);
  const categorySelectOptions = [
    { value: ALL_CATEGORY_KEY, label: `All (${allPackageCount})` },
    ...categories.map((c) => ({
      value: c.catKey,
      label: `${c.category_code} · ${c.category_name} (${(c.packages || []).length})`,
    })),
  ];
  const activePkg = packages.find((p) => p.rowKey === packageRowKey) || null;
  const stratY = activePkg ? stratificationAllowed(activePkg) : false;
  const stratOpts = activePkg && stratY ? stratRateOptions(activePkg) : [];

  const choosePackage = (rowKey, list = packages) => {
    const row = list.find((p) => p.rowKey === rowKey) || null;
    setPackageRowKey(row?.rowKey || "");
    setPackageCode(row?.package_code || "");
    setStratCode(row && stratificationAllowed(row) ? stratOptionValue(stratRateOptions(row)[0], 0) : "");
  };

  const chooseCategory = (catKey) => {
    if (catKey === ALL_CATEGORY_KEY) {
      setCategoryKey(ALL_CATEGORY_KEY);
      setCategoryCode("");
    } else {
      const cat = categories.find((c) => c.catKey === catKey);
      setCategoryKey(catKey || "");
      setCategoryCode(cat?.category_code || "");
    }
    // Changing category clears the package pick (placeholder until user selects again).
    choosePackage("", []);
  };

  const planPackageCatalog = () => categories.flatMap((cat) => (
    (cat.packages || []).map((pkg) => ({
      ...pkg,
      category_code: pkg.category_code || cat.category_code || "",
      ...(cat.specialty_code && !pkg.specialty_code ? { specialty_code: cat.specialty_code } : {}),
    }))
  ));

  const buildCartRowFromPlan = (pkg, { stratOverride } = {}) => {
    if (!pkg?.package_code) return null;
    const nextUnspecified = isUnspecifiedPackage(pkg);
    const allowed = nextUnspecified ? "N" : (stratificationAllowed(pkg) ? "Y" : "N");
    let amount = nextUnspecified ? 0 : fixedRateAmount(pkg);
    let stratification_details;
    if (!nextUnspecified && allowed === "Y") {
      const tiers = Array.isArray(pkg.rates) ? pkg.rates
        : (Array.isArray(pkg.stratification) ? pkg.stratification : []);
      const picked = stratOverride
        || (pkg === activePkg
          ? (stratOpts.find((r, i) => stratOptionValue(r, i) === stratCode) || stratOpts[0])
          : null)
        || tiers[0];
      if (picked) {
        amount = Number(picked.amount) || 0;
        stratification_details = {
          code: picked.code,
          name: picked.name,
          amount,
          currency: picked.currency || "INR",
        };
      }
    }
    return {
      package_code: pkg.package_code,
      package_name: pkg.package_name || pkg.package_display || pkg.package_code,
      category_code: specialtyCategoryCode({
        ...pkg,
        category_code: pkg.category_code || activeCat?.category_code || categoryCode,
      }),
      ...(nextUnspecified ? { unspecified: true } : {}),
      stratification_allowed: allowed,
      amount,
      ...(!nextUnspecified && stratification_details ? { stratification_details } : {}),
      ...packageRuleSnapshot(pkg),
      ...(pkg.condition && typeof pkg.condition === "object" ? { condition: pkg.condition } : {}),
      ...(implantCatalog(pkg).length ? { implants: implantCatalog(pkg) } : {}),
      // Cyclic: cycles asked in the pre-auth (rate x cycles); changed on the cart row.
      ...(!nextUnspecified && isCyclicPackage(pkg) ? { cycles: 1 } : {}),
    };
  };

  const setCartCycles = (row, value) => {
    const cycles = cycleCount(value, maxCyclesAllowed(row));
    setCart((prev) => prev.map((x) => (
      x.package_code === row.package_code && x.category_code === row.category_code ? { ...x, cycles } : x
    )));
  };

  // Rate of one package in the cart: rate x cycles for a cyclic package.
  const cartRowAmount = (row) => (Number(row.amount) || 0) * (isCyclicPackage(row) ? cyclesOfRow(row) : 1);

  const pushCartRows = (rows) => {
    setCart((prev) => {
      let next = [...prev];
      (rows || []).forEach((row) => {
        if (!row?.package_code) return;
        next = next.filter((x) => !(x.package_code === row.package_code && x.category_code === row.category_code));
        next.push(row);
      });
      return next;
    });
  };

  const ensureParentsThenAddChild = (childRow, childPkg) => {
    const parentErr = parentMissingError(childPkg || childRow, cart);
    if (!parentErr) {
      const combineError = packageCombineError(childRow, cart);
      if (combineError) {
        message.warning(combineError);
        return false;
      }
      pushCartRows([childRow]);
      return true;
    }
    const suggestions = findParentPackageSuggestions(childPkg || childRow, planPackageCatalog());
    const codes = parentProcedureCodes(childPkg || childRow);
    if (codes.length === 1) {
      const parentPkg = suggestions[0] || { package_code: codes[0], package_name: codes[0] };
      const parentRow = buildCartRowFromPlan(parentPkg);
      if (!parentRow) {
        message.warning(parentErr);
        return false;
      }
      const parentCombine = packageCombineError(parentRow, cart);
      if (parentCombine) {
        message.warning(parentCombine);
        return false;
      }
      const withParent = [...cart.filter((x) => x.package_code !== parentRow.package_code), parentRow];
      const childCombine = packageCombineError(childRow, withParent);
      if (childCombine) {
        message.warning(childCombine);
        return false;
      }
      pushCartRows([parentRow, childRow]);
      message.info(`Parent package ${parentRow.package_code} was added`);
      return true;
    }
    setParentPick({
      childRow,
      suggestions: suggestions.length ? suggestions : codes.map((code) => ({ package_code: code, package_name: code })),
      selectedCode: suggestions[0]?.package_code || codes[0] || "",
    });
    return false;
  };

  const confirmParentPick = () => {
    if (!parentPick?.selectedCode) {
      message.warning("Select a parent package");
      return;
    }
    const parentPkg = (parentPick.suggestions || []).find((row) => row.package_code === parentPick.selectedCode)
      || { package_code: parentPick.selectedCode, package_name: parentPick.selectedCode };
    if (parentPick.mode === "enhancement" && parentPick.childPkg) {
      const child = parentPick.childPkg;
      setParentPick(null);
      addEnhancementPackage(child, parentPkg);
      return;
    }
    if (!parentPick?.childRow) {
      message.warning("Select a parent package");
      return;
    }
    const parentRow = buildCartRowFromPlan(parentPkg);
    if (!parentRow) {
      message.warning("Could not add the parent package");
      return;
    }
    const parentCombine = packageCombineError(parentRow, cart);
    if (parentCombine) {
      message.warning(parentCombine);
      return;
    }
    const withParent = [...cart.filter((x) => x.package_code !== parentRow.package_code), parentRow];
    const childCombine = packageCombineError(parentPick.childRow, withParent);
    if (childCombine) {
      message.warning(childCombine);
      return;
    }
    pushCartRows([parentRow, parentPick.childRow]);
    message.info(`Parent package ${parentRow.package_code} was added`);
    setParentPick(null);
  };

  const removeCartRow = (row) => {
    const dependents = childrenDependingOnParent(row.package_code, cart);
    if (dependents.length) {
      const codes = dependents.map((d) => d.package_code).join(", ");
      message.warning(`Remove child package(s) first: ${codes}`);
      return;
    }
    setCart((c) => c.filter(
      (x) => !(x.package_code === row.package_code && x.category_code === row.category_code),
    ));
  };

  const addToCart = () => {
    if (!activePkg) return;
    const nextUnspecified = isUnspecifiedPackage(activePkg);
    const mixes = cart.some((row) => row.package_code !== activePkg.package_code)
      && (nextUnspecified || cart.some(isUnspecifiedPackage));
    if (mixes) {
      message.warning("An unspecified package is submitted on its own");
      return;
    }
    if (!nextUnspecified && stratificationAllowed(activePkg) && stratOpts.length) {
      const picked = stratOpts.find((r, i) => stratOptionValue(r, i) === stratCode) || stratOpts[0];
      if (!picked) {
        message.warning("Pick a rate tier for this package");
        return;
      }
    }
    const row = buildCartRowFromPlan(activePkg);
    if (!row) return;
    const selection = implantSelection(activePkg, implantDrafts);
    const implantError = implantReviewError(activePkg, selection);
    if (implantError) {
      message.warning(implantError);
      return;
    }
    if (implantSectionVisible(activePkg)) {
      setImplantDrafts((prev) => ({ ...prev, [activePkg.package_code]: selection }));
    }
    ensureParentsThenAddChild(row, activePkg);
  };

  // Package rate plus the implants picked for it, e.g. " — ₹20,000 + ₹2,000 = ₹22,000".
  const cartPriceText = (row) => {
    const base = cartRowAmount(row);
    const implantTotal = implantSectionVisible(row)
      ? implantLiveTotal(row, implantSelection(row, implantDrafts))
      : 0;
    if (isCyclicPackage(row) && !implantTotal) {
      return ` — ${INR(Number(row.amount) || 0)} × ${cyclesOfRow(row)} cycle(s) = ${INR(base)}`;
    }
    if (!implantTotal) return ` — ${INR(base)}`;
    return ` — ${INR(base)} + ${INR(implantTotal)} = ${INR(base + implantTotal)}`;
  };

  const confirmPackages = async () => {
    if (!cart.length) return;
    const combineError = packageCartError(cart);
    if (combineError) {
      message.warning(combineError);
      return;
    }
    const implantError = cart.map((row) => implantReviewError(row, implantSelection(row, implantDrafts))).find(Boolean);
    if (implantError) {
      message.warning(implantError);
      return;
    }
    setBusy(true);
    setErr("");
    const selectedPackages = cart.map((row) => withCycles(wirePackageSelection(row), row));
    try {
      const selectRes = await selectPackage({
        patient_unique_id: ids.patient_unique_id,
        abhanumber: ids.abhanumber,
        unique_id: ids.unique_id,
        policyNumber: ids.policyNumber,
        providerId: ids.providerId,
        selectedPackages,
      });
      const planPackages = Array.isArray(selectRes?.packages) ? selectRes.packages : [];
      const storedPackages = selectedPackages.map((row) => {
        const echo = planPackages.find((pkg) => pkg.package_code === row.package_code);
        const cartRow = cart.find((pkg) => pkg.package_code === row.package_code);
        return (echo?.unspecified === true || isUnspecifiedPackage(cartRow))
          ? { ...row, unspecified: true }
          : row;
      });
      if (storedPackages.some(isUnspecifiedPackage)) setUnspecifiedFromResult(true);
      const total = cart.reduce((s, r) => s + cartRowAmount(r), 0);
      dispatch(
        caseMetaPatched({
          patientUniqueId: caseKey,
          meta: {
            selectedPackages: storedPackages,
            selectedPlanPackages: planPackages.map((pkg) => {
              const cartRow = cart.find((row) => row.package_code === pkg.package_code);
              const implants = implantCatalog(pkg).length ? implantCatalog(pkg) : (cartRow?.implants || []);
              return implants.length ? { ...pkg, implants } : pkg;
            }),
            packageConditions: Object.fromEntries(
              cart.map((row) => [row.package_code, packageRuleSnapshot(row)]),
            ),
            packageEstimate: total,
            package_code: cart[0].package_code,
            implantReviews: Object.fromEntries(
              cart
                .filter((row) => implantSectionVisible(row))
                .map((row) => [row.package_code, wireImplantLines(implantSelection(row, implantDrafts))]),
            ),
          },
        }),
      );
      dispatch(
        caseBeatUpdated({
          patientUniqueId: caseKey,
          beatKey: "package",
          patch: {
            status: BEAT_STATUS.DONE,
            label: cart[0].package_name,
            meta: { selectedPackages: storedPackages, planPackages, rate: total, packageCode: cart[0].package_code },
          },
          at: new Date().toISOString(),
        }),
      );
      message.success("Packages confirmed");
      setStep(3);
    } catch (e) {
      const msg = readNhcxError(e).message || e?.message || "Select package failed";
      setErr(msg);
      message.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const queryAuthReq = async () => {
    setBusy(true);
    setErr("");
    try {
      await checkEligibility({
        memberid: ids.memberid,
        patient_unique_id: ids.patient_unique_id,
        abhanumber: ids.abhanumber,
        payerid: ids.payerid,
        purpose: "auth-requirements",
        unique_id: ids.unique_id,
        policyNumber: ids.policyNumber,
        providerId: ids.providerId,
        selectedPackages: withImplantLines(meta.selectedPackages, meta.implantReviews),
      });
      setAuthWaiting(true);
      setAuthReady(false);
      setAuthSumInsured("");
      setAuthBalance("");
      setAuthUtilised("");
      setWalletBalance("");
      setWalletBlock("");
      message.info("Auth requirements requested — refresh when ready");
    } catch (e) {
      setErr(e?.message || "Auth-requirements request failed");
    } finally {
      setBusy(false);
    }
  };

  const refreshAuthReq = async () => {
    setBusy(true);
    setErr("");
    try {
      const r = await getEligibilityResult({
        patient_unique_id: ids.patient_unique_id,
        abhanumber: ids.abhanumber,
        unique_id: ids.unique_id,
        purpose: "auth-requirements",
      });
      const authForm = authFormFromEligibility(r, unspecifiedCase);
      if (authForm.unspecified) setUnspecifiedFromResult(true);
      const normalized = authForm.normalized;
      const limit = r?.sum_insured ?? r?.sumInsured ?? "";
      const bal = r?.balance_amount ?? r?.balanceAmount ?? "";
      const used = r?.utilised_amount ?? r?.utilisedAmount ?? "";
      const amounts = [limit, bal, used].map((value) => (value === "" || value == null ? null : Number(value)));
      const hospitalProposed = authForm.unspecified && amounts.every((value) => value == null || value === 0);
      setAuthHospitalProposed(hospitalProposed);
      if (hospitalProposed) {
        setAuthSumInsured("");
        setAuthBalance("");
        setAuthUtilised("");
      } else {
        setAuthSumInsured(limit === "" || limit == null ? "" : String(limit));
        setAuthBalance(bal === "" || bal == null ? "" : String(bal));
        setAuthUtilised(used === "" || used == null ? "" : String(used));
      }
      setMandatoryDocs(normalized.mandatoryDocuments);
      setQuestionnaires(normalized.questionnaires);
      setWalletBalance(r?.wallet_balance == null || r?.wallet_balance === "" ? "" : String(r.wallet_balance));
      setWalletBlock(walletLimitMessage(r));
      const byPackage = authRequirementsByPackage(r);
      if (Object.keys(byPackage).length) setPackageAuth((prev) => ({ ...prev, ...byPackage }));
      setAuthWaiting(false);
      setAuthReady(true);
      dispatch(
        caseMetaPatched({
          patientUniqueId: caseKey,
          meta: {
            mandatoryDocuments: normalized.mandatoryDocuments,
            questionnaires: normalized.questionnaires,
          },
        }),
      );
      dispatch(
        caseBeatUpdated({
          patientUniqueId: caseKey,
          beatKey: "auth_requirements",
          patch: { status: BEAT_STATUS.DONE, label: "Auth requirements received", meta: normalized },
          at: new Date().toISOString(),
        }),
      );
      message.success("Auth requirements loaded");
    } catch (e) {
      if (eligibilityResultPending(e)) {
        setAuthWaiting(true);
        setAuthReady(false);
        setErr(COVERAGE_PENDING_MESSAGE);
        return;
      }
      setErr(e?.message || "Result not ready — refresh again");
    } finally {
      setBusy(false);
    }
  };

  const refreshPackageAuth = async (packageCode) => {
    setBusy(true);
    setErr("");
    try {
      const r = await getEligibilityResult({
        patient_unique_id: ids.patient_unique_id,
        abhanumber: ids.abhanumber,
        unique_id: ids.unique_id,
        purpose: "auth-requirements",
      });
      const { hasForm } = applyAuthRequirementsResult(r, packageCode);
      if (!hasForm) {
        message.info("Auth requirements are not ready yet. Refresh again.");
        return;
      }
      message.success("Auth requirements loaded");
    } catch (e) {
      const msg = readNhcxError(e).message || e?.message || "Result not ready — refresh again";
      setErr(msg);
      message.error(msg);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => () => {
    if (dxTimerRef.current) clearTimeout(dxTimerRef.current);
  }, []);

  const runDxSearch = (query) => {
    const id = ++dxReqRef.current;
    setDxLoading(true);
    searchPackageMaster({
      package_code: docPackage.package_code,
      specialty_code: docPackage.specialty_code,
      query,
    })
      .then((res) => {
        if (dxReqRef.current !== id) return;
        const list = Array.isArray(res?.packages) ? res.packages : [];
        setDxRows(list.filter((p) => p?.icd10_code || p?.icd10_display));
      })
      .catch(() => {
        if (dxReqRef.current !== id) return;
        setDxRows([]);
      })
      .finally(() => {
        if (dxReqRef.current === id) setDxLoading(false);
      });
  };

  const onDxSearch = (query) => {
    if (dxTimerRef.current) clearTimeout(dxTimerRef.current);
    dxTimerRef.current = setTimeout(() => runDxSearch(String(query || "").trim()), DX_SEARCH_MS);
  };

  const packageRows = enhancement?.packageStatuses || [];
  // Some package is approved while a later request (an enhancement) is still
  // with the payer or queried: the approved ones go ahead (admission, cycles,
  // claim). Not after a cancellation.
  // The latest request is with the payer: nothing to save or authenticate on Pre-auth.
  const preauthWithPayer = preauthRequestWithPayer(enhancement || {});
  const approvedGoesAhead = hasApprovedPackage({ packageStatuses: packageRows })
    && String(enhancement?.requests?.slice(-1)[0]?.submission_type || "").startsWith("enhancement");
  const openPackageCode = packageRows.find((row) => row.editable !== false)?.package_code
    || packageRows[0]?.package_code
    || "";
  const enhancementSplit = enhancementPackageSplit({
    enhancementKnown: enhancement?.known,
    packageCount: packageRows.length,
    submitType: enhancement?.submitType,
    hasNonEditablePackage: packageRows.some((row) => row.editable === false),
  });
  // Enhancement on an approved pre-auth: admission date and LOS belong to the original admission.
  const admissionLocked = Boolean(enhancement?.known) && packageRows.some(isApprovedPackageRow);
  /** IPD Admitted On when known — prefer over NHCX form date; skip the 3-day pick window. */
  const admissionFromIpd = Boolean(ipdAdmittedOn && dayjs(ipdAdmittedOn).isValid());
  const admissionDateGate = nhcxAdmissionDateError(admissionDate, { allowOutsideWindow: admissionFromIpd });
  const claimAdmissionDateGate = nhcxAdmissionDateError(claimAdmissionAt, { allowOutsideWindow: admissionFromIpd });
  const allowPackageModify = allowPreauthPackageModify({
    enhancementKnown: enhancement?.known,
    claimSubmitted: claimSent,
  });
  const touchPreauthForm = () => setPreauthFormDirty(true);
  const packageOpenSeed = useRef("");
  useEffect(() => {
    const codes = packageRows
      .map((row) => row.package_code)
      .filter(Boolean)
      .join(",");
    if (!codes || packageOpenSeed.current === codes) return;
    packageOpenSeed.current = codes;
    setOpenPackages((prev) => [...new Set([...prev, ...codes.split(",")])]);
  }, [packageRows]);

  const uploadStoredFile = async (file, fields) => {
    const data = await uploadNhcxDocument(fields, file);
    const preview = /^https?:\/\//i.test(String(data.preview_url || "")) ? data.preview_url : "";
    return {
      contentType: data.contentType || file.type || "application/pdf",
      fileName: data.fileName || file.name,
      url: data.url,
      ...(preview ? { preview_url: preview } : {}),
    };
  };

  const applyAuthRequirementsResult = (r, packageCode) => {
    const byPackage = authRequirementsByPackage(r);
    const slice = packageCode
      ? (byPackage[packageCode] || (Object.keys(byPackage).length === 1 ? byPackage["*"] : null))
      : null;
    const hasForm = slice
      && (slice.mandatoryDocuments.length > 0 || slice.questionnaires.length > 0);
    if (Object.keys(byPackage).length) {
      const next = { ...byPackage };
      if (packageCode && hasForm && !byPackage[packageCode]) {
        next[packageCode] = slice;
      }
      delete next["*"];
      setPackageAuth((prev) => ({ ...prev, ...next }));
    }
    if (packageCode && hasForm) {
      const normalized = authFormFromEligibility(
        r,
        unspecifiedCase || isUnspecifiedPackage({ package_code: packageCode }),
      ).normalized;
      setMandatoryDocs(normalized.mandatoryDocuments);
      setQuestionnaires((prev) => {
        const map = new Map(prev.map((q) => [String(q.id), q]));
        normalized.questionnaires.forEach((q) => map.set(String(q.id), q));
        return [...map.values()];
      });
    }
    return { hasForm, byPackage };
  };

  const uploadMandatoryDoc = (doc, packageCode) => async (file) => {
    setBusy(true);
    setErr("");
    try {
      const stored = await uploadStoredFile(file, {
        unique_id: ids.unique_id,
        stage: "pre_auth",
        package_code: packageCode || openPackageCode || docPackage.package_code,
        code: doc.code,
        name: doc.name || doc.code,
      });
      const key = packageCode ? `${packageCode}:${doc.code}` : doc.code;
      setDocUploads((prev) => ({
        ...prev,
        [key]: { code: doc.code, name: doc.name || doc.code, ...stored },
      }));
      touchPreauthForm();
      message.success(`${doc.name || doc.code} uploaded`);
    } catch (e) {
      const msg = readNhcxError(e).message || e?.message || "Upload failed";
      setErr(msg);
      message.error(msg);
    } finally {
      setBusy(false);
    }
    return false;
  };

  const uploadExemptionDoc = async (file) => {
    setBusy(true);
    setErr("");
    try {
      const stored = await uploadStoredFile(file, {
        unique_id: ids.unique_id,
        stage: "pre_auth",
        questionnaire_id: "100024",
        link_id: "100093",
      });
      setExemptionDoc(stored);
      message.success("MS declaration uploaded");
    } catch (e) {
      const msg = e?.message || "Upload failed";
      setErr(msg);
      message.error(msg);
    } finally {
      setBusy(false);
    }
    return false;
  };

  const recordConsent = (consent, questionnaire_answers) => {
    const stored = wireAuthConsent(consent);
    reauthBlockedRef.current = false;
    setAuthConsent(stored);
    setAuthExpired(false);
    dispatch(
      caseMetaPatched({
        patientUniqueId: caseKey,
        meta: {
          authentication_consent: stored,
          ...(questionnaire_answers ? { questionnaire_answers } : {}),
        },
      }),
    );
  };

  const completeExemption = () => {
    if (!exemptionDoc?.url || !String(exemptionRemarks || "").trim()) {
      message.warning("Attach MS declaration and enter remarks");
      return;
    }
    const consent = {
      verified: false,
      method: "undertaking_exemption",
      verified_at: new Date().toISOString(),
      reference_id: `consent-100024-${Date.now()}`,
    };
    const questionnaire_answers = [
      {
        questionnaire_id: "100024",
        questionnaire_url: "https://payer.gov.in/policy/questionnaire/100024",
        answers: [
          {
            link_id: "100093",
            file: {
              contentType: exemptionDoc.contentType,
              fileName: exemptionDoc.fileName,
              url: exemptionDoc.url,
            },
          },
          { link_id: "100095", value: String(exemptionRemarks).trim() },
        ],
      },
    ];
    recordConsent(consent, questionnaire_answers);
    message.success("Undertaking exemption recorded");
  };

  const uploadQuestionnaireFile = (qid, item, packageCode) => async (file) => {
    setBusy(true);
    setErr("");
    try {
      const stored = await uploadStoredFile(file, {
        unique_id: ids.unique_id,
        stage: "pre_auth",
        ...(packageCode ? { package_code: packageCode } : {}),
        questionnaire_id: String(qid),
        link_id: String(item.link_id),
        name: item.question || item.link_id,
      });
      setQAnswers((prev) => ({
        ...prev,
        [qid]: { ...(prev[qid] || {}), [item.link_id]: stored },
      }));
      touchPreauthForm();
      message.success("File uploaded");
    } catch (e) {
      const msg = readNhcxError(e).message || e?.message || "Upload failed";
      setErr(msg);
      message.error(msg);
    } finally {
      setBusy(false);
    }
    return false;
  };

  const buildPreAuthPayload = ({ consent: consentOverride, extraAnswers } = {}) => {
    const sharedDocuments = mandatoryDocs
      .map((d) => docUploads[d.code])
      .filter((d) => d?.url && !/^https?:/i.test(String(d.url)))
      .map(({ code, name, contentType, fileName, url }) => ({ code, name, contentType, fileName, url }));
    const documentsFor = (code) => {
      const defs = packageAuth[code]?.mandatoryDocuments || [];
      const fromForm = (defs.length ? defs : [])
        .map((d) => docUploads[`${code}:${d.code}`] || docUploads[d.code])
        .filter(Boolean);
      const saved = savedPackageDocs[code] || [];
      const merged = new Map();
      [...saved, ...fromForm].forEach((d) => {
        if (d?.code && d?.url && !/^https?:/i.test(String(d.url))) merged.set(d.code, d);
      });
      return [...merged.values()].map(({ code: docCode, name, contentType, fileName, url }) => ({
        code: docCode,
        name,
        contentType,
        fileName,
        url,
      }));
    };
    const selectedPackagesBase = meta.selectedPackages || [];
    const planPackages = meta.selectedPlanPackages || [];
    const selectedPackages = selectedPackagesBase.map((sp) => {
      const plan = planPackages.find((p) => p.package_code === sp.package_code) || {};
      const display = plan.package_display || plan.package_name || sp.package_code;
      const documents = withMlcDocuments(
        enhancementSplit ? documentsFor(sp.package_code) : sharedDocuments,
        sp.package_code,
        { isMlcCase, mlc, uploads: docUploads },
      );
      const implants = wireImplantLines(meta.implantReviews?.[sp.package_code] || sp.implants);
      if (isUnspecifiedPackage(sp)) {
        return wirePreAuthPackage({
          ...sp,
          unspecified: true,
          documents,
        }, { procedureName, proposedAmount });
      }
      return {
        ...sp,
        procedures: [{ code: sp.package_code, display, category: "Procedure" }],
        documents,
        ...(implants.length ? { implants } : {}),
      };
    });
    const consent = wireAuthConsent(consentOverride || authConsent);
    const formQuestionnaires = enhancementSplit && Object.keys(packageAuth).length
      ? Object.values(packageAuth).flatMap((form) => form.questionnaires || [])
      : questionnaires;
    const fromForm = answersFromQuestionnaires(formQuestionnaires, qAnswers, {
      includeConsent: isUndertakingConsent(consent),
    });
    const extras = [
      ...(meta.questionnaire_answers || []),
      ...(Array.isArray(extraAnswers) ? extraAnswers : []),
    ];
    const byId = new Map([...fromForm, ...extras].map((a) => [String(a.questionnaire_id), a]));
    if (isUndertakingConsent(consent)) {
      const block = (extraAnswers && extraAnswers[0])
        || exemptionBundle(exemptionDoc, exemptionRemarks)?.questionnaire_answers?.[0];
      if (block) byId.set("100024", block);
    }
    const queryResponse = (isPreauthQueryResponseSubmit(enhancement?.submitType) || preauthQueryOpen)
      ? buildQueryResponsePayload({ remarks: queryRemarks, documents: queryResponseDocs })
      : null;
    return {
      ...ids,
      useCase: "new",
      admissionDate: toIstWire(admissionDate) || toIstWire(dayjs()),
      expectedLengthOfStayDays: Number(los),
      practitionerHprId: NHCX_PRACTITIONER_HPR_ID,
      diagnosis: toDiagnosisWire(diagnoses),
      selectedPackages,
      questionnaire_answers: [...byId.values()],
      ...(consent ? { authentication_consent: consent } : {}),
      ...(wireBirthProof(birthProof) ? { newborn_birth_proof: wireBirthProof(birthProof) } : {}),
      ...(queryResponse ? { query_response: queryResponse } : {}),
    };
  };

  const resolveSubmitConsent = () => {
    if (isFaceAuthConsent(authConsent) || isFingerprintConsent(authConsent) || isIrisConsent(authConsent)) {
      return { consent: wireAuthConsent(authConsent), extraAnswers: [] };
    }
    if (isUndertakingConsent(authConsent)) {
      const built = exemptionBundle(exemptionDoc, exemptionRemarks);
      return { consent: authConsent, extraAnswers: built?.questionnaire_answers || [] };
    }
    const built = exemptionBundle(exemptionDoc, exemptionRemarks);
    if (!built) return { consent: null, extraAnswers: [] };
    recordConsent(built.consent, built.questionnaire_answers);
    return { consent: built.consent, extraAnswers: built.questionnaire_answers };
  };

  const rememberEnhancement = (status) => {
    const next = readEnhancementStatus(status);
    setEnhancement(next);
    // Keep Final bill aligned with sanctioned / approved total after enhancement or resubmission.
    if (next.totalApprovedAmount > 0) seedFinalBill(next.totalApprovedAmount);
    // Every status fetch carries the beneficiary biometric; reuse it instead of asking again.
    const savedConsent = reauthBlockedRef.current ? null : consentFromBiometric(biometricFromStatus(status));
    if (savedConsent) {
      setAuthConsent(savedConsent);
      setAuthExpired(false);
      dispatch(caseMetaPatched({
        patientUniqueId: caseKey,
        meta: { authentication_consent: savedConsent },
      }));
    }
    dispatch(caseMetaPatched({
      patientUniqueId: caseKey,
      meta: {
        preauthRequests: next.requests,
        preauthPackages: next.packageStatuses,
        submitType: next.submitType,
        blockedReason: next.blockedReason,
        enhancementPending: claimEnhancementBlock({
          requests: next.requests,
          submitType: next.submitType,
          enhancement_pending: next.enhancementPending,
          packageStatuses: next.packageStatuses,
        }) !== "",
        ...(next.totalApprovedAmount > 0 ? { totalApprovedAmount: next.totalApprovedAmount } : {}),
      },
    }));
    return next;
  };

  const reloadEnhancement = async () => {
    const status = await getPreAuthStatus({
      patient_unique_id: ids.patient_unique_id,
      abhanumber: ids.abhanumber,
      unique_id: ids.unique_id,
    });
    return rememberEnhancement(status);
  };

  // The resume effect only runs while the pre-auth beat is open. Enhancements come after
  // approval, so re-read status once per episode when Package opens (not on every remount).
  // Manual reloadEnhancement (add/remove package, etc.) is unchanged.
  useEffect(() => {
    if (stepKey !== "package" || !ids.unique_id) return;
    const key = ids.unique_id;
    const mark = packageStatusReloadRef.current;
    if (mark === `done:${key}` || mark === `pending:${key}`) return;
    packageStatusReloadRef.current = `pending:${key}`;
    reloadEnhancement()
      .then(() => {
        packageStatusReloadRef.current = `done:${key}`;
      })
      .catch(() => {
        // Status may not exist yet; clear so a later Package visit can retry.
        if (packageStatusReloadRef.current === `pending:${key}`) packageStatusReloadRef.current = "";
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepKey, ids.unique_id]);

  const wireStatusPackage = (row) => ({
    package_code: row.package_code,
    category_code: row.category_code || row.specialty_code || "",
    stratification_allowed: row.stratification_allowed || "N",
    ...(row.stratification_details ? { stratification_details: row.stratification_details } : {}),
  });

  // Rate tiers of a package from the plan catalog or stored plan (same sources as add package).
  const planPackageFor = (code) => [...(meta.selectedPlanPackages || []), ...planPackageCatalog()]
    .find((p) => p?.package_code === code) || null;

  const openItemForm = (mode, row, stay = null) => {
    const plan = planPackageFor(row.package_code);
    const options = stratRateOptions(plan);
    const today = dayjs().format("YYYY-MM-DD");
    const from = defaultStayStart(row, today);
    const wardChoices = mode === "ward" ? wardChangeOptions(options, row, from) : options;
    if (mode === "ward" && !wardChoices.length) {
      message.warning("No other ward is available for this package");
      return;
    }
    const currentEnd = String(stay?.end_date || "").slice(0, 10);
    setItemDraft({
      mode,
      row,
      stay,
      plan,
      from,
      to: mode === "extend" ? addCalendarDays(currentEnd, 1) : addCalendarDays(from, 1),
      ward: mode === "ward" ? stratOptionValue(wardChoices[0], options.indexOf(wardChoices[0])) : "",
    });
  };

  // What the open form would send, with the amounts it shows.
  const itemDraftPlan = (draft) => {
    if (!draft) return null;
    const options = stratRateOptions(draft.plan);
    const ward = options.find((r, i) => stratOptionValue(r, i) === draft.ward) || null;
    const planned = draft.mode === "ward"
      ? planWardChange({ row: draft.row, options, ward, from: draft.from, to: draft.to })
      : planExtend({ row: draft.row, options, stay: draft.stay, to: draft.to });
    if (planned.error) return planned;
    const maxDays = itemMaxDays(draft.row, draft.plan);
    if (!normalizeItemDays(planned.newDays, maxDays)) {
      return { ...planned, error: `At most ${maxDays} new day(s) can be added in one enhancement` };
    }
    return planned;
  };

  // Send a package's stays (ward / period segments) to select-patient-package-plan.
  // Other packages go as they are (no stays key = unchanged).
  const sendPackageStays = async (row, stays, { replace = false } = {}) => {
    const selectedPackages = packageRows
      .filter((r) => !isInactivePackageRow(r))
      .map((r) => (r.package_code === row.package_code
        ? { ...wireStatusPackage(r), stays, ...(replace ? { replace_stays: true } : {}) }
        : wireStatusPackage(r)));
    await selectPackage({
      patient_unique_id: ids.patient_unique_id,
      unique_id: ids.unique_id,
      abhanumber: ids.abhanumber,
      policyNumber: ids.policyNumber,
      providerId: ids.providerId,
      selectedPackages,
    });
    dispatch(caseMetaPatched({
      patientUniqueId: caseKey,
      meta: { selectedPackages },
    }));
    await reloadEnhancement();
    touchPreauthForm();
  };

  // Cyclic: save the cycles of a package row (select-patient-package-plan).
  // On an approved package more cycles go as an enhancement.
  const saveCycles = async (row) => {
    const range = cycleInputRange(row);
    const cycles = cycleCount(cycleDrafts[row.package_code] ?? row.cycles, range.max);
    if (cycles < range.min) {
      message.warning(`${row.approved_cycles} cycles are approved. Enter at least ${range.min}.`);
      return;
    }
    const selectedPackages = packageRows
      .filter((r) => !isInactivePackageRow(r))
      .map((r) => (r.package_code === row.package_code ? { ...wireStatusPackage(r), cycles } : wireStatusPackage(r)));
    setPackageBusy(true);
    setErr("");
    try {
      await selectPackage({
        patient_unique_id: ids.patient_unique_id,
        unique_id: ids.unique_id,
        abhanumber: ids.abhanumber,
        policyNumber: ids.policyNumber,
        providerId: ids.providerId,
        selectedPackages,
      });
      const rate = fixedRateAmount(planPackageFor(row.package_code) || {});
      const before = Number(row.cycles) || cycles;
      dispatch(caseMetaPatched({
        patientUniqueId: caseKey,
        meta: {
          selectedPackages: (meta.selectedPackages || []).map((p) => (
            p?.package_code === row.package_code ? { ...p, cycles } : p
          )),
          ...(rate ? { packageEstimate: Math.max(0, (Number(meta.packageEstimate) || 0) + rate * (cycles - before)) } : {}),
        },
      }));
      setCycleDrafts((prev) => {
        const next = { ...prev };
        delete next[row.package_code];
        return next;
      });
      await reloadEnhancement();
      touchPreauthForm();
      message.success(isApprovedPackageRow(row) && cycles > before
        ? "Cycles added. Submit the enhancement to send them."
        : "Cycles saved");
    } catch (e) {
      const msg = readNhcxError(e).message || e?.message || "Could not save the cycles";
      setErr(msg);
      message.error(msg);
    } finally {
      setPackageBusy(false);
    }
  };

  const openEditStays = (row) => {
    setEditDraft({ row, plan: planPackageFor(row.package_code), rows: editRowsFromStays(row) });
  };

  const editStaysPlan = (draft) => (draft
    ? planEditStays({
      options: stratRateOptions(draft.plan),
      rows: draft.rows,
      admissionDay: asCalendarDay(admissionDate),
    })
    : null);

  const saveEditedStays = async () => {
    const draft = editDraft;
    const planned = editStaysPlan(draft);
    if (!planned || planned.error) {
      message.warning(planned?.error || "Check the stays");
      return;
    }
    setPackageBusy(true);
    setErr("");
    try {
      await sendPackageStays(draft.row, planned.stays, { replace: true });
      setEditDraft(null);
      message.success("Stays changed. Resubmit the pre-auth: it carries the first stay, the others go as an enhancement after it is approved.");
    } catch (e) {
      const msg = readNhcxError(e).message || e?.message || "Could not change the stays";
      setErr(msg);
      message.error(msg);
    } finally {
      setPackageBusy(false);
    }
  };

  const addEnhancementItem = async () => {
    const draft = itemDraft;
    if (!draft) return;
    const planned = itemDraftPlan(draft);
    if (!planned || planned.error) {
      message.warning(planned?.error || "Check the dates");
      return;
    }
    setPackageBusy(true);
    setErr("");
    try {
      await sendPackageStays(draft.row, planned.stays);
      setItemDraft(null);
      message.success(draft.mode === "ward" ? "Ward change added. Submit the enhancement to send it." : "New end date added. Submit the enhancement to send it.");
    } catch (e) {
      // Backend message as is: overlap, ward not allowed, shortening not taken over, max days, claim submitted.
      const msg = readNhcxError(e).message || e?.message || "Could not add the change";
      setErr(msg);
      message.error(msg);
    } finally {
      setPackageBusy(false);
    }
  };

  const removeOpenStay = async (row, stay) => {
    const options = stratRateOptions(planPackageFor(row.package_code));
    setPackageBusy(true);
    setErr("");
    try {
      await sendPackageStays(row, staysPayload(row, options, { remove: stay.stay_key }));
    } catch (e) {
      const msg = readNhcxError(e).message || e?.message || "Could not remove the stay";
      setErr(msg);
      message.error(msg);
    } finally {
      setPackageBusy(false);
    }
  };

  const addEnhancementPackage = async (hit, parentOverride = null) => {
    if (unspecifiedCase || isUnspecifiedPackage(hit) || packageRows.some(isUnspecifiedPackage)) {
      message.warning("An unspecified package cannot be enhanced or combined");
      return;
    }
    // Status rows carry no plan flags; fall back to stored meta, then the plan catalog.
    const flagSources = [...(meta.selectedPlanPackages || []), ...planPackageCatalog()];
    const existingForRules = packageRows.map((row) => {
      const fromPlan = flagSources.find((p) => p?.package_code === row.package_code);
      return {
        ...row,
        ...(fromPlan ? packageRuleSnapshot(fromPlan) : {}),
        ...(meta.packageConditions?.[row.package_code] || {}),
      };
    });
    const parentCodes = parentProcedureCodes(hit);
    let parentHit = parentOverride;
    const needsParent = Boolean(parentMissingError(hit, existingForRules));
    if (needsParent && !parentHit) {
      const suggestions = findParentPackageSuggestions(hit, planPackageCatalog());
      if (parentCodes.length === 1) {
        parentHit = suggestions[0] || { package_code: parentCodes[0], package_name: parentCodes[0] };
      } else {
        setParentPick({
          mode: "enhancement",
          childPkg: hit,
          suggestions: suggestions.length
            ? suggestions
            : parentCodes.map((code) => ({ package_code: code, package_name: code })),
          selectedCode: suggestions[0]?.package_code || parentCodes[0] || "",
        });
        return;
      }
    }
    const workingRules = parentHit
      ? [...existingForRules, { ...parentHit, ...packageRuleSnapshot(parentHit) }]
      : existingForRules;
    if (parentHit) {
      const parentCombine = packageCombineError(parentHit, existingForRules);
      if (parentCombine) {
        message.warning(parentCombine);
        return;
      }
    }
    const combineError = packageCombineError(hit, workingRules);
    if (combineError) {
      message.warning(combineError);
      return;
    }
    const selection = implantSelection(hit, implantDrafts);
    const implantError = implantReviewError(hit, selection);
    if (implantError) {
      message.warning(implantError);
      return;
    }
    const implants = wireImplantLines(selection);
    const existing = packageRows.map(wireStatusPackage);
    const parentWire = parentHit && !existing.some((row) => row.package_code === parentHit.package_code)
      ? wireStatusPackage({
        package_code: parentHit.package_code,
        category_code: parentHit.category_code || parentHit.specialty_code || "",
        stratification_allowed: stratificationAllowed(parentHit) ? "Y" : "N",
      })
      : null;
    // Cyclic: a new package starts at 1 cycle; more are set on its row (Save cycles).
    const nextPkg = withCycles(wireStatusPackage(hit), hit);
    const storedPkg = {
      ...nextPkg,
      ...(implants.length ? { implants } : {}),
    };
    if (existing.some((row) => row.package_code === nextPkg.package_code)) {
      message.info("That package is already on this pre-auth");
      return;
    }
    const selectedPackages = [
      ...existing,
      ...(parentWire ? [parentWire] : []),
      nextPkg,
    ];
    setPackageBusy(true);
    setErr("");
    try {
      const selected = await selectPackage({
        patient_unique_id: ids.patient_unique_id,
        unique_id: ids.unique_id,
        abhanumber: ids.abhanumber,
        policyNumber: ids.policyNumber,
        providerId: ids.providerId,
        selectedPackages,
      });
      const restored = Array.isArray(selected?.restored_packages) ? selected.restored_packages : [];
      const storedList = [
        ...existing,
        ...(parentWire ? [parentWire] : []),
        storedPkg,
      ];
      dispatch(caseMetaPatched({
        patientUniqueId: caseKey,
        meta: {
          selectedPackages: storedList,
          packageConditions: {
            ...(meta.packageConditions || {}),
            ...(parentHit ? { [parentHit.package_code]: packageRuleSnapshot(parentHit) } : {}),
            [hit.package_code]: packageRuleSnapshot(hit),
          },
          ...(implants.length ? {
            implantReviews: {
              ...(meta.implantReviews || {}),
              [hit.package_code]: implants,
            },
          } : {}),
        },
      }));
      await checkEligibility({
        memberid: ids.memberid,
        patient_unique_id: ids.patient_unique_id,
        abhanumber: ids.abhanumber,
        payerid: ids.payerid,
        purpose: "auth-requirements",
        unique_id: ids.unique_id,
        policyNumber: ids.policyNumber,
        providerId: ids.providerId,
        selectedPackages: [storedPkg],
      });
      await reloadEnhancement();
      touchPreauthForm();
      if (parentWire) {
        message.info(`Parent package ${parentWire.package_code} was added`);
      }
      if (restored.length) {
        message.info(`Restored ${restored.map((row) => row.package_code || row).join(", ")}`);
      }
      try {
        const authResult = await getEligibilityResult({
          patient_unique_id: ids.patient_unique_id,
          abhanumber: ids.abhanumber,
          unique_id: ids.unique_id,
          purpose: "auth-requirements",
        });
        const { hasForm } = applyAuthRequirementsResult(authResult, hit.package_code);
        message.success(hasForm
          ? "Package added. Auth requirements loaded for this package."
          : "Package added. Open it and refresh auth requirements for its documents.");
      } catch {
        message.success("Package added. Open it and refresh auth requirements for its documents.");
      }
    } catch (e) {
      const msg = readNhcxError(e).message || e?.message || "Could not add package";
      setErr(msg);
      message.error(msg);
    } finally {
      setPackageBusy(false);
    }
  };

  const confirmRemovePackage = (row) => {
    if (!isApprovedPackageRow(row)) {
      removeEnhancementPackage(row.package_code);
      return;
    }
    Modal.confirm({
      title: `Remove ${row.package_code}?`,
      content: "This approved package will be dropped from the case. Submit a resubmission to the payer for the packages that stay.",
      okText: "Remove",
      onOk: () => removeEnhancementPackage(row.package_code, { approved: true }),
    });
  };

  const removeEnhancementPackage = async (code, { approved = false } = {}) => {
    const kept = packageRows
      .filter((row) => row.package_code !== code && !isInactivePackageRow(row))
      .map(wireStatusPackage);
    setPackageBusy(true);
    setErr("");
    try {
      await selectPackage({
        ...(approved ? { remove_packages: [code] } : {}),
        patient_unique_id: ids.patient_unique_id,
        unique_id: ids.unique_id,
        abhanumber: ids.abhanumber,
        policyNumber: ids.policyNumber,
        providerId: ids.providerId,
        selectedPackages: kept,
      });
      dispatch(caseMetaPatched({
        patientUniqueId: caseKey,
        meta: { selectedPackages: kept },
      }));
      setPackageAuth((prev) => {
        if (!prev?.[code]) return prev;
        const next = { ...prev };
        delete next[code];
        return next;
      });
      await reloadEnhancement();
      // Any package removal (approved or not) is a revision: the form is dirty so Resubmit is enabled.
      touchPreauthForm();
      message.success("Package removed");
    } catch (e) {
      const msg = readNhcxError(e).message || e?.message || "Could not remove package";
      setErr(msg);
      message.error(msg);
    } finally {
      setPackageBusy(false);
    }
  };

  const unspecifiedPreauthError = () => {
    if (!unspecifiedCase) return "";
    if (!String(procedureName || "").trim()) return "Enter the procedure name";
    return unspecifiedAmountError(proposedAmount);
  };

  const savePreAuthDraft = async () => {
    const unspecifiedError = unspecifiedPreauthError();
    if (unspecifiedError) {
      message.warning(unspecifiedError);
      return;
    }
    if (admissionDateGate) {
      message.warning(admissionDateGate);
      return;
    }
    const proofError = newbornProofError();
    if (proofError) {
      message.warning(proofError);
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const resolved = resolveSubmitConsent();
      await saveDraftPreAuth(buildPreAuthPayload(resolved.consent ? resolved : {}));
      message.success("Draft saved");
    } catch (e) {
      setErr(readNhcxError(e).message || e?.message || "Save draft failed");
    } finally {
      setBusy(false);
    }
  };

  const submitPreAuthorization = async () => {
    if (walletBlock) {
      message.warning(walletBlock);
      setErr(walletBlock);
      return;
    }
    const preauthDone = kase?.beats?.preauth?.status === BEAT_STATUS.DONE;
    if (preauthSubmitBlocked({
      canSubmit: enhancement?.canSubmit,
      formDirty: preauthFormDirty,
      preauthDone,
    })) {
      if (enhancement?.canSubmit === false) {
        message.warning(enhancement.blockedReason || "Submit is not available");
      }
      return;
    }
    const resolved = resolveSubmitConsent();
    if (!resolved.consent) {
      message.warning("Complete beneficiary authentication or exemption first");
      return;
    }
    if (!diagnoses.length || !los) {
      message.warning("Diagnosis and length of stay are required");
      return;
    }
    const unspecifiedError = unspecifiedPreauthError();
    if (unspecifiedError) {
      message.warning(unspecifiedError);
      return;
    }
    if (admissionDateGate) {
      message.warning(admissionDateGate);
      return;
    }
    const proofError = newbornProofError();
    if (proofError) {
      message.warning(proofError);
      return;
    }
    const emergencyError = emergencyDocumentError(emergencyAdmission, emergencyDoc);
    if (emergencyError) {
      message.warning(emergencyError);
      return;
    }
    const mlcError = isEnhancementSubmit(enhancement?.submitType) || showPreauthQueryResponseUi
      ? ""
      : mlcPreAuthError({ isMlcCase, mlc, uploads: docUploads });
    if (mlcError) {
      message.warning(mlcError);
      return;
    }
    const missingDocs = missingPreAuthDocuments({
      enhancementSplit,
      mandatoryDocs,
      packageRows,
      packageAuth,
      docUploads,
    });
    if (missingDocs.length) {
      message.warning(`Upload: ${missingDocs.map((d) => d.name).join(", ")}`);
      return;
    }
    setBusy(true);
    setErr("");
    const submitType = enhancement?.submitType
      || (preauthFormDirty && preauthDone ? "pre_auth_resubmission" : "");
    try {
      const r = await submitPreAuth({
        ...buildPreAuthPayload(resolved),
        ...(submitType ? { submit_type: submitType } : {}),
        ...(needsEnhancementReason(submitType) && enhanceReason.trim() ? { reason: enhanceReason.trim() } : {}),
        estimatedAmount: meta.packageEstimate || 0,
      });
      setPreauthFormDirty(false);
      const correlationId = r?.correlationId || r?.correlation_id || null;
      dispatch(
        caseBeatUpdated({
          patientUniqueId: caseKey,
          beatKey: "preauth",
          patch: { status: BEAT_STATUS.DONE, label: "Submitted to payer", meta: { correlationId } },
          at: new Date().toISOString(),
        }),
      );
      dispatch(caseMetaPatched({
        patientUniqueId: caseKey,
        meta: {
          ...(correlationId ? { correlationId } : {}),
          diagnosis: toDiagnosisWire(diagnoses),
          // Persist real picker value only — never invent wall-clock "now".
          ...(toIstWire(admissionDate) ? { admissionDate: toIstWire(admissionDate) } : {}),
        },
      }));
      dispatch(
        caseBeatUpdated({
          patientUniqueId: caseKey,
          beatKey: "preauth_tracking",
          patch: { status: BEAT_STATUS.IN_PROGRESS, label: "Awaiting payer decision", outcome: null, replaceMeta: true, meta: {} },
          at: new Date().toISOString(),
        }),
      );
      if (isPreauthQueryResponseSubmit(submitType)) {
        setQueryRemarks("");
        setQueryResponseDocs([]);
      }
      if (isEnhancementSubmit(submitType)) {
        try {
          await reloadEnhancement();
        } catch {
          /* the request was accepted; status refresh can be retried */
        }
        message.success(r?.message || "Enhancement request initiated");
        setStep(5);
        return;
      }
      message.success(r?.message || "Pre-auth submitted");
      setStep(5);
    } catch (e) {
      const parsed = readNhcxError(e);
      const msg = parsed.message || e?.message || "Submit pre-auth failed";
      if (isBiometricReauthError(parsed)) {
        reauthBlockedRef.current = true;
        setAuthConsent(null);
        setPreauthBio("");
        setAuthExpired(true);
        dispatch(caseMetaPatched({ patientUniqueId: caseKey, meta: { authentication_consent: null } }));
        message.warning("Scan the beneficiary again before submitting");
      }
      if (isSubmitRefreshError(msg)) {
        try {
          await reloadEnhancement();
        } catch {
          /* keep the refresh message even when the reload fails */
        }
      }
      setErr(msg);
    } finally {
      setBusy(false);
    }
  };

  const goAfterAdmission = () => {
    const cyclic = cyclicPackages(meta.selectedPackages, meta.selectedPlanPackages, meta.packageConditions);
    if (cyclic.length || meta.cyclicSession?.is_cyclic) goTo("cycles");
    else goTo("claim");
  };

  const advanceAfterPreAuth = (code) => {
    const approved = code === OUTCOME.APPROVED || code === OUTCOME.PARTIAL;
    if (!approved) return;
    if (NHCX_DUMMY_PAYER) {
      ["admission", "ot_labs", "discharge"].forEach((beatKey) => {
        dispatch(
          caseBeatUpdated({
            patientUniqueId: caseKey,
            beatKey,
            patch: { status: BEAT_STATUS.SKIPPED, label: "Skipped (dummy payer)" },
            at: new Date().toISOString(),
          }),
        );
      });
      goAfterAdmission();
      return;
    }
    goTo("admission");
  };

  const refreshStatus = async () => {
    setBusy(true);
    setErr("");
    try {
      const s = await getPreAuthStatus({
        patient_unique_id: ids.patient_unique_id,
        abhanumber: ids.abhanumber,
        unique_id: ids.unique_id,
      });
      const code = normalizeOutcome(s?.status ?? s?.outcome, "preauth");
      const presented = presentOutcome(code, "preauth");
      const amts = readOutcomeAmounts(s || {});
      const totalApproved = Number(s?.total_approved_amount);
      const sanctioned = Number.isFinite(totalApproved) && totalApproved > 0 ? totalApproved : amts.approved;
      rememberEnhancement(s);
      if (sanctioned != null && Number(sanctioned) > 0) seedFinalBill(Number(sanctioned));
      setAdjOutcome(code);
      setAdjReason(amts.reason || "");
      setAdjNextAction(String(s?.nextAction || s?.next_action || "").trim());
      setAdjLabel(
        sanctioned != null ? `${presented.label} · sanctioned ${INR(sanctioned)}` : presented.label,
      );
      await loadCommunications();
      const ref = latestPreAuthNumber(s) || s?.authReference || s?.auth_reference || s?.intimationNumber || "";
      if (ref) setAuthReference(String(ref));
      if (code === OUTCOME.CANCELLED) setCancelInFlight(false);
      const terminal = [OUTCOME.APPROVED, OUTCOME.PARTIAL, OUTCOME.REJECTED, OUTCOME.CANCELLED].includes(code);
      dispatch(
        caseBeatUpdated({
          patientUniqueId: caseKey,
          beatKey: "preauth_tracking",
          patch: {
            status: terminal ? BEAT_STATUS.DONE : BEAT_STATUS.IN_PROGRESS,
            outcome: code,
            label: presented.label,
            meta: {
              requested: amts.requested ?? s?.requested,
              approved: sanctioned ?? s?.approved ?? s?.approvedAmount,
              reason: amts.reason || s?.reason,
              authReference: ref || kase?.beats?.preauth_tracking?.meta?.authReference,
            },
          },
          at: new Date().toISOString(),
        }),
      );
    } catch (e) {
      setErr(e?.message || "Status refresh failed");
    } finally {
      setBusy(false);
    }
  };

  const simulatePreAuth = async (action) => {
    setSimBusy(action);
    setErr("");
    try {
      await simulatePayerDecision({
        method: "Preauth",
        action,
        correlationId: meta.correlationId || kase?.beats?.preauth?.meta?.correlationId || "",
        unique_id: ids.unique_id,
        patient_unique_id: ids.patient_unique_id,
        identifiertype: "AbhaNumber",
        identifiervalue: ids.abhanumber,
      });
      await refreshStatus();
    } catch (e) {
      setErr(e?.message || "Simulator call failed");
    } finally {
      setSimBusy("");
    }
  };

  const confirmHospitalAdmission = ({ admissionNo = "", ward = "", bed = "" } = {}) => {
    dispatch(
      caseBeatUpdated({
        patientUniqueId: caseKey,
        beatKey: "admission",
        patch: {
          status: BEAT_STATUS.DONE,
          label: admissionNo ? `Admitted · ${admissionNo}` : "Admitted",
          meta: {
            pathway: "planned",
            admissionNo,
            ward,
            bed,
          },
        },
        at: new Date().toISOString(),
      }),
    );
    dispatch(
      caseMetaPatched({
        patientUniqueId: caseKey,
        meta: { admissionNo, ward, bed },
      }),
    );
    message.success(admissionNo ? `Admission ${admissionNo} created` : "Hospital admission created");
    setPendingNhcxAdmission(null);
    setHospitalAdmission({ done: true, admissionNo, ward, bed });
    goAfterAdmission();
  };

  const linkHospitalAdmission = async (details = {}) => {
    const admissionId = String(details.admissionId || "").trim();
    const ward = String(details.ward || "").trim();
    const bed = String(details.bed || "").trim();
    if (!admissionId || !ids.unique_id) {
      const msg = "Admission was created, but it could not be sent to NHCX";
      setErr(msg);
      setPendingNhcxAdmission(details);
      throw new Error(msg);
    }
    try {
      await updateNhcxAdmission({
        admissionId,
        ward,
        bed,
        unique_id: ids.unique_id,
      });
      setErr("");
      confirmHospitalAdmission(details);
    } catch (e) {
      const msg = readNhcxError(e).message || e?.message || "Could not update the NHCX admission";
      setErr(msg);
      setPendingNhcxAdmission(details);
      throw new Error(msg);
    }
  };

  const retryNhcxAdmission = async () => {
    if (!pendingNhcxAdmission) return;
    setBusy(true);
    try {
      await linkHospitalAdmission(pendingNhcxAdmission);
    } catch {
      /* the admission step keeps the error until the update succeeds */
    } finally {
      setBusy(false);
    }
  };

  // Only approved packages can be claimed; removed / superseded ones may still sit in saved meta.
  // Do not fall back to unfiltered meta.selectedPackages[0] — that undoes keepClaimable.
  const claimableCodes = claimablePackageCodes(packageRows);
  const claimPackageCode =
    keepClaimable(meta.selectedPackages, claimableCodes)[0]?.package_code
    || (claimableCodes == null ? (cart[0]?.package_code || packageCode || "") : "")
    || "";

  // One Mandatory Documents list: claim docs + pre-auth package docs, deduped by code.
  const claimMandatoryDocs = useMemo(() => {
    const byCode = new Map();
    const push = (doc, packageCode = "") => {
      const code = String(doc?.code || doc?.document_code || "").trim();
      if (!code || byCode.has(code)) return;
      byCode.set(code, {
        code,
        name: doc.name || code,
        package_code: doc.package_code || packageCode || "",
      });
    };
    (claimDocs || []).forEach((d) => push(d));
    (preauthReview.packages || []).forEach((pkg) => {
      (pkg.documents || []).forEach((doc) => push(doc, pkg.package_code));
    });
    return [...byCode.values()];
  }, [claimDocs, preauthReview.packages]);

  const buildClaimPayload = () => {
    const disposition = unspecifiedCase
      ? UNSPECIFIED_DISCHARGE_TYPES.find((row) => row.key === dispositionKey)
      : dispositionByKey(dispositionKey);
    const consentSpec = unspecifiedCase && claimConsentSpec
      ? claimConsentSpec
      : {
          questionnaire_id: "100466",
          questionnaire_url: "https://payer.gov.in/policy/questionnaire/100466",
          link_id: "135477",
          text: consentDoc?.fileName,
        };
    const url = String(consentDoc?.url || "");
    const discharge_consent = url && !/^https?:/i.test(url)
      ? [{
          questionnaire_id: consentSpec.questionnaire_id || "100466",
          questionnaire_url: consentSpec.questionnaire_url || "https://payer.gov.in/policy/questionnaire/100466",
          answers: [{
            link_id: consentSpec.link_id || "135477",
            url,
            contentType: consentDoc.contentType || "application/pdf",
            title: consentSpec.text || consentDoc.fileName,
            fileName: consentDoc.fileName,
          }],
        }]
      : undefined;
    const bill = Number(finalBill) || 0;
    const documents = keepClaimable(claimMandatoryDocs, claimableCodes)
      .map((d) => {
        const uploaded = claimDocUploads[d.code]
          || claimDocUploads[d.package_code ? `${d.package_code}:${d.code}` : ""]
          || null;
        if (!uploaded?.url || !isStorageUrl(uploaded.url)) return null;
        return {
          code: d.code,
          name: d.name || uploaded.name || d.code,
          contentType: uploaded.contentType,
          fileName: uploaded.fileName,
          url: uploaded.url,
          ...(d.package_code ? { package_code: d.package_code } : {}),
        };
      })
      .filter(Boolean);
    const answerOptions = {
      includeConsent: unspecifiedCase,
      ...(unspecifiedCase ? { dateFormat: "DD-MM-YYYY" } : {}),
    };
    const fromReview = answersFromQuestionnaires(preauthReview.questionnaires, claimQAnswers, answerOptions);
    const fromForm = answersFromQuestionnaires(claimQuestionnaires, claimQAnswers, answerOptions);
    // The biometric, its undertaking exemption and the discharge consent go
    // with the discharge (WF 14) only - not again with the claim (NHA).
    const sendDischargeAuth = dischargeView.phase === "discharge";
    const dischargeAnswers = sendDischargeAuth && !unspecifiedCase && dischargeConsent?.method === "undertaking_exemption"
      ? (meta.discharge_questionnaire_answers || [])
      : [];
    const byId = new Map(
      [...fromReview, ...fromForm, ...dischargeAnswers].map((a) => [String(a.questionnaire_id), a]),
    );
    const questionnaire_answers = [...byId.values()];
    const lm100Wire = lm100Active ? wireLm100(lm100Stays) : null;
    const lm100Fields = lm100Wire ? lm100ClaimFields(lm100Stays, lm100Rules.options) : null;
    const base = {
      ...ids,
      providerId: ids.providerId || NHCX_PROVIDER_ID,
      participant_code: ids.providerId || NHCX_PROVIDER_ID,
      policyNumber: ids.policyNumber,
      package_code: claimPackageCode,
      useCase: "claim",
      finalBillAmount: bill,
      // IPD Admitted On when known; otherwise NHCX form / draft admission date.
      ...(claimAdmissionAt ? { admissionDate: toIstWire(claimAdmissionAt) } : {}),
      ...(Number(stayDays) > 0 ? { actualLengthOfStayDays: Number(stayDays) } : {}),
      ...(dischargeAt ? { dischargeDate: toIstWire(dischargeAt) } : {}),
      ...(surgeryAt ? { surgeryDate: toIstWire(surgeryAt) } : {}),
      ...(() => {
        const servicePackages = claimServicePackages(
          keepClaimable(meta.selectedPackages, claimableCodes),
          claimAdmissionAt,
          dischargeAt,
        );
        return servicePackages.length ? { packages: servicePackages } : {};
      })(),
      ...(disposition?.code || dispositionKey ? { dischargeDispositionCode: disposition?.code || dispositionKey } : {}),
      ...(disposition?.display ? { dischargeDispositionDisplay: disposition.display } : {}),
      ...(dischargeStage ? { dischargeStage } : {}),
      ...(String(dispositionNote || "").trim() ? { dischargeDispositionNote: String(dispositionNote).trim() } : {}),
      ...(discharge_consent && sendDischargeAuth ? { discharge_consent } : {}),
      ...(documents.length ? { documents } : {}),
      ...(questionnaire_answers.length ? { questionnaire_answers } : {}),
      ...(wireBirthProof(birthProof) ? { newborn_birth_proof: wireBirthProof(birthProof) } : {}),
      ...(sendDischargeAuth
        && (isFaceAuthConsent(dischargeConsent) || isFingerprintConsent(dischargeConsent) || isIrisConsent(dischargeConsent))
        && wireAuthConsent(dischargeConsent)
        ? { authentication_consent: wireAuthConsent(dischargeConsent) }
        : {}),
      ...(String(lateJustification || "").trim()
        ? { late_justification: String(lateJustification).trim() }
        : {}),
      ...(lateJustificationDoc?.url
        ? {
          late_justification_doc: {
            url: lateJustificationDoc.url,
            fileName: lateJustificationDoc.fileName,
            contentType: lateJustificationDoc.contentType,
            ...(lateJustificationDoc.name ? { name: lateJustificationDoc.name } : {}),
          },
        }
        : {}),
      ...(() => {
        const queryResponse = (dischargeView.phase === "discharge"
          ? dischargeView.isQueryResponse
          : isClaimQueryResponseSubmit({
            claimOutcome,
            claimQueryOpen: respondToQueryVisible(claimQueryView, claimOutcome),
          }))
          ? buildQueryResponsePayload({ remarks: queryRemarks, documents: queryResponseDocs })
          : null;
        return queryResponse ? { query_response: queryResponse } : {};
      })(),
    };
    if (!lm100Wire) return base;
    // LM100: only the days stayed are claimed. The approved packages and their documents are replaced.
    const {
      package_code: _pkg, packages: _packages, documents: _docs,
      surgeryDate: _surgery, dischargeDispositionDisplay: _display,
      ...rest
    } = base;
    return {
      ...rest,
      lm100: lm100Wire,
      finalBillAmount: lm100Fields.finalBillAmount,
      actualLengthOfStayDays: lm100Fields.actualLengthOfStayDays,
    };
  };

  const newbornProofError = () => (newbornCase ? birthProofError(birthProof) : "");

  const claimScheduleError = () => {
    // Admission bounds: IPD admittedOn only. Skip admission-relative checks when IPD date unknown.
    const dateError = claimDateError({
      admissionAt: claimAdmissionAt,
      dischargeAt,
      surgeryAt: lm100Active ? null : surgeryAt,
    });
    if (dateError) return dateError;
    const stayError = lm100FormError();
    if (stayError) return stayError;
    if (lm100Active) return "";
    // Multi-package service period needs IPD admission + discharge; do not block on NHCX dates.
    if (!claimAdmissionAt) return "";
    return claimServicePeriodError(meta.selectedPackages, claimAdmissionAt, dischargeAt);
  };

  const unspecifiedClaimError = () => {
    if (!unspecifiedCase) return "";
    if (!unspecifiedDispositionKey(dispositionKey)) return "Select the discharge type";
    const max = Number(claimRules?.max_claim_amount);
    if (Number.isFinite(max) && max > 0 && Number(finalBill) > max) {
      return `Final bill cannot exceed ${max}`;
    }
    if (claimRules?.surgery_date_required && !surgeryAt) return "Surgery date is required";
    return "";
  };

  const rememberClaimForm = () => {
    const savedDisposition = dispositionByKey(dispositionKey);
    dispatch(caseMetaPatched({
      patientUniqueId: caseKey,
      meta: {
        claimDischarge: {
          dischargeDate: toIstWire(dischargeAt) || "",
          actualLengthOfStayDays: stayDays || "",
          dischargeDispositionKey: dispositionKey || "",
          dischargeDispositionCode: savedDisposition?.code || dispositionKey || "",
          dischargeDispositionDisplay: savedDisposition?.display || "",
          dischargeStage: dischargeStage || "",
          dischargeDispositionNote: dispositionNote || "",
          finalBillAmount: Number(finalBill) || "",
          surgeryDate: toIstWire(surgeryAt) || "",
        },
      },
    }));
  };

  const refreshClaimAuth = async () => {
    setBusy(true);
    setErr("");
    try {
      await checkEligibility({
        memberid: ids.memberid,
        patient_unique_id: ids.patient_unique_id,
        abhanumber: ids.abhanumber,
        payerid: ids.payerid,
        purpose: "auth-requirements",
        unique_id: ids.unique_id,
        policyNumber: ids.policyNumber,
        providerId: ids.providerId,
        selectedPackages: withImplantLines(meta.selectedPackages, meta.implantReviews),
      });
      const elig = await getEligibilityResult({
        patient_unique_id: ids.patient_unique_id,
        abhanumber: ids.abhanumber,
        unique_id: ids.unique_id,
        purpose: "auth-requirements",
      });
      const normalized = normalizeAuthRequirements(elig);
      setClaimDocs(normalized.mandatoryDocuments);
      const dischargeIds = new Set((claimQuestionnaires || []).map((q) => String(q.id)));
      const packageForms = (normalized.questionnaires || []).filter((q) => !dischargeIds.has(String(q.id)));
      setPreauthReview((prev) => ({
        ...prev,
        questionnaires: packageForms.length ? packageForms : prev.questionnaires,
      }));
      message.success("Claim auth requirements loaded");
    } catch (e) {
      setErr(e?.message || "Couldn't load claim auth requirements");
    } finally {
      setBusy(false);
    }
  };

  const uploadClaimDoc = (doc) => async (file) => {
    setBusy(true);
    setErr("");
    try {
      const stored = await uploadStoredFile(file, {
        unique_id: ids.unique_id,
        stage: "claim",
        package_code: doc.package_code || claimPackageCode,
        code: doc.code,
        name: doc.name || doc.code,
      });
      setClaimDocUploads((prev) => ({
        ...prev,
        [doc.code]: { code: doc.code, name: doc.name || doc.code, ...stored },
      }));
      message.success(`${doc.name || doc.code} uploaded`);
    } catch (e) {
      setErr(e?.message || "Upload failed");
    } finally {
      setBusy(false);
    }
    return false;
  };

  const uploadClaimQuestionnaireFile = (qid, item) => async (file) => {
    setBusy(true);
    setErr("");
    try {
      const stored = await uploadStoredFile(file, {
        unique_id: ids.unique_id,
        stage: "claim",
        questionnaire_id: String(qid),
        link_id: String(item.link_id),
        name: item.question || item.link_id,
      });
      setClaimQAnswers((prev) => ({
        ...prev,
        [qid]: { ...(prev[qid] || {}), [item.link_id]: stored },
      }));
      message.success("File uploaded");
    } catch (e) {
      setErr(e?.message || "Upload failed");
    } finally {
      setBusy(false);
    }
    return false;
  };

  const uploadDischargeExemption = async (file) => {
    setBusy(true);
    setErr("");
    try {
      const stored = await uploadStoredFile(file, {
        unique_id: ids.unique_id,
        stage: "claim",
        questionnaire_id: "100024",
        link_id: "100093",
        name: "MS declaration",
      });
      setDischargeExemptionDoc(stored);
      message.success("MS declaration uploaded");
    } catch (e) {
      setErr(e?.message || "Upload failed");
    } finally {
      setBusy(false);
    }
    return false;
  };

  const completeDischargeExemption = () => {
    if (!dischargeExemptionDoc?.url || !String(dischargeExemptionRemarks || "").trim()) {
      message.warning("Attach MS declaration and enter remarks");
      return;
    }
    const consent = {
      verified: false,
      method: "undertaking_exemption",
      verified_at: new Date().toISOString(),
      reference_id: `consent-100024-${Date.now()}`,
    };
    const questionnaire_answers = [
      {
        questionnaire_id: "100024",
        questionnaire_url: "https://payer.gov.in/policy/questionnaire/100024",
        answers: [
          {
            link_id: "100093",
            file: {
              contentType: dischargeExemptionDoc.contentType,
              fileName: dischargeExemptionDoc.fileName,
              url: dischargeExemptionDoc.url,
            },
          },
          { link_id: "100095", value: String(dischargeExemptionRemarks).trim() },
        ],
      },
    ];
    setDischargeConsent(consent);
    dispatch(caseMetaPatched({
      patientUniqueId: caseKey,
      meta: {
        discharge_authentication_consent: consent,
        discharge_questionnaire_answers: questionnaire_answers,
      },
    }));
    message.success("Discharge undertaking recorded");
  };

  const uploadBirthProof = async (file) => {
    if (!birthProof?.code) {
      message.warning("Select BCF or DCB before uploading");
      return false;
    }
    setBusy(true);
    setErr("");
    try {
      const stored = await uploadStoredFile(file, {
        unique_id: ids.unique_id,
        stage: stepKey === "claim" ? "claim" : "pre_auth",
        package_code: meta.selectedPackages?.[0]?.package_code || packageCode || "NEWBORN",
        code: birthProof.code,
        name: birthProof.code === "DCB" ? "Discharge card of birth" : "Birth certificate",
      });
      const next = {
        code: birthProof.code,
        name: birthProof.code === "DCB" ? "Discharge card of birth" : "Birth certificate",
        ...stored,
      };
      setBirthProof(next);
      dispatch(caseMetaPatched({
        patientUniqueId: caseKey,
        meta: { newborn_birth_proof: next },
      }));
      message.success("Birth proof uploaded");
    } catch (e) {
      setErr(e?.message || "Birth proof upload failed");
    } finally {
      setBusy(false);
    }
    return false;
  };

  const uploadEmergencyDoc = async (file) => {
    setBusy(true);
    setErr("");
    try {
      const stored = await uploadStoredFile(file, emergencyUploadFields(ids.unique_id, emergencyStage));
      setEmergencyDoc({ ...stored, stage: emergencyStage });
      message.success("Emergency document uploaded");
    } catch (e) {
      setErr(e?.message || "Emergency document upload failed");
    } finally {
      setBusy(false);
    }
    return false;
  };

  const uploadClaimConsent = async (file) => {
    setBusy(true);
    setErr("");
    try {
      const stored = await uploadStoredFile(file, {
        unique_id: ids.unique_id,
        stage: "claim",
        questionnaire_id: String(claimConsentSpec?.questionnaire_id || "100466"),
        link_id: String(claimConsentSpec?.link_id || "135477"),
        name: claimConsentSpec?.text || "Discharge consent",
      });
      setConsentDoc(stored);
      message.success("Discharge consent uploaded");
    } catch (e) {
      setErr(e?.message || "Upload failed");
    } finally {
      setBusy(false);
    }
    return false;
  };

  const applyClaimStatus = (s) => {
    setDischargeAck(dischargeFromStatus(s));
    // No claim sent yet (e.g. only the discharge went): no claim outcome to show.
    if (claimNotSubmitted(s)) {
      setClaimOutcome(null);
      setClaimLabel("");
      setClaimSettled(null);
      setClaimBlockedReason("");
      setClaimEditable(typeof s?.editable === "boolean" ? s.editable : null);
      return;
    }
    const amts = readOutcomeAmounts(s || {});
    let code = normalizeOutcome(s?.status ?? s?.outcome, "claim");
    // LM100 claims only the days stayed (e.g. 6,300), never the approved package (e.g. 23,000).
    // The payer can still report "partial" against the package amount. If it paid what was billed, it is settled in full.
    const lm100Billed = Number(s?.values?.finalBillAmount ?? (lm100Active ? finalBill : 0)) || 0;
    const lm100Claim = Boolean(s?.values?.lm100) || lm100Active;
    if (code === OUTCOME.PARTIAL && lm100Claim && lm100Billed > 0 && amts.approved != null && amts.approved >= lm100Billed) {
      code = OUTCOME.SETTLED;
    }
    const presented = presentOutcome(code, "claim");
    const claimNo = s?.claimNumber || s?.claim_id || s?.claimReference || claimNumber;
    setClaimOutcome(code);
    setClaimLabel(presented.label);
    setClaimSettled(amts.approved ?? null);
    setClaimEditable(typeof s?.editable === "boolean" ? s.editable : null);
    const packageReason = packageClaimReasons(s).filter((text) => text !== String(amts.reason || "").trim()).join("; ");
    const reasonText = [amts.reason, packageReason].filter(Boolean).join(" · ");
    setClaimBlockedReason(String(s?.blocked_reason || s?.blockedReason || reasonText || ""));
    if (claimNo) setClaimNumber(String(claimNo));
    const nextErroneous = readErroneous(s);
    if (nextErroneous) {
      setErroneous(nextErroneous);
      setErroneousAmount((cur) => (cur == null || cur === "" ? Number(nextErroneous.max_amount) || null : cur));
    }
    dispatch(
      caseBeatUpdated({
        patientUniqueId: caseKey,
        beatKey: "claim",
        patch: {
          status: code === OUTCOME.SETTLED || code === OUTCOME.PARTIAL ? BEAT_STATUS.IN_PROGRESS : BEAT_STATUS.IN_PROGRESS,
          outcome: code,
          label: presented.label,
          meta: {
            billed: Number(finalBill) || 0,
            approved: amts.approved,
            reason: reasonText || s?.reason,
            claimNumber: claimNo || "",
            correlationId: claimCorr,
          },
        },
        at: new Date().toISOString(),
      }),
    );
  };

  const saveClaimDraft = async () => {
    if (!Number(finalBill)) {
      message.warning("Enter the final bill amount");
      return;
    }
    if (claimAdmissionDateGate) {
      message.warning(claimAdmissionDateGate);
      return;
    }
    const unspecifiedError = unspecifiedClaimError();
    if (unspecifiedError) {
      message.warning(unspecifiedError);
      return;
    }
    const proofError = newbornProofError();
    if (proofError) {
      message.warning(proofError);
      return;
    }
    const scheduleError = claimScheduleError();
    if (scheduleError) {
      message.warning(scheduleError);
      return;
    }
    setBusy(true);
    setErr("");
    try {
      await saveDraftClaim(buildClaimPayload());
      rememberClaimForm();
      message.success("Claim draft saved");
    } catch (e) {
      setErr(e?.message || "Save draft failed");
    } finally {
      setBusy(false);
    }
  };

  const confirmCancelPreAuth = async () => {
    const reason = PREAUTH_CANCEL_REASONS.find((row) => row.code === cancelReason);
    const reference = authReference || kase?.beats?.preauth_tracking?.meta?.authReference || "";
    if (!reason) {
      message.warning("Select a cancellation reason");
      return;
    }
    if (!reference) {
      message.warning("Refresh status to load the payer reference before cancelling");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      await cancelPreAuth({
        unique_id: ids.unique_id,
        intimationNumber: reference,
        reasonCode: reason.code,
        reasonDisplay: reason.display,
        remarks: cancelRemarks,
      });
      setCancelInFlight(true);
      setCancelOpen(false);
      setCancelRemarks("");
      message.info("Cancellation requested");
    } catch (e) {
      setErr(e?.message || "Cancel pre-auth failed");
      setBusy(false);
      return;
    }
    setBusy(false);
    await refreshStatus();
  };

  const submitClaimNow = async () => {
    // Before the payer approves the discharge (261) this button sends the
    // discharge (WF 14 / 141); after it, the claim (WF 15 / 161).
    const dischargeSubmit = dischargeView.phase === "discharge";
    if (dischargeSubmit && !dischargeView.canSubmit) {
      message.warning(dischargeView.message);
      return;
    }
    const cancelledBlock = preauthCancelledClaimBlock(
      adjOutcome || kase?.beats?.preauth_tracking?.outcome,
    );
    if (cancelledBlock) {
      message.warning(cancelledBlock);
      setErr(cancelledBlock);
      return;
    }
    const claimBlock = claimEnhancementBlock(meta);
    if (claimBlock) {
      message.warning(claimBlock);
      setErr(claimBlock);
      return;
    }
    const ipdDischargeGateNow = claimIpdDischargeGate({
      known: ipdDischarge.known,
      isDischarged: ipdDischarge.isDischarged,
      skipGate: NHCX_DUMMY_PAYER || isNhcxMock(),
    });
    if (ipdDischargeGateNow.blockSubmit) {
      message.warning(ipdDischargeGateNow.message);
      setErr(ipdDischargeGateNow.message);
      return;
    }
    if (!Number(finalBill)) {
      message.warning("Enter the final bill amount");
      return;
    }
    if (claimAdmissionDateGate) {
      message.warning(claimAdmissionDateGate);
      return;
    }
    const unspecifiedError = unspecifiedClaimError();
    if (unspecifiedError) {
      message.warning(unspecifiedError);
      return;
    }
    const proofError = newbornProofError();
    if (proofError) {
      message.warning(proofError);
      return;
    }
    const emergencyError = emergencyDocumentError(emergencyAdmission, emergencyDoc);
    if (emergencyError) {
      message.warning(emergencyError);
      return;
    }
    const scheduleError = claimScheduleError();
    if (scheduleError) {
      message.warning(scheduleError);
      return;
    }
    const cycleError = cyclicClaimError({
      packages: cyclicPackages(meta.selectedPackages, meta.selectedPlanPackages, meta.packageConditions),
      sessionsByCode: cycleLists,
      admissionAt: claimAdmissionAt,
      dischargeAt,
      cyclicStep: cyclicStep || meta.cyclicSession,
    });
    if (cycleError) {
      message.warning(cycleError);
      setErr(cycleError);
      return;
    }
    const questionnaireError = claimQuestionnaireError({
      dispositionCode: claimDischargeCode(dispositionKey),
      questionnaires: claimQuestionnaires,
      answers: claimQAnswers,
      admissionAt: claimAdmissionAt,
      dischargeAt,
      surgeryAt: lm100Active ? null : surgeryAt,
    });
    if (questionnaireError) {
      message.warning(questionnaireError);
      setErr(questionnaireError);
      return;
    }
    // TC-31 TAT stays on the claim itself.
    const tatGateNow = dischargeSubmit ? {} : claimTatGate(tatStatus?.claim_submission);
    if (tatGateNow.disableSubmit) {
      message.warning(tatGateNow.message || "Claim cannot be submitted under the current TAT rules");
      setErr(tatGateNow.message || "");
      return;
    }
    if (tatGateNow.needJustification && !String(lateJustification || "").trim()) {
      message.warning("Late justification is required for this claim");
      return;
    }
    setBusy(true);
    setErr("");
    if (dischargeSubmit) {
      try {
        const payload = buildClaimPayload();
        rememberClaimForm();
        const r = await submitDischarge(payload);
        message.success(dischargeView.isQueryResponse ? "Discharge query response submitted" : "Discharge submitted");
        setDischargeAck((cur) => ({
          ...(cur || {}),
          status: "pending",
          workflowId: r?.workflow_id || r?.data?.workflow_id || "14",
          correlationId: r?.correlation_id || r?.data?.correlation_id || null,
          errors: [],
        }));
        if (dischargeView.isQueryResponse) {
          setQueryRemarks("");
          setQueryResponseDocs([]);
        }
        try {
          applyClaimStatus(await getClaimStatus(ids));
        } catch {
          /* the discharge is submitted; Refresh claim status reads the payer's answer */
        }
      } catch (e) {
        const parsed = readNhcxError(e);
        if (isBiometricReauthError(parsed)) {
          setDischargeConsent(null);
          setDischargeBio("");
          dispatch(caseMetaPatched({ patientUniqueId: caseKey, meta: { discharge_authentication_consent: null } }));
          message.warning("Scan the beneficiary again before submitting the discharge");
        }
        setErr(parsed.message || e?.message || "Discharge submit failed");
      } finally {
        setBusy(false);
      }
      return;
    }
    try {
      const payload = buildClaimPayload();
      rememberClaimForm();
      const r = await submitClaim(payload);
      const corr = r?.correlation_id || r?.correlationId || "";
      const claimNo = r?.claimNumber || r?.claim_id || "";
      if (corr) setClaimCorr(corr);
      if (claimNo) setClaimNumber(String(claimNo));
      dispatch(
        caseBeatUpdated({
          patientUniqueId: caseKey,
          beatKey: "claim",
          patch: {
            status: BEAT_STATUS.IN_PROGRESS,
            label: "Claim submitted",
            meta: { correlationId: corr, claimNumber: claimNo, billed: Number(finalBill) || 0 },
          },
          at: new Date().toISOString(),
        }),
      );
      dispatch(caseMetaPatched({
        patientUniqueId: caseKey,
        meta: { claimCorrelationId: corr, claimNumber: claimNo },
      }));
      message.success("Claim submitted");
      // Waiting for the payer: Submit stays off until the status says otherwise.
      setClaimOutcome(OUTCOME.PENDING);
      if (isClaimQueryResponseSubmit({
        claimOutcome,
        claimQueryOpen: respondToQueryVisible(claimQueryView, claimOutcome),
      })) {
        setQueryRemarks("");
        setQueryResponseDocs([]);
      }
      if (!showSandboxSimulator()) {
        try {
          applyClaimStatus(await getClaimStatus(ids));
        } catch {
          /* claim is submitted; status can be refreshed from the Claim step */
        }
      }
    } catch (e) {
      const tatErr = readClaimTatError(e);
      if (tatErr) {
        setErr(tatErr.message);
        message.warning(tatErr.message);
        return;
      }
      const parsed = readNhcxError(e);
      if (isBiometricReauthError(parsed)) {
        setDischargeConsent(null);
        setDischargeBio("");
        dispatch(caseMetaPatched({ patientUniqueId: caseKey, meta: { discharge_authentication_consent: null } }));
        message.warning("Scan the beneficiary again before submitting");
      }
      setErr(parsed.message || e?.message || "Claim submit failed");
    } finally {
      setBusy(false);
    }
  };

  const loadCommunications = async () => {
    if (!ids.unique_id) return;
    try {
      const views = splitQueryViews(await getPatientCommunications(ids));
      setPreauthQueryView(views.preauth);
      setClaimQueryView(views.claim);
    } catch {
      /* status refresh still stands when the communications call fails */
    }
  };

  // The claim already went and the payer has not answered: Submit stays off
  // (the backend refuses it too) until a decision, a query or an error comes.
  const claimAwaitingPayer = claimSent && claimOutcome === OUTCOME.PENDING;
  // The payer approved / settled the claim: nothing more to submit or save on it.
  const claimDecidedPaid = claimSent && [OUTCOME.APPROVED, OUTCOME.SETTLED, OUTCOME.PARTIAL].includes(claimOutcome);
  const claimFormClosed = claimAwaitingPayer || claimDecidedPaid;
  // Discharge stage (PMJAY): skipped for the dummy payer / mock, and for a
  // case whose claim already went before this flow.
  const dischargeView = dischargeStageView(dischargeAck, {
    skip: NHCX_DUMMY_PAYER || isNhcxMock(),
    claimSent: Boolean(claimSent),
  });
  const dischargeCycles = dischargeApprovedQuantities(dischargeAck);

  // Opening the Claim step after a claim went: read its status once, so a
  // claim still with the payer keeps Submit off after a reload.
  useEffect(() => {
    if (stepKey !== "claim" || !claimSent || claimOutcome != null || !ids.unique_id) return undefined;
    let cancelled = false;
    getClaimStatus(ids)
      .then((s) => {
        if (!cancelled) applyClaimStatus(s);
      })
      .catch(() => {
        /* the Refresh claim status button still works */
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepKey, claimSent, claimOutcome, ids.unique_id]);

  const refreshClaimStatus = async () => {
    setBusy(true);
    setErr("");
    try {
      applyClaimStatus(await getClaimStatus(ids));
      await loadCommunications();
    } catch (e) {
      setErr(e?.message || "Claim status failed");
    } finally {
      setBusy(false);
    }
  };

  const simulateClaim = async (action) => {
    setSimBusy(action);
    setErr("");
    try {
      await simulatePayerDecision({
        method: "Claim",
        action,
        correlationId: claimCorr || meta.claimCorrelationId || "",
        unique_id: ids.unique_id,
        patient_unique_id: ids.patient_unique_id,
        identifiertype: "AbhaNumber",
        identifiervalue: ids.abhanumber,
      });
      applyClaimStatus(await getClaimStatus(ids));
      await loadCommunications();
    } catch (e) {
      setErr(e?.message || "Claim simulator failed");
    } finally {
      setSimBusy("");
    }
  };

  const runPaymentNotice = async () => {
    const cn = claimNumber || meta.claimNumber;
    if (!cn) {
      message.warning("No claim number yet — refresh claim status first");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      await simulatePaymentNotice({
        providerId: ids.providerId || NHCX_PROVIDER_ID,
        claimNumber: cn,
        unique_id: ids.unique_id,
      });
      setPaymentNoticeDone(true);
      message.success("Payment notice initiated");
    } catch (e) {
      setErr(e?.message || "Payment notice failed");
    } finally {
      setBusy(false);
    }
  };

  const applyPaymentStatus = (res) => {
    const data = res?.data && typeof res.data === "object" && !Array.isArray(res.data) ? res.data : res;
    setPaymentDetails(data);
    const cn = data?.claimNumber || data?.claim_number;
    if (cn) setClaimNumber(String(cn));
    setCanAcknowledge(canAcknowledgePayment(res) || canAcknowledgePayment(data));
    const nextErroneous = readErroneous(res) || readErroneous(data);
    if (nextErroneous) {
      setErroneous(nextErroneous);
      setErroneousAmount((cur) => (cur == null || cur === "" ? Number(nextErroneous.max_amount) || null : cur));
    }
  };

  const fetchPayment = async () => {
    setBusy(true);
    setErr("");
    const gen = ++paymentReadGen.current;
    try {
      const res = await getPatientPaymentStatus(ids);
      if (gen === paymentReadGen.current) applyPaymentStatus(res);
    } catch (e) {
      setErr(readNhcxError(e).message || "Couldn't fetch payment details");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (stepKey !== "payment" || !ids.unique_id) return undefined;
    let alive = true;
    const gen = ++paymentReadGen.current;
    getPatientPaymentStatus(ids)
      .then((res) => {
        if (alive && gen === paymentReadGen.current) applyPaymentStatus(res);
      })
      .catch(() => {
        /* payment may not exist until the payer settles the claim */
      });
    return () => {
      alive = false;
    };
  }, [stepKey, ids.unique_id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ids.unique_id) return undefined;
    if (stepKey !== "status" && stepKey !== "claim" && stepKey !== "payment") return undefined;
    let alive = true;
    getPatientCommunications(ids)
      .then((raw) => {
        if (!alive) return;
        const views = splitQueryViews(raw);
        setPreauthQueryView(views.preauth);
        setClaimQueryView(views.claim);
      })
      .catch(() => {
        /* a missing communications payload must not move the wizard step */
      });
    return () => {
      alive = false;
    };
  }, [stepKey, ids.unique_id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ids.unique_id) return undefined;
    if (stepKey !== "claim" && stepKey !== "status") return undefined;
    let alive = true;
    getTatStatus({ unique_id: ids.unique_id })
      .then((res) => {
        if (alive) setTatStatus(res || null);
      })
      .catch(() => {
        if (alive) setTatStatus(null);
      });
    return () => {
      alive = false;
    };
  }, [stepKey, ids.unique_id, dischargeAt]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // Claim + Cycles: prefer IPD Admitted On; form/draft admissionDate is the fallback.
    if (stepKey !== "claim" && stepKey !== "cycles") return undefined;
    if (NHCX_DUMMY_PAYER || isNhcxMock()) {
      setIpdDischarge({
        known: false, isDischarged: false, dateOfDischarge: "", admittedOn: "", dischargeReason: "",
      });
      setIpdAdmittedOn(null);
      setIpdDischargeLoading(false);
      return undefined;
    }
    const patientId = String(
      admissionPatientId
      || ids.patient_unique_id
      || patient?.patientUniqueId
      || patient?.uhid
      || ""
    ).trim();
    if (!patientId) {
      setIpdDischarge({
        known: false, isDischarged: false, dateOfDischarge: "", admittedOn: "", dischargeReason: "",
      });
      setIpdAdmittedOn(null);
      setIpdDischargeLoading(false);
      return undefined;
    }
    let alive = true;
    const onClaim = stepKey === "claim";
    if (onClaim) setIpdDischargeLoading(true);
    const emptyListParams = {
      page: 1,
      limit: 20,
      search: "",
      ward: "",
      patientId,
      startDate: "",
      endDate: "",
      doctorIdsFilter: NHCX_IPD_DOCTOR_IDS,
      sort: "admittedOn:desc",
      sentForApproval: false,
      isIntimateDischarged: false,
    };
    const applyIpdAdmittedOn = (raw) => {
      if (!raw) return;
      const parsed = dayjs(raw);
      if (!parsed.isValid()) return;
      ipdAdmissionDatePrefillRef.current = true;
      setIpdAdmittedOn(parsed);
      setAdmissionDate(parsed);
    };
    (async () => {
      try {
        // Discharge flag and time come from patientDetails (live IPD value set by the backend).
        const progress = ids.unique_id ? await getPatientProgress({ unique_id: ids.unique_id }) : null;
        if (!alive) return;
        const live = dischargeFromProgress(progress);
        if (!live) {
          setIpdDischarge({
            known: false, isDischarged: false, dateOfDischarge: "", admittedOn: "", dischargeReason: "",
          });
          return;
        }
        // Admitted On + discharge reason from the IPD list; a failed lookup never blocks.
        let admittedOn = "";
        let dischargeReason = "";
        try {
          const listRes = await IpdService.getPatients({ ...emptyListParams, isDischarged: live.isDischarged });
          const rows = listRes?.patients || listRes?.data?.patients || [];
          const resolved = resolveIpdDischargeFromList(rows, patientId);
          admittedOn = resolved.admittedOn || resolveIpdAdmittedOnFromList(rows, patientId);
          dischargeReason = resolved.dischargeReason || "";
        } catch {
          admittedOn = "";
          dischargeReason = "";
        }
        if (!alive) return;
        setIpdDischarge({ ...live, admittedOn, dischargeReason });
        applyIpdAdmittedOn(admittedOn);
        if (live.isDischarged && live.dateOfDischarge) {
          setDischargeAt((cur) => (cur && dayjs(cur).isValid() ? cur : dayjs(live.dateOfDischarge)));
        }
      } catch {
        if (alive) {
          setIpdDischarge({
            known: false, isDischarged: false, dateOfDischarge: "", admittedOn: "", dischargeReason: "",
          });
        }
      } finally {
        if (alive && onClaim) setIpdDischargeLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [stepKey, admissionPatientId, ids.unique_id, ids.patient_unique_id, patient?.patientUniqueId, patient?.uhid]);

  // Claim Disposition: prefill only when no saved disposition, from the IPD discharge type
  // (patientDetails ipd_dischargeType), else from the IPD Reason for Discharge.
  // Do not depend on dispositionKey — setState would re-run this effect, cancel via cleanup,
  // and leave claimReqLoading stuck / discharge form blank.
  useEffect(() => {
    if (stepKey !== "claim") return undefined;
    if (NHCX_DUMMY_PAYER || isNhcxMock()) return undefined;
    if (!ipdDischarge.isDischarged) return undefined;
    if (String(dispositionKeyRef.current || "").trim()) return undefined;

    const mapOptions = {
      dischargeTypes: claimRules?.discharge_types,
      unspecified: unspecifiedCase,
    };
    const mapped = mapIpdDischargeReasonToDisposition(ipdDischarge.ipdDischargeType, mapOptions)
      || mapIpdDischargeReasonToDisposition(ipdDischarge.dischargeReason, mapOptions);
    if (!mapped) return undefined;

    const attemptKey = `${ids.unique_id || ""}:${mapped}`;
    if (ipdDispositionPrefillRef.current === attemptKey) return undefined;
    ipdDispositionPrefillRef.current = attemptKey;

    let cancelled = false;
    (async () => {
      // Saved/user disposition wins if it arrived while this effect was scheduling.
      if (String(dispositionKeyRef.current || "").trim()) return;
      lm100UserSwitchRef.current = true;
      if (isLamaDisposition(mapped) && isDuringSurgeryStage(dischargeStage)) {
        setDischargeStage(LAMA_FALLBACK_STAGE);
      }
      setDispositionKey((cur) => (String(cur || "").trim() ? cur : mapped));
      // If a saved disposition landed first, skip loading requirements for the IPD mapping.
      if (String(dispositionKeyRef.current || "").trim()
        && dispositionKeyRef.current !== mapped) {
        return;
      }
      setClaimReqLoading(true);
      setBusy(true);
      setErr("");
      try {
        await loadClaimRequirements(mapped);
      } catch (e) {
        if (cancelled) return;
        const msg = readNhcxError(e).message || e?.message || "Could not load discharge requirements";
        setErr(msg);
      } finally {
        // Always clear loading — cancelling must not leave the discharge form behind a stuck shimmer.
        setBusy(false);
        setClaimReqLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  // loadClaimRequirements closes over ids/claim state; re-run only on IPD type / reason (not dispositionKey).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    stepKey,
    ipdDischarge.isDischarged,
    ipdDischarge.ipdDischargeType,
    ipdDischarge.dischargeReason,
    unspecifiedCase,
    claimRules?.discharge_types,
    ids.unique_id,
  ]);

  useEffect(() => {
    if (!ids.unique_id) return undefined;
    const onPreauth = stepKey === "preauth"
      && (isPreauthQueryResponseSubmit(enhancement?.submitType)
        || respondToQueryVisible(preauthQueryView, adjOutcome));
    const onClaim = stepKey === "claim"
      && isClaimQueryResponseSubmit({
        claimOutcome,
        claimQueryOpen: respondToQueryVisible(claimQueryView, claimOutcome),
      });
    if (!onPreauth && !onClaim) return undefined;
    const stage = onClaim ? "claim" : "pre_auth";
    let alive = true;
    listNhcxDocuments({ unique_id: ids.unique_id, stage, purpose: "query_response" })
      .then((rows) => {
        if (!alive) return;
        const mapped = mapListedQueryResponseDocs(rows);
        if (mapped.length) setQueryResponseDocs((cur) => (cur.length ? cur : mapped));
      })
      .catch(() => {
        /* soft-fail: optional query docs must not block respond */
      });
    return () => {
      alive = false;
    };
  }, [
    stepKey,
    ids.unique_id,
    enhancement?.submitType,
    preauthQueryView,
    adjOutcome,
    claimOutcome,
    claimQueryView,
  ]);

  const ackPayment = async () => {
    const cn = paymentDetails?.claimNumber || paymentDetails?.claim_number || claimNumber || meta.claimNumber;
    if (!cn) {
      message.warning("No claim number yet");
      return;
    }
    setAckBusy(true);
    setErr("");
    try {
      const env = await acknowledgePayment({
        unique_id: ids.unique_id,
        patient_unique_id: ids.patient_unique_id,
        abhanumber: ids.abhanumber,
        claimNumber: cn,
      });
      if (env?.success !== true) {
        setErr(env?.message || "Payment acknowledgment failed");
        return;
      }
      const acked = readErroneous(env);
      if (acked) {
        setErroneous(acked);
        setErroneousAmount((cur) => (cur == null || cur === "" ? Number(acked.max_amount) || null : cur));
      }
      setCanAcknowledge(false);
      const gen = ++paymentReadGen.current;
      dispatch(
        caseBeatUpdated({
          patientUniqueId: caseKey,
          beatKey: "claim",
          patch: { status: BEAT_STATUS.DONE, outcome: claimOutcome, label: "Payment acknowledged" },
          at: new Date().toISOString(),
        }),
      );
      message.success("Payment acknowledged");
      try {
        const res = await getPatientPaymentStatus(ids);
        if (gen === paymentReadGen.current) applyPaymentStatus(res);
      } catch {
        /* stay hidden until the next successful payment-status read */
      }
    } catch (e) {
      setErr(e?.message || "Payment acknowledgment failed");
    } finally {
      setAckBusy(false);
    }
  };

  const raiseErroneousClaim = async () => {
    const problem = erroneousAmountError(erroneous, erroneousAmount) || erroneousDocumentError(erroneousFile);
    if (problem) {
      message.warning(problem);
      setErr(problem);
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const uploaded = await uploadNhcxDocument({
        unique_id: ids.unique_id,
        stage: "erroneous",
        code: ERRONEOUS_DOCUMENT_CODE,
        name: erroneousFile.name,
      }, erroneousFile);
      const documents = [{
        code: ERRONEOUS_DOCUMENT_CODE,
        name: erroneousFile.name || "Justification",
        contentType: uploaded.contentType || erroneousFile.type || "application/pdf",
        fileName: uploaded.fileName || erroneousFile.name,
        url: uploaded.url,
      }];
      const raised = await raiseClaimArbitration({
        unique_id: ids.unique_id,
        differenceAmount: Number(erroneousAmount),
        remarks: erroneousRemarks,
        documents,
      });
      setErroneous((cur) => ({
        ...(cur || {}),
        eligible: false,
        status: raised?.status || "pending",
        blocked_reason: null,
        request: {
          ...(cur?.request || {}),
          difference_amount: Number(erroneousAmount),
          correlation_id: raised?.correlation_id || "",
          workflowId: raised?.workflowId || "",
        },
      }));
      message.success("Erroneous claim request initiated");
      try {
        applyPaymentStatus(await getPatientPaymentStatus(ids));
      } catch {
        /* the raised status stays until the next payment fetch */
      }
    } catch (e) {
      setErr(readNhcxError(e).message || e?.message || "Erroneous claim failed");
    } finally {
      setBusy(false);
    }
  };

  // Stays of an approved package: ward, period, days, status, and what may be done on each.
  // A package without stays shows nothing here and renders as before.
  // Cyclic package row: cycles asked (rate x cycles), approved, and the input
  // while the page may change them (can_change_cycles from the backend).
  const renderCycles = (row) => {
    if (!row?.cyclic) return null;
    const range = cycleInputRange(row);
    const draft = cycleDrafts[row.package_code] ?? row.cycles;
    const count = cycleCount(draft, range.max);
    const rate = fixedRateAmount(planPackageFor(row.package_code) || {});
    const changed = count !== Number(row.cycles);
    return (
      <div style={{ marginTop: 8 }}>
        <Space wrap>
          <Text strong>Cycles</Text>
          {row.can_change_cycles ? (
            <InputNumber
              size="small"
              min={range.min}
              max={range.max || undefined}
              precision={0}
              value={draft}
              aria-label={`${row.package_code} cycles`}
              onChange={(value) => setCycleDrafts((prev) => ({ ...prev, [row.package_code]: value }))}
            />
          ) : <Text>{row.cycles}</Text>}
          {range.max ? <Text type="secondary">max {range.max}</Text> : null}
          {Number(row.approved_cycles) > 0 ? <Tag color="green">{row.approved_cycles} approved</Tag> : null}
          {rate ? <Text type="secondary">{INR(rate)} × {count} = {INR(rate * count)}</Text> : null}
          {row.can_change_cycles ? (
            <Button
              size="small"
              disabled={busy || packageBusy || !changed}
              loading={packageBusy}
              onClick={() => saveCycles(row)}
            >
              Save cycles
            </Button>
          ) : null}
        </Space>
        {row.has_unsent_cycles ? (
          <div><Text type="warning">More cycles are saved. Submit the enhancement to send them.</Text></div>
        ) : null}
      </div>
    );
  };

  const renderStays = (row) => {
    if (!hasStays(row)) return null;
    return (
      <Space direction="vertical" size={4} style={{ width: "100%", marginBottom: 8 }}>
        {row.stays_replaced ? <Tag color="orange">Edited - resubmit the pre-auth to send it</Tag> : null}
        {staysOf(row).map((stay) => {
          const badge = packageStatusTag(stay.status);
          const start = asCalendarDay(stay.start_date);
          const end = asCalendarDay(stay.end_date);
          const amount = stayAmount(stay, stratRateOptions(planPackageFor(row.package_code)));
          const changed = stay.approved_days != null && Number(stay.approved_days) !== Number(stay.days);
          return (
            <Space key={stay.stay_key} wrap size={8}>
              <Text strong>{stay.ward_name || stay.ward_code || "Stay"}</Text>
              <Text type="secondary">{start && end ? `${start} to ${end}` : start}</Text>
              <Text type="secondary">{`${stay.days} day${Number(stay.days) === 1 ? "" : "s"}`}</Text>
              {changed ? <Text type="secondary">{`(approved for ${stay.approved_days} day${Number(stay.approved_days) === 1 ? "" : "s"})`}</Text> : null}
              {amount > 0 ? <Text>{INR(amount)}</Text> : null}
              <Tag color={badge.color}>{badge.label}</Tag>
              {canExtendStay(row, stay) ? (
                <Button size="small" disabled={busy || packageBusy} onClick={() => openItemForm("extend", row, stay)}>
                  New end date
                </Button>
              ) : null}
              {stayRemovable(row, stay) && allowPackageModify ? (
                <Button size="small" disabled={busy || packageBusy} onClick={() => removeOpenStay(row, stay)}>
                  Remove
                </Button>
              ) : null}
            </Space>
          );
        })}
      </Space>
    );
  };

  const renderItemFormModal = () => {
    if (!itemDraft) return null;
    const { mode, row, plan, stay } = itemDraft;
    const options = stratRateOptions(plan);
    const wardChoices = mode === "ward" ? wardChangeOptions(options, row, itemDraft.from) : options;
    const planned = itemDraftPlan(itemDraft);
    const admissionDay = asCalendarDay(admissionDate);
    const patch = (fields) => setItemDraft((prev) => ({ ...prev, ...fields }));
    const days = daysBetween(itemDraft.from, itemDraft.to);
    // One enhancement can add at most maxDays new days (later enhancements can add more).
    const maxDays = itemMaxDays(row, plan);
    const dateBase = mode === "ward" ? itemDraft.from : String(stay?.end_date || "").slice(0, 10);
    const lastAllowedTo = maxDays && dateBase ? addCalendarDays(dateBase, maxDays) : "";
    return (
      <Modal
        open
        title={mode === "ward" ? `Change ward - ${row.package_code}` : `New end date - ${row.package_code}`}
        okText={mode === "ward" ? "Add ward change" : "Add end date"}
        okButtonProps={{ disabled: !planned || Boolean(planned.error) }}
        confirmLoading={packageBusy}
        onOk={addEnhancementItem}
        onCancel={() => setItemDraft(null)}
        destroyOnClose
      >
        <Space direction="vertical" style={{ width: "100%" }}>
          {mode === "ward" ? (
            <>
              <div className="nhcx-field">
                <Text strong>Ward</Text>
                <Select
                  style={{ width: "100%" }}
                  placeholder="Select ward"
                  value={itemDraft.ward || undefined}
                  onChange={(value) => patch({ ward: value })}
                  options={wardChoices.map((r) => ({
                    value: stratOptionValue(r, options.indexOf(r)),
                    label: `${r.name || r.code} - ${INR(r.amount)}`,
                  }))}
                />
              </div>
              <div className="nhcx-field">
                <Text strong>From date</Text>
                <DatePicker
                  style={{ width: "100%" }}
                  format="YYYY-MM-DD"
                  allowClear={false}
                  value={itemDraft.from ? dayjs(itemDraft.from) : null}
                  disabledDate={(current) => Boolean(current && admissionDay && current.format("YYYY-MM-DD") <= admissionDay)}
                  onChange={(value) => {
                    const from = value ? value.format("YYYY-MM-DD") : "";
                    let keepTo = itemDraft.to && from && itemDraft.to > from ? itemDraft.to : addCalendarDays(from, 1);
                    const limit = maxDays && from ? addCalendarDays(from, maxDays) : "";
                    if (limit && keepTo > limit) keepTo = limit;
                    patch({ from, to: keepTo });
                  }}
                />
              </div>
            </>
          ) : (
            <Text>
              {stay?.ward_name || stay?.ward_code || "-"}, {String(stay?.start_date || "").slice(0, 10)} to {String(stay?.end_date || "").slice(0, 10)}
            </Text>
          )}
          <div className="nhcx-field">
            <Text strong>{mode === "ward" ? "To date" : "New end date"}</Text>
            <DatePicker
              style={{ width: "100%" }}
              format="YYYY-MM-DD"
              allowClear={false}
              value={itemDraft.to ? dayjs(itemDraft.to) : null}
              disabledDate={(current) => {
                if (!current) return false;
                const day = current.format("YYYY-MM-DD");
                if (dateBase && day <= dateBase) return true;
                return Boolean(lastAllowedTo && day > lastAllowedTo);
              }}
              onChange={(value) => patch({ to: value ? value.format("YYYY-MM-DD") : "" })}
            />
          </div>
          {maxDays ? <Text type="secondary">At most {maxDays} day(s) can be added in one enhancement. You can add more in the next enhancement.</Text> : null}
          {mode === "ward" && Number.isFinite(days) && days > 0 ? <Text type="secondary">{days} day(s) in the new ward</Text> : null}
          {planned?.error ? <Text type="danger">{planned.error}</Text> : null}
          {planned && !planned.error ? (
            <Space direction="vertical" size={2} style={{ width: "100%" }}>
              {planned.preview.map((item) => (
                <Text key={`${item.ward}-${item.start}`}>
                  {item.ward} {item.start} to {item.end}: {INR(item.amount)}
                  {item.was ? <Text type="secondary"> (was {item.was})</Text> : null}
                </Text>
              ))}
              <Text strong>Estimate total {INR(planned.total)}</Text>
              <Text type="secondary">One rate per ward, whatever the days. The backend confirms the amount.</Text>
            </Space>
          ) : null}
        </Space>
      </Modal>
    );
  };

  const renderEditStaysModal = () => {
    if (!editDraft) return null;
    const options = stratRateOptions(editDraft.plan);
    const planned = editStaysPlan(editDraft);
    const patchRow = (key, fields) => setEditDraft((prev) => ({
      ...prev,
      rows: prev.rows.map((item) => (item.key === key ? { ...item, ...fields } : item)),
    }));
    const addRow = () => setEditDraft((prev) => {
      const last = prev.rows[prev.rows.length - 1];
      const from = last?.to || "";
      return {
        ...prev,
        rows: [...prev.rows, { key: `new-${prev.rows.length}-${from}`, ward_code: "", from, to: from ? addCalendarDays(from, 1) : "" }],
      };
    });
    const removeRow = (key) => setEditDraft((prev) => ({ ...prev, rows: prev.rows.filter((item) => item.key !== key) }));
    return (
      <Modal
        open
        title={`Edit stays - ${editDraft.row.package_code}`}
        okText="Save stays"
        okButtonProps={{ disabled: !planned || Boolean(planned.error) }}
        confirmLoading={packageBusy}
        onOk={saveEditedStays}
        onCancel={() => setEditDraft(null)}
        destroyOnClose
      >
        <Space direction="vertical" style={{ width: "100%" }}>
          <Text type="secondary">
            These stays replace the approved ones. The resubmission carries the first stay (the payer allows one item per package in it); the other stays go as an enhancement once it is approved.
          </Text>
          {editDraft.rows.map((item) => (
            <Space key={item.key} wrap align="end">
              <Select
                style={{ width: 200 }}
                placeholder="Ward"
                value={item.ward_code || undefined}
                onChange={(value) => patchRow(item.key, { ward_code: value })}
                options={options.map((r) => ({ value: r.code, label: `${r.name || r.code} - ${INR(r.amount)}` }))}
              />
              <DatePicker
                format="YYYY-MM-DD"
                allowClear={false}
                value={item.from ? dayjs(item.from) : null}
                onChange={(value) => patchRow(item.key, { from: value ? value.format("YYYY-MM-DD") : "" })}
              />
              <DatePicker
                format="YYYY-MM-DD"
                allowClear={false}
                value={item.to ? dayjs(item.to) : null}
                onChange={(value) => patchRow(item.key, { to: value ? value.format("YYYY-MM-DD") : "" })}
              />
              {editDraft.rows.length > 1 ? <Button size="small" onClick={() => removeRow(item.key)}>Remove</Button> : null}
            </Space>
          ))}
          <Button size="small" onClick={addRow}>Add stay</Button>
          {planned?.error ? <Text type="danger">{planned.error}</Text> : null}
          {planned && !planned.error ? (
            <Space direction="vertical" size={2} style={{ width: "100%" }}>
              {planned.preview.map((item) => (
                <Text key={`${item.ward}-${item.start}`}>{item.ward} {item.start} to {item.end}: {INR(item.amount)}</Text>
              ))}
              <Text strong>Estimate total {INR(planned.total)}</Text>
              <Text type="secondary">One rate per ward, whatever the days. The backend confirms the amount.</Text>
            </Space>
          ) : null}
        </Space>
      </Modal>
    );
  };

  const renderEnhancementPackageFields = (row) => {
    if (isInactivePackageRow(row)) return null;
    const form = packageAuth[row.package_code] || null;
    const docs = form?.mandatoryDocuments || [];
    const forms = (form?.questionnaires || []).filter((q) => String(q.id) !== "100024");
    const saved = savedPackageDocs[row.package_code] || [];
    const fileFor = (code) => docUploads[`${row.package_code}:${code}`]
      || docUploads[code]
      || saved.find((doc) => (doc.code || doc.document_code) === code);
    return (
      <Space direction="vertical" style={{ width: "100%" }}>
        <Button disabled={busy} onClick={() => refreshPackageAuth(row.package_code)}>
          Refresh auth requirements
        </Button>
        {docs.map((d) => {
          const uploaded = fileFor(d.code);
          return (
            <div key={d.code}>
              <Text strong>
                {d.name} <Text type="secondary">({d.code})</Text>
              </Text>
              <NhcxAttachmentSources
                disabled={busy}
                file={uploaded}
                records={medicalRecords}
                recordsBusy={medicalRecordsBusy}
                onPickRecord={(file) => uploadMandatoryDoc(d, row.package_code)(file)}
                uploadNode={(
                  <Upload
                    beforeUpload={uploadMandatoryDoc(d, row.package_code)}
                    maxCount={1}
                    showUploadList={false}
                    disabled={busy}
                  >
                    <NhcxUploadCta>{uploaded ? "Change document" : "Upload Document"}</NhcxUploadCta>
                  </Upload>
                )}
              />
            </div>
          );
        })}
        {!docs.length && saved.map((d) => (
          <div key={d.code || d.fileName}>
            <Text>{d.name || d.code || "Document"}</Text>
            <NhcxUploadedFile file={d} />
          </div>
        ))}
        {forms.map((q) => (
          <Card key={q.id} type="inner" size="small" className="nhcx-q-grid" title={q.name || q.id}>
            {(q.items || []).map((item) => (
              <div key={item.link_id} className="nhcx-field" style={{ marginBottom: 8 }}>
                <QuestionLabel text={item.question} required={item.required} />
                {item.type === "attachment" ? (
                  <div>
                    <NhcxAttachmentSources
                      disabled={busy}
                      file={qAnswers[q.id]?.[item.link_id]}
                      records={medicalRecords}
                      recordsBusy={medicalRecordsBusy}
                      onPickRecord={(file) => uploadQuestionnaireFile(q.id, item, row.package_code)(file)}
                      uploadNode={(
                        <Upload
                          beforeUpload={uploadQuestionnaireFile(q.id, item, row.package_code)}
                          maxCount={1}
                          showUploadList={false}
                          disabled={busy}
                        >
                          <NhcxUploadCta>
                            {qAnswers[q.id]?.[item.link_id]?.fileName ? "Change document" : "Upload Document"}
                          </NhcxUploadCta>
                        </Upload>
                      )}
                    />
                  </div>
                ) : (
                  <QuestionnaireAnswerField
                    item={item}
                    value={qAnswers[q.id]?.[item.link_id]}
                    admissionAt={admissionDate}
                    dischargeAt={null}
                    {...mlcFieldProps(item)}
                    onChange={(v) => {
                      setQAnswers((prev) => ({
                        ...prev,
                        [q.id]: { ...(prev[q.id] || {}), [item.link_id]: v },
                      }));
                      touchPreauthForm();
                    }}
                  />
                )}
              </div>
            ))}
          </Card>
        ))}
      </Space>
    );
  };

  const savedAdmission = kase?.beats?.admission?.status === BEAT_STATUS.DONE
    ? (kase.beats.admission.meta || {})
    : null;
  const admittedStay = hospitalAdmission || (savedAdmission ? { done: true, ...savedAdmission } : null);
  const admissionRecorded = Boolean(admittedStay?.done);
  const claimQueryLocked = claimOutcome === OUTCOME.QUERY && claimEditable === false;
  const preauthQueryOpen = respondToQueryVisible(preauthQueryView, adjOutcome);
  const payerAuthReference = authReference || kase?.beats?.preauth_tracking?.meta?.authReference || "";
  const preauthOutcomeNow = adjOutcome || kase?.beats?.preauth_tracking?.outcome || "";
  const cancelledClaimBlock = preauthCancelledClaimBlock(preauthOutcomeNow);
  const offerPreauthCancel = canOfferPreauthCancel({
    outcome: adjOutcome,
    authReference: payerAuthReference,
    claimSubmitted: claimSent,
    cancelInFlight,
  });
  const storedRulePackages = Object.entries(meta.packageConditions || {}).map(([package_code, flags]) => ({
    package_code,
    ...(flags || {}),
  }));
  const hideEnhancement = enhancementHidden([
    ...(meta.selectedPlanPackages || []),
    ...storedRulePackages,
  ]);
  const packageNoticeSource = stepKey === "package"
    ? [activePkg, ...cart].filter(Boolean)
    : [...(meta.selectedPlanPackages || []), ...storedRulePackages];
  const reservedNote = reservedPackageNote(packageNoticeSource);
  const approvalNote = approvalNotRequiredNote(packageNoticeSource);
  const cyclicNote = packageNoticeSource.some(isCyclicPackage)
    ? "Cyclic package. Each visit is recorded on the Cycles step after admission. The pre-auth stays a single request."
    : "";
  // Only approved cyclic packages get cycles (a package still with the payer or
  // refused does not): from the pre-auth page statuses, else the cycles step.
  const claimCyclicPackages = approvedCyclicPackages(
    cyclicPackages(meta.selectedPackages, meta.selectedPlanPackages, meta.packageConditions),
    { packageStatuses: enhancement?.packageStatuses, cyclicStep: cyclicStep || meta.cyclicSession },
  );
  const cyclesReady = cyclesStepReady({
    cyclicStep: cyclicStep || meta.cyclicSession,
    packages: claimCyclicPackages,
    sessionsByCode: cycleLists,
  });
  const cycleBlockers = cyclicClaimBlockers(cyclicStep || meta.cyclicSession);
  const claimQueryOpen = respondToQueryVisible(claimQueryView, claimOutcome);
  const showPreauthQueryResponseUi = isPreauthQueryResponseSubmit(enhancement?.submitType) || preauthQueryOpen;
  const showClaimQueryResponseUi = isClaimQueryResponseSubmit({ claimOutcome, claimQueryOpen });
  const uploadQueryResponseDoc = (stage) => async (file) => {
    setBusy(true);
    setErr("");
    try {
      const stored = await uploadStoredFile(file, {
        unique_id: ids.unique_id,
        stage,
        purpose: "query_response",
        name: "Query response document",
      });
      setQueryResponseDocs((prev) => [...prev, { ...stored, name: "Query response document" }]);
      message.success("Query response document uploaded");
    } catch (e) {
      setErr(e?.message || "Upload failed");
    } finally {
      setBusy(false);
    }
    return false;
  };
  const removeQueryResponseDoc = (index) => {
    setQueryResponseDocs((prev) => prev.filter((_, i) => i !== index));
  };
  const renderQueryResponseBlock = (stage) => (
    <Card type="inner" size="small" title="Query response (optional)">
      <Space direction="vertical" style={{ width: "100%" }}>
        <Input.TextArea
          rows={2}
          placeholder="Remarks for the payer (optional)"
          value={queryRemarks}
          onChange={(e) => setQueryRemarks(e.target.value)}
          disabled={busy}
        />
        <Upload beforeUpload={uploadQueryResponseDoc(stage)} showUploadList={false} disabled={busy}>
          <NhcxUploadCta>Upload document</NhcxUploadCta>
        </Upload>
        {queryResponseDocs.length ? (
          <Space direction="vertical" size={2} style={{ width: "100%" }}>
            {queryResponseDocs.map((doc, index) => (
              <Space key={`${doc.url}-${index}`} wrap>
                <NhcxUploadedFile file={doc} />
                <Button type="link" size="small" disabled={busy} onClick={() => removeQueryResponseDoc(index)}>
                  Remove
                </Button>
              </Space>
            ))}
          </Space>
        ) : null}
      </Space>
    </Card>
  );
  const tatGate = claimTatGate(tatStatus?.claim_submission);
  const tatQueryRows = queryTatTimers(tatStatus);
  const claimTimers = Array.isArray(tatStatus?.timers) ? tatStatus.timers : [];
  const justificationMissing = tatGate.needJustification && !String(lateJustification || "").trim();
  const ipdDischargeGate = claimIpdDischargeGate({
    known: ipdDischarge.known,
    isDischarged: ipdDischarge.isDischarged,
    skipGate: NHCX_DUMMY_PAYER || isNhcxMock(),
  });
  const ipdDischargePrefillMissing = ipdDischarge.isDischarged === true && !ipdDischarge.dateOfDischarge;
  const queryCapNote = (view) => (
    view?.count > 0 ? `Queries on this request: ${view.count} / 2. The payer enforces this cap.` : ""
  );
  const uploadLateJustificationDoc = async (file) => {
    setBusy(true);
    setErr("");
    try {
      const stored = await uploadStoredFile(file, {
        unique_id: ids.unique_id,
        stage: "claim",
        code: "late_justification",
        name: "Late claim justification",
      });
      setLateJustificationDoc({ ...stored, name: "Late claim justification" });
      message.success("Justification document uploaded");
    } catch (e) {
      setErr(e?.message || "Upload failed");
    } finally {
      setBusy(false);
    }
    return false;
  };
  const renderTatQueryBadges = () => (
    tatQueryRows.length ? (
      <Space wrap size={[4, 4]}>
        {tatQueryRows.map((row) => {
          const key = `${row.entity_type || "query"}:${row.entity_id || row.remaining_minutes || ""}`;
          const label = [tatEntityLabel(row.entity_type), String(row.flag || "").replace(/_/g, " "), tatRemainingLabel(row.remaining_minutes)]
            .filter(Boolean)
            .join(" · ");
          return <Tag key={key} color={tatFlagColor(row.flag)}>{label}</Tag>;
        })}
      </Space>
    ) : null
  );
  const birthProofFields = newbornCase ? (
    <Space direction="vertical" style={{ width: "100%" }}>
      <Text strong>Birth proof <span className="nhcx-required">*</span></Text>
      <Select
        style={{ width: "100%" }}
        placeholder="Select birth proof"
        value={birthProof?.code || undefined}
        onChange={(code) => setBirthProof({ code })}
        options={[
          { value: "BCF", label: "Birth certificate (BCF)" },
          { value: "DCB", label: "Discharge card of birth (DCB)" },
        ]}
      />
      <div className="nhcx-attachment-row">
        <div className="nhcx-attachment-upload">
          <Upload beforeUpload={uploadBirthProof} maxCount={1} showUploadList={false} disabled={!birthProof?.code || busy}>
            <NhcxUploadCta>{birthProof?.fileName ? "Change document" : "Upload Document"}</NhcxUploadCta>
          </Upload>
        </div>
        <NhcxUploadedFile file={birthProof} />
      </div>
    </Space>
  ) : null;
  const mlcFieldProps = (item) => (mlcYesLocked && String(item?.link_id) === MEDICO_LEGAL_LINK_ID
    ? { lockedOption: MEDICO_LEGAL_YES, hint: "Yes is available only for a package whose plan requires an MLC/FIR document." }
    : {});
  const mlcDocFields = isMlcCase && !showPreauthQueryResponseUi && mlc.documents.length ? (
    <Space direction="vertical" style={{ width: "100%" }}>
      {mlc.documents.map((doc) => {
        const uploaded = mlcUploadOf(doc, docUploads);
        return (
          <div key={`${doc.package_code}:${doc.code}`}>
            <Text strong>
              {doc.name} <Text type="secondary">({doc.package_code})</Text>
              {" "}<span className="nhcx-required">*</span>
            </Text>
            <NhcxAttachmentSources
              disabled={busy}
              file={uploaded}
              records={medicalRecords}
              recordsBusy={medicalRecordsBusy}
              onPickRecord={(file) => uploadMandatoryDoc(doc, doc.package_code)(file)}
              uploadNode={(
                <Upload beforeUpload={uploadMandatoryDoc(doc, doc.package_code)} maxCount={1} showUploadList={false} disabled={busy}>
                  <NhcxUploadCta>{uploaded ? "Change document" : "Upload Document"}</NhcxUploadCta>
                </Upload>
              )}
            />
          </div>
        );
      })}
    </Space>
  ) : null;
  const emergencyDocFields = emergencyAdmission ? (
    <Space direction="vertical" style={{ width: "100%" }}>
      <Text strong>
        Clinical notes detailing history and Admission notes showing vitals and examination findings
        {" "}<span className="nhcx-required">*</span>
      </Text>
      <Text type="secondary" style={{ fontSize: 12 }}>
        Required because Admission Type is Emergency.
      </Text>
      <div className="nhcx-attachment-row">
        <div className="nhcx-attachment-upload">
          <Upload beforeUpload={uploadEmergencyDoc} maxCount={1} showUploadList={false} disabled={busy}>
            <NhcxUploadCta>{emergencyDoc?.url ? "Change document" : "Upload Document"}</NhcxUploadCta>
          </Upload>
        </div>
        <NhcxUploadedFile file={emergencyDoc} />
      </div>
    </Space>
  ) : null;

  return (
    <div className="nhcx-wizard">
      <Space direction="vertical" size="middle" style={{ width: "100%" }}>
        <Steps
          current={step}
          items={flowSteps.map((item, index) => ({
            ...item,
            disabled: index > maxReached,
            // Keep reached steps as finish (check) when navigating back; only current is process.
            status: index === step ? "process" : (index <= maxReached ? "finish" : "wait"),
          }))}
          size="small"
          onChange={(s) => {
            if (s <= maxReached) setStep(s);
          }}
        />

        {err ? <Alert type="error" message={err} showIcon closable onClose={() => setErr("")} /> : null}
        {newbornCase ? (
          <Space size={4} wrap>
            <Tag color="magenta">Newborn{meta.newborn?.child_name ? ` · ${meta.newborn.child_name}` : ""}</Tag>
            {beneficiaryNote ? <Text type="secondary">{beneficiaryNote}</Text> : null}
          </Space>
        ) : null}

        {stepKey === "policy" && (
          <Card title="1. Discover & select policy" size="small">
            <Space direction="vertical" style={{ width: "100%" }}>
              {beneficiaryWho ? <Text type="secondary">Policies of {beneficiaryWho}</Text> : null}
              <Radio.Group value={identType} onChange={(e) => setIdentType(e.target.value)}>
                <Radio.Button value="MemberId">PMJAY ID</Radio.Button>
                <Radio.Button value="AbhaNumber">ABHA</Radio.Button>
                <Radio.Button value="MobileNo">Mobile</Radio.Button>
              </Radio.Group>
              <Input
                value={identValue}
                onChange={(e) => setIdentValue(e.target.value)}
                placeholder={
                  identType === "MemberId"
                    ? "Enter PMJAY member ID"
                    : identType === "AbhaNumber"
                      ? "Enter ABHA number"
                      : "Enter mobile number"
                }
              />
              <Button type="primary" loading={busy} onClick={runDiscover}>
                Discover policy
              </Button>
              <Paragraph type="secondary" style={{ marginBottom: 0, fontSize: 12 }}>
                One identifier per search. If empty, try ABHA → MemberId → Mobile, then Discovery via payer.
              </Paragraph>
              {policies
                .map((p) => {
                  const blocked = policyUseBlock(p);
                  const period = policyPeriod(p);
                  return (
                    <Card key={`${p.memberid}-${p.productid || policyNumberFromPolicy(p)}`} size="small" type="inner">
                      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                        <div>
                          <Text strong>{p.productname || policyNumberFromPolicy(p) || p.productid}</Text>
                          <br />
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {[
                              p.memberid,
                              p.payerid,
                              p.status,
                              period.start && period.end ? `${period.start} to ${period.end}` : "",
                            ].filter(Boolean).join(" · ")}
                          </Text>
                          {blocked ? <div><Text type="danger">{blocked}</Text></div> : null}
                        </div>
                        <Button type="primary" size="small" loading={busy} disabled={Boolean(blocked)} onClick={() => runSelectPolicy(p)}>
                          Use this
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              {showDiscovery ? (
                <Card type="inner" size="small" title="Discovery (no policy from get-policies)">
                  <Space direction="vertical" style={{ width: "100%" }}>
                    <Select
                      style={{ width: "100%" }}
                      placeholder={payersBusy ? "Loading payers…" : "Choose payer"}
                      loading={payersBusy}
                      value={discoveryPayerId || undefined}
                      onChange={(value) => setDiscoveryPayerId(value || "")}
                      options={payers.map((payer) => ({ value: payer.id, label: payer.name }))}
                      showSearch
                      optionFilterProp="label"
                    />
                    <Button type="primary" loading={busy || discoveryBusy} disabled={!discoveryPayerId} onClick={runDiscoveryEligibility}>
                      Run discovery
                    </Button>
                    {discoveryPolicies.map((row) => (
                      <Card key={row.policy_number} size="small" type="inner">
                        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                          <div>
                            <Text strong>{row.policy_number}</Text>
                            <br />
                            <Text type="secondary" style={{ fontSize: 12 }}>
                              {[
                                row.coverage_status,
                                row.policy_active ? "active" : "inactive",
                                row.start_date && row.end_date ? `${asCalendarDay(row.start_date)} to ${asCalendarDay(row.end_date)}` : "",
                              ].filter(Boolean).join(" · ")}
                            </Text>
                          </div>
                          <Button
                            type="primary"
                            size="small"
                            loading={busy}
                            disabled={!row.policy_active}
                            onClick={() => runSelectDiscoveryPolicy(row)}
                          >
                            Use this
                          </Button>
                        </div>
                      </Card>
                    ))}
                  </Space>
                </Card>
              ) : null}
              {picked ? <Alert type="success" message={`Selected: ${picked.productname || picked.productid}`} /> : null}
            </Space>
          </Card>
        )}

        {stepKey === "coverage" && (
          <Card title="2. Coverage validation" size="small">
            <Space direction="vertical" style={{ width: "100%" }}>
              <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                Verify this patient's coverage, then refresh to load the updated sum insured and balance.
              </Paragraph>
              {!covWaiting ? (
                <Button type="primary" loading={busy} onClick={runVerifyCoverage}>
                  Verify eligibility
                </Button>
              ) : (
                <Button type="primary" loading={busy} onClick={runRefreshCoverage}>
                  Refresh coverage result
                </Button>
              )}
              {coverageDetail ? (
                <Alert
                  type={coverageDetail.active ? "success" : "error"}
                  showIcon
                  message={[
                    coverageDetail.active ? "Active" : "Inactive",
                    coverageDetail.planName || null,
                    coverageDetail.start || coverageDetail.end
                      ? `${coverageDetail.start || "—"} to ${coverageDetail.end || "—"}`
                      : null,
                    coverageDetail.sumInsured !== "" && coverageDetail.sumInsured != null
                      ? `Sum insured ${INR(coverageDetail.sumInsured)}`
                      : null,
                    coverageDetail.utilised !== "" && coverageDetail.utilised != null
                      ? `Utilised ${INR(coverageDetail.utilised)}`
                      : null,
                    coverageDetail.balance !== "" && coverageDetail.balance != null
                      ? `Balance ${INR(coverageDetail.balance)}`
                      : null,
                  ].filter(Boolean).join(" · ")}
                  description={coverageDetail.active ? null : coverageDetail.message}
                />
              ) : null}
              {coverageReady ? (
                <Button type="primary" onClick={() => goTo("package")}>
                  Continue
                </Button>
              ) : null}
            </Space>
          </Card>
        )}

        {stepKey === "package" && (
          <Card title="3. Package selection" size="small">
            <Space direction="vertical" size={20} style={{ width: "100%" }}>
              <Space wrap>
                <Button loading={busy || planBusy} disabled={planBusy} onClick={() => loadPlan()}>
                  {categories.length ? "Reload insurance plan" : "Load insurance plan"}
                </Button>
                {planTimedOut ? (
                  <Button loading={busy || planBusy} disabled={planBusy} onClick={() => loadPlan({ forceRequest: true })}>
                    Request plan again
                  </Button>
                ) : null}
              </Space>
              {planBusy ? <Alert type="info" showIcon message={PLAN_PENDING_MESSAGE} /> : null}
              {categories.length > 0 && (
                <>
                  <Select
                    showSearch
                    optionFilterProp="label"
                    style={{ width: "100%" }}
                    placeholder="Select category"
                    value={categoryKey || ALL_CATEGORY_KEY}
                    onChange={chooseCategory}
                    options={categorySelectOptions}
                  />
                  <Select
                    key={categoryKey || "package"}
                    showSearch
                    optionFilterProp="label"
                    style={{ width: "100%" }}
                    placeholder={PACKAGE_SELECT_PLACEHOLDER}
                    value={packageRowKey || undefined}
                    onChange={(v) => choosePackage(v)}
                    options={packages.map((p) => ({
                      value: p.rowKey,
                      label: `${p.package_code} — ${p.package_name || p.package_display}`,
                    }))}
                  />
                  {activePkg && !isUnspecifiedPackage(activePkg) && stratY && stratOpts.length > 0 ? (
                    <div className="nhcx-field" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      <Text strong>Stratification allowed: Y — pick rate</Text>
                      <Select
                        style={{ width: "100%" }}
                        placeholder="Select rate"
                        value={stratCode || undefined}
                        onChange={setStratCode}
                        options={stratOpts.map((r, i) => ({
                          value: stratOptionValue(r, i),
                          label: `${r.name || r.code} — ${INR(r.amount)}`,
                        }))}
                      />
                    </div>
                  ) : null}
                  {activePkg && isUnspecifiedPackage(activePkg) ? (
                    <Text type="secondary">Unspecified package. It is submitted on its own. Procedure name and proposed amount are entered on pre-auth.</Text>
                  ) : null}
                  {reservedNote ? <Alert type="warning" message={reservedNote} /> : null}
                  {approvalNote ? <Alert type="info" message={approvalNote} /> : null}
                  {cyclicNote ? <Alert type="info" message={cyclicNote} /> : null}
                  {activePkg && !isUnspecifiedPackage(activePkg) && !stratY ? (
                    <Text>
                      Stratification: N (fixed rate) · {INR(fixedRateAmount(activePkg))}
                    </Text>
                  ) : null}
                  <ImplantPicker
                    pkg={activePkg}
                    value={implantDrafts[activePkg?.package_code]}
                    onChange={(lines) => setImplantDrafts((prev) => ({
                      ...prev,
                      [activePkg.package_code]: lines,
                    }))}
                  />
                  <Button onClick={addToCart} disabled={!activePkg}>Add to cart</Button>
                  {cart.map((row, index) => {
                    const planPkg = (packages || []).find((pkg) => pkg.package_code === row.package_code);
                    const conditionSource = row.condition ? row : (planPkg || row);
                    const conditionEntries = packageConditionEntries(conditionSource);
                    return (
                      <div key={`${row.category_code}-${row.package_code}`}>
                        {index + 1}. {row.package_name} ({row.package_code})
                        {conditionEntries.length ? (
                          <Popover
                            title={`${row.package_code} conditions`}
                            trigger="click"
                            content={(
                              <div style={{ maxWidth: 360, maxHeight: 280, overflow: "auto" }}>
                                {conditionEntries.map(([key, value]) => (
                                  <div key={key} style={{ display: "flex", gap: 8, fontSize: 12, marginBottom: 4 }}>
                                    <Text type="secondary" style={{ flex: "0 0 54%" }}>{key}</Text>
                                    <Text strong style={{ flex: 1 }}>{value || "—"}</Text>
                                  </div>
                                ))}
                              </div>
                            )}
                          >
                            <Button
                              type="link"
                              size="small"
                              aria-label={`${row.package_code} conditions`}
                              icon={<InfoCircleOutlined />}
                              style={{ padding: "0 4px", height: "auto" }}
                            />
                          </Popover>
                        ) : null}
                        {row.unspecified ? " — unspecified" : cartPriceText(row)}
                        {!row.unspecified && isCyclicPackage(row) ? (
                          <span style={{ marginLeft: 8 }}>
                            <Text type="secondary">Cycles </Text>
                            <InputNumber
                              size="small"
                              min={1}
                              max={maxCyclesAllowed(row) || undefined}
                              precision={0}
                              value={cyclesOfRow(row)}
                              aria-label={`${row.package_code} cycles`}
                              onChange={(value) => setCartCycles(row, value)}
                            />
                            {maxCyclesAllowed(row) ? <Text type="secondary"> / max {maxCyclesAllowed(row)}</Text> : null}
                          </span>
                        ) : null}
                        <Button
                          type="link"
                          danger
                          size="small"
                          className="nhcx-remove"
                          onClick={() => removeCartRow(row)}
                        >
                          Remove
                        </Button>
                      </div>
                    );
                  })}
                  <Button type="primary" disabled={!cart.length} loading={busy} onClick={confirmPackages}>
                    Confirm packages
                  </Button>
                </>
              )}
            </Space>
          </Card>
        )}

        <Modal
          title="Select parent package"
          open={Boolean(parentPick)}
          okText="Add parent and child"
          onCancel={() => setParentPick(null)}
          onOk={confirmParentPick}
          okButtonProps={{ disabled: !parentPick?.selectedCode }}
        >
          <Space direction="vertical" style={{ width: "100%" }}>
            <Text type="secondary">
              {(parentPick?.childRow?.package_code || parentPick?.childPkg?.package_code)
                ? `Package ${parentPick.childRow?.package_code || parentPick.childPkg?.package_code} needs a parent package.`
                : "This package needs a parent package."}
            </Text>
            <Select
              style={{ width: "100%" }}
              placeholder="Choose parent"
              value={parentPick?.selectedCode || undefined}
              onChange={(value) => setParentPick((prev) => (prev ? { ...prev, selectedCode: value } : prev))}
              options={(parentPick?.suggestions || []).map((row) => ({
                value: row.package_code,
                label: `${row.package_name || row.package_code} (${row.package_code})`,
              }))}
            />
          </Space>
        </Modal>

        {stepKey === "auth" && (
          <Card title="4. Auth requirements" size="small">
            <Space direction="vertical" style={{ width: "100%" }}>
              {!authWaiting ? (
                <Button type="primary" loading={busy} onClick={queryAuthReq}>
                  Query auth requirements
                </Button>
              ) : (
                <Button type="primary" loading={busy} onClick={refreshAuthReq}>
                  Refresh auth-requirements result
                </Button>
              )}
              {(authHospitalProposed || authSumInsured !== "" || authBalance !== "" || authUtilised !== "") && (
                <Alert
                  type="success"
                  message={authHospitalProposed
                    ? "Hospital proposed amount"
                    : [
                      authSumInsured !== "" ? `Package rate ${INR(authSumInsured)}` : null,
                      walletBalance !== "" ? `Wallet balance ${INR(walletBalance)}` : null,
                    ].filter(Boolean).join(" · ")}
                />
              )}
              {walletBlock ? <Alert type="error" showIcon message={walletBlock} /> : null}
              {authReady && !walletBlock ? (
                <Button type="primary" onClick={() => goTo("preauth")}>
                  Continue
                </Button>
              ) : null}
            </Space>
          </Card>
        )}

        {stepKey === "preauth" && (
          <Card title="5. Pre-authorisation" size="small">
            <Space direction="vertical" style={{ width: "100%" }} size="middle">
              {preauthQueryOpen ? (
                <PayerQueryCard view={preauthQueryView} fallbackReason={adjReason} capNote={queryCapNote(preauthQueryView)} />
              ) : null}
              {adjOutcome === OUTCOME.REJECTED && (adjReason || enhancement?.blockedReason) ? (
                <Alert
                  type="error"
                  showIcon
                  message="Pre-auth rejected"
                  description={adjReason || enhancement?.blockedReason}
                />
              ) : null}
              {packageRows.map((row, index) => {
                const decision = packageDecisionReason(row);
                if (!decision) return null;
                return (
                  <Alert
                    key={`preauth-pkg-reason-${row.package_code}-${row.request_no || index}`}
                    type={/reject/.test(String(row.package_status || "").toLowerCase()) ? "error" : "warning"}
                    showIcon
                    message={packageDecisionTitle(row, { index })}
                    description={decision}
                  />
                );
              })}
              {reservedNote ? <Alert type="warning" message={reservedNote} /> : null}
              {approvalNote ? <Alert type="info" message={`${approvalNote}. Submit is still available.`} /> : null}
              {cyclicNote ? <Alert type="info" message={cyclicNote} /> : null}
              {Object.entries(meta.implantReviews || {}).map(([code, draft]) => {
                const plan = (meta.selectedPlanPackages || []).find((pkg) => pkg.package_code === code) || {};
                const lines = wireImplantLines(draft);
                if (!lines.length) return null;
                return (
                  <Text key={code} type="secondary">
                    {code} implants {lines.map((line) => `${line.code} × ${line.quantity}`).join(", ")} · {INR(implantLiveTotal(plan, lines))}. Sent with the pre-auth.
                  </Text>
                );
              })}
              <div className="nhcx-field-row">
              <div className="nhcx-field">
                <Text strong>Admission date</Text>
                <br />
                {(admissionLocked || admissionFromIpd) && admissionDate && dayjs(admissionDate).isValid() ? (
                  <div>
                    <Text>{dayjs(admissionDate).format(DATE_TIME_FORMAT)}</Text>
                    {admissionFromIpd && !admissionLocked ? (
                      <Text type="secondary" style={{ display: "block", fontSize: 12 }}>From IPD admission</Text>
                    ) : null}
                  </div>
                ) : (
                  <DatePicker
                    showTime={HOUR_MINUTE}
                    format={DATE_TIME_FORMAT}
                    value={admissionDate}
                    onChange={(value) => {
                      setAdmissionDate(value);
                      touchPreauthForm();
                    }}
                    placeholder="Select admission date"
                    style={{ width: "100%" }}
                    disabledDate={nhcxAdmissionDateDisabled}
                  />
                )}
                {!admissionLocked && !admissionFromIpd && admissionDateGate ? (
                  <Text type="danger" style={{ fontSize: 12, display: "block", marginTop: 4 }}>
                    {admissionDateGate}
                  </Text>
                ) : null}
              </div>
              <div className="nhcx-field">
                <Text strong>Expected LOS (days)</Text>
                {admissionLocked && Number(los) > 0 ? (
                  <div>
                    <Text>{los}</Text>
                  </div>
                ) : (
                  <InputNumber
                    min={1}
                    value={los}
                    onChange={(value) => {
                      setLos(value);
                      touchPreauthForm();
                    }}
                    placeholder="e.g. 5"
                    style={{ width: "100%" }}
                  />
                )}
              </div>
              <div className="nhcx-field">
                <Text strong>Indication / diagnosis</Text>
                <Select
                  mode="multiple"
                  labelInValue
                  showSearch
                  filterOption={false}
                  style={{ width: "100%" }}
                  placeholder="Search ICD code"
                  loading={dxLoading}
                  notFoundContent={dxLoading ? "Searching…" : "No ICD matches"}
                  value={diagnoses.map((d) => ({
                    value: d.code,
                    label: d.display && d.display !== d.code ? `${d.code} ${d.display}` : d.code,
                  }))}
                  options={dxRows.map((p) => ({
                    value: p.icd10_code || p.icd10_display,
                    label: [p.icd10_code, p.icd10_display].filter(Boolean).join(" "),
                  }))}
                  onFocus={() => {
                    if (dxTimerRef.current) clearTimeout(dxTimerRef.current);
                    runDxSearch("");
                  }}
                  onSearch={onDxSearch}
                  onChange={(vals) => {
                    setDiagnoses(
                      (vals || []).map((v) => {
                        const code = v.value;
                        const known = diagnoses.find((d) => d.code === code);
                        if (known) return known;
                        const row = dxRows.find((p) => (p.icd10_code || p.icd10_display) === code);
                        return {
                          code: row?.icd10_code || code,
                          display: row?.icd10_display || row?.icd10_code || code,
                        };
                      }),
                    );
                    touchPreauthForm();
                  }}
                />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Focus to load ICD codes for this package, or type to search.
                </Text>
              </div>
              </div>

              {birthProofFields}
              {unspecifiedCase ? (
                <div className="nhcx-field-row">
                  <div className="nhcx-field">
                    <Text strong>Procedure name <span className="nhcx-required">*</span></Text>
                    <Input
                      value={procedureName}
                      placeholder="Enter the procedure"
                      onChange={(e) => {
                        setProcedureName(e.target.value);
                        touchPreauthForm();
                      }}
                    />
                  </div>
                  <div className="nhcx-field">
                    <Text strong>Proposed amount (INR) <span className="nhcx-required">*</span></Text>
                    <InputNumber
                      min={1}
                      max={UNSPECIFIED_MAX_AMOUNT}
                      value={proposedAmount}
                      placeholder="Enter the hospital proposed amount"
                      style={{ width: "100%" }}
                      onChange={(value) => {
                        setProposedAmount(value);
                        touchPreauthForm();
                      }}
                    />
                  </div>
                </div>
              ) : null}

              {renderItemFormModal()}
              {renderEditStaysModal()}
              {enhancement?.known ? (
                <Card type="inner" size="small" title="Packages">
                  <Space direction="vertical" style={{ width: "100%" }}>
                    {Number(enhancement.totalApprovedAmount) > 0 ? (
                      <Text>Approved total {INR(enhancement.totalApprovedAmount)}</Text>
                    ) : null}
                    {enhancementSplit ? (
                    <Collapse
                      style={{ width: "100%" }}
                      activeKey={openPackages}
                      onChange={(keys) => setOpenPackages(Array.isArray(keys) ? keys : [keys])}
                    >
                      {packageRows.map((row, index) => {
                        const badge = packageStatusTag(row.package_status);
                        const decision = packageDecisionReason(row);
                        return (
                          <Collapse.Panel
                            key={row.package_code}
                            header={(
                              <Space wrap>
                                <Text strong>{row.package_code}</Text>
                                <Text>{row.package_name || ""}</Text>
                                <Tag color={badge.color}>{badge.label}</Tag>
                                {Number(row.approved_amount) > 0 ? <Text>{INR(row.approved_amount)}</Text> : null}
                              </Space>
                            )}
                            extra={(
                              <Space size={4}>
                                {canChangeWard(row) ? (
                                  <Button
                                    size="small"
                                    disabled={busy || packageBusy}
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      openItemForm("ward", row);
                                    }}
                                  >
                                    Change ward
                                  </Button>
                                ) : null}
                                {canEditStays(row) ? (
                                  <Button
                                    size="small"
                                    disabled={busy || packageBusy}
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      openEditStays(row);
                                    }}
                                  >
                                    Edit stays
                                  </Button>
                                ) : null}
                                {packageRowRemovable(row, { allowModify: allowPackageModify }) ? (
                                  <Button
                                    size="small"
                                    disabled={busy || packageBusy}
                                    loading={packageBusy}
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      confirmRemovePackage(row);
                                    }}
                                  >
                                    Remove
                                  </Button>
                                ) : null}
                              </Space>
                            )}
                          >
                            {decision ? (
                              <Alert
                                type={/reject/.test(String(row.package_status || "").toLowerCase()) ? "error" : "warning"}
                                showIcon
                                style={{ marginBottom: 8 }}
                                message={packageDecisionTitle(row, { index })}
                                description={decision}
                              />
                            ) : null}
                            {renderStays(row)}
                            {renderCycles(row)}
                            {renderEnhancementPackageFields(row)}
                          </Collapse.Panel>
                        );
                      })}
                    </Collapse>
                    ) : packageRows.map((row, index) => {
                      const badge = packageStatusTag(row.package_status);
                      const decision = packageDecisionReason(row);
                      return (
                        <div key={`${row.package_code}-${row.request_no || "new"}`}>
                          <Space wrap>
                            <Text strong>{row.package_code}</Text>
                            <Text>{row.package_name || ""}</Text>
                            <Tag color={badge.color}>{badge.label}</Tag>
                            {Number(row.approved_amount) > 0 ? <Text>{INR(row.approved_amount)}</Text> : null}
                            {packageRowRemovable(row, { allowModify: allowPackageModify }) ? (
                              <Button size="small" disabled={busy || packageBusy} loading={packageBusy} onClick={() => confirmRemovePackage(row)}>
                                Remove
                              </Button>
                            ) : null}
                          </Space>
                          {decision ? (
                            <Alert
                              type={/reject/.test(String(row.package_status || "").toLowerCase()) ? "error" : "warning"}
                              showIcon
                              style={{ marginTop: 6 }}
                              message={packageDecisionTitle(row, { index })}
                              description={decision}
                            />
                          ) : null}
                          {renderCycles(row)}
                        </div>
                      );
                    })}
                    {(enhancement.requests || []).length > 0 ? (
                      <div>
                        <Text strong>Requests</Text>
                        {(enhancement.requests || []).map((row) => (
                          <div key={row.request_no || row.correlation_id}>
                            <Text type="secondary">
                              #{row.request_no} {String(row.submission_type || "").replace(/_/g, " ")} · {row.status}
                              {row.approved_amount != null ? ` · ${INR(row.approved_amount)}` : ""}
                              {/* An enhancement sends only the new / changed packages (sent_packages). */}
                              {(row.sent_packages || row.packages || []).length
                                ? ` · ${(row.sent_packages || row.packages).join(", ")}`
                                : ""}
                            </Text>
                          </div>
                        ))}
                      </div>
                    ) : null}
                    {unspecifiedCase ? null : categories.length > 0 ? (
                      <>
                        <Select
                          showSearch
                          optionFilterProp="label"
                          style={{ width: "100%" }}
                          placeholder="Select category"
                          value={categoryKey || ALL_CATEGORY_KEY}
                          onChange={chooseCategory}
                          options={categorySelectOptions}
                        />
                        <Select
                          key={categoryKey || "enhance-package"}
                          showSearch
                          optionFilterProp="label"
                          style={{ width: "100%" }}
                          placeholder={PACKAGE_SELECT_PLACEHOLDER}
                          value={packageRowKey || undefined}
                          onChange={(v) => choosePackage(v)}
                          options={packages.map((p) => ({
                            value: p.rowKey,
                            label: `${p.package_code} — ${p.package_name || p.package_display}`,
                          }))}
                        />
                        {activePkg && stratY && stratOpts.length > 0 ? (
                          <div className="nhcx-field" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                            <Text strong>Stratification allowed: Y — pick rate</Text>
                            <Select
                              style={{ width: "100%" }}
                              placeholder="Select rate"
                              value={stratCode || undefined}
                              onChange={setStratCode}
                              options={stratOpts.map((r, i) => ({
                                value: stratOptionValue(r, i),
                                label: `${r.name || r.code} — ${INR(r.amount)}`,
                              }))}
                            />
                          </div>
                        ) : null}
                        {activePkg && !stratY ? (
                          <Text>
                            Stratification: N (fixed rate) · {INR(fixedRateAmount(activePkg))}
                          </Text>
                        ) : null}
                        <ImplantPicker
                          pkg={activePkg}
                          value={implantDrafts[activePkg?.package_code]}
                          onChange={(lines) => setImplantDrafts((prev) => ({
                            ...prev,
                            [activePkg.package_code]: lines,
                          }))}
                        />
                        <Button
                          disabled={!activePkg || busy || packageBusy}
                          loading={packageBusy}
                          onClick={() => {
                            if (!activePkg) return;
                            const allowed = stratY ? "Y" : "N";
                            let stratification_details;
                            if (allowed === "Y") {
                              const picked = stratOpts.find((r, i) => stratOptionValue(r, i) === stratCode) || stratOpts[0];
                              if (!picked) {
                                message.warning("Pick a rate tier for this package");
                                return;
                              }
                              stratification_details = {
                                code: picked.code,
                                name: picked.name,
                                amount: Number(picked.amount) || 0,
                                currency: picked.currency || "INR",
                              };
                            }
                            addEnhancementPackage({
                              package_code: activePkg.package_code,
                              package_name: activePkg.package_name || activePkg.package_display || activePkg.package_code,
                              category_code: activePkg.category_code || activeCat?.category_code || categoryCode,
                              stratification_allowed: allowed,
                              ...(implantCatalog(activePkg).length ? { implants: implantCatalog(activePkg) } : {}),
                              ...(stratification_details ? { stratification_details } : {}),
                              ...packageRuleSnapshot(activePkg),
                            });
                          }}
                        >
                          Add package
                        </Button>
                      </>
                    ) : (
                      <Space wrap>
                        <Button loading={busy || planBusy} disabled={planBusy} onClick={() => loadPlan()}>
                          Load insurance plan
                        </Button>
                        {planTimedOut ? (
                          <Button loading={busy || planBusy} disabled={planBusy} onClick={() => loadPlan({ forceRequest: true })}>
                            Request plan again
                          </Button>
                        ) : null}
                      </Space>
                    )}
                  </Space>
                </Card>
              ) : null}

              {enhancementSplit ? null : preauthSchemaLoading ? (
                <div className="nhcx-form-shimmer" aria-busy="true">
                  <Skeleton active title={false} paragraph={{ rows: 2, width: ["72%", "64%"] }} />
                  <Skeleton active paragraph={{ rows: 3, width: ["40%", "100%", "100%"] }} />
                  <Skeleton active paragraph={{ rows: 3, width: ["36%", "100%", "100%"] }} />
                </div>
              ) : (
                <>
                  {mandatoryDocs.length > 0 && (
                    <Text strong className="nhcx-section-title">Mandatory Documents</Text>
                  )}
                  {mandatoryDocs.map((d) => (
                <div key={d.code}>
                  <Text strong>
                    {d.name} <Text type="secondary">({d.code})</Text>
                  </Text>
                  <NhcxAttachmentSources
                    disabled={busy}
                    file={docUploads[d.code]}
                    records={medicalRecords}
                    recordsBusy={medicalRecordsBusy}
                    onPickRecord={(file) => uploadMandatoryDoc(d)(file)}
                    uploadNode={(
                      <Upload beforeUpload={uploadMandatoryDoc(d)} maxCount={1} showUploadList={false} disabled={busy}>
                        <NhcxUploadCta>{docUploads[d.code] ? "Change document" : "Upload Document"}</NhcxUploadCta>
                      </Upload>
                    )}
                  />
                </div>
                  ))}
                </>
              )}

              {!enhancementSplit && !preauthSchemaLoading && questionnaires
                .filter((q) => String(q.id) !== "100024")
                .map((q) => (
                  <Card key={q.id} type="inner" size="small" className="nhcx-q-grid" title={q.name || q.id}>
                    {(q.items || []).map((item) => (
                      <div key={item.link_id} className="nhcx-field" style={{ marginBottom: 8 }}>
                        <QuestionLabel text={item.question} required={item.required} />
                        {item.type === "attachment" ? (
                          <div>
                            <NhcxAttachmentSources
                              disabled={busy}
                              file={qAnswers[q.id]?.[item.link_id]}
                              records={medicalRecords}
                              recordsBusy={medicalRecordsBusy}
                              onPickRecord={(file) => uploadQuestionnaireFile(q.id, item)(file)}
                              uploadNode={(
                                <Upload beforeUpload={uploadQuestionnaireFile(q.id, item)} maxCount={1} showUploadList={false} disabled={busy}>
                                  <NhcxUploadCta>
                                    {qAnswers[q.id]?.[item.link_id]?.fileName ? "Change document" : "Upload Document"}
                                  </NhcxUploadCta>
                                </Upload>
                              )}
                            />
                          </div>
                        ) : (
                          <QuestionnaireAnswerField
                            item={item}
                            value={qAnswers[q.id]?.[item.link_id]}
                            admissionAt={admissionDate}
                            dischargeAt={null}
                            {...mlcFieldProps(item)}
                            onChange={(v) => {
                              setQAnswers((prev) => ({
                                ...prev,
                                [q.id]: { ...(prev[q.id] || {}), [item.link_id]: v },
                              }));
                              touchPreauthForm();
                            }}
                          />
                        )}
                      </div>
                    ))}
                  </Card>
                ))}

              {/* Admission Type = EMERGENCY: upload box right under the questionnaires
                * (also on an enhancement, which the backend checks the same way). */}
              {!preauthSchemaLoading && emergencyDocFields ? (
                <Card type="inner" size="small" title="Emergency admission document">
                  {emergencyDocFields}
                </Card>
              ) : null}

              {/* Medico Legal Case = Yes: one upload per MLC package of the selection. */}
              {!preauthSchemaLoading && mlcDocFields ? (
                <Card type="inner" size="small" title="Medico legal case document">
                  {mlcDocFields}
                </Card>
              ) : null}

              {preauthWithPayer ? null : (
              <Card type="inner" size="small" title={authTitle("Beneficiary authentication")}>
                <Space direction="vertical" style={{ width: "100%" }}>
                  {!authExpired && (isFaceAuthConsent(authConsent) || isFingerprintConsent(authConsent) || isIrisConsent(authConsent) || isUndertakingConsent(authConsent)) ? (
                    <Alert type="success" message={`Auth recorded: ${authConsent.method}`} />
                  ) : (
                  <>
                  <Text type="secondary">
                    Required before pre-auth submit. Choose a biometric method, or use the undertaking exemption.
                  </Text>
                  {authExpired ? (
                    <Alert
                      type="warning"
                      message="Beneficiary authentication has expired. Complete it again before submitting pre-auth."
                    />
                  ) : null}
                  <BiometricMethodPicker value={preauthBio} onChange={setPreauthBio} disabled={busy} />
                  {preauthBio === "face" ? (
                    <NhcxFaceAuth
                      uniqueId={ids.unique_id}
                      process="Preauth"
                      disabled={busy}
                      onVerified={(consent) => {
                        recordConsent(consent);
                        message.success("Face authentication complete");
                      }}
                    />
                  ) : null}
                  {preauthBio === "fingerprint" ? (
                    <NhcxFingerprintAuth
                      uniqueId={ids.unique_id}
                      process="Preauth"
                      disabled={busy}
                      onVerified={(consent) => {
                        recordConsent(consent);
                        message.success("Fingerprint authentication complete");
                      }}
                    />
                  ) : null}
                  {preauthBio === "iris" ? (
                    <NhcxIrisAuth
                      uniqueId={ids.unique_id}
                      process="Preauth"
                      disabled={busy}
                      onVerified={(consent) => {
                        recordConsent(consent);
                        message.success("Iris authentication complete");
                      }}
                    />
                  ) : null}
                  <Text strong>Or undertaking exemption (100024)</Text>
                  <div className="nhcx-attachment-row">
                    <div className="nhcx-attachment-upload">
                      <Upload beforeUpload={uploadExemptionDoc} maxCount={1} showUploadList={false} disabled={busy}>
                        <NhcxUploadCta>{exemptionDoc?.fileName ? "Change document" : "Upload Document"}</NhcxUploadCta>
                      </Upload>
                    </div>
                    <NhcxUploadedFile file={exemptionDoc} />
                  </div>
                  <Input.TextArea
                    className="nhcx-remarks"
                    rows={2}
                    placeholder="Enter remarks"
                    value={exemptionRemarks}
                    onChange={(e) => setExemptionRemarks(e.target.value)}
                    disabled={busy}
                  />
                  <Button onClick={completeExemption} disabled={busy}>
                    Submit exemption
                  </Button>
                  </>
                  )}
                </Space>
              </Card>
              )}

              {needsEnhancementReason(enhancement?.submitType) ? (
                <Input.TextArea
                  rows={2}
                  placeholder="Reason for this enhancement (optional)"
                  value={enhanceReason}
                  onChange={(e) => setEnhanceReason(e.target.value)}
                  disabled={busy}
                />
              ) : null}
              {showPreauthQueryResponseUi ? renderQueryResponseBlock("pre_auth") : null}
              {enhancement?.canSubmit === false && enhancement.blockedReason ? (
                <Alert
                  type="warning"
                  message={enhancement.blockedReason}
                  description={preauthFormDirty
                    ? "Local changes detected — Resubmit is enabled so you can send the updated pre-auth."
                    : undefined}
                />
              ) : null}

              <Space>
                <Button loading={busy} disabled={packageBusy || preauthWithPayer} onClick={savePreAuthDraft}>
                  Save draft
                </Button>
                <Button
                  type="primary"
                  loading={busy}
                  disabled={packageBusy || preauthSubmitDisabled({
                    canSubmit: enhancement?.canSubmit,
                    formDirty: preauthFormDirty,
                  })}
                  onClick={submitPreAuthorization}
                >
                  {enhancement?.submitType
                    ? submitButtonLabel(enhancement.submitType)
                    : (preauthFormDirty && kase?.beats?.preauth?.status === BEAT_STATUS.DONE)
                      ? submitButtonLabel("pre_auth_resubmission")
                      : `Submit pre-auth · ${INR(unspecifiedCase ? Number(proposedAmount) || 0 : (meta.packageEstimate || 0))}`}
                </Button>
              </Space>
            </Space>
          </Card>
        )}

        {stepKey === "status" && (
          <Card title="6. Adjudication status" size="small">
            <Space direction="vertical" style={{ width: "100%" }}>
              <Paragraph type="secondary">
                Refresh to load the pre-auth decision from the payer.
                {NHCX_DUMMY_PAYER ? " A dummy payer skips hospital admission and continues to the claim." : " If it is approved, continue to hospital admission."}
              </Paragraph>
              <Button type="primary" loading={busy} onClick={refreshStatus}>
                Refresh status
              </Button>
              {showSandboxSimulator() && (
                <Card type="inner" size="small" title="Sandbox payer simulator">
                  <Space wrap>
                    {["Approve", "Query", "Reject"].map((action) => (
                      <Button
                        key={action}
                        type={action === "Approve" ? "primary" : "default"}
                        loading={simBusy === action}
                        disabled={Boolean(simBusy) || busy}
                        onClick={() => simulatePreAuth(action)}
                      >
                        {action === "Query" ? "Raise query" : action}
                      </Button>
                    ))}
                  </Space>
                </Card>
              )}
              {adjLabel ? (
                <Alert
                  type={adjOutcome === OUTCOME.APPROVED || adjOutcome === OUTCOME.PARTIAL ? "success" : adjOutcome === OUTCOME.REJECTED || adjOutcome === OUTCOME.CANCELLED ? "error" : "info"}
                  message={adjLabel}
                  description={
                    (adjOutcome === OUTCOME.REJECTED || adjOutcome === OUTCOME.QUERY) && adjReason
                      ? adjReason
                      : undefined
                  }
                />
              ) : null}
              {packageRows.length > 0 ? (
                <Space direction="vertical" size={8} style={{ width: "100%" }}>
                  {packageRows.map((row, index) => {
                    const badge = packageStatusTag(row.package_status);
                    const decision = packageDecisionReason(row);
                    return (
                      <div key={`${row.package_code}-${row.request_no || "status"}`}>
                        <Space wrap>
                          <Text strong>{row.package_code}</Text>
                          {row.package_name ? <Text>{row.package_name}</Text> : null}
                          <Tag color={badge.color}>{badge.label}</Tag>
                          {Number(row.approved_amount) > 0 ? <Text>{INR(row.approved_amount)}</Text> : null}
                        </Space>
                        {decision ? (
                          <Alert
                            type={/reject/.test(String(row.package_status || "").toLowerCase()) ? "error" : "warning"}
                            showIcon
                            style={{ marginTop: 6 }}
                            message={packageDecisionTitle(row, { index })}
                            description={decision}
                          />
                        ) : null}
                      </div>
                    );
                  })}
                </Space>
              ) : null}
              {cancelInFlight && adjOutcome !== OUTCOME.CANCELLED ? (
                <Alert type="info" message="Cancellation requested. Refresh status until the payer confirms." />
              ) : null}
              {preauthQueryOpen && adjNextAction ? (
                <Alert type="info" showIcon message={adjNextAction} />
              ) : null}
              {renderTatQueryBadges()}
              {preauthQueryOpen ? (
                <PayerQueryCard view={preauthQueryView} fallbackReason={adjReason} capNote={queryCapNote(preauthQueryView)} />
              ) : null}
              {approvedGoesAhead && adjOutcome !== OUTCOME.APPROVED && adjOutcome !== OUTCOME.PARTIAL ? (
                <Alert
                  type="info"
                  showIcon
                  message="The enhancement is still with the payer. You can continue with the approved packages: cycles and claim go with them, the pending package waits."
                />
              ) : null}
              {(adjOutcome === OUTCOME.APPROVED || adjOutcome === OUTCOME.PARTIAL || approvedGoesAhead) && (
                <Space>
                  <Button type="primary" onClick={() => advanceAfterPreAuth(approvedGoesAhead ? OUTCOME.APPROVED : adjOutcome)}>
                    Continue
                  </Button>
                  {!claimSent && !unspecifiedCase && !hideEnhancement ? (
                    <Button onClick={() => goTo("preauth")}>Raise enhancement</Button>
                  ) : null}
                </Space>
              )}
              {adjOutcome === OUTCOME.REJECTED && (
                <Button onClick={() => goTo("preauth")}>Revise and resubmit</Button>
              )}
              {preauthQueryOpen ? (
                <Button type="primary" onClick={() => goTo("preauth")}>Respond to query</Button>
              ) : null}
              {adjOutcome === OUTCOME.CANCELLED ? (
                <Space direction="vertical">
                  <Alert
                    type="warning"
                    message="This pre-auth is cancelled. Start a new pre-auth on this episode. Claim submission stays blocked."
                  />
                  <Button type="primary" onClick={() => goTo("preauth")}>Start a new pre-auth</Button>
                </Space>
              ) : null}
              {offerPreauthCancel ? (
                <Button danger disabled={busy} onClick={() => setCancelOpen(true)}>
                  Cancel pre-auth
                </Button>
              ) : null}
              <Modal
                title="Cancel pre-auth"
                open={cancelOpen}
                okText="Cancel pre-auth"
                okButtonProps={{ danger: true, disabled: !cancelReason || busy }}
                confirmLoading={busy}
                onCancel={() => setCancelOpen(false)}
                onOk={confirmCancelPreAuth}
              >
                <Space direction="vertical" style={{ width: "100%" }}>
                  <Text>Reason</Text>
                  <Select
                    style={{ width: "100%" }}
                    placeholder="Select a reason"
                    value={cancelReason || undefined}
                    onChange={setCancelReason}
                    options={PREAUTH_CANCEL_REASONS.map((row) => ({ value: row.code, label: row.display }))}
                  />
                  <Text>Remarks (optional)</Text>
                  <Input.TextArea
                    rows={3}
                    maxLength={250}
                    value={cancelRemarks}
                    onChange={(e) => setCancelRemarks(e.target.value)}
                    placeholder="Up to 250 characters"
                  />
                </Space>
              </Modal>
            </Space>
          </Card>
        )}

        {stepKey === "admission" && (
          kase?.meta?.ipdDischargeSynced ? (
            <Card title="7. Hospital admission" size="small">
              <Space direction="vertical" style={{ width: "100%" }}>
                <Alert
                  type="info"
                  showIcon
                  message="Patient is discharged in IPD"
                  description={kase.meta.ipdDischargedAt ? `Discharged at ${kase.meta.ipdDischargedAt}` : undefined}
                />
                <Button type="primary" onClick={goAfterAdmission}>Continue NHCX</Button>
              </Space>
            </Card>
          ) : dischargeSync === "busy" ? (
            <Card title="7. Hospital admission" size="small">
              <Spin tip="Checking admission" />
            </Card>
          ) : dischargeSync === "error" ? (
            <Card title="7. Hospital admission" size="small">
              <Space direction="vertical">
                <Alert type="error" message="Couldn't confirm the IPD discharge for this patient" />
                <Button onClick={() => setAdmissionCheckNonce((n) => n + 1)}>Try again</Button>
              </Space>
            </Card>
          ) : admissionRecorded ? (
            <Card title="7. Hospital admission" size="small">
              <Space direction="vertical" style={{ width: "100%" }}>
                <Alert
                  type="success"
                  message="Patient admitted"
                  description={[
                    patient.name || patient.patientName || "Patient",
                    admittedStay.admissionNo ? `Admission ${admittedStay.admissionNo}` : "",
                    admittedStay.ward || "",
                    admittedStay.bed || "",
                  ].filter(Boolean).join(" · ")}
                />
                <Space wrap>
                  <Button type="primary" onClick={goAfterAdmission}>Continue NHCX</Button>
                  <Button onClick={() => navigate("/ipd/inPatients")}>Open in IPD</Button>
                </Space>
              </Space>
            </Card>
          ) : pendingNhcxAdmission ? (
            <Card title="7. Hospital admission" size="small">
              <Space direction="vertical" style={{ width: "100%" }}>
                <Alert
                  type="error"
                  showIcon
                  message={err || "Could not update the NHCX admission"}
                />
                <Button type="primary" loading={busy} onClick={retryNhcxAdmission}>
                  Retry
                </Button>
              </Space>
            </Card>
          ) : admissionGate === "admitted" ? (
            <Card title="7. Hospital admission" size="small">
              <Space direction="vertical" style={{ width: "100%" }}>
                <Alert type="warning" message="Patient is already admitted" />
                <Space wrap>
                  <Button type="primary" onClick={goAfterAdmission}>Continue NHCX</Button>
                  <Button onClick={() => navigate("/ipd/inPatients")}>Open in IPD</Button>
                </Space>
              </Space>
            </Card>
          ) : admissionGate !== "open" ? (
            <Card title="7. Hospital admission" size="small">
              <Space direction="vertical">
                {admissionGate === "error" ? (
                  <Alert type="error" message="Couldn't check whether this patient is already admitted" />
                ) : (
                  <Spin tip="Checking admission" />
                )}
                {admissionGate === "error" ? (
                  <Button onClick={() => setAdmissionCheckNonce((n) => n + 1)}>Try again</Button>
                ) : null}
              </Space>
            </Card>
          ) : (
            <>
              {!claimSent && !unspecifiedCase && !hideEnhancement ? (
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <Button onClick={() => goTo("preauth")}>Raise enhancement</Button>
                </div>
              ) : null}
              <CreateAdmission
                embedded
                seedPatient={patient}
                seedForm={{
                  admissionDate: admissionDate && dayjs(admissionDate).isValid()
                    ? dayjs(admissionDate).toISOString()
                    : (meta.admissionDate || null),
                  patientCategory: "Insurance",
                  payer: "Government Scheme",
                  payerType: "PMJAY",
                  policyNumber: ids.policyNumber || meta.policyNumber || "",
                  pmjayId: ids.memberid || meta.memberid || "",
                }}
                onAdmitted={linkHospitalAdmission}
              />
            </>
          )
        )}

        {stepKey === "cycles" && (
          <Card title={NHCX_DUMMY_PAYER ? "7. Cycles" : "8. Cycles"} size="small">
            <Space direction="vertical" style={{ width: "100%" }} size="middle">
              <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                Record each visit for this cyclic package. Scan Face, Fingerprint, or Iris for today before adding a session.
              </Paragraph>
              <Button
                loading={busy}
                onClick={async () => {
                  if (!ids.unique_id) return;
                  setBusy(true);
                  try {
                    const progress = await getPatientProgress({ unique_id: ids.unique_id });
                    const step = readCyclicSessionStep(progress);
                    if (step) {
                      setCyclicStep(step);
                      dispatch(caseMetaPatched({
                        patientUniqueId: caseKey,
                        meta: { cyclicSession: step },
                      }));
                    }
                    const bio = progress?.bio_auth || progress?.data?.bio_auth || null;
                    setCyclicBioAuth(bio);
                    // No biometric on the case means none: drop the one cached from an earlier day.
                    dispatch(caseMetaPatched({
                      patientUniqueId: caseKey,
                      meta: { cyclicBioAuth: bio },
                    }));
                  } catch (e) {
                    setErr(readNhcxError(e).message || e?.message || "Couldn't refresh cycles");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Refresh cycles
              </Button>
              {cycleBlockers.length ? (
                <Alert type="warning" showIcon message={cycleBlockers.join(" · ")} />
              ) : null}
              {claimCyclicPackages.map((pkg) => {
                const fromStep = (cyclicStep?.packages || meta.cyclicSession?.packages || [])
                  .find((row) => row.package_code === pkg.package_code);
                return (
                  <Card key={pkg.package_code} type="inner" size="small">
                    <NhcxCyclicSessions
                      uniqueId={ids.unique_id}
                      packageCode={pkg.package_code}
                      packageName={pkg.package_name || fromStep?.package_name}
                      maxCycles={fromStep?.cycles_allowed ?? fromStep?.max_cycles_allowed ?? maxCyclesAllowed(pkg)}
                      admissionAt={claimAdmissionAt}
                      dischargeAt={dischargeAt}
                      disabled={claimSent || busy}
                      initialBioAuth={cyclicBioAuth || meta.cyclicBioAuth}
                      initialSessions={fromStep?.sessions || null}
                      onSessions={rememberCycles}
                      onBioAuth={(bio) => {
                        setCyclicBioAuth(bio);
                        dispatch(caseMetaPatched({
                          patientUniqueId: caseKey,
                          meta: { cyclicBioAuth: bio },
                        }));
                      }}
                    />
                  </Card>
                );
              })}
              {!claimCyclicPackages.length ? (
                <Alert type="info" message="No cyclic package is selected on this episode." />
              ) : null}
              <Button
                type="primary"
                disabled={!cyclesReady}
                onClick={() => {
                  dispatch(caseBeatUpdated({
                    patientUniqueId: caseKey,
                    beatKey: "cycles",
                    patch: { status: BEAT_STATUS.DONE, label: "Cycles recorded" },
                    at: new Date().toISOString(),
                  }));
                  goTo("claim");
                }}
              >
                Continue to claim
              </Button>
              {!cyclesReady ? (
                <Text type="secondary">Add at least one finished cycle (with end time) before continuing.</Text>
              ) : null}
            </Space>
          </Card>
        )}

        {stepKey === "claim" && (
          <Card title={NHCX_DUMMY_PAYER ? (claimCyclicPackages.length ? "8. Claim" : "7. Claim") : (claimCyclicPackages.length ? "9. Claim" : "8. Claim")} size="small">
            <Space direction="vertical" style={{ width: "100%" }} size="middle">
              {claimQueryOpen ? (
                <PayerQueryCard view={claimQueryView} fallbackReason={claimBlockedReason} capNote={queryCapNote(claimQueryView)} />
              ) : null}
              {claimOutcome === OUTCOME.REJECTED && claimBlockedReason ? (
                <Alert type="error" showIcon message="Claim rejected" description={claimBlockedReason} />
              ) : null}
              {packageRows.map((row, index) => {
                const decision = packageDecisionReason(row);
                if (!decision) return null;
                return (
                  <Alert
                    key={`claim-pkg-${row.package_code}`}
                    type={/reject/.test(String(row.package_status || "").toLowerCase()) ? "error" : "warning"}
                    showIcon
                    message={packageDecisionTitle(row, { index })}
                    description={decision}
                  />
                );
              })}
              {claimTimers.length ? (
                <Space wrap size={[4, 4]}>
                  {claimTimers.slice(0, 6).map((row) => {
                    const key = `${row.entity_type || "tat"}:${row.entity_id || row.remaining_minutes || ""}`;
                    const label = [tatEntityLabel(row.entity_type), String(row.flag || "").replace(/_/g, " "), tatRemainingLabel(row.remaining_minutes)]
                      .filter(Boolean)
                      .join(" · ");
                    return <Tag key={key} color={tatFlagColor(row.flag)}>{label}</Tag>;
                  })}
                </Space>
              ) : null}
              {tatGate.message ? (
                <Alert type="error" showIcon message={tatGate.message} />
              ) : null}
              {tatGate.suspicious ? (
                <Alert type="warning" showIcon message="This claim is marked suspicious under TAT rules. You can still submit if allowed." />
              ) : null}
              {tatGate.needJustification ? (
                <Card type="inner" size="small" title="Late claim justification">
                  <Space direction="vertical" style={{ width: "100%" }}>
                    <Input.TextArea
                      rows={3}
                      placeholder="Explain why this claim is late"
                      value={lateJustification}
                      onChange={(e) => setLateJustification(e.target.value)}
                      disabled={busy}
                    />
                    <div className="nhcx-attachment-row">
                      <div className="nhcx-attachment-upload">
                        <Upload beforeUpload={uploadLateJustificationDoc} maxCount={1} showUploadList={false} disabled={busy}>
                          <NhcxUploadCta>{lateJustificationDoc?.fileName ? "Change document" : "Upload supporting document (optional)"}</NhcxUploadCta>
                        </Upload>
                      </div>
                      <NhcxUploadedFile file={lateJustificationDoc} />
                    </div>
                  </Space>
                </Card>
              ) : null}
              {claimPrefillBusy ? (
                <div className="nhcx-form-shimmer" aria-busy="true">
                  <Skeleton active title={false} paragraph={{ rows: 2, width: ["72%", "64%"] }} />
                  <Skeleton active paragraph={{ rows: 3, width: ["40%", "100%", "100%"] }} />
                  <Skeleton active paragraph={{ rows: 3, width: ["36%", "100%", "100%"] }} />
                </div>
              ) : (
              <>
              <div className="nhcx-field-row">
              <div className="nhcx-field">
                <Text strong>
                  Final bill (INR)
                  {unspecifiedCase && Number(claimRules?.max_claim_amount) > 0
                    ? ` · maximum ${INR(claimRules.max_claim_amount)}`
                    : ""}
                </Text>
                <InputNumber
                  min={0}
                  max={unspecifiedCase && Number(claimRules?.max_claim_amount) > 0 ? Number(claimRules.max_claim_amount) : undefined}
                  disabled={lm100Active}
                  value={finalBill}
                  onChange={setFinalBill}
                  placeholder="Enter bill amount"
                  style={{ width: "100%" }}
                />
                {Object.entries(meta.implantReviews || {}).some(([, draft]) => wireImplantLines(draft).length) ? (
                  <Alert
                    type="info"
                    showIcon
                    message={`Implant cost ${INR(Object.entries(meta.implantReviews || {}).reduce((sum, [code, draft]) => {
                      const plan = (meta.selectedPlanPackages || []).find((pkg) => pkg.package_code === code) || {};
                      return sum + implantLiveTotal(plan, draft);
                    }, 0))} is included in the approved amount. Include it in the final bill.`}
                  />
                ) : null}
              </div>
              <div className="nhcx-field">
                <Text strong>Actual length of stay (days)</Text>
                <InputNumber min={1} value={stayDays} onChange={setStayDays} disabled={lm100Active} placeholder="e.g. 5" style={{ width: "100%" }} />
              </div>
              <div className="nhcx-field">
                <Text strong>Discharge date</Text>
                <DatePicker
                  showTime={HOUR_MINUTE}
                  format={DATE_TIME_FORMAT}
                  value={dischargeAt}
                  onChange={setDischargeAt}
                  placeholder={ipdDischargePrefillMissing ? "Enter discharge date" : "Select discharge date"}
                  style={{ width: "100%" }}
                  disabledDate={(current) => dischargeDateDisabled(current, { admissionAt: claimAdmissionAt })}
                />
                {claimDateError({ admissionAt: claimAdmissionAt, dischargeAt }) ? (
                  <Text type="danger" style={{ fontSize: 12, display: "block", marginTop: 4 }}>
                    {claimDateError({ admissionAt: claimAdmissionAt, dischargeAt })}
                  </Text>
                ) : null}
                {ipdDischargeGate.blockSubmit ? (
                  <Alert
                    type="warning"
                    showIcon
                    style={{ marginTop: 8 }}
                    message={ipdDischargeGate.message}
                  />
                ) : null}
                {ipdDischargePrefillMissing && !dischargeAt ? (
                  <Text type="secondary" style={{ fontSize: 12, display: "block", marginTop: 4 }}>
                    Patient is discharged. Enter the discharge date to continue submit.
                  </Text>
                ) : null}
              </div>
              {lm100Active ? null : (
              <div className="nhcx-field">
                <Text strong>
                  Surgery / treatment start
                  {unspecifiedCase && claimRules?.surgery_date_required ? <span className="nhcx-required"> *</span> : null}
                </Text>
                <DatePicker
                  showTime={HOUR_MINUTE}
                  format={DATE_TIME_FORMAT}
                  value={surgeryAt}
                  onChange={setSurgeryAt}
                  placeholder="Select surgery or treatment start"
                  style={{ width: "100%" }}
                  disabledDate={(current) => surgeryDateDisabled(current, {
                    admissionAt: claimAdmissionAt,
                    dischargeAt,
                  })}
                />
                {claimDateError({ admissionAt: claimAdmissionAt, dischargeAt, surgeryAt }) ? (
                  <Text type="danger" style={{ fontSize: 12, display: "block", marginTop: 4 }}>
                    {claimDateError({ admissionAt: claimAdmissionAt, dischargeAt, surgeryAt })}
                  </Text>
                ) : null}
              </div>
              )}
              <div className="nhcx-field">
                <Text strong>Discharge stage</Text>
                <Select
                  style={{ width: "100%" }}
                  placeholder="Select discharge stage"
                  value={dischargeStage}
                  onChange={(v) => { lm100UserSwitchRef.current = true; setDischargeStage(v); }}
                  options={(Array.isArray(claimRules?.discharge_stages) && claimRules.discharge_stages.length
                    ? claimRules.discharge_stages
                    : DISCHARGE_STAGES
                  ).map((s) => {
                    const lamaBlocksDuring = isLamaDisposition(dispositionKey) && isDuringSurgeryStage(s);
                    return {
                      value: s,
                      label: lamaBlocksDuring ? `${s} (not for LAMA)` : s,
                      disabled: lamaBlocksDuring,
                    };
                  })}
                />
                {isLamaDisposition(dispositionKey) ? (
                  <Text type="secondary" style={{ fontSize: 12, display: "block", marginTop: 4 }}>
                    {LAMA_DISABLED_STAGE} is not available when disposition is LAMA.
                  </Text>
                ) : null}
              </div>
              <div className="nhcx-field">
                <Text strong>{unspecifiedCase ? "Discharge type" : "Disposition"}</Text>
                <Select
                  style={{ width: "100%" }}
                  placeholder={unspecifiedCase ? "Select discharge type" : "Select disposition"}
                  value={dispositionKey || undefined}
                  onChange={async (key) => {
                    lm100UserSwitchRef.current = true;
                    if (isLamaDisposition(key) && isDuringSurgeryStage(dischargeStage)) {
                      setDischargeStage(LAMA_FALLBACK_STAGE);
                    }
                    setDispositionKey(key);
                    setClaimReqLoading(true);
                    setBusy(true);
                    setErr("");
                    try {
                      await loadClaimRequirements(key);
                    } catch (e) {
                      const msg = readNhcxError(e).message || e?.message || "Could not load discharge requirements";
                      setErr(msg);
                      message.error(msg);
                    } finally {
                      setBusy(false);
                      setClaimReqLoading(false);
                    }
                  }}
                  options={(Array.isArray(claimRules?.discharge_types) && claimRules.discharge_types.length
                    ? claimRules.discharge_types.map((row) => ({
                      value: unspecifiedCase ? row.code : dispositionKeyFromSaved(row.code, row.label),
                      label: row.label || row.code,
                    }))
                    : (unspecifiedCase ? UNSPECIFIED_DISCHARGE_TYPES : DISCHARGE_DISPOSITIONS)
                      .map((d) => ({ value: d.key, label: d.display }))
                  )}
                />
              </div>
              </div>
              <Input.TextArea
                className="nhcx-remarks"
                rows={2}
                placeholder="Enter disposition note"
                value={dispositionNote}
                onChange={(e) => setDispositionNote(e.target.value)}
              />
              </>
              )}
              {claimPrefillBusy || claimReqLoading ? (
                <div className="nhcx-form-shimmer" aria-busy="true">
                  <Skeleton active title={false} paragraph={{ rows: 2, width: ["72%", "64%"] }} />
                  <Skeleton active paragraph={{ rows: 3, width: ["40%", "100%", "100%"] }} />
                </div>
              ) : dispositionKey ? claimQuestionnaires
                .filter((q) => unspecifiedCase || String(q.id) !== "100024")
                .map((q) => (
                  <Card key={q.id} type="inner" size="small" className="nhcx-q-grid" title={q.name || q.id}>
                    {q.in_insurance_plan === false ? (
                      <Alert type="warning" showIcon message="This questionnaire is not on the payer plan. Contact support." />
                    ) : null}
                    {(q.items || []).map((item) => {
                      const feedbackField = isFeedbackFormItem(item);
                      return (
                      <div
                        key={item.link_id}
                        className={`nhcx-field${feedbackField ? " nhcx-field-full" : ""}`}
                        style={{ marginBottom: 8 }}
                      >
                        <QuestionLabel text={item.question} required={item.required} />
                        {item.type === "attachment" ? (
                          <div>
                            <NhcxAttachmentSources
                              disabled={busy}
                              file={claimQAnswers[q.id]?.[item.link_id]}
                              records={medicalRecords}
                              recordsBusy={medicalRecordsBusy}
                              onPickRecord={(file) => uploadClaimQuestionnaireFile(q.id, item)(file)}
                              uploadNode={(
                                <Space wrap size="small">
                                  {isFeedbackFormDischarge(claimDischargeCode(dispositionKey))
                                    && feedbackField ? (
                                    <Button size="small" loading={busy} onClick={downloadFeedbackForm}>
                                      Download Mangal Kamna Patra
                                    </Button>
                                  ) : null}
                                  <Upload beforeUpload={uploadClaimQuestionnaireFile(q.id, item)} maxCount={1} showUploadList={false}>
                                    <NhcxUploadCta>
                                      {claimQAnswers[q.id]?.[item.link_id]?.fileName ? "Change document" : "Upload Document"}
                                    </NhcxUploadCta>
                                  </Upload>
                                </Space>
                              )}
                            />
                          </div>
                        ) : (
                          <QuestionnaireAnswerField
                            item={item}
                            value={claimQAnswers[q.id]?.[item.link_id]}
                            admissionAt={claimAdmissionAt}
                            dischargeAt={dischargeAt}
                            disabled={lm100Active && lm100StageLink(item)}
                            onChange={(v) => {
                              setClaimQAnswers((prev) => ({
                                ...prev,
                                [q.id]: { ...(prev[q.id] || {}), [item.link_id]: v },
                              }));
                              if (String(item.link_id) === "100011") {
                                const suggested = suggestedDischargeStage(claimRules?.death_stages, v);
                                if (suggested) setDischargeStage(suggested);
                              }
                            }}
                          />
                        )}
                      </div>
                      );
                    })}
                  </Card>
                )) : null}
              {(() => {
                const settlement = dischargeSettlementEstimate({
                  disposition: dispositionKey,
                  stage: dischargeStage,
                  approvedAmount: meta.totalApprovedAmount,
                });
                if (!settlement) return null;
                if (settlement.kind === "lm100") {
                  if (!lm100Rules.present) return null;
                  return (
                    <Lm100StaysCard
                      loading={claimReqLoading}
                      options={lm100Rules.options}
                      stays={lm100Stays}
                      admissionAt={claimAdmissionAt}
                      dischargeAt={dischargeAt}
                      disabled={busy}
                      error={lm100FormError()}
                      onChange={updateLm100Stay}
                      onAdd={addLm100Stay}
                      onRemove={removeLm100Stay}
                    />
                  );
                }
                return (
                  <Alert
                    type="info"
                    message={settlement.estimate != null
                      ? `After surgery, 75% of the approved amount is ${INR(settlement.estimate)}. This estimate is not sent. The payer amount is the one that counts.`
                      : "After surgery, the payer estimate is 75% of the approved procedure cost. This estimate is not sent."}
                  />
                );
              })()}
              {cycleBlockers.length ? (
                <Alert type="warning" showIcon message={cycleBlockers.join(" · ")} />
              ) : null}
              {birthProofFields}
              {emergencyDocFields}
              {dischargeView.phase !== "discharge" ? null : (
              <div>
                <Text strong>{claimConsentSpec?.text || "Discharge consent"}</Text>
                <div className="nhcx-attachment-row">
                  <div className="nhcx-attachment-upload">
                    <Upload beforeUpload={uploadClaimConsent} maxCount={1} showUploadList={false}>
                      <NhcxUploadCta>{consentDoc ? "Change document" : "Upload Document"}</NhcxUploadCta>
                    </Upload>
                  </div>
                  <NhcxUploadedFile file={consentDoc} />
                </div>
              </div>
              )}
              {unspecifiedCase ? null : (
              <Button loading={busy} onClick={refreshClaimAuth}>
                Load claim auth requirements
              </Button>
              )}
              {claimPrefillBusy ? (
                <div className="nhcx-form-shimmer" aria-busy="true">
                  <Skeleton active title={false} paragraph={{ rows: 2, width: ["70%", "55%"] }} />
                  <Skeleton active paragraph={{ rows: 3, width: ["40%", "100%", "100%"] }} />
                </div>
              ) : preauthReview.questionnaires
                .filter((q) => unspecifiedCase || String(q.id) !== "100024")
                .map((q) => (
                  <Card key={`preauth-${q.id}`} type="inner" size="small" className="nhcx-q-grid" title={q.name || q.id}>
                    {(q.items || []).map((item) => (
                      <div key={item.link_id} className="nhcx-field" style={{ marginBottom: 8 }}>
                        <QuestionLabel text={item.question} required={item.required} />
                        {item.type === "attachment" ? (
                          <div>
                            <NhcxAttachmentSources
                              disabled={busy}
                              file={claimQAnswers[q.id]?.[item.link_id]}
                              records={medicalRecords}
                              recordsBusy={medicalRecordsBusy}
                              onPickRecord={(file) => uploadClaimQuestionnaireFile(q.id, item)(file)}
                              uploadNode={(
                                <Upload beforeUpload={uploadClaimQuestionnaireFile(q.id, item)} maxCount={1} showUploadList={false}>
                                  <NhcxUploadCta>
                                    {claimQAnswers[q.id]?.[item.link_id]?.fileName ? "Change document" : "Upload Document"}
                                  </NhcxUploadCta>
                                </Upload>
                              )}
                            />
                          </div>
                        ) : (
                          <QuestionnaireAnswerField
                            item={item}
                            value={(() => {
                              const stored = claimQAnswers[q.id]?.[item.link_id];
                              return typeof stored === "number" ? String(stored) : stored;
                            })()}
                            admissionAt={claimAdmissionAt}
                            dischargeAt={dischargeAt}
                            onChange={(v) => {
                              setClaimQAnswers((prev) => ({
                                ...prev,
                                [q.id]: { ...(prev[q.id] || {}), [item.link_id]: v },
                              }));
                            }}
                          />
                        )}
                      </div>
                    ))}
                  </Card>
                ))}
              {!lm100Active && claimMandatoryDocs.length > 0 && (
                <Text strong className="nhcx-section-title">Mandatory Documents</Text>
              )}
              {(lm100Active ? [] : claimMandatoryDocs).map((d) => (
                <div key={d.code}>
                  <Text strong>
                    {d.name} <Text type="secondary">({d.code})</Text>
                  </Text>
                  <NhcxAttachmentSources
                    disabled={busy}
                    file={claimDocUploads[d.code] || claimDocUploads[d.package_code ? `${d.package_code}:${d.code}` : ""] || null}
                    records={medicalRecords}
                    recordsBusy={medicalRecordsBusy}
                    onPickRecord={(file) => uploadClaimDoc(d)(file)}
                    uploadNode={(
                      <Upload beforeUpload={uploadClaimDoc(d)} maxCount={1} showUploadList={false}>
                        <NhcxUploadCta>
                          {(claimDocUploads[d.code] || claimDocUploads[d.package_code ? `${d.package_code}:${d.code}` : ""])
                            ? "Change document"
                            : "Upload Document"}
                        </NhcxUploadCta>
                      </Upload>
                    )}
                  />
                </div>
              ))}
              {dischargeView.phase !== "discharge" ? null : (
              <Card type="inner" size="small" title={authTitle("Discharge beneficiary authentication")}>
                <Space direction="vertical" style={{ width: "100%" }}>
                  {(isFaceAuthConsent(dischargeConsent) || isFingerprintConsent(dischargeConsent) || isIrisConsent(dischargeConsent) || isUndertakingConsent(dischargeConsent)) ? (
                    <Alert type="success" message={`Discharge auth recorded: ${dischargeConsent.method}`} />
                  ) : (
                    <>
                      <BiometricMethodPicker value={dischargeBio} onChange={setDischargeBio} disabled={busy} />
                      {dischargeBio === "face" ? (
                        <NhcxFaceAuth
                          uniqueId={ids.unique_id}
                          process="Discharge"
                          disabled={busy}
                          onVerified={(consent) => {
                            setDischargeConsent(consent);
                            dispatch(caseMetaPatched({
                              patientUniqueId: caseKey,
                              meta: { discharge_authentication_consent: consent },
                            }));
                            message.success("Discharge face authentication complete");
                          }}
                        />
                      ) : null}
                      {dischargeBio === "fingerprint" ? (
                        <NhcxFingerprintAuth
                          uniqueId={ids.unique_id}
                          process="Discharge"
                          disabled={busy}
                          onVerified={(consent) => {
                            setDischargeConsent(consent);
                            dispatch(caseMetaPatched({
                              patientUniqueId: caseKey,
                              meta: { discharge_authentication_consent: consent },
                            }));
                            message.success("Discharge fingerprint authentication complete");
                          }}
                        />
                      ) : null}
                      {dischargeBio === "iris" ? (
                        <NhcxIrisAuth
                          uniqueId={ids.unique_id}
                          process="Discharge"
                          disabled={busy}
                          onVerified={(consent) => {
                            setDischargeConsent(consent);
                            dispatch(caseMetaPatched({
                              patientUniqueId: caseKey,
                              meta: { discharge_authentication_consent: consent },
                            }));
                            message.success("Discharge iris authentication complete");
                          }}
                        />
                      ) : null}
                      {unspecifiedCase ? null : (
                        <>
                      <Text strong>Or undertaking exemption (100024)</Text>
                      <div className="nhcx-attachment-row">
                        <div className="nhcx-attachment-upload">
                          <Upload beforeUpload={uploadDischargeExemption} maxCount={1} showUploadList={false} disabled={busy}>
                            <NhcxUploadCta>{dischargeExemptionDoc?.fileName ? "Change document" : "Upload Document"}</NhcxUploadCta>
                          </Upload>
                        </div>
                        <NhcxUploadedFile file={dischargeExemptionDoc} />
                      </div>
                      <Input.TextArea
                        className="nhcx-remarks"
                        rows={2}
                        placeholder="Enter remarks"
                        value={dischargeExemptionRemarks}
                        onChange={(e) => setDischargeExemptionRemarks(e.target.value)}
                        disabled={busy}
                      />
                      <Button onClick={completeDischargeExemption} disabled={busy}>
                        Submit exemption
                      </Button>
                        </>
                      )}
                    </>
                  )}
                </Space>
              </Card>
              )}
              {dischargeView.message ? (
                <Alert
                  type={dischargeView.tone || "info"}
                  showIcon
                  message={dischargeView.phase === "discharge" ? "Discharge stage" : "Discharge approved"}
                  description={(
                    <>
                      <div>{dischargeView.message}</div>
                      {Object.keys(dischargeCycles).length ? (
                        <div>
                          Cycles kept by the payer: {Object.entries(dischargeCycles).map(([code, qty]) => `${code} × ${qty}`).join(", ")}
                        </div>
                      ) : null}
                    </>
                  )}
                />
              ) : null}
              {showClaimQueryResponseUi || dischargeView.isQueryResponse ? renderQueryResponseBlock("claim") : null}
              <Space>
                <Button loading={busy} disabled={claimFormClosed} onClick={saveClaimDraft}>Save draft</Button>
                <Button
                  type="primary"
                  loading={busy}
                  disabled={
                    Boolean(claimEnhancementBlock(meta))
                    || claimQueryLocked
                    || Boolean(cancelledClaimBlock)
                    || (claimCyclicPackages.length > 0 && !cyclesReady)
                    || (dischargeView.phase === "claim" && tatGate.disableSubmit)
                    || (dischargeView.phase === "claim" && justificationMissing)
                    || ipdDischargeGate.blockSubmit
                    || claimFormClosed
                    || (dischargeView.phase === "discharge" && !dischargeView.canSubmit)
                  }
                  onClick={submitClaimNow}
                >
                  {dischargeSubmitLabel(dischargeView, {
                    claimQuery: claimOutcome === OUTCOME.QUERY,
                    amountText: INR(Number(finalBill) || 0),
                  })}
                </Button>
              </Space>
              {claimAwaitingPayer ? (
                <Alert type="info" showIcon message="Claim submitted. Waiting for the payer's response - submit is off until it comes." />
              ) : null}
              {claimCyclicPackages.length > 0 && !cyclesReady ? (
                <Alert type="warning" showIcon message={cycleBlockers.join(" · ") || "Finish the cycles before submitting the claim"} />
              ) : null}
              {cancelledClaimBlock ? (
                <Alert type="warning" message={cancelledClaimBlock} />
              ) : null}
              {claimEnhancementBlock(meta) ? (
                <Alert type="warning" message={claimEnhancementBlock(meta)} />
              ) : null}
              {ipdDischargeGate.blockSubmit ? (
                <Alert type="warning" showIcon message={ipdDischargeGate.message} />
              ) : null}
              {justificationMissing && dischargeView.phase === "claim" ? (
                <Alert type="warning" showIcon message="Enter late justification before submitting" />
              ) : null}
              <Button loading={busy} onClick={refreshClaimStatus}>
                {dischargeView.phase === "discharge" ? "Refresh discharge status" : "Refresh claim status"}
              </Button>
              {showSandboxSimulator() && (
                <Card type="inner" size="small" title="Sandbox claim simulator">
                  <Space wrap>
                    {["Approve", "Query", "Reject"].map((action) => (
                      <Button
                        key={action}
                        loading={simBusy === action}
                        disabled={Boolean(simBusy) || busy}
                        onClick={() => simulateClaim(action)}
                      >
                        {action === "Query" ? "Raise query" : action}
                      </Button>
                    ))}
                  </Space>
                </Card>
              )}
              {claimLabel ? (
                <Alert
                  type={claimOutcome === OUTCOME.SETTLED || claimOutcome === OUTCOME.PARTIAL ? "success" : claimOutcome === OUTCOME.QUERY || claimOutcome === OUTCOME.REJECTED ? "warning" : "info"}
                  message={claimSettled != null ? `${claimLabel} · ${INR(claimSettled)}` : claimLabel}
                  description={
                    (claimOutcome === OUTCOME.REJECTED || claimOutcome === OUTCOME.QUERY) && claimBlockedReason
                      ? claimBlockedReason
                      : undefined
                  }
                />
              ) : null}
              {packageRows.length > 0 ? (
                <Space direction="vertical" size={8} style={{ width: "100%" }}>
                  {packageRows.map((row, index) => {
                    const decision = packageDecisionReason(row);
                    if (!decision) return null;
                    return (
                      <Alert
                        key={`claim-status-${row.package_code}-${row.request_no || ""}`}
                        type={/reject/.test(String(row.package_status || "").toLowerCase()) ? "error" : "warning"}
                        showIcon
                        message={packageDecisionTitle(row, { index })}
                        description={decision}
                      />
                    );
                  })}
                </Space>
              ) : null}
              {claimOutcome === OUTCOME.SETTLED ? (
                <Button type="primary" onClick={() => goTo("payment")}>Continue</Button>
              ) : null}
              {claimQueryOpen ? renderTatQueryBadges() : null}
              {claimQueryOpen ? (
                <PayerQueryCard view={claimQueryView} fallbackReason={claimBlockedReason} capNote={queryCapNote(claimQueryView)} />
              ) : null}
              {claimQueryLocked ? (
                <Alert type="warning" message={claimBlockedReason || "The payer has locked this claim form."} />
              ) : null}
            </Space>
          </Card>
        )}

        {stepKey === "payment" && (
          <Card title={NHCX_DUMMY_PAYER ? "8. Payment" : "9. Payment"} size="small">
            <Space direction="vertical" style={{ width: "100%" }} size="middle">
              <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                Payment status is read when this step opens. Fetch again after the payer settles the claim.
              </Paragraph>
              {claimQueryOpen ? (
                <>
                  <PayerQueryCard view={claimQueryView} fallbackReason={claimBlockedReason} capNote={queryCapNote(claimQueryView)} />
                  {claimQueryLocked ? (
                    <Alert type="warning" message={claimBlockedReason || "The payer has locked this claim form."} />
                  ) : (
                    <Button type="primary" onClick={() => goTo("claim")}>Respond to query</Button>
                  )}
                </>
              ) : null}
              <Space wrap>
                {(claimOutcome === OUTCOME.SETTLED || claimOutcome === OUTCOME.PARTIAL || paymentNoticeDone) && NHCX_DUMMY_PAYER ? (
                  <Button loading={busy} onClick={runPaymentNotice} disabled={paymentNoticeDone}>
                    {paymentNoticeDone ? "Payment notice sent" : "Initiate payment notice"}
                  </Button>
                ) : null}
                <Button loading={busy} onClick={fetchPayment}>Fetch payment status</Button>
                {canAcknowledge ? (
                  <Button type="primary" loading={ackBusy} disabled={ackBusy} onClick={ackPayment}>
                    Acknowledge payment
                  </Button>
                ) : null}
              </Space>
              {paymentIsCleared(paymentDetails) ? (
                <Card type="inner" size="small" title="Payment Details">
                  <Space direction="vertical" size={4}>
                    <Text>Payment amount: {INR(paymentBag(paymentDetails).paymentAmount)}</Text>
                    <Text>Payment date: {paymentBag(paymentDetails).paymentDate || "—"}</Text>
                    <Text>Bank transfer number: {paymentBag(paymentDetails).bankTransferNumber || "—"}</Text>
                    <Text>TDS amount: {INR(paymentBag(paymentDetails).tdsAmount)}</Text>
                    <Text>Gross amount: {INR(paymentBag(paymentDetails).grossAmount)}</Text>
                  </Space>
                </Card>
              ) : paymentDetails ? (
                <Text type="secondary">
                  Payment {paymentDetails.status || paymentDetails.paymentStatus || "received"}
                  {paymentDetails.amount != null ? ` · ${INR(paymentDetails.amount)}` : ""}
                  {paymentDetails.claimNumber ? ` · ${paymentDetails.claimNumber}` : ""}
                </Text>
              ) : null}
              {erroneous ? (
                <Card type="inner" size="small" title="Erroneous claim">
                  {canRaiseErroneous(erroneous) ? (
                    <Space direction="vertical" style={{ width: "100%" }}>
                      <Text>
                        Claimed {INR(erroneous.claimed_amount)} · Approved {INR(erroneous.approved_amount)} · Maximum {INR(erroneous.max_amount)}
                        {erroneous.deduction_percent != null ? ` · Deduction ${erroneous.deduction_percent}%` : ""}
                      </Text>
                      <InputNumber
                        min={0}
                        max={Number(erroneous.max_amount) || undefined}
                        value={erroneousAmount}
                        onChange={setErroneousAmount}
                        placeholder="Balance amount"
                        style={{ width: "100%" }}
                      />
                      <Input.TextArea
                        className="nhcx-remarks"
                        rows={2}
                        placeholder="Remarks"
                        value={erroneousRemarks}
                        onChange={(e) => setErroneousRemarks(e.target.value)}
                      />
                      <Upload
                        beforeUpload={(file) => {
                          setErroneousFile(file);
                          return false;
                        }}
                        maxCount={1}
                        showUploadList={false}
                      >
                        <NhcxUploadCta>{erroneousFile ? "Change document" : "Upload Document *"}</NhcxUploadCta>
                      </Upload>
                      {erroneousFile?.name ? <Text type="success">{erroneousFile.name}</Text> : <Text type="secondary">Supporting document is mandatory</Text>}
                      <Button type="primary" loading={busy} disabled={busy || !erroneousFile} onClick={raiseErroneousClaim}>
                        Raise erroneous claim
                      </Button>
                    </Space>
                  ) : (
                    <Alert
                      type={erroneous.status === "rejected" || erroneous.status === "error" ? "error" : erroneous.status === "approved" ? "success" : "info"}
                      message={[
                        erroneous.status && erroneous.status !== "not_raised" ? `Erroneous claim ${String(erroneous.status).replace(/_/g, " ")}` : null,
                        erroneous.request?.difference_amount != null ? INR(erroneous.request.difference_amount) : null,
                        erroneous.blocked_reason || erroneous.request?.reason || null,
                      ].filter(Boolean).join(" · ") || "Erroneous claim"}
                    />
                  )}
                </Card>
              ) : null}
            </Space>
          </Card>
        )}
      </Space>
    </div>
  );
}

