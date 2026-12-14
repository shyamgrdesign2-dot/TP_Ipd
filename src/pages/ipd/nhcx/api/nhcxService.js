/**
 * @file nhcxService.js
 * @description NHCX provider-initiated operations against the ABHA POR wrapper,
 *   named per the Postman contract ("Complete End-to-End Flow", folder 5). Every
 *   call threads `unique_id` (the episode key returned by Patient Admission). Each
 *   function has a real branch (wrapper POST) and a mock branch (canned, prototype
 *   -shaped data) selected by NHCX_MOCK, so the journey is demoable without a live
 *   episode + payer simulator.
 *
 * Endpoint spellings intentionally mirror the backend (claimRequest,
 * get-patient-claim-status).
 * @module Features/NHCX/api
 * @copyright 2024-2026 GENEXA CARETECH INNOVATIONS
 */
import client, {
  NHCX_TAT_ROOT,
  NHCX_TX_ROOT,
  NHCX_PARTICIPANT_ROOT,
  NHCX_MOCK,
  isNhcxMock,
  NHCX_SANDBOX_ABHA,
  NHCX_DUMMY_PAYER,
  NHCX_PROVIDER_ID,
  NHCX_PRACTITIONER_HPR_ID,
} from "./nhcxClient";

/** Sandbox simulator root (dummy payer — approve / reject / query). Live-only. */
const NHCX_SIM_ROOT = "/api/v1/simulatorSandbox/hcx";

const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const unwrap = (res) => res?.data?.data ?? res?.data;

/**
 * The shared client resolves HTTP 400 as the axios response instead of rejecting.
 * Turn that body into a throw so the API `message` can be shown.
 */
function throwIfNhcxHttpError(res) {
  const axiosError = res?.status >= 400 && res?.data && typeof res.data === "object" ? res.data : null;
  const bodyError = !axiosError && res?.statusCode >= 400 ? res : null;
  const failure = axiosError || bodyError;
  if (!failure) return res;
  const err = new Error(String(failure.message || "Request failed"));
  err.response = { status: res?.status || res?.statusCode, data: failure };
  throw err;
}

const post = async (path, body) => unwrap(throwIfNhcxHttpError(await client.post(path, body)));

/**
 * Prefer ABHA from getPatientAbhaDetails (caller-supplied). If missing, use the
 * UAT test number (NHCX_SANDBOX_ABHA = 91-5608-7671-7185). Always digits-only on the wire.
 */
function wireAbha(raw) {
  if (raw == null || String(raw).trim() === "") return NHCX_SANDBOX_ABHA;
  const digits = String(raw).replace(/\D/g, "");
  return digits || NHCX_SANDBOX_ABHA;
}

/** Patch abhanumber / abhaNumber — keep caller value when present, else test ABHA. */
function withWireAbha(payload = {}) {
  const abha = wireAbha(payload.abhanumber ?? payload.abhaNumber ?? payload.abha);
  return { ...payload, abhanumber: abha, abhaNumber: abha };
}

const NHCX_DOC_MAX_BYTES = 10 * 1024 * 1024;

/** PDF / JPG / PNG, max 10 MB — matches documents/upload. */
export function assertNhcxDocFile(file) {
  if (!file) throw new Error("Choose a file.");
  const type = String(file.type || "").toLowerCase();
  const name = String(file.name || "").toLowerCase();
  const okType =
    type === "application/pdf" ||
    type === "image/jpeg" ||
    type === "image/jpg" ||
    type === "image/png" ||
    /\.(pdf|jpe?g|png)$/.test(name);
  if (!okType) throw new Error("Only PDF, JPG or PNG files are allowed.");
  if (file.size > NHCX_DOC_MAX_BYTES) throw new Error("File must be 10 MB or smaller.");
}

/**
 * POST documents/upload (multipart). Returns the storage file name in `url`
 * plus fileName / contentType. `preview_url` is display-only — never send it back.
 */
export async function uploadNhcxDocument(fields = {}, file) {
  assertNhcxDocFile(file);
  if (isNhcxMock()) {
    await delay(200);
    return {
      url: `${Date.now()}-${String(file.name || "doc").replace(/\s+/g, "_")}`,
      fileName: file.name || "document.pdf",
      contentType: file.type || "application/pdf",
      preview_url: "",
    };
  }
  const fd = new FormData();
  ["unique_id", "stage", "package_code", "code", "questionnaire_id", "link_id", "name", "purpose"].forEach((key) => {
    const v = fields[key];
    if (v != null && String(v).trim() !== "") fd.append(key, String(v));
  });
  fd.append("file", file);
  const res = await client.post(`${NHCX_TX_ROOT}/documents/upload`, fd, {
    transformRequest: [(data, headers) => {
      if (headers && typeof headers.delete === "function") {
        headers.delete("Content-Type");
      } else if (headers) {
        delete headers["Content-Type"];
        delete headers["content-type"];
      }
      return data;
    }],
  });
  return unwrap(res);
}

function filenameFromDisposition(header, fallback) {
  const raw = String(header || "");
  const starred = /filename\*=(?:UTF-8''|utf-8'')([^;\s]+)/i.exec(raw);
  if (starred?.[1]) {
    try {
      return decodeURIComponent(starred[1].replace(/["']/g, "").trim()) || fallback;
    } catch {
      /* fall through */
    }
  }
  const plain = /filename="?([^";\n]+)"?/i.exec(raw);
  return (plain?.[1] || "").trim() || fallback;
}

async function messageFromErrorBlob(data) {
  if (!data) return "Download failed";
  if (!(data instanceof Blob) && typeof data === "object") {
    return String(data.message || data.error || "Download failed");
  }
  try {
    const text = typeof data?.text === "function" ? await data.text() : String(data);
    try {
      const parsed = JSON.parse(text);
      return String(parsed?.message || parsed?.error || text || "Download failed");
    } catch {
      return text || "Download failed";
    }
  } catch {
    return "Download failed";
  }
}

/**
 * Prefill PDF for Mangal Kamna Patra (Feedback Form). Response is a PDF blob.
 * Errors come back as JSON (possibly inside a blob when responseType is blob).
 */
export async function downloadMangalKamnaPatra(payload = {}) {
  const unique_id = String(payload.unique_id || "").trim();
  if (!unique_id) throw new Error("unique_id is required");
  const body = { unique_id };
  ["hospital_name", "doctor_name", "admission_date", "discharge_date"].forEach((key) => {
    const v = payload[key];
    if (v != null && String(v).trim() !== "") body[key] = String(v).trim();
  });
  const fallbackName = `Mangal_Kamna_Patra_${unique_id}.pdf`;
  if (isNhcxMock()) {
    await delay(200);
    const blob = new Blob(
      ["%PDF-1.1\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"],
      { type: "application/pdf" },
    );
    return { blob, filename: fallbackName };
  }
  let res;
  try {
    res = await client.post(`${NHCX_TX_ROOT}/documents/mangal-kamna-patra`, body, {
      responseType: "blob",
      validateStatus: () => true,
    });
  } catch (e) {
    if (e?.response?.data) throw new Error(await messageFromErrorBlob(e.response.data));
    throw e;
  }
  const status = res?.status || 0;
  const data = res?.data;
  if (status >= 400) throw new Error(await messageFromErrorBlob(data));
  const ctype = String(res?.headers?.["content-type"] || res?.headers?.["Content-Type"] || "");
  if (ctype.includes("application/json")) {
    throw new Error(await messageFromErrorBlob(data));
  }
  const blob = data instanceof Blob ? data : new Blob([data], { type: "application/pdf" });
  return {
    blob,
    filename: filenameFromDisposition(res?.headers?.["content-disposition"] || res?.headers?.["Content-Disposition"], fallbackName),
  };
}

/** Uploaded docs for an episode (`stage` e.g. claim). Used to re-select Feedback Form on resubmit. */
export async function listNhcxDocuments(payload = {}) {
  const body = {
    unique_id: payload.unique_id ?? payload.episodeId,
  };
  if (payload.stage != null && String(payload.stage).trim() !== "") {
    body.stage = String(payload.stage).trim();
  }
  if (payload.purpose != null && String(payload.purpose).trim() !== "") {
    body.purpose = String(payload.purpose).trim();
  }
  if (isNhcxMock()) {
    await delay(150);
    return [];
  }
  const data = await post(`${NHCX_TX_ROOT}/documents/list`, body);
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.documents)) return data.documents;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

