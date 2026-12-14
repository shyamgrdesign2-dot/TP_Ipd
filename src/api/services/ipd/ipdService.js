import config from "../../../config";
import api from "../axiosService";
import { convertBlobToFile } from "../../../utils/utils";

const baseUrl = { customBaseUrl: config.ipd_api_url };
const symptomTemplateBaseUrl = { customBaseUrl: config.symptoms_api_url };

const ApiIpdService = {};

export const normalizeRemarksToPlainText = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value !== "object") return String(value);
  if (typeof value.text === "string") return value.text;
  if (Array.isArray(value)) {
    return value.map(normalizeRemarksToPlainText).filter(Boolean).join("\n");
  }
  if (Array.isArray(value.children)) {
    return value.children.map(normalizeRemarksToPlainText).join("");
  }
  return "";
};

/**
 * Pm-IPD `PUT /patients/mark-discharged` expects Slate-style nodes for
 * `dischargeRemarks` (array of objects). Used only by markPatientAsDischarged
 * so initiate / approval / MAHE-Zydus payloads stay unchanged.
 */
export const toMarkDischargedRemarks = (value) => {
  if (value == null || value === "") return undefined;
  if (Array.isArray(value)) {
    if (!value.length) return undefined;
    if (typeof value[0] === "object" && value[0] != null) return value;
    const text = normalizeRemarksToPlainText(value).trim();
    if (!text) return undefined;
    return [{ type: "paragraph", children: [{ text }] }];
  }
  if (typeof value === "object" && Array.isArray(value.children)) {
    return [value];
  }
  const text = String(value).trim();
  if (!text) return undefined;
  return [{ type: "paragraph", children: [{ text }] }];
};

ApiIpdService.getCustomization = function (doctorId) {
  let url = `/customization`;
  if (doctorId) {
    url += `?doctorId=${encodeURIComponent(doctorId)}`;
  }
  return api.get(url, baseUrl);
};

ApiIpdService.updateCustomization = function ({ doctorId, customization } = {}) {
  let url = `/customization`;
  if (doctorId) {
    url += `?doctorId=${encodeURIComponent(doctorId)}`;
  }
  return api.put(url, customization, baseUrl);
};

ApiIpdService.doctorDepartmentRoles = function () {
  return api.get(`/patients/doctors-departments-roles`, baseUrl);
};

ApiIpdService.fetchSingleTemplate = function ({ templateId, type }) {
  return api.get(
    `/api/v1/${type}/singleTemplateDetails/${templateId}`,
    symptomTemplateBaseUrl
  );
};

/** ---------------- NEW: Admissions + Masters ---------------- */
ApiIpdService.createAdmission = function (data) {
  return api.post(`/patients/create-admission`, data, baseUrl);
};

ApiIpdService.editAdmission = function ({ admissionId, data }) {
  return api.put(`/patients/edit-admission?admissionId=${admissionId}`, data, baseUrl);
};

ApiIpdService.getWards = function ({ includeAll = true } = {}) {
  const query = includeAll ? "?all=true" : "";
  return api.get(`/patients/wards${query}`, baseUrl);
};

ApiIpdService.getDepartments = function () {
  return api.get(`/patients/departments`, baseUrl);
};

ApiIpdService.getPatientUniqueId = function ({ mrno }) {
  return api.get(`/patients/patient-unique-id?mrno=${mrno}`, baseUrl);
};

ApiIpdService.checkPatientAdmitted = function ({ patientId }) {
  return api.get(
    `/patients/check-patient-admitted?patientId=${patientId}`,
    baseUrl
  );
};

ApiIpdService.fetchAbhaDetails = function ({ patientUniqueId }) {
  return api.get(
    `/patients/fetch-abha-details?patientUniqueId=${encodeURIComponent(patientUniqueId)}`,
    baseUrl
  );
};

ApiIpdService.getTpmlReferenceId = function ({ patientUniqueId }) {
  return api.get(
    `/patients/tpml-reference-id?patient_unique_id=${encodeURIComponent(patientUniqueId)}`,
    baseUrl
  );
};

