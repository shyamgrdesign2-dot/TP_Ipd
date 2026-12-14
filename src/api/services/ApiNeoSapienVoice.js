import api from "./axiosService";
import config from "../../config";

const baseUrl = { customBaseUrl: config.snap_rx_api_url };
const NEO_VOICE_BASE = "/api/v1/digitization/neo-sapien/voice";
const jsonConfig = {
  ...baseUrl,
  headers: { "Content-Type": "application/json" },
};

function formatNeoVoiceApiError(error) {
  const data = error?.response?.data;
  if (typeof data === "string" && data.trim()) return data.trim();
  if (data?.message) return String(data.message);
  if (data?.error) return String(data.error);
  return error?.message || "Request failed";
}

export const getLatestVoiceConsultation = async (patientUniqueId) => {
  return api.post(
    "/api/v1/digitization/neo-sapien/voice/consultations/latest",
    { patient_unique_id: patientUniqueId },
    baseUrl
  );
};

export const getVoiceConsultationById = async (consultationId) => {
  return api.get(
    `/api/v1/digitization/neo-sapien/voice/?id=${encodeURIComponent(consultationId)}`,
    baseUrl
  );
};
/**
 * List Neo Sapien voice consultations for a date or date range.
 * @param {string|{ startDate?: string, endDate?: string, date?: string, page?: number, limit?: number }} [options]
 */
export const getTodayConsultations = async (options) => {
  const opts =
    typeof options === "string" ? { date: options } : options || {};

  const params = {};
  if (opts.startDate) params.startDate = opts.startDate;
  if (opts.endDate) params.endDate = opts.endDate;
  // Legacy single-day `date` only when range params are omitted
  if (opts.date && !opts.startDate && !opts.endDate) {
    params.date = opts.date;
  }
  if (opts.page != null) params.page = opts.page;
  if (opts.limit != null) params.limit = opts.limit;

  return api.get(`${NEO_VOICE_BASE}/consultations/today`, {
    ...baseUrl,
    params: Object.keys(params).length ? params : undefined,
  });
};

export async function getNeoSoapNotes(consultationId) {
  if (!consultationId) {
    throw new Error("SOAP notes require consultation id");
  }

  return api.get(`${NEO_VOICE_BASE}/soap-notes`, {
    ...baseUrl,
    params: { id: consultationId },
  });
}

export async function generateNeoSoapNotes(payload = {}, options = {}) {
  const consultationId = options.consultationId || options.consultation_id;

  return api.post(`${NEO_VOICE_BASE}/soap-notes`, payload, {
    ...jsonConfig,
    params: consultationId ? { id: consultationId } : undefined,
  });
}

export async function putNeoConsultation({
  consultationId,
  patientUniqueId,
  patientLabel,
  patientName,
  previousLabel,
  roomNumber,
  wardTitle,
  admissionId,
  mrno,
  copy,
  review,
  finished,
}) {
  const body = {};

  if (patientUniqueId != null && Number(patientUniqueId) > 0) {
    body.patient_unique_id = patientUniqueId;
  }

  const label = String(patientLabel || patientName || "").trim();
  const priorLabel = String(previousLabel || "").trim();
  const name = String(patientName || patientLabel || "").trim();

  if (label) body.patientLabel = label;
  if (name) body.patientName = name;
  if (priorLabel) body.previousLabel = priorLabel;

  const room = String(roomNumber || "").trim();
  const ward = String(wardTitle || "").trim();
  const admission = String(admissionId || "").trim();
  const medicalRecordNo = String(mrno || "").trim();

  if (room) body.roomNumber = room;
  if (ward) body.wardTitle = ward;
  if (admission) body.admissionId = admission;
  if (medicalRecordNo) body.mrno = medicalRecordNo;
  if (review === true) body.review = true;
  if (finished === true) body.finished = true;

  if (copy != null) {
    if (typeof copy === "string") {
      const trimmed = copy.trim();
      if (trimmed) body.copy = trimmed;
    } else if (Array.isArray(copy)) {
      const sanitized = copy.map((v) => (v == null ? "" : String(v).trim())).filter(Boolean);
      if (sanitized.length) body.copy = sanitized;
    }
  }

  if (!Object.keys(body).length) {
    throw new Error("PUT requires patient_unique_id, copy, and/or finished");
  }

  try {
    return await api.put(`${NEO_VOICE_BASE}/`, body, {
      ...jsonConfig,
      params: { id: consultationId },
    });
  } catch (error) {
    throw new Error(formatNeoVoiceApiError(error));
  }
}

export async function matchNeoConsultationPatient(params) {
  return putNeoConsultation({ ...params, review: true });
}

export async function finishLatestNeoVoiceConsultationForPatient(patientUniqueId) {
  if (!patientUniqueId) return null;
  try {
    const latest = await getLatestVoiceConsultation(patientUniqueId);
    const consultationId = latest?.id ?? latest?.data?.id ?? latest?._id ?? null;
    if (!consultationId) return null;
    return await putNeoConsultation({ consultationId, finished: true });
  } catch (error) {
    if (error?.response?.status !== 404) {
      console.error("[finishLatestNeoVoiceConsultationForPatient]", error);
    }
    return null;
  }
}
