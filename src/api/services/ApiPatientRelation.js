import axios from "axios";
import { NHCX_BASE_URL } from "../../pages/ipd/nhcx/api/nhcxClient";
import { PERSISTANT_STORAGE_KEY_AUTH_TOKEN } from "../../utils/constants";

/**
 * Parent link APIs (Pm-Abha, /api/v1/abdm/patient-relation).
 * Same Pm-Abha host as NHCX, but always the signed-in session token: the
 * backend checks the token's hospital_business_id. Errors are rejected with
 * the backend message so the caller can show it.
 */
const ROOT = "/api/v1/abdm/patient-relation";

const client = axios.create({
  baseURL: NHCX_BASE_URL,
  headers: { "Content-Type": "application/json" },
  timeout: 30000,
});

client.interceptors.request.use((config) => {
  let token = null;
  try {
    const stored = localStorage.getItem(PERSISTANT_STORAGE_KEY_AUTH_TOKEN);
    if (stored != null) {
      try {
        token = JSON.parse(stored);
      } catch {
        token = stored;
      }
    }
  } catch {
    token = null;
  }
  if (token) {
    config.headers = config.headers || {};
    const raw = String(token);
    config.headers.Authorization = raw.startsWith("Bearer ") ? raw : `Bearer ${raw}`;
  }
  return config;
});

const call = async (path, body) => {
  try {
    const res = await client.post(`${ROOT}${path}`, body);
    return res.data?.data;
  } catch (error) {
    const message = error?.response?.data?.message || error?.message || "Request failed";
    const err = new Error(message);
    err.status = error?.response?.status;
    throw err;
  }
};

const ApiPatientRelation = {};

// payload: { child_patient_unique_id, is_newborn, birth_order?, parents: [{ parent_patient_unique_id, relation_type? }] }
ApiPatientRelation.link = (payload) => call("/link", payload);

ApiPatientRelation.getParents = (child_patient_unique_id) =>
  call("/parents", { child_patient_unique_id: String(child_patient_unique_id) });

ApiPatientRelation.getChildren = (parent_patient_unique_id) =>
  call("/children", { parent_patient_unique_id: String(parent_patient_unique_id) });

ApiPatientRelation.unlink = (child_patient_unique_id, relation_type) =>
  call("/unlink", { child_patient_unique_id: String(child_patient_unique_id), relation_type });

export default ApiPatientRelation;
