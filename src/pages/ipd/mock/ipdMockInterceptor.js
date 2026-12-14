/**
 * IPD local mock data mode (design testing only). See ./README.md.
 *
 * One axios request interceptor swaps in a local adapter that answers every request for the
 * two demo patients from in-memory fixtures and passes every other request to the real
 * adapter untouched. Mock patients never reach a real create/update/save endpoint.
 *
 * Active only when process.env.NODE_ENV === "development" AND opted in:
 *   ?ipdMock=1 on an /ipd URL stores localStorage "ipd-mock" = "1"; ?ipdMock=0 removes it.
 */
import axios from "axios";
import mainConfig from "../../../config";
import { getDecodedToken } from "../../../utils/localStorage";
import { MOCK_PATIENTS, MOCK_DOCTORS } from "./fixtures/common";
import { buildPatientRows } from "./fixtures/patients";
import {
  buildAssessment,
  applyAssessmentSave,
  assessmentSaveResponse,
  buildLastPrescription,
  buildLastPrescriptionDate,
} from "./fixtures/assessment";
import {
  buildProgressNotes,
  applyProgressNoteSave,
  progressNoteSaveResponse,
  filterProgressNotesByDate,
} from "./fixtures/progressNotes";
import {
  buildConsultantNotes,
  applyConsultantNoteSave,
  consultantNoteSaveResponse,
  filterConsultantNotesByDate,
} from "./fixtures/consultantNotes";
import { buildOtNotes, selectOtNotes, applyOtNoteSave, otNoteSaveResponse } from "./fixtures/otNotes";
import {
  buildCrossReferrals,
  selectCrossReferrals,
  applyCrossReferralSave,
  crossReferralSaveResponse,
  applyCrossReferralCancel,
  crossReferralCancelResponse,
} from "./fixtures/crossReferral";
import {
  buildDischargeSummary,
  buildDischargeVersions,
  buildDischargeHistoryVersion,
  buildMrdLegalHold,
  applyDischargeSave,
} from "./fixtures/dischargeSummary";
import {
  buildPathologyAvailable,
  buildPathologySelected,
  applyPathologySelection,
  seedSelection,
  buildScanResults,
  buildGenx2LabResults,
  buildZydusLabResultList,
  buildZydusRadiologyOrders,
} from "./fixtures/labResults";
import {
  buildMedicalRecords,
  applyMedicalRecordPut,
  applyMedicalRecordDelete,
} from "./fixtures/medicalRecords";
import { buildActivityLogs } from "./fixtures/activityLogs";
import { buildPrescoTemplates, formKeyForTemplateId, sampleDigitizedValues } from "./fixtures/templates";

export const IPD_MOCK_STORAGE_KEY = "ipd-mock";
export const IPD_MOCK_QUERY_PARAM = "ipdMock";

/** Any request whose url, params or body contains one of these is a mock-patient request. */
export const IPD_MOCK_TOKEN_RE = /ipdmock|DEMO-IPD-000\d|IP-DEMO-000\d/i;

const LATENCY_MS = 150;
const LOG_PREFIX = "[ipd-mock]";

/* ------------------------------------------------------------------ opt-in */

const safeStorage = () => {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch (e) {
    return null;
  }
};

/** Apply ?ipdMock=1 / ?ipdMock=0 from an /ipd URL to localStorage. */
export const syncIpdMockOptIn = (location = typeof window !== "undefined" ? window.location : null) => {
  const storage = safeStorage();
  if (!location || !storage) return;
  if (!String(location.pathname || "").startsWith("/ipd")) return;
  const flag = new URLSearchParams(location.search || "").get(IPD_MOCK_QUERY_PARAM);
  try {
    if (flag === "1") storage.setItem(IPD_MOCK_STORAGE_KEY, "1");
    else if (flag === "0") storage.removeItem(IPD_MOCK_STORAGE_KEY);
  } catch (e) {
    // storage blocked: mock stays off
  }
};

/** True only in development with the opt-in flag set. `env` is injectable for tests. */
export const isIpdMockActive = ({ env = process.env.NODE_ENV } = {}) => {
  if (env !== "development") return false;
  syncIpdMockOptIn();
  try {
    return safeStorage()?.getItem(IPD_MOCK_STORAGE_KEY) === "1";
  } catch (e) {
    return false;
  }
};

/* ------------------------------------------------------------------ store */

let store = {};
let lastContext = null; // patient key of the last patient-scoped request (for Presco uploads)
const localFiles = new Map(); // Presco page name -> object URL, for pages written in mock mode