ApiIpdService.markPatientAsDischarged = function ({
  admissionId,
  dateOfDischarge,
  dischargeType,
  dischargeSummaryType,
  dischargeReason,
  dischargePriority,
  timeOfDischarge,
  dischargeRemarks,
}) {
  const body = {
    dateOfDischarge,
    dischargeType: dischargeSummaryType || dischargeType,
    dischargeReason,
    dischargePriority,
    timeOfDischarge,
  };
  const remarks = toMarkDischargedRemarks(dischargeRemarks);
  if (remarks !== undefined) body.dischargeRemarks = remarks;
  return api.put(
    `/patients/mark-discharged?admissionId=${admissionId}`,
    body,
    baseUrl
  );
};

ApiIpdService.sendForDischargeApproval = function ({
  patientId,
  admissionId,
  dateOfDischarge,
  dischargeType,
  dischargeSummaryType,
  dischargeReason,
  dischargePriority,
  timeOfDischarge,
  remarks,
  dischargeRemarks,
}) {
  const patientQuery = patientId ? `&patientId=${encodeURIComponent(patientId)}` : "";
  return api.put(
    `/patients/mark-discharged-approval?admissionId=${admissionId}${patientQuery}`,
    {
      dateOfDischarge,
      dischargeSummaryType: dischargeSummaryType || dischargeType,
      dischargeReason,
      dischargePriority,
      timeOfDischarge,
      remarks: remarks || dischargeRemarks,
    },
    baseUrl
  );
};

ApiIpdService.getMastersConfig = function (key) {
  return api.get(`/masters/config/${key}`, baseUrl);
};

ApiIpdService.getGenxMastersLookup = function (categoryCode) {
  return api.get(
    `/genx2/masters/lookup?categoryCode=${encodeURIComponent(categoryCode)}`,
    baseUrl
  );
};

// Path-param lookup variant (e.g. SURGERY_CLASSIFICATION, SURGERY_GRADE) — responds with
// `{ lookUpEntityList: [...] }`.
ApiIpdService.getGenxLookupByType = function (lookupType) {
  return api.get(
    `/genx2/masters/lookup/${encodeURIComponent(lookupType)}`,
    baseUrl
  );
};

// Raises an OT request on the GenX side after the OT note is saved (Zydus/MAHE only).
ApiIpdService.createGenxOtRequest = function (data) {
  return api.post(`/genx2/ot-requests`, data, baseUrl);
};

ApiIpdService.updateMastersConfig = function ({ key, data }) {
  return api.put(`/masters/config/${key}`, data, baseUrl);
};

ApiIpdService.markIntimationDischarge = function ({
  admissionId,
  dateOfIntimationDischarge,
  timeOfIntimationDischarge,
  revert = false,
}) {
  return api.put(
    `/patients/mark-intimation?admissionId=${encodeURIComponent(admissionId)}`,
    { dateOfIntimationDischarge, timeOfIntimationDischarge, revert },
    baseUrl
  );
};

/**
 * MAHE v2 (contract v0.6 §0/§3) — the doctor's single "fit for discharge" action. Records the
 * clinical decision on TP (type/reason/priority are REQUIRED and stored TP-side only), then
 * asks GenX to start nurse planning. Bucket movement is reflected by the next list refetch.
 */
ApiIpdService.initiateDischarge = function ({
  admissionId,
  dischargeType,
  dischargeReason,
  dischargePriority,
  plannedDischargeAt,
  remarks,
  postDischargeServices,
  opdFollowupPlan,
  readmissionRiskId,
}) {
  // Contract v0.5 §2.1 — matches Pm-IPD's shipped `initiateDischargeSchema` (PR #217):
  // `dischargeType` required (alias `dischargeSummaryType` also accepted), the rest optional;
  // `remarks` and planning free-text fields are sent as plain strings.
  return api.put(
    `/patients/initiate-discharge?admissionId=${encodeURIComponent(admissionId)}`,
    {
      dischargeType,
      dischargeReason,
      dischargePriority,
      plannedDischargeAt,
      remarks: normalizeRemarksToPlainText(remarks),
      postDischargeServices,
      opdFollowupPlan,
      readmissionRiskId,
    },
    baseUrl
  );
};