/** Attach optional query_response only when remarks and/or documents are present. */
function attachQueryResponse(body, payload = {}) {
  const qr = payload.query_response;
  if (!qr || typeof qr !== "object" || Array.isArray(qr)) return body;
  const remarks = qr.remarks != null ? String(qr.remarks).trim() : "";
  const documents = Array.isArray(qr.documents)
    ? qr.documents.filter((d) => d && d.url && !/^https?:/i.test(String(d.url)))
    : [];
  if (!remarks && !documents.length) return body;
  body.query_response = {
    ...(remarks ? { remarks } : {}),
    ...(documents.length ? {
      documents: documents.map(({ url, fileName, contentType, name }) => ({
        url,
        fileName,
        contentType,
        ...(name ? { name } : {}),
      })),
    } : {}),
  };
  return body;
}

/** ICD rows for a selected package (`icd10_code` / `icd10_display`). `query` may be "". */
export async function searchPackageMaster({ package_code, specialty_code, query = "" } = {}) {
  const body = { query: query == null ? "" : String(query) };
  if (package_code) body.package_code = package_code;
  if (specialty_code) body.specialty_code = specialty_code;
  if (isNhcxMock()) {
    await delay(200);
    const q = body.query.toLowerCase();
    const packages = [
      { package_code, specialty_code, icd10_code: "I51.9", icd10_display: "Heart disease, unspecified" },
      { package_code, specialty_code, icd10_code: "N18.9", icd10_display: "Chronic kidney disease, unspecified" },
    ].filter((p) => !q || p.icd10_code.toLowerCase().includes(q) || p.icd10_display.toLowerCase().includes(q));
    return { count: packages.length, packages };
  }
  return post(`${NHCX_TX_ROOT}/package-master/search`, body);
}

/** Shared wire body for pre-authorization and save-draft-pre-authorization. */
export function buildPreAuthBody(payload = {}) {
  const body = {
    ...ids(payload),
    providerId: payload.providerId || NHCX_PROVIDER_ID,
    useCase: payload.useCase || "new",
    practitionerHprId: payload.practitionerHprId || NHCX_PRACTITIONER_HPR_ID,
  };
  const policyNumber = payload.policyNumber ?? payload.policy_number;
  if (policyNumber != null && String(policyNumber).trim() !== "") body.policyNumber = String(policyNumber);
  if (payload.admissionDate) body.admissionDate = payload.admissionDate;
  const los = Number(payload.expectedLengthOfStayDays ?? payload.lengthOfStay);
  if (Number.isFinite(los) && los > 0) body.expectedLengthOfStayDays = los;
  if (Array.isArray(payload.diagnosis) && payload.diagnosis.length) body.diagnosis = payload.diagnosis;
  if (Array.isArray(payload.selectedPackages) && payload.selectedPackages.length) {
    body.selectedPackages = payload.selectedPackages.map((sp) => {
      if (!sp || (sp.unspecified !== true && sp.proposed_amount == null)) return sp;
      const { stratification_allowed, stratification_details, condition, unspecified, ...rest } = sp;
      return rest;
    });
  } else if (payload.package_code || payload.packageCode) {
    body.selectedPackages = [{
      package_code: payload.package_code ?? payload.packageCode,
      category_code: payload.category_code || payload.categoryCode || "",
      stratification_allowed: payload.stratification_allowed || "N",
      ...(payload.stratification_details ? { stratification_details: payload.stratification_details } : {}),
      procedures: [{
        code: payload.package_code ?? payload.packageCode,
        display: payload.package_name || payload.packageName || payload.package_code || payload.packageCode,
        category: "Procedure",
      }],
      documents: Array.isArray(payload.documents) ? payload.documents : [],
    }];
  }
  if (Array.isArray(payload.questionnaire_answers) && payload.questionnaire_answers.length) {
    body.questionnaire_answers = payload.questionnaire_answers;
  }
  if (payload.authentication_consent && typeof payload.authentication_consent === "object") {
    body.authentication_consent = payload.authentication_consent;
  }
  if (payload.submit_type) body.submit_type = String(payload.submit_type);
  if (payload.reason != null && String(payload.reason).trim() !== "") {
    body.reason = String(payload.reason).trim();
  }
  if (payload.newborn_birth_proof && typeof payload.newborn_birth_proof === "object") {
    body.newborn_birth_proof = payload.newborn_birth_proof;
  }
  attachQueryResponse(body, payload);
  // Never ship estimatedAmount / free-form clinical prose — not on the UAT contract.
  return body;
}
/** Live get-policies may return an array or `{ policies: [] }`. */
function asPolicyList(r) {
  if (Array.isArray(r)) return r;
  if (Array.isArray(r?.policies)) return r.policies;
  if (Array.isArray(r?.policyList)) return r.policyList;
  return [];
}

const MOCK_PLAN_RATES = (ward, hdu, icu) => [
  { code: "STRAT006a", name: "Routine Ward", amount: ward, currency: "INR" },
  { code: "STRAT006b", name: "HDU", amount: hdu, currency: "INR" },
  { code: "STRAT006c", name: "ICU", amount: icu, currency: "INR" },
];
const mockPkg = (code, name, ward, extras = {}) => {
  const strat = extras.stratification_allowed ?? extras.condition?.stratification_allowed ?? "N";
  const { stratification_allowed: _sa, condition: condIn, ...rest } = extras;
  return {
    package_code: code,
    package_name: name,
    package_display: name,
    rate: ward,
    rates: strat === "Y"
      ? MOCK_PLAN_RATES(ward, Math.round(ward * 1.2), Math.round(ward * 1.5))
      : [{ name: "Standard", amount: ward, currency: "INR" }],
    stratification_allowed: strat,
    condition: { stratification_allowed: strat, ...(condIn || {}) },
    ...rest,
  };
};

/* Mock-only session memory: lets the canned adjudication/settlement amounts track
 * the estimate and sanctioned figure the user actually entered, so the demo tells a
 * coherent money story instead of unrelated hardcoded numbers. Live path ignores it. */
let _mockPreAuthRequested = null;
let _mockClaimClaimed = null;
let _mockPreAuthAction = null;
let _mockClaimAction = null;
const round100 = (n) => Math.round(n / 100) * 100;


/**
 * The wrapper keys every transaction on three ids, and they are NOT interchangeable:
 *   patient_unique_id — the platform's patient id (constant across admissions)
 *   unique_id         — the EPISODE key returned by /admission (per admission)
 *   abhanumber        — ABHA on the wire (from getPatientAbhaDetails, else test ABHA)
 * Callers hand us a loose bag; normalise here so no call site can drift.
 */
function ids(p = {}) {
  const out = {};
  const patient = p.patient_unique_id ?? p.patientId ?? p.uhid;
  const episode = p.unique_id ?? p.episodeId ?? p.uniqueId;
  const abha = wireAbha(p.abhanumber ?? p.abhaNumber ?? p.abha);
  if (patient != null && String(patient) !== "") out.patient_unique_id = String(patient);
  if (episode != null && String(episode) !== "") out.unique_id = String(episode);
  if (abha) out.abhanumber = abha;
  return out;
}