/** Drop every in-memory edit (fixtures are rebuilt on next use). */
export const resetIpdMockStore = () => {
  store = {};
  lastContext = null;
  localFiles.clear();
};

const seed = (key) => {
  if (!store[key]) {
    store[key] = {
      assessment: buildAssessment(key),
      progress: buildProgressNotes(key),
      consultant: buildConsultantNotes(key),
      ot: buildOtNotes(key),
      crossReferral: buildCrossReferrals(key),
      discharge: buildDischargeSummary(key),
      pathology: seedSelection(key),
      records: buildMedicalRecords(key),
      logs: buildActivityLogs(key),
    };
  }
  return store[key];
};

/* ------------------------------------------------------------------ request helpers */

const parseJson = (data) => {
  if (typeof data !== "string") return data;
  try {
    return JSON.parse(data);
  } catch (e) {
    return data;
  }
};

const isFormData = (v) => typeof FormData !== "undefined" && v instanceof FormData;
const isBlob = (v) => typeof Blob !== "undefined" && v instanceof Blob;

const formDataEntries = (form) => {
  const out = [];
  if (!isFormData(form) || typeof form.forEach !== "function") return out;
  form.forEach((value, key) => out.push([key, value]));
  return out;
};

const bodyText = (data) => {
  if (data == null) return "";
  if (typeof data === "string") return data;
  if (isFormData(data)) {
    return formDataEntries(data)
      .map(([k, v]) => `${k}=${isBlob(v) ? v.name || "" : v}`)
      .join("&");
  }
  try {
    return JSON.stringify(data);
  } catch (e) {
    return "";
  }
};

const describe = (config) => {
  let full = "";
  try {
    full = axios.getUri(config);
  } catch (e) {
    full = `${config.baseURL || ""}${config.url || ""}`;
  }
  const url = new URL(full, "http://ipd-mock.local");
  const query = {};
  url.searchParams.forEach((value, key) => {
    query[key] = value;
  });
  let decoded = full;
  try {
    decoded = decodeURIComponent(full);
  } catch (e) {
    // keep raw
  }
  return {
    method: String(config.method || "get").toUpperCase(),
    path: url.pathname,
    query,
    url,
    full: decoded,
    data: config.data,
    body: parseJson(config.data),
    text: `${decoded} ${bodyText(config.data)}`,
  };
};

/** Which demo patient a request belongs to, or null. */
export const mockPatientKeyFor = (text) => {
  const value = String(text || "");
  if (!IPD_MOCK_TOKEN_RE.test(value)) return null;
  const found = Object.values(MOCK_PATIENTS).find(
    (p) =>
      value.includes(`ipdmock-${p.key}`) ||
      value.includes(p.uhid) ||
      value.includes(p.admissionNo)
  );
  return found ? found.key : "stylus";
};

const pathEnds = (path, suffix) => path === suffix || path.endsWith(suffix);

/* ------------------------------------------------------------------ responses */

const currentUserId = () => {
  try {
    const id = getDecodedToken()?.result?.user_id;
    return id == null || id === "" ? null : String(id);
  } catch (e) {
    return null;
  }
};

/**
 * The demo consultants stand in for the signed-in doctor: their ids become the signed-in
 * user's id, so author-only edit gates and the discharge summary approver gate open, and
 * the doctor's own form customization is used, exactly as for a real patient.
 */
const personalize = (data) => {
  const userId = currentUserId();
  if (!userId || data == null || typeof data !== "object") return data;
  const ids = [MOCK_DOCTORS.arjun.id, MOCK_DOCTORS.kavya.id];
  let text = JSON.stringify(data);
  ids.forEach((id) => {
    text = text.split(JSON.stringify(id)).join(JSON.stringify(userId));
  });
  return JSON.parse(text);
};

const DIGITIZE_MS = 8000;

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const respond = async (config, status, data, latency) => {
  if (latency) await delay(latency);
  const response = {
    data: personalize(data),
    status,
    statusText: status < 400 ? "OK" : "Mock Error",
    headers: { "x-ipd-mock": "1" },
    config,
    request: { responseURL: "" },
  };
  if (status >= 400) {
    const err = new axios.AxiosError(
      data?.message || `Request failed with status code ${status}`,
      status >= 500 ? "ERR_BAD_RESPONSE" : "ERR_BAD_REQUEST",
      config,
      response.request,
      response
    );
    throw err;
  }
  return response;
};

/* ------------------------------------------------------------------ routes */

const okList = (rows) => (Array.isArray(rows) ? rows : []);

