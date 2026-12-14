import axios from "axios";

const agentAxios = axios.create({
  baseURL: "http://localhost:4000",
  timeout: 15000,
});

let authToken = null;
let authPromise = null;

async function authenticate() {
  if (authToken) return authToken;
  if (authPromise) return authPromise;

  authPromise = agentAxios
    .post("/auth-service/api/auth/login", {
      userName: "doctor1",
      password: "doctor123",
    })
    .then((res) => {
      authToken = res.data.token;
      agentAxios.defaults.headers.common["Authorization"] = `Bearer ${authToken}`;
      return authToken;
    })
    .catch((err) => {
      authPromise = null;
      throw err;
    });

  return authPromise;
}

async function authedGet(url) {
  await authenticate();
  const res = await agentAxios.get(url);
  const body = res.data;
  return body?.data ?? body;
}

export function fetchVitals(patientId) {
  return authedGet(`/admission-service/api/vitals/${patientId}`);
}

export function fetchNursingNotes(admissionId) {
  return authedGet(`/admission-service/api/nursing-daily-notes/by-admission/${admissionId}`);
}

export function fetchFluidBalance(patientId) {
  return authedGet(`/admission-service/api/fluid-balance/patient/${patientId}`);
}

export function fetchDrugAdmin(visitId) {
  return authedGet(`/admission-service/api/drug-admin/visit/${visitId}`);
}

export function fetchDiabeticChart(patientId) {
  return authedGet(`/admission-service/api/diabetic-chart/${patientId}`);
}

export function fetchRiskScores(patientId) {
  return authedGet(`/admission-service/api/risk-scores/patient/${patientId}`);
}

export function fetchPainAssessment(patientId) {
  return authedGet(`/admission-service/api/pain-assessment/patient/${patientId}`);
}