ApiIpdService.updateDischargeDetails = function (params = {}) {
  const { admissionId, patientId } = params;
  const payload = {};
  const dischargeType = params.dischargeType ?? params.dischargeSummaryType;
  if (dischargeType !== undefined) {
    payload.dischargeType = dischargeType;
  }
  if (Object.prototype.hasOwnProperty.call(params, "dischargeReason")) {
    payload.dischargeReason = params.dischargeReason;
  }
  if (Object.prototype.hasOwnProperty.call(params, "dischargePriority")) {
    payload.dischargePriority = params.dischargePriority;
  }
  if (Object.prototype.hasOwnProperty.call(params, "plannedDischargeAt")) {
    payload.plannedDischargeAt = params.plannedDischargeAt;
  }
  if (Object.prototype.hasOwnProperty.call(params, "remarks")) {
    payload.remarks = normalizeRemarksToPlainText(params.remarks);
  }
  if (Object.prototype.hasOwnProperty.call(params, "postDischargeServices")) {
    payload.postDischargeServices = params.postDischargeServices;
  }
  if (Object.prototype.hasOwnProperty.call(params, "opdFollowupPlan")) {
    payload.opdFollowupPlan = params.opdFollowupPlan;
  }
  if (Object.prototype.hasOwnProperty.call(params, "readmissionRiskId")) {
    payload.readmissionRiskId = params.readmissionRiskId;
  }

  return api.put(
    `/patients/discharge-details?admissionId=${encodeURIComponent(
      admissionId
    )}&patientId=${encodeURIComponent(patientId)}`,
    payload,
    baseUrl
  );
};

ApiIpdService.magicPen = function ({ patientId, admissionId, paragraph }) {
  return api.post(
    `/ai/magic-pen?patientId=${patientId}&admissionId=${admissionId}`,
    { paragraph },
    {
      ...baseUrl,
      headers: {
        "Content-Type": "application/json",
      },
    }
  );
};

ApiIpdService.voiceRx = function ({
  patientId,
  admissionId,
  schemaKey,
  audioFile,
  filename,
  mimeType,
  previousOutput,
}) {
  // Convert Blob to File if it's a Blob object
  let fileToUpload = audioFile;
  if (audioFile instanceof Blob && !(audioFile instanceof File)) {
    fileToUpload = convertBlobToFile(audioFile, filename, mimeType);
  }

  const formData = new FormData();
  formData.append("audio_file", fileToUpload);
  // Only append previousOutput if it is not null/undefined/empty object
  let shouldAppendPreviousOutput = false;
  let previousOutputToSend = previousOutput;

  if (
    previousOutput !== null &&
    previousOutput !== undefined &&
    !(typeof previousOutput === "object" && Object.keys(previousOutput).length === 0)
  ) {
    shouldAppendPreviousOutput = true;
    if (typeof previousOutput === "string") {
      try {
        previousOutputToSend = JSON.stringify(JSON.parse(previousOutput));
      } catch (e) {
        previousOutputToSend = previousOutput; // Not a JSON string, leave as-is
      }
    } else if (typeof previousOutput === "object") {
      previousOutputToSend = JSON.stringify(previousOutput);
    }
  }

  if (shouldAppendPreviousOutput) {
    formData.append("previousOutput", previousOutputToSend);
  }
  return api.post(
    `/ai/voice-rx?patientId=${patientId}&admissionId=${admissionId}&schemaKey=${schemaKey}`,
    formData,
    {
      ...baseUrl,
      timeout: 120000,
      headers: {
        "Content-Type": "multipart/form-data",
      },
    }
  );
};

ApiIpdService.transferWardBed = function ({ wardId, roomId, admissionId }) {
  return api.put(
    `/patients/transfer-ward?wardId=${wardId}&roomId=${roomId}&admissionId=${admissionId}`,
    {},
    baseUrl
  );
};

ApiIpdService.transferDepartmentDoctor = function ({ dpId, umId, admissionId }) {
  return api.put(
    `/patients/transfer-department?dpId=${dpId}&umId=${umId}&admissionId=${admissionId}`,
    {},
    baseUrl
  );
};

ApiIpdService.getTransferDepartments = function () {
  return api.get(
    `/genx2/masters/departments?fields=deptCode%2CdeptName`,
    baseUrl
  );
};

ApiIpdService.getTransferSpecialities = function ({ departmentId }) {
  return api.get(
    `/genx2/masters/speciality-departments?departmentId=${encodeURIComponent(
      departmentId
    )}`,
    baseUrl
  );
};

ApiIpdService.getTransferEmployees = function ({ speciality }) {
  return api.get(
    `/genx2/masters/employees?speciality=${encodeURIComponent(speciality)}`,
    baseUrl
  );
};

ApiIpdService.createCrossConsultation = function (data) {
  return api.post(`/genx2/cross-consultations`, data, {
    ...baseUrl,
    headers: {
      "Content-Type": "application/json",
    },
  });
};

export default ApiIpdService;