/** Mock-patient routes. Each returns [status, body] or undefined (no match). */
const routeMock = (req, key) => {
  const { method, path, query, body, data } = req;
  const s = seed(key);
  const p = MOCK_PATIENTS[key];

  // In-patient lookups
  if (pathEnds(path, "/patients/patient-unique-id")) return [200, { patientUniqueId: p.patientId }];
  if (pathEnds(path, "/patients/check-patient-admitted")) return [200, { isAdmitted: true, admissionId: p.admissionId }];
  if (pathEnds(path, "/patients") && method === "GET") {
    const rows = buildPatientRows({ search: query.search }).filter((row) => row.details.id === p.patientId || !query.patientId);
    return [200, { patients: rows, pagination: { page: 1, limit: rows.length, total: rows.length, totalPages: 1 } }];
  }
  if (pathEnds(path, "/activity-logs")) return [200, s.logs];

  // Admission assessment
  if (pathEnds(path, "/assessments/prescriptions/last-prescription-date")) return [200, buildLastPrescriptionDate()];
  if (pathEnds(path, "/assessments/prescriptions/last-prescription")) return [200, buildLastPrescription()];
  if (pathEnds(path, "/assessments")) {
    if (method === "GET") return [200, s.assessment || {}];
    const prior = s.assessment && s.assessment._id ? s.assessment : null;
    s.assessment = applyAssessmentSave(prior, body, { patientKey: key });
    return [200, assessmentSaveResponse(s.assessment, { created: !prior, method })];
  }

  // Progress notes
  if (pathEnds(path, "/progress-notes")) {
    if (method === "GET") return [200, filterProgressNotesByDate(s.progress, query)];
    const { rows, saved } = applyProgressNoteSave(s.progress, { _id: query._id, body, patientKey: key });
    s.progress = rows;
    return [200, progressNoteSaveResponse(saved)];
  }

  // Consultant notes (GenX hospitals read the genx2 path, writes always use the plain one)
  if (pathEnds(path, "/consultant-notes")) {
    if (method === "GET") return [200, filterConsultantNotesByDate(s.consultant, query)];
    const { rows, saved } = applyConsultantNoteSave(s.consultant, { _id: query._id, body, patientKey: key });
    s.consultant = rows;
    return [200, consultantNoteSaveResponse(saved)];
  }

  // OT notes
  if (pathEnds(path, "/ot-notes")) {
    if (method === "GET") return [200, selectOtNotes(s.ot, query)];
    const { rows, saved, created } = applyOtNoteSave(s.ot, { _id: query._id, body, patientKey: key, method });
    s.ot = rows;
    return [200, otNoteSaveResponse(saved, { created })];
  }
  if (pathEnds(path, "/genx2/ot-requests")) return [200, { success: true, message: "OT request raised (IPD mock)" }];

  // Cross referral
  if (pathEnds(path, "/cross-referral/cancel")) {
    const { rows, saved } = applyCrossReferralCancel(s.crossReferral, query._id);
    if (!saved) return [404, { message: "Cross referral not found" }];
    s.crossReferral = rows;
    return [200, crossReferralCancelResponse(saved)];
  }
  if (pathEnds(path, "/cross-referral")) {
    if (method === "GET") return [200, selectCrossReferrals(s.crossReferral, query)];
    const { rows, saved, created } = applyCrossReferralSave(s.crossReferral, {
      _id: query._id,
      body,
      patientKey: key,
      method,
    });
    s.crossReferral = rows;
    return [200, crossReferralSaveResponse(saved, { created })];
  }

  // Discharge summary
  if (pathEnds(path, "/genx2/mrd/legal-hold")) return [200, buildMrdLegalHold(p.admissionId)];
  if (pathEnds(path, "/discharged-summary/versions")) return [200, buildDischargeVersions(key, s.discharge)];
  const history = path.match(/\/discharged-summary\/history\/([^/]+)$/);
  if (history) {
    const found = buildDischargeHistoryVersion(key, history[1], s.discharge);
    return found ? [200, found] : [404, { message: "Version not found" }];
  }
  if (pathEnds(path, "/discharged-summary") && method === "GET") return [200, s.discharge];
  if (/\/discharged-summary(\/|$)/.test(path) || pathEnds(path, "/patients/mark-discharged-approval")) {
    const result = applyDischargeSave(s.discharge, { method, body, path });
    if (result.status < 400) s.discharge = result.doc;
    return [result.status, result.response];
  }

  // Lab results
  if (pathEnds(path, "/lab-results/pathology-results/available")) {
    return [200, buildPathologyAvailable(key, { ...query, addedState: s.pathology })];
  }
  if (pathEnds(path, "/lab-results/pathology-results")) {
    if (method === "GET") return [200, buildPathologySelected(key, s.pathology)];
    const { state, response } = applyPathologySelection(s.pathology, body);
    s.pathology = state;
    return [200, response];
  }
  if (pathEnds(path, "/genx2/lab-results")) return [200, buildGenx2LabResults(key, { page: Number(query.page) || 0 })];
  if (pathEnds(path, "/emr/lab/result/list")) return [200, buildZydusLabResultList(key)];
  if (pathEnds(path, "/emr/serviceorder/radiology/orders")) return [200, buildZydusRadiologyOrders(key)];

  // Scan results and medical records (both live on /docs)
  if (pathEnds(path, "/docs")) {
    if (method === "GET") {
      if (query.category === "scan_results") return [200, buildScanResults(key, query)];
      return [200, okList(s.records)];
    }
    if (method === "DELETE") {
      const { rows, response } = applyMedicalRecordDelete(s.records, query._id);
      s.records = rows;
      return [200, response];
    }
    const fields = {};
    formDataEntries(data).forEach(([name, value]) => {
      if (isBlob(value)) {
        const url = URL.createObjectURL(value);
        if (name === "file") fields.fileUrl = url;
        if (name === "thumbnail") fields.thumbnailUrl = url;
        if (name === "file" && !fields.name && value.name) fields.name = value.name;
      } else {
        fields[name] = value;
      }
    });
    if (!isFormData(data) && body && typeof body === "object") Object.assign(fields, body);
    const { rows, record } = applyMedicalRecordPut(s.records, { _id: query._id, fields, patientKey: key });
    s.records = rows;
    return [200, record];
  }

  return undefined;
};