/** Episode ids plus optional policyNumber / providerId for plan & package calls. */
function planIds(p = {}) {
  const out = { ...ids(p) };
  const policyNumber = p.policyNumber ?? p.policy_number ?? p.productid;
  const providerId = p.providerId ?? p.provider_id ?? NHCX_PROVIDER_ID;
  if (policyNumber != null && String(policyNumber).trim() !== "") out.policyNumber = String(policyNumber);
  if (providerId != null && String(providerId).trim() !== "") out.providerId = String(providerId);
  return out;
}

/* UAT / sandbox default when the patient has no PM-JAY member id yet. */
const DEFAULT_PMJAY_MEMBER_ID = "SBXSTG090";

/** Coerce age to a number for the NHCX admission contract (rejects "42Y", "42 years"). */
function ageAsNumber(age) {
  if (typeof age === "number" && Number.isFinite(age)) return age;
  const m = String(age ?? "").match(/(\d+)/);
  return m ? Number(m[1]) : undefined;
}

/* 01 — Patient Admission → returns the episode key `unique_id`. */
export async function admitPatient(payload = {}) {
  const abha = wireAbha(payload.abhaNumber ?? payload.abhanumber ?? payload.abha);
  const body = {
    ...payload,
    ...(abha ? { abhaNumber: abha, abhanumber: abha } : {}),
    pmjayMemberId:
      String(payload.pmjayMemberId || payload.memberId || "").trim() ||
      DEFAULT_PMJAY_MEMBER_ID,
    age: ageAsNumber(payload.age),
  };
  if (body.age == null) delete body.age;
  if (isNhcxMock()) {
    await delay(400);
    return { unique_id: "EPI-" + (body?.patient_unique_id || "MOCK") + "-" + Date.now().toString().slice(-5) };
  }
  return post(`${NHCX_TX_ROOT}/admission`, body);
}

/** Tell NHCX which hospital admission, ward, and bed were just created. */
export async function updateNhcxAdmission({ admissionId, ward, bed, unique_id, is_discharged, dischargedAt } = {}) {
  // A discharge sync carries only the episode, the flag and the IPD discharge time.
  const body = is_discharged
    ? {
        unique_id: String(unique_id || "").trim(),
        is_discharged: 1,
        dischargedAt: String(dischargedAt || "").trim(),
      }
    : {
        admissionId: String(admissionId || "").trim(),
        ward: String(ward || "").trim(),
        bed: String(bed || "").trim(),
        unique_id: String(unique_id || "").trim(),
      };
  if (isNhcxMock()) {
    await delay(300);
    return { success: true };
  }
  return post(`${NHCX_TX_ROOT}/updateAdmission`, body);
}

/* 02 — Get Policies (identifier cascade handled by caller: ABHA → MemberId → Mobile). */
export async function getPolicies({ identifiertype, identifiervalue, unique_id, scenario }) {
  if (isNhcxMock()) {
    await delay(1200);
    const sc = scenario;
    const card = sc?.patient?.card || identifiervalue || "PMJAY-MH-0000-0000";
    return [
      {
        card, memberid: "MEM" + (sc?.id === "A" ? "4471" : "4488"),
        name: sc?.patient?.name, head: sc?.patient?.family || sc?.patient?.name,
        payerid: "1000003538@hcx", productid: "PRD-PMJAY-MH", productname: sc?.cov?.plan,
        plan: sc?.cov?.plan, status: "Active", valid: sc?.cov?.valid, processingid: "PROC-01",
      },
      {
        card: String(card).replace(/\d$/, "3"), memberid: "MEM-OLD",
        name: (sc?.patient?.name || "").split(" ")[0] + " " + (sc?.id === "A" ? "Kulkarni" : "Patil"),
        head: "—", payerid: "1000003538@hcx", productid: "PRD-PMJAY-MH-OLD", productname: "PM-JAY (Maharashtra)",
        plan: "PM-JAY (Maharashtra)", status: "Inactive", valid: "expired 31 Mar 2025", processingid: "PROC-02",
      },
    ];
  }
  const value =
    String(identifiertype || "").toLowerCase() === "abhanumber"
      ? wireAbha(identifiervalue)
      : identifiervalue;
  return asPolicyList(await post(`${NHCX_TX_ROOT}/get-policies`, { identifiertype, identifiervalue: value, unique_id }));
}

/* 03 — Select Policy. */
export async function selectPolicy(payload) {
  if (isNhcxMock()) { await delay(300); return { selected: true, ...payload }; }
  return post(`${NHCX_TX_ROOT}/select-policies`, withWireAbha(payload));
}

/**
 * Branch A — when get-policies is empty but the patient has a card.
 * Async: poll get-coverage-eligibility-result with purpose discovery.
 */
export async function discoveryCoverageEligibility(payload = {}) {
  const identifiertype = String(payload.identifiertype || "MemberId");
  const rawValue = payload.identifiervalue;
  const identifiervalue =
    String(identifiertype).toLowerCase() === "abhanumber"
      ? wireAbha(rawValue)
      : String(rawValue || "").trim();
  const body = {
    identifiertype,
    identifiervalue,
    unique_id: payload.unique_id,
    purpose: "discovery",
    payerid: String(payload.payerid || "").trim(),
    payername: String(payload.payername || "").trim(),
  };
  if (payload.policyNumber != null && String(payload.policyNumber).trim() !== "") {
    body.policyNumber = String(payload.policyNumber).trim();
  }
  if (isNhcxMock()) {
    await delay(400);
    return { initiated: true, purpose: "discovery" };
  }
  return post(`${NHCX_TX_ROOT}/discovery-coverage-eligibility`, body);
}

/* 04 — Insurance Plan Request (async wf 1). Triggers insuranceplan/on_request webhook. */
export async function requestInsurancePlan(payload) {
  if (isNhcxMock()) { await delay(500); return { requested: true }; }
  return post(`${NHCX_TX_ROOT}/insurance-plan`, withWireAbha(payload));
}

/* 06 — Get Patient Insurance Plan → package master (categories → packages). */
export async function getInsurancePlan(args = {}) {
  if (isNhcxMock()) {
    await delay(900);
    return {
      insurance_plans: [
        {
          categories: [
            { category_code: "GS", category_name: "General Surgery", packages: [
              mockPkg("GS-SU-03", "Appendicectomy — laparoscopic", 18000, { docs: ["USG abdomen", "OT notes"], stratification_allowed: "Y" }),
              mockPkg("GS-SU-14", "Cholecystectomy — laparoscopic", 25000, { docs: ["USG abdomen", "OT notes"], stratification_allowed: "N" }),
            ] },
            { category_code: "CA", category_name: "Cardiology", packages: [
              mockPkg("CA-PT-01", "PTCA with single drug-eluting stent", 80000, { docs: ["ECG", "Angio report", "Implant invoice"], stratification_allowed: "Y" }),
            ] },
            { category_code: "MC", category_name: "General Medicine", packages: [
              mockPkg("MC022A", "Medical management — dengue", 12000, { stratification_allowed: "N" }),
              mockPkg("LM100", "Daily bed charges", 1800, { stratification_allowed: "Y" }),
            ] },
          ],
        },
      ],
    };
  }
  return post(`${NHCX_TX_ROOT}/get-patient-insurance-plan`, planIds(args));
}

/* 06b — Full package catalogue (not just what this policy covers). Front-office may
 * arrive with a doctor's plan from outside the scheme, so they can search everything.
 * Mock returns the covered set plus extra specialty packages. */
