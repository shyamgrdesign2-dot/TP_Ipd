import { jwtDecode } from "jwt-decode";
import { PERSISTANT_STORAGE_KEY_GENX_TOKEN } from "./constants";

export const getGenxAccessToken = () => {
  try {
    const raw = localStorage.getItem(PERSISTANT_STORAGE_KEY_GENX_TOKEN);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
};

export const setGenxAccessToken = (token) => {
  if (!token) return;
  localStorage.setItem(PERSISTANT_STORAGE_KEY_GENX_TOKEN, JSON.stringify(token));
};

export const clearGenxAccessToken = () => {
  localStorage.removeItem(PERSISTANT_STORAGE_KEY_GENX_TOKEN);
};

export const decodeGenxAccessToken = (token = getGenxAccessToken()) => {
  if (!token) return null;
  try {
    return jwtDecode(token);
  } catch (error) {
    return null;
  }
};

export const getGenxRoles = () => {
  const claims = decodeGenxAccessToken();
  const roles = claims?.roles || claims?.roleCodes || claims?.role;
  if (!roles) return [];
  return Array.isArray(roles) ? roles : [roles];
};

export const getGenxUserId = () => {
  const claims = decodeGenxAccessToken();
  return claims?.userId || claims?.user_id || claims?.sub || null;
};

export const captureGenxAccessTokenFromLogin = (response) => {
  const token = response?.genxAccessToken || response?.data?.genxAccessToken;
  if (token) setGenxAccessToken(token);
  return token || null;
};