/** Presco Write Form calls. Returns [status, body], "pass", or undefined. */
const routePresco = (req) => {
  const { method, path, query, body, data } = req;
  if (pathEnds(path, "/presco/file-url")) {
    const name = query.fileName || "";
    if (localFiles.has(name)) return [200, { fileUrl: localFiles.get(name) }];
    if (IPD_MOCK_TOKEN_RE.test(name)) {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const png = name.replace(/\.(jpe?g|png|webp)$/i, ".png");
      return [200, { fileUrl: `${origin}${process.env.PUBLIC_URL || ""}/ipd-mock/pages/${png}` }];
    }
    return "pass";
  }
  if (pathEnds(path, "/presco/upload-files") && method === "POST") {
    if (!lastContext) return "pass";
    const names = [];
    formDataEntries(data).forEach(([, value]) => {
      if (!isBlob(value)) return;
      const name = value.name || `smartipd_ipdmock-local-${Date.now()}_page_${names.length + 1}.jpeg`;
      if (localFiles.has(name)) URL.revokeObjectURL(localFiles.get(name));
      localFiles.set(name, URL.createObjectURL(value));
      names.push(name);
    });
    return [200, { uploaded_files: names }];
  }
  if (pathEnds(path, "/presco/digitize") && method === "POST") {
    const names = Array.isArray(body?.fileNames) ? body.fileNames : [];
    const ours = names.length && names.every((n) => localFiles.has(n) || IPD_MOCK_TOKEN_RE.test(n));
    if (!ours) return "pass";
    const formKey = formKeyForTemplateId(body?.templateId);
    // Real digitizing takes several seconds; keep the review page's "Reading handwriting" panel on
    // screen long enough to design and check it (owner, 09-Dec-2026). Local mock only.
    return [200, { values: sampleDigitizedValues(formKey) }, DIGITIZE_MS];
  }
  return undefined;
};

/** IPD billing batches real and mock admissions in one GET: drop the mock ids, keep the rest. */
const stripMockAdmissionIds = (config) => {
  const [base, qs = ""] = String(config.url || "").split("?");
  const params = new URLSearchParams(qs);
  const kept = params.getAll("admissionIds").filter((id) => !IPD_MOCK_TOKEN_RE.test(id));
  params.delete("admissionIds");
  kept.forEach((id) => params.append("admissionIds", id));
  return { kept, url: `${base}?${params.toString()}` };
};

const isActiveInPatientsList = (query) =>
  query.isDischarged !== "true" &&
  query.sentForApproval !== "true" &&
  query.isIntimateDischarged !== "true" &&
  query.isDischargePlanned !== "true";

/* ------------------------------------------------------------------ adapter */

/**
 * The adapter installed on every request while mock mode is active.
 * `realAdapter(config)` sends the request to the network unchanged.
 */