export async function getAllPackages(args = {}) {
  if (isNhcxMock()) {
    await delay(700);
    return {
      insurance_plans: [
        {
          categories: [
            { category_code: "GS", category_name: "General Surgery", packages: [
              mockPkg("GS-SU-03", "Appendicectomy — laparoscopic", 18000, { docs: ["USG abdomen", "OT notes"] }),
              mockPkg("GS-SU-14", "Cholecystectomy — laparoscopic", 25000, { docs: ["USG abdomen", "OT notes"] }),
              mockPkg("GS-SU-21", "Inguinal hernia repair (mesh)", 22000, { docs: ["USG", "OT notes"] }),
              mockPkg("GS-SU-33", "Thyroidectomy — total", 45000, { docs: ["USG neck", "FNAC"] }),
            ] },
            { category_code: "CA", category_name: "Cardiology", packages: [
              mockPkg("CA-PT-01", "PTCA with single drug-eluting stent", 80000, { docs: ["ECG", "Angio report", "Implant invoice"] }),
              mockPkg("CA-CB-02", "CABG — triple vessel", 165000, { docs: ["Angio report", "Echo"] }),
            ] },
            { category_code: "OR", category_name: "Orthopedics", packages: [
              mockPkg("OR-TKR-01", "Total knee replacement (unilateral)", 130000, { docs: ["X-ray", "Implant invoice"] }),
              mockPkg("OR-SP-04", "Spinal fusion (L4–L5)", 155000, { docs: ["MRI spine", "OT notes"] }),
            ] },
            { category_code: "OB", category_name: "Obstetrics & Gynaecology", packages: [
              mockPkg("OB-LS-02", "Lower-segment caesarean section", 35000, { docs: ["USG", "OT notes"] }),
            ] },
          ],
        },
      ],
    };
  }
  return post(`${NHCX_TX_ROOT}/get-all-packages`, ids(args));
}

/* 07 — Select Package Plan (multi-package cart via selectedPackages). */
export async function selectPackage(payload = {}) {
  if (isNhcxMock()) {
    await delay(300);
    const selected = Array.isArray(payload.selectedPackages) ? payload.selectedPackages : [];
    return {
      selected: true,
      packages: selected.map((sp) => ({
        package_code: sp.package_code,
        category_code: sp.category_code || "",
        package_name: sp.package_name || sp.package_code,
        package_display: sp.package_name || sp.package_code,
        stratification_allowed: sp.stratification_allowed || "N",
        ...(sp.stratification_details ? { stratification_details: sp.stratification_details } : {}),
        condition: {
          stratification_allowed: sp.stratification_allowed || "N",
          procedure_type: "Conservative",
        },
        rates: sp.stratification_details
          ? [sp.stratification_details]
          : [{ code: sp.package_code, name: sp.package_code, amount: 0, currency: "INR" }],
      })),
    };
  }
  const body = {
    ...planIds(payload),
    ...(Array.isArray(payload.selectedPackages)
      ? { selectedPackages: payload.selectedPackages }
      : payload.package_code || payload.packageCode
        ? {
            selectedPackages: [{
              package_code: payload.package_code ?? payload.packageCode,
              category_code: payload.category_code || payload.categoryCode || "",
              stratification_allowed: payload.stratification_allowed || "N",
              ...(payload.stratification_details ? { stratification_details: payload.stratification_details } : {}),
            }],
          }
        : {}),
    ...(Array.isArray(payload.remove_packages) && payload.remove_packages.length
      ? { remove_packages: payload.remove_packages.map(String) }
      : {}),
  };
  return post(`${NHCX_TX_ROOT}/select-patient-package-plan`, withWireAbha(body));
}

/* 08 — Coverage Eligibility Check (async wf 1). purpose: validation | benefits | auth-requirements. */
export async function checkEligibility(payload) {
  if (isNhcxMock()) { await delay(300); return { requested: true }; }
  return post(`${NHCX_TX_ROOT}/coverage-eligibility`, withWireAbha(payload));
}

/* 08b — Validate Coverage Eligibility (wizard Coverage Verify). No sum insured in the response. */
export async function validateCoverageEligibility(payload) {
  if (isNhcxMock()) { await delay(300); return { requested: true, purpose: payload?.purpose || "validation" }; }
  return post(`${NHCX_TX_ROOT}/validate-coverage-eligibility`, withWireAbha(payload));
}

/* 10 — Get Coverage Eligibility Result → sum insured / utilised / balance
 *  (or auth-requirements questionnaires when purpose is auth-requirements). */
export async function getEligibilityResult(args = {}) {
  if (isNhcxMock()) {
    await delay(1400);
    const purpose = args?.purpose || "validation";
    if (purpose === "discovery") {
      return {
        outcome: "complete",
        purpose: "discovery",
        disposition: "Policy is currently in-force",
        policies: [
          {
            policy_number: "PMJAY/HP/S/G",
            policy_active: true,
            coverage_status: "active",
            start_date: "2023-04-02T00:00:00+05:30",
            end_date: "2029-04-01T00:00:00+05:30",
            inactive_reason: null,
          },
        ],
      };
    }
    if (purpose === "auth-requirements") {
      return {
        status: "active",
        purpose: "auth-requirements",
        sum_insured: "2070",
        utilised_amount: "0",
        balance_amount: "2070",
        plan_name: "",
        eligibility_details: [
          {
            outcome: "complete",
            disposition: "Policy is currently in-force",
            inforce: true,
            package_code: "MG036A",
            authorization_required: true,
            mandatory_documents: [
              { code: "MAND0339", name: "Clinical notes with planned line of treatment" },
              { code: "MAND0059", name: "ECG" },
              { code: "MAND0419", name: "Sr Electrolytes" },
            ],
            questionnaires: [
              {
                id: "100003",
                name: "Approver Checklist",
                url: "https://payer.gov.in/policy/questionnaire/100003",
                items: [
                  {
                    link_id: "100004",
                    question: "Documents",
                    type: "choice",
                    required: true,
                    options: ["YES", "NO"],
                  },
                ],
              },
              {
                id: "100024",
                name: "Authentication Consent",
                url: "https://payer.gov.in/policy/questionnaire/100024",
                items: [
                  {
                    link_id: "100093",
                    question: "Medical Superintendent Declaration Form (During Admission)",
                    type: "attachment",
                    required: true,
                    options: [],
                  },
                  {
                    link_id: "100095",
                    question: "Remarks",
                    type: "string",
                    required: true,
                    options: [],
                  },
                ],
              },
            ],
          },
        ],
      };
    }
    const cov = args?.scenario?.cov || { limit: 1327500, balance: 1155000, valid: "" };
    return {
      status: "active",
      purpose: "validation",
      sum_insured: cov.limit,
      balance_amount: cov.balance,
      utilised_amount: cov.limit - cov.balance,
      valid: cov.valid,
      auth_required: true,
      plan: cov.plan,
      plan_name: cov.plan || "",
      eligibility_details: [
        {
          outcome: "complete",
          disposition: "Policy is currently in-force",
          inforce: true,
          authorization_required: true,
          mandatory_documents: [],
          questionnaires: [],
        },
      ],
    };
  }
  const body = { ...ids(args) };
  if (args?.purpose) body.purpose = args.purpose;
  return post(`${NHCX_TX_ROOT}/get-coverage-eligibility-result`, body);
}

/* 11 — Submit Pre-Authorization (full UAT body: packages, diagnosis, docs, Q&A, consent). */
export async function submitPreAuth(payload = {}) {
  if (isNhcxMock()) {
    const pkgAmt = Array.isArray(payload?.selectedPackages)
      ? payload.selectedPackages.reduce(
        (sum, p) => sum + (Number(p?.stratification_details?.amount) || Number(p?.amount) || 0),
        0,
      )
      : 0;
    _mockPreAuthRequested = Number(payload?.estimatedAmount) || pkgAmt || null;
    _mockPreAuthAction = null;
    await delay(400);
    return { queued: true, correlationId: "COR-" + Date.now().toString().slice(-8) };
  }
  return post(`${NHCX_TX_ROOT}/pre-authorization`, buildPreAuthBody(payload));
}

