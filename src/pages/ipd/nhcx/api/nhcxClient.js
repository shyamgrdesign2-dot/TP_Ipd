/**
 * ABHA POR / NHCX axios client for Doctor Portal IPD.
 * Uses EnvironmentConfig + persistant.storage.key.auth-token (same TP key as Genex).
 */
import axios from "axios";
import { env } from "../../../../EnvironmentConfig";
import { PERSISTANT_STORAGE_KEY_AUTH_TOKEN } from "../../../../utils/constants";

const ABHA_POR_UAT = "https://pm-abha-uat.tatvacare.in";

export const NHCX_BASE_URL = String(env.nhcx_base_url || env.abha_por_url || ABHA_POR_UAT).replace(/\/$/, "");

export const NHCX_TAT_ROOT = "/api/v1/abdm/nhcx/tat";
export const NHCX_TX_ROOT = "/api/v1/abdm/nhcx/transactionsNhcx";
export const NHCX_PARTICIPANT_ROOT = "/api/v1/abdm/nhcx/participantNhcx";

export const NHCX_PROVIDER_ID = env.nhcx_provider_id || "SBX_000497";
export const NHCX_PRACTITIONER_HPR_ID = env.nhcx_practitioner_hpr_id || "hiu_211_DJ8QZR";
export const NHCX_SANDBOX_ABHA =
  String(env.nhcx_sandbox_abha || "91560876717185").replace(/\D/g, "") || "91560876717185";

export const NHCX_DUMMY_PAYER = String(env.nhcx_dummy_payer || "").toLowerCase() === "true";

/**
 * Temporary stand-in for NHCX calls only. This clinic (574) has the provider
 * participant code; the signed-in doctor-portal clinic does not, so
 * validate-coverage-eligibility returns 404. Delete this once that hospital's
 * own token is used. Other portal APIs keep the signed-in session token.
 */
const NHCX_UAT_BEARER =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyZXN1bHQiOnsiZG9jdG9yX3VuaXF1ZV9pZCI6IjI4VEdFWDdGZ0xqYzF5cSIsIm1vYmlsZV9ubyI6IjkyOTE1MDAwMDkiLCJjbGluaWNfaWQiOiIzNjgiLCJob3NwaXRhbF9idXNpbmVzc19pZCI6NzU0ODExNzEzNDM4NzczLCJ1c2VyX2lkIjoxMDM5LCJhZG1pbiI6MCwic2VhcmNoV2l0aCI6IlQiLCJpbmRpdmlkdWFsUHJlc2VudGF0aW9uIjoiTiIsInRlbXBsYXRlTm90ZXNIaWRlIjoiTiJ9LCJpYXQiOjE3OTA1NzcyODksImV4cCI6MTgyMjEzNDg4OX0.DvzwIB2g2RGPV1Tpd3X-fGEIgHoaR_i31TRxWOp8W0M";

function resolveNhcxAuthToken() {
  if (NHCX_UAT_BEARER) return NHCX_UAT_BEARER;
  try {
    const stored = localStorage.getItem(PERSISTANT_STORAGE_KEY_AUTH_TOKEN);
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch {
        return stored;
      }
    }
  } catch {
    /* ignore */
  }
  return null;
}

/**
 * Mock when env.nhcx_mock is true, or (if unset) on localhost.
 * Set env.nhcx_mock = false to hit live POR.
 */
function resolveMock() {
  const explicit = env.nhcx_mock;
  if (explicit != null && String(explicit).trim() !== "") {
    return String(explicit).toLowerCase() !== "false";
  }
  if (typeof window !== "undefined" && window.location) {
    const h = (window.location.hostname || "").toLowerCase();
    return (
      h === "localhost" || h === "127.0.0.1" || h === "0.0.0.0" || h === "" || h.endsWith(".local")
    );
  }
  return true;
}

const NHCX_MOCK_DEFAULT = resolveMock();
let mockOverride = null;

export function setNhcxMockOverride(value) {
  mockOverride = value == null ? null : Boolean(value);
}
export function isNhcxMock() {
  return mockOverride == null ? NHCX_MOCK_DEFAULT : mockOverride;
}
export const NHCX_MOCK = NHCX_MOCK_DEFAULT;

const client = axios.create({
  baseURL: NHCX_BASE_URL,
  headers: { "Content-Type": "application/json" },
  timeout: 30000,
});

client.interceptors.request.use((config) => {
  const token = resolveNhcxAuthToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = String(token).startsWith("Bearer ")
      ? String(token)
      : `Bearer ${token}`;
  }
  return config;
});

export default client;