export const handleIpdMockRequest = async (config, realAdapter, { latency = LATENCY_MS } = {}) => {
  const req = describe(config);
  const key = mockPatientKeyFor(req.text);

  // Patient-scoped request: remember whose workspace is open (Presco uploads carry no ids).
  if (key) lastContext = key;
  else if (req.query.patientId || req.query.admissionId) lastContext = null;

  // InPatients list: real rows plus the two demo rows (active bucket only).
  const isIpdApi = !!mainConfig.ipd_api_url && req.full.startsWith(mainConfig.ipd_api_url);
  if (!key && isIpdApi && pathEnds(req.path, "/patients") && req.method === "GET") {
    const mockRows = isActiveInPatientsList(req.query) && !req.query.patientId
      ? buildPatientRows({ search: req.query.search })
      : [];
    if (!mockRows.length) return realAdapter(config);
    let real;
    try {
      real = await realAdapter(config);
    } catch (e) {
      if (e?.response) throw e; // real auth / server errors keep their normal handling
      return respond(config, 200, { patients: mockRows, pagination: { page: 1, limit: mockRows.length, total: mockRows.length, totalPages: 1 } });
    }
    const payload = real?.data && typeof real.data === "object" ? real.data : {};
    const patients = Array.isArray(payload.patients) ? payload.patients : [];
    const ids = new Set(patients.map((row) => row?._id));
    const merged = [...mockRows.filter((row) => !ids.has(row._id)), ...patients];
    return {
      ...real,
      data: personalize({
        ...payload,
        patients: merged,
        pagination: { ...(payload.pagination || {}), total: (payload.pagination?.total || patients.length) + mockRows.length },
      }),
    };
  }

  // Billing status batch: never send mock admission ids.
  if (/\/billing\/ipd-bill\/getByAdmissionIds$/.test(req.path) && key) {
    const { kept, url } = stripMockAdmissionIds(config);
    if (!kept.length) return respond(config, 200, {}, latency);
    return realAdapter({ ...config, url });
  }

  // Presco template list: append the demo templates after the clinic's own.
  if (pathEnds(req.path, "/presco/templates") && req.method === "GET") {
    const extra = buildPrescoTemplates(req.query.formKey);
    let real = null;
    try {
      real = await realAdapter(config);
    } catch (e) {
      if (e?.response) throw e;
      return respond(config, 200, { records: extra });
    }
    const payload = real?.data && typeof real.data === "object" ? real.data : {};
    const holder = payload?.data?.records ? payload.data : payload;
    const records = Array.isArray(holder.records) ? holder.records : [];
    const merged = { ...holder, records: [...records, ...extra.filter((t) => !records.some((r) => r.id === t.id))] };
    return { ...real, data: holder === payload ? merged : { ...payload, data: merged } };
  }

  const presco = routePresco(req);
  if (presco === "pass") return realAdapter(config);
  if (presco) {
    // eslint-disable-next-line no-console
    console.info(LOG_PREFIX, req.method, req.path, "answered locally");
    return respond(config, presco[0], presco[1], presco[2] ?? latency);
  }

  if (!key) return realAdapter(config);

  const routed = routeMock(req, key);
  if (routed) return respond(config, routed[0], routed[1], latency);

  // A mock-patient request with no fixture: answer locally, never hit the server.
  // eslint-disable-next-line no-console
  console.info(LOG_PREFIX, "no fixture for", req.method, req.path, "(answered locally)");
  if (req.method === "GET") return respond(config, 200, [], latency);
  return respond(config, 200, { success: true, message: "Saved locally (IPD mock)", data: req.body ?? null }, latency);
};

const onRequest = (config) => {
  if (!isIpdMockActive()) return config;
  const original = config.adapter;
  const realAdapter = (cfg) => axios.getAdapter(original || axios.defaults.adapter)(cfg);
  // eslint-disable-next-line no-param-reassign
  config.adapter = (cfg) => handleIpdMockRequest(cfg, realAdapter);
  return config;
};

/**
 * Install the interceptor on the given axios instances (the shared api instance and the
 * global axios). Safe to call more than once. Inert unless isIpdMockActive().
 */
export const installIpdMock = (...instances) => {
  instances.filter(Boolean).forEach((instance) => {
    if (instance.__ipdMockInstalled) return;
    instance.interceptors.request.use(onRequest);
    Object.defineProperty(instance, "__ipdMockInstalled", { value: true });
  });
  if (isIpdMockActive()) {
    // eslint-disable-next-line no-console
    console.info(LOG_PREFIX, "IPD mock patients ON. Add ?ipdMock=0 to an /ipd URL to turn off.");
  }
};

export default installIpdMock;