/* 11b — Save Draft Pre-Authorization (same body as submit; does not queue for payer). */
export async function saveDraftPreAuth(payload = {}) {
  if (isNhcxMock()) {
    await delay(300);
    return { saved: true, draft: true };
  }
  return post(`${NHCX_TX_ROOT}/save-draft-pre-authorization`, buildPreAuthBody(payload));
}

/* 14 — Get Pre-Auth Status → approvedAmount, authReference. */
export async function getPreAuthStatus(args = {}) {
  // Mock returns a terminal adjudication (partial) so the outcome UI is exercisable
  // locally; live hits the wrapper and the panel normalises whatever comes back.
  if (isNhcxMock()) {
    await delay(500);
    const requested = _mockPreAuthRequested || 80000;
    if (_mockPreAuthAction === "Cancel") {
      return { status: "cancelled", requested, approved: 0, approvedAmount: 0, authReference: "AUTH-MOCK", reason: "Cancelled by the hospital.", cancellation: { status: "cancelled" } };
    }
    if (_mockPreAuthAction === "Reject") {
      return { status: "Rejected", requested, approved: 0, approvedAmount: 0, authReference: null, reason: "Declined by dummy payer (sandbox).", history: [{ action: "Reject" }] };
    }
    if (_mockPreAuthAction === "Query") {
      return { status: "Pended for information", requested, approved: 0, approvedAmount: 0, authReference: null, reason: "Dummy payer raised a query (sandbox).", history: [{ action: "Query" }] };
    }
    const approved = round100(requested * (_mockPreAuthAction === "Approve" ? 1 : 0.85));
    return {
      status: _mockPreAuthAction === "Approve" ? "Approved" : "Partially Approved",
      requested,
      approved,
      approvedAmount: approved,
      authReference: "AUTH-MOCK",
      reason: _mockPreAuthAction === "Approve" ? "Approved by dummy payer (sandbox)." : "Approved at capped scheme rate; balance is patient liability.",
      history: _mockPreAuthAction ? [{ action: _mockPreAuthAction }] : [],
    };
  }
  return post(`${NHCX_TX_ROOT}/get-patient-preauth-status`, ids(args));
}

/** Cancel an open pre-auth. intimationNumber is the payer auth reference. */
export function buildCancelPreAuthBody(payload = {}) {
  const body = {
    unique_id: payload.unique_id,
    intimationNumber: String(payload.intimationNumber || "").trim(),
  };
  if (payload.reasonCode) body.reasonCode = String(payload.reasonCode);
  if (payload.reasonDisplay) body.reasonDisplay = String(payload.reasonDisplay);
  const remarks = String(payload.remarks || "").trim().slice(0, 250);
  if (remarks) body.remarks = remarks;
  return body;
}

export async function cancelPreAuth(payload = {}) {
  const body = buildCancelPreAuthBody(payload);
  if (isNhcxMock()) {
    _mockPreAuthAction = "Cancel";
    await delay(300);
    return { correlation_id: "COR-CANCEL" };
  }
  return post(`${NHCX_TX_ROOT}/cancel-preauthorization`, body);
}

/** Soft-delete an NHCX patient case (POST /delete-patient). */
export async function deletePatient({ unique_id } = {}) {
  const id = String(unique_id || "").trim();
  if (!id) throw new Error("unique_id is required");
  if (isNhcxMock()) {
    await delay(300);
    return { success: true, message: "Patient deleted successfully", data: { unique_id: id, is_delete: 1 } };
  }
  return post(`${NHCX_TX_ROOT}/delete-patient`, { unique_id: id });
}

/** Newborn: is this patient a linked child (tbl_patient_relation), its parents, and the last case's beneficiary. */
export async function getNewbornParents(patientUniqueId) {
  const id = String(patientUniqueId || "").trim();
  if (!id) throw new Error("patient_unique_id is required");
  if (isNhcxMock()) {
    await delay(200);
    return { is_newborn: false, child: null, parents: [], last_beneficiary: null };
  }
  return post(`${NHCX_TX_ROOT}/newborn-parents`, { patient_unique_id: id });
}

const CLAIM_PASSTHROUGH = [
  "dischargeDispositionCode",
  "dischargeStage",
  "dischargeDispositionDisplay",
  "dischargeDispositionNote",
  "participant_code",
  "surgeryDate",
  "invoice",
  "documents",
  "questionnaire_answers",
  "discharge_consent",
  "dischargeSummary",
  "admissionDate",
  "packages",
  "newborn_birth_proof",
  "authentication_consent",
  "late_justification",
  "late_justification_doc",
  "lm100",
];

/** Shared body for claim-submission and save-draft-claim. */
export function buildClaimBody(payload = {}) {
  const body = {
    ...ids(payload),
    providerId: payload.providerId || NHCX_PROVIDER_ID,
    useCase: payload.useCase || "claim",
    finalBillAmount: Number(payload.finalBillAmount ?? payload.billedAmount) || 0,
  };
  const pkg = payload.package_code ?? payload.packageCode;
  if (pkg) body.package_code = pkg;
  const policyNumber = payload.policyNumber ?? payload.policy_number;
  if (policyNumber != null && String(policyNumber).trim() !== "") body.policyNumber = String(policyNumber);
  const los = Number(payload.actualLengthOfStayDays ?? payload.lengthOfStay);
  if (Number.isFinite(los) && los > 0) body.actualLengthOfStayDays = los;
  const dischargeDate =
    payload.dischargeDate ||
    (NHCX_DUMMY_PAYER ? new Date().toISOString().slice(0, 10) : undefined);
  if (dischargeDate) body.dischargeDate = dischargeDate;
  CLAIM_PASSTHROUGH.forEach((key) => {
    const v = payload[key];
    if (v == null || v === "") return;
    body[key] = v;
  });
  attachQueryResponse(body, payload);
  return body;
}

/* 14b — Discharge documents and questionnaires for the chosen discharge type. */
export async function getClaimRequirements(payload = {}) {
  const body = {
    unique_id: payload.unique_id ?? payload.episodeId,
    discharge_type: payload.discharge_type ?? payload.dischargeType,
  };
  if (isNhcxMock()) {
    await delay(300);
    return {
      discharge_type: body.discharge_type,
      discharge_type_label: body.discharge_type,
      unspecified: true,
      documents: [],
      questionnaires: [],
      discharge_consent: null,
      rules: {},
    };
  }
  return post(`${NHCX_TX_ROOT}/get-claim-requirements`, body);
}

/* TC-31 — TAT timers + claim_submission gate for one episode (BE owns date math). */
export async function getTatStatus({ unique_id } = {}) {
  const body = { unique_id };
  if (isNhcxMock()) {
    await delay(150);
    return { unique_id, timers: [], claim_submission: null };
  }
  return post(`${NHCX_TAT_ROOT}/status`, body);
}

/* Hospital-wide TAT + payer-decision notifications (same inbox). */
export async function getNotificationUnreadCount() {
  if (isNhcxMock()) {
    await delay(100);
    return { count: 0 };
  }
  const data = await post(`${NHCX_TAT_ROOT}/notifications/unread-count`, {});
  const count = Number(data?.count ?? data?.unread_count ?? 0) || 0;
  return { count };
}

export async function listNotifications({ unread_only, page, page_size } = {}) {
  const body = {};
  if (typeof unread_only === "boolean") body.unread_only = unread_only;
  if (page != null) body.page = Number(page) || 1;
  if (page_size != null) body.page_size = Number(page_size) || 20;
  if (isNhcxMock()) {
    await delay(150);
    return { items: [], total: 0, page: body.page || 1, page_size: body.page_size || 20 };
  }
  const data = await post(`${NHCX_TAT_ROOT}/notifications`, body);
  const items = Array.isArray(data?.items) ? data.items : (Array.isArray(data) ? data : []);
  return {
    items,
    total: Number(data?.total ?? items.length) || 0,
    page: Number(data?.page ?? body.page) || 1,
    page_size: Number(data?.page_size ?? body.page_size) || items.length || 20,
  };
}

export async function markNotificationRead({ id } = {}) {
  if (!id) return { ok: false };
  if (isNhcxMock()) {
    await delay(100);
    return { ok: true, id };
  }
  return post(`${NHCX_TAT_ROOT}/notifications/mark-read`, { id });
}

export async function markAllNotificationsRead() {
  if (isNhcxMock()) {
    await delay(100);
    return { ok: true, all: true };
  }
  return post(`${NHCX_TAT_ROOT}/notifications/mark-read`, { all: true });
}

/* 15 — Claim Submission (async) → correlation_id. */
export async function submitClaim(payload = {}) {
  if (isNhcxMock()) { _mockClaimClaimed = Number(payload?.sanctioned) || Number(payload?.finalBillAmount) || Number(payload?.billedAmount) || null; _mockClaimAction = null; await delay(400); return { correlation_id: "COR-" + Date.now().toString().slice(-8) }; }
  return post(`${NHCX_TX_ROOT}/claim-submission`, buildClaimBody(payload));
}

/* 14 — Discharge stage (PMJAY): same body as the claim, sent before it.
 * The payer answers 261 / 262 / 263 (read back as `discharge` on the claim status). */
export async function submitDischarge(payload = {}) {
  if (isNhcxMock()) { await delay(400); return { correlation_id: "COR-" + Date.now().toString().slice(-8), workflow_id: "14" }; }
  return post(`${NHCX_TX_ROOT}/discharge-submission`, buildClaimBody(payload));
}

/* 15b — Save Draft Claim (same body as submit; does not queue for payer). */
export async function saveDraftClaim(payload = {}) {
  if (isNhcxMock()) {
    await delay(300);
    return { saved: true, draft: true };
  }
  return post(`${NHCX_TX_ROOT}/save-draft-claim`, buildClaimBody(payload));
}

/* Payer query lines for pre-auth and claim. Same array is also on patientDetails. */
export async function getPatientCommunications(args = {}) {
  if (isNhcxMock()) {
    await delay(150);
    const communications = [];
    if (_mockPreAuthAction === "Query") {
      communications.push({
        flow_type: "preauth",
        pending: true,
        status: "pending",
        query: ["Supporting clinical notes are required"],
        reason: ["Dummy payer raised a query (sandbox)."],
        payer_code: "1000003538@hcx",
        raised_at: new Date().toISOString(),
      });
    }
    if (_mockClaimAction === "Query") {
      communications.push({
        flow_type: "claim",
        pending: true,
        status: "pending",
        query: ["Discharge summary is missing"],
        reason: ["Dummy payer needs more documents."],
        payer_code: "1000003538@hcx",
        raised_at: new Date().toISOString(),
      });
    }
    return { has_pending_query: communications.some((row) => row.pending), communications };
  }
  return post(`${NHCX_TX_ROOT}/get-patient-communications`, ids(args));
}

/* 18 — Get Claim Status → claimReference (+ providerId for paymentNotice). */
export async function getClaimStatus(args = {}) {
  if (isNhcxMock()) {
    await delay(500);
    const claimed = _mockClaimClaimed || 35200;
    const claimNumber = "CLM-MOCK-" + String(claimed);
    const providerId = NHCX_PROVIDER_ID || "SBX_000497";
    if (_mockClaimAction === "Reject") {
      return { status: "Rejected", claimed, settled: 0, claimNumber, providerId, reason: "Rejected by dummy payer (sandbox)." };
    }
    if (_mockClaimAction === "Query") {
      return { status: "Query", claimed, settled: null, claimNumber, providerId, reason: "Dummy payer needs more documents." };
    }
    if (_mockClaimAction === "Partial") {
      const settled = Math.round(claimed * 0.85);
      return { status: "Partially Settled", claimed, settled, claimNumber, providerId, reason: "Settled at capped scheme rate." };
    }
    // Approve (or not yet simulated — still in process until sandbox decides)
    if (!_mockClaimAction) {
      return { status: "In Process", claimed, settled: null, claimNumber: null, providerId };
    }
    return { status: "Settled", claimed, settled: claimed, claimNumber, providerId };
  }
  return post(`${NHCX_TX_ROOT}/get-patient-claim-status`, ids(args));
}

/* 20 — Payment status for a settled claim. Enables Acknowledge payment. */
export async function getPatientPaymentStatus(args = {}) {
  if (isNhcxMock()) {
    await delay(400);
    return {
      status: "paid",
      claimNumber: "PA-MOCK-" + Date.now(),
      amount: _mockClaimClaimed || 4140,
      currency: "INR",
    };
  }
  return post(`${NHCX_TX_ROOT}/get-patient-payment-status`, ids(args));
}

/** Body for claim-arbitration. reasonCode stays off the wire; the backend sends partialpayment. */
export function buildClaimArbitrationBody(payload = {}) {
  const body = {
    unique_id: payload.unique_id,
    differenceAmount: Number(payload.differenceAmount),
  };
  const remarks = String(payload.remarks || "").trim();
  if (remarks) body.remarks = remarks;
  if (Array.isArray(payload.documents) && payload.documents.length) body.documents = payload.documents;
  return body;
}

/* 22 — Erroneous claim for a partially paid, acknowledged claim. */
export async function raiseClaimArbitration(payload = {}) {
  if (isNhcxMock()) {
    await delay(300);
    return {
      status: "pending",
      workflowId: "wf36",
      differenceAmount: Number(payload.differenceAmount),
      correlation_id: "COR-ERR",
    };
  }
  return post(`${NHCX_TX_ROOT}/claim-arbitration`, buildClaimArbitrationBody(payload));
}

/* 21 — Payment Acknowledgment. Raw envelope so success: false stays visible. */
export async function acknowledgePayment(payload) {
  if (isNhcxMock()) {
    await delay(300);
    return { success: true, data: { acknowledged: true } };
  }
  return postEnvelope(`${NHCX_TX_ROOT}/payment-acknowledgment`, withWireAbha(payload));
}

/* ── PMJAY face presence (ABDM biometric) ──────────────────────────────────────
 * Bodies are only unique_id + process ("Preauth" | "Discharge"), plus txnId and
 * aadhaar where the call requires them. These helpers return the raw
 * { success, message, data } envelope. The shared unwrap drops `success` and
 * would hide a failed 200. */
const NHCX_ABHA_BIO = "/api/v1/abdm/nhcx/abdmproxy/abha/biometric";
let _faceAuthPolls = {}; // txnId → poll count (mock PENDING → VERIFIED → COMPLETE)
let _faceAuthSessions = {}; // unique_id → { Preauth, Discharge }

const postEnvelope = async (path, body) => {
  const res = await client.post(path, body);
  const payload = res?.data;
  if (payload && typeof payload === "object" && !Array.isArray(payload)) return payload;
  return { success: true, data: payload };
};

/** HTTP error body from the NHCX client (`code` + `message`). */
export function readNhcxError(err) {
  const data = err?.response?.data;
  const nested = data?.data && typeof data.data === "object" && !Array.isArray(data.data) ? data.data : null;
  return {
    code: String(data?.code || nested?.code || ""),
    message: String(data?.message || nested?.message || err?.message || ""),
  };
}

function emptyFaceStage() {
  return { pending: null, verified: null };
}

function faceSession(uniqueId) {
  if (!_faceAuthSessions[uniqueId]) {
    _faceAuthSessions[uniqueId] = { Preauth: emptyFaceStage(), Discharge: emptyFaceStage() };
  }
  return _faceAuthSessions[uniqueId];
}

const MOCK_ABHA_PROFILE = {
  name: "Palivela Siva Ganesh",
  ABHANumber: "91-6376-8865-3202",
  preferredAddress: "91637688653202@sbx",
};

/* FA-1 — Face Auth Init → txnId + qrUrl. Draw the QR from qrUrl; do not build one. */
export async function faceAuthInit({ unique_id, process } = {}) {
  if (isNhcxMock()) {
    await delay(200);
    const txnId = "fa-" + Date.now().toString(36) + "-" + Math.floor(Date.now() % 100000).toString(36);
    _faceAuthPolls[txnId] = 0;
    return {
      success: true,
      message: "Transaction Id generated Successfully",
      data: { txnId, qrUrl: `https://phrsbx.abdm.gov.in/face-auth?txnId=${txnId}` },
    };
  }
  return postEnvelope(`${NHCX_ABHA_BIO}/faceauth/init`, { unique_id, process });
}

/* FA-2 — Capture PID. PENDING and VERIFIED keep polling; COMPLETE enables verify. */
export async function faceAuthCapturePid({ unique_id, process, txnId } = {}) {
  if (isNhcxMock()) {
    await delay(80);
    const n = (_faceAuthPolls[txnId] = (_faceAuthPolls[txnId] || 0) + 1);
    const status = n === 1 ? "PENDING" : n === 2 ? "VERIFIED" : "COMPLETE";
    return { success: true, message: status, data: { txnId, status } };
  }
  return postEnvelope(`${NHCX_ABHA_BIO}/capture/pid`, { unique_id, process, txnId });
}

/* FA-3 — Verify after COMPLETE. Success is success && data.tokenValid. */
export async function faceAuthVerify({ unique_id, process, txnId, aadhaar } = {}) {
  if (isNhcxMock()) {
    await delay(80);
    const verifiedAt = new Date().toISOString();
    const stage = process === "Discharge" ? "Discharge" : "Preauth";
    const row = faceSession(unique_id || "mock");
    row[stage] = {
      pending: null,
      verified: {
        method: "FACE_AUTH",
        txnId: txnId || "fa-verified",
        verifiedAt,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        refreshValid: true,
        expiresIn: 1800,
      },
    };
    return {
      success: true,
      message: "This account already exist",
      data: {
        process: stage,
        method: "FACE_AUTH",
        txnId: txnId || "fa-verified",
        verifiedAt,
        tokenValid: true,
        abhaMatchesCase: true,
        expiresIn: 1800,
        ABHAProfile: MOCK_ABHA_PROFILE,
      },
    };
  }
  return postEnvelope(`${NHCX_ABHA_BIO}/v2/auth/verify`, { unique_id, process, txnId, aadhaar });
}

/* FP-1 — Fingerprint init. One txnId, used once on verify. */
export async function fingerprintAuthInit({ unique_id, process } = {}) {
  if (isNhcxMock()) {
    await delay(200);
    return {
      success: true,
      message: "FingerPrint authentication request successfully sent.",
      data: { txnId: "fp-" + Date.now().toString(36), authMode: "FINGERPRINT" },
    };
  }
  return postEnvelope(`${NHCX_ABHA_BIO}/auth/init`, { unique_id, process, authMode: "FINGERPRINT" });
}

/* FP-2 — Verify the RD-service PID. Do not log or return fingerPrintAuthPid. */
export async function fingerprintAuthVerify({ unique_id, process, txnId, fingerPrintAuthPid } = {}) {
  if (isNhcxMock()) {
    await delay(80);
    const stage = process === "Discharge" ? "Discharge" : "Preauth";
    return {
      success: true,
      message: "BIO verified successfully",
      data: {
        process: stage,
        method: "FINGERPRINT",
        txnId: txnId || "fp-verified",
        verifiedAt: new Date().toISOString(),
        tokenValid: true,
        expiresIn: 1800,
      },
    };
  }
  return postEnvelope(`${NHCX_ABHA_BIO}/auth/verify`, {
    unique_id,
    process,
    txnId,
    authMode: "FINGERPRINT",
    fingerPrintAuthPid,
  });
}

/* IR-1 — Iris init. Same route as fingerprint, authMode IRIS. One txnId, used once. */
export async function irisAuthInit({ unique_id, process } = {}) {
  if (isNhcxMock()) {
    await delay(200);
    return {
      success: true,
      message: "IRIS authentication request successfully sent.",
      data: { txnId: "ir-" + Date.now().toString(36), authMode: "IRIS" },
    };
  }
  return postEnvelope(`${NHCX_ABHA_BIO}/auth/init`, { unique_id, process, authMode: "IRIS" });
}

/* IR-2 — Verify the RD-service PID. Do not log or return irisAuthPid. */
export async function irisAuthVerify({ unique_id, process, txnId, irisAuthPid } = {}) {
  if (isNhcxMock()) {
    await delay(80);
    const stage = process === "Discharge" ? "Discharge" : "Preauth";
    return {
      success: true,
      message: "IRIS verified successfully",
      data: {
        process: stage,
        method: "IRIS",
        txnId: txnId || "ir-verified",
        verifiedAt: new Date().toISOString(),
        tokenValid: true,
        expiresIn: 1800,
      },
    };
  }
  return postEnvelope(`${NHCX_ABHA_BIO}/auth/verify`, {
    unique_id,
    process,
    txnId,
    authMode: "IRIS",
    irisAuthPid,
  });
}

/* FA-4 — Stage status. Preauth and Discharge are independent. */
export async function faceAuthStatus({ unique_id } = {}) {
  if (isNhcxMock()) {
    await delay(40);
    const row = _faceAuthSessions[unique_id] || { Preauth: emptyFaceStage(), Discharge: emptyFaceStage() };
    return { success: true, data: row };
  }
  return postEnvelope(`${NHCX_ABHA_BIO}/status`, { unique_id });
}

const _cyclicSessions = {};

function cyclicStoreKey(unique_id, package_code) {
  return `${unique_id}::${package_code}`;
}

function cyclicListView(unique_id, package_code) {
  const sessions = _cyclicSessions[cyclicStoreKey(unique_id, package_code)] || [];
  return {
    unique_id,
    package_code,
    max_cycles_allowed: 6,
    total_cycles: sessions.length,
    sessions,
  };
}

/* CY-1 — List saved visits for one cyclic package. */
export async function listCyclicSessions({ unique_id, package_code } = {}) {
  if (isNhcxMock()) {
    await delay(40);
    return cyclicListView(unique_id, package_code);
  }
  return post(`${NHCX_TX_ROOT}/cyclic/session/list`, { unique_id, package_code });
}

/* CY-2 — Add a visit, or update end_time / report on a saved day. */
export async function saveCyclicSession(payload = {}) {
  const body = {
    unique_id: payload.unique_id,
    package_code: payload.package_code,
  };
  if (payload.start_time) body.start_time = payload.start_time;
  if (payload.end_time) body.end_time = payload.end_time;
  if (payload.session_date) body.session_date = payload.session_date;
  if (payload.bio_auth && typeof payload.bio_auth === "object") body.bio_auth = payload.bio_auth;
  if (payload.report?.url) {
    body.report = {
      url: payload.report.url,
      fileName: payload.report.fileName,
      contentType: payload.report.contentType,
    };
  }
  if (isNhcxMock()) {
    await delay(40);
    const key = cyclicStoreKey(body.unique_id, body.package_code);
    const date = String(body.session_date || body.start_time || "").slice(0, 10);
    const current = _cyclicSessions[key] || [];
    const prior = current.find((row) => row.session_date === date) || {};
    const next = current.filter((row) => row.session_date !== date);
    const startTime = body.start_time || prior.start_time || "";
    const endTime = body.end_time != null ? body.end_time : prior.end_time;
    const report = body.report || prior.report || null;
    const bioAuth = body.bio_auth || prior.bio_auth || null;
    const pending = [];
    if (!endTime) pending.push("end_time");
    if (!report) pending.push("report");
    const status = !endTime ? "in_progress" : (report ? "completed" : "ended");
    next.push({
      cycle_number: next.length + 1,
      package_code: body.package_code,
      session_date: date,
      start_time: startTime,
      end_time: endTime || null,
      status,
      pending,
      ...(bioAuth ? { bio_auth: bioAuth } : {}),
      ...(report ? { report } : { report: null }),
    });
    next.sort((a, b) => String(a.session_date).localeCompare(String(b.session_date)));
    next.forEach((row, index) => { row.cycle_number = index + 1; });
    _cyclicSessions[key] = next;
    return cyclicListView(body.unique_id, body.package_code);
  }
  return post(`${NHCX_TX_ROOT}/cyclic/session/save`, body);
}

/* CY-3 — Remove the visit of one calendar day. */
export async function deleteCyclicSession({ unique_id, package_code, session_date } = {}) {
  if (isNhcxMock()) {
    await delay(40);
    const key = cyclicStoreKey(unique_id, package_code);
    _cyclicSessions[key] = (_cyclicSessions[key] || []).filter((row) => row.session_date !== session_date);
    return cyclicListView(unique_id, package_code);
  }
  return post(`${NHCX_TX_ROOT}/cyclic/session/delete`, { unique_id, package_code, session_date });
}

/* ABHA Number Update (testing utility) — map the real ABHA (from biometric auth) to
 * the dummy ABHA used in the claim, so cyclic-procedure claims find the records. */
export async function updateAbhaNumber({ realAbha, dummyAbha } = {}) {
  if (isNhcxMock()) {
    await delay(400);
    return { success: true, message: `Mapped real ABHA ${realAbha} → dummy ${dummyAbha}`, realAbha, dummyAbha };
  }
  return post(`/api/v1/abdm/nhcx/participantNhcx/update/abhanumber`, { realAbha, dummyAbha });
}

/* 23 — Hospital dashboard (GET). */
export async function getDashboard() {
  if (isNhcxMock()) {
    await delay(300);
    return [
      {
        unique_id: "EPI-MOCK-DASH-1",
        patient_unique_id: "741129715544",
        patientName: "Ramesh Kumar",
        abhaNumber: NHCX_SANDBOX_ABHA,
        pmjayMemberId: "SBXSTG090",
        mobile: "9876543210",
        age: 45,
        gender: "male",
        current_stage: "pre_authorization",
        overall_status: "in_progress",
        admitted_at: "2026-09-09T09:40:50.486Z",
        is_delete: 0,
        can_delete: false,
      },
    ];
  }
  return unwrap(await client.get(`${NHCX_TX_ROOT}/dashboard`));
}

/* 22 — Patient claim progress details (full episode timeline for one unique_id). */
export async function getPatientProgress(args = {}) {
  if (isNhcxMock()) {
    await delay(300);
    const unique_id = args.unique_id ?? args.episodeId ?? args.uhid;
    return {
      unique_id,
      patient_unique_id: args.patient_unique_id || "741129715544",
      patientName: "Ramesh Kumar",
      abhaNumber: NHCX_SANDBOX_ABHA,
      pmjayMemberId: "SBXSTG090",
      mobile: "9876543210",
      age: 45,
      gender: "male",
      ward: "",
      bed: "",
      provisionalDiagnosis: "Acute appendicitis",
      admitted_at: "2026-09-09T09:40:50.486Z",
      payer: {},
      selected_package: null,
      current_stage: "pre_authorization",
      overall_status: "in_progress",
      financials: {
        estimated_amount: 0,
        pre_auth_approved_amount: 500,
        claimed_amount: null,
        claim_approved_amount: null,
        received_amount: null,
        currency: "INR",
        fully_received: false,
      },
      steps: {},
      timeline: [
        { request_type: "coverage_eligibility_onsubmit", status: "recorded", at: "2026-09-09T09:42:27.084Z" },
        { request_type: "pre_auth", status: "approved", at: "2026-09-09T10:12:39.590Z" },
      ],
      // Clinical record has a signed discharge summary → the discharge beat's
      // auto-fetch path succeeds (manual upload stays available as the fallback).
      discharge: { summary: true, finalDiagnosis: "Acute appendicitis", signedAt: "2026-04-03T11:20:00Z" },
      stages: [
        { stage: "admission", status: "done" },
        { stage: "discovery", status: "done" },
        { stage: "eligibility", status: "done" },
        { stage: "preauth", status: "partial" },
        { stage: "claim", status: "settled" },
        { stage: "payment", status: "acknowledged" },
      ],
    };
  }
  return post(`${NHCX_TX_ROOT}/patientDetails`, ids(args));
}

/* Sandbox payer simulator — drive the dummy payer's decision on a correlation.
 * method: "Preauth" | "Claim"; action: "Approve" | "Reject" | "Query".
 * identifiertype: "AbhaNumber" | "MemberId" | "MobileNo". Live/sandbox only. */
export async function simulatePayerDecision({ method = "Preauth", action = "Approve", correlationId, unique_id, patient_unique_id, identifiertype = "AbhaNumber", identifiervalue }) {
  const path = method === "Claim" ? `${NHCX_SIM_ROOT}/claimRequest` : `${NHCX_SIM_ROOT}/preAuthRequest`;
  if (isNhcxMock()) {
    if (method === "Preauth") _mockPreAuthAction = action;
    if (method === "Claim") _mockClaimAction = action;
    await delay(300);
    return { simulated: true, method, action, correlationId };
  }
  const value =
    String(identifiertype || "").toLowerCase() === "abhanumber"
      ? wireAbha(identifiervalue)
      : identifiervalue;
  return post(path, { method, action, correlationId, unique_id, patient_unique_id, identifiertype, identifiervalue: value });
}

/* Sandbox payer simulator — initialise a payment notice for a settled claim. */
export async function simulatePaymentNotice({ providerId = NHCX_PROVIDER_ID || "SBX_000497", claimNumber, unique_id }) {
  if (isNhcxMock()) { await delay(300); return { paymentNotice: "initiated", claimNumber }; }
  return post(`${NHCX_SIM_ROOT}/paymentNotice`, { providerId, claimNumber, unique_id });
}

/**
 * Participant registry — payer list.
 * Do not send fromdate/todate (backend sets them). Optional search + entitytype (GOV | NON_GOV).
 */
export async function listPayers({ role = "payer", search, entitytype } = {}) {
  const body = { role: role || "payer" };
  if (entitytype != null && String(entitytype).trim() !== "") {
    body.entitytype = String(entitytype).trim();
  }
  if (search != null && String(search).trim() !== "") {
    body.search = String(search).trim();
  }
  if (isNhcxMock()) {
    await delay(300);
    return [{
      participantcode: "1000003538@hcx",
      participantname: "PM-JAY Maharashtra (Dummy Payer)",
      payerid: "1000003538@hcx",
      name: "PM-JAY Maharashtra (Dummy Payer)",
    }];
  }
  return post(`${NHCX_PARTICIPANT_ROOT}/participants-list`, body);
}

export { NHCX_MOCK, NHCX_SANDBOX_ABHA };
