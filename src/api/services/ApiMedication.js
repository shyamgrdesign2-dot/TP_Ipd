import api from "./axiosService";
import config from '../../config';
import axios from "axios";
import { PERSISTANT_STORAGE_KEY_GENX_TOKEN } from "../../utils/constants";
import { jwtDecode } from "jwt-decode";

const baseUrl = { customBaseUrl: config.medication_api_url }
const doseBaseUrl = { customBaseUrl: config.lab_params_api_url };
const genxMasterSearchBaseUrl = "https://hmis-v3.tatvacare.in/master-service";

const ApiMedication = {};

ApiMedication.addTemplate = function (template) {
  return api.post(`/api/v1/medicine/addTemplate`, template, baseUrl);
};

ApiMedication.updateTemplate = function (template) {
  return api.post(`/api/v1/medicine/editTemplate`, template, baseUrl);
};

ApiMedication.deleteTemplate = function (templateId) {
  return api.get(`/api/v1/medicine/deleteTemplate/${templateId}`, baseUrl);
};

ApiMedication.getMedicationTemplates = function () {
  return api.get(`/api/v1/medicine/listTemplate`, baseUrl);
};

ApiMedication.singleTemplateDetails = function (templateId) {
  return api.get(`/api/v1/medicine/singleTemplateDetails/${templateId}`, baseUrl);
};

ApiMedication.getMedicineDetails = function (query) {
  return api.post(`/api/v1/medicine/getMedicineDetails`, {
    tmm_id: query
  }, baseUrl);
};

ApiMedication.getFrequentlySearchedMedication = function () {
  return api.get(`/api/v1/medicine/frequentlyMedicine`, baseUrl);
};

// ApiMedication.getFrequentlySearchedMedication = function () {
//   return api.post(`/api/v1/medicine/searchMedicine`, {
//     search: "dolo"
//   }, baseUrl);
// };

ApiMedication.searchMedication = function (query) {
  return api.post(`/api/v1/medicine/searchMedicine`, {
    search: query
  }, baseUrl);
};

ApiMedication.getGenxAccessToken = async function () {
  const storedToken = localStorage.getItem(PERSISTANT_STORAGE_KEY_GENX_TOKEN);
  if (storedToken) {
    try {
      return JSON.parse(storedToken);
    } catch {
      return storedToken;
    }
  }

  throw new Error("GenX access token is missing from login response");
};

ApiMedication.decodeGenxAccessToken = function (token) {
  if (!token) return null;

  try {
    return jwtDecode(token);
  } catch (error) {
    console.error("Failed to decode GenX access token:", error);
    return null;
  }
};

ApiMedication.getGenxBusinessGroupId = async function (token) {
  const accessToken = token || await ApiMedication.getGenxAccessToken();
  const decodedToken = ApiMedication.decodeGenxAccessToken(accessToken);
  const businessGroupId = decodedToken?.businessGroupId;

  if (businessGroupId === undefined || businessGroupId === null) {
    throw new Error("GenX businessGroupId is missing from access token");
  }

  return businessGroupId;
};

ApiMedication.searchGenxMedication = async function (query) {
  const token = await ApiMedication.getGenxAccessToken();
  const response = await axios.get(`${genxMasterSearchBaseUrl}/api/v1/item/search`, {
    params: {
      query: `%${query}%`,
      activeFlag: true,
      page: 0,
      size: 20,
    },
    headers: {
      accept: "*/*",
      Authorization: `Bearer ${token}`,
    },
  });

  return Array.isArray(response.data) ? response.data : response.data?.content || [];
};

ApiMedication.showMedicineFrequency = function () {
  return api.get(`/api/v1/medicine/showMedicineFrequency`, baseUrl);
};

ApiMedication.showZydusMedicineFrequency = function () {
  return api.get(
    `/genx2/masters/frequency`,
    { customBaseUrl: config.ipd_api_url }
  );
};

ApiMedication.showMedicineTime = function () {
  return api.get(`/api/v1/medicine/showMedicineTime`, baseUrl);
};

ApiMedication.getMedicineType = function () {
  return api.get(`/api/v1/medicine/getMedicineType`, baseUrl);
};

ApiMedication.searchGeneric = function (query) {
  return api.post(`/api/v1/medicine/searchGeneric`, {
    search: query
  }, baseUrl);
};

ApiMedication.addMedicine = function (data) {
  return api.post(`/api/v1/medicine/addMedicine`, data, baseUrl);
};

ApiMedication.editMedicine = function (data) {
  return api.post(`/api/v1/medicine/editMedicine`, data, baseUrl);
};

ApiMedication.getLoadPreviousRx = function (data) {
  return api.post(`/api/v1/medicine/getLoadPreviousRx`, data, baseUrl);
};

ApiMedication.getAllDoses = function () {
  return api.get(`/api/v1/doses`, doseBaseUrl);
};

ApiMedication.createDose = function (data) {
  return api.post(`/api/v1/doses`, data, doseBaseUrl);
};

ApiMedication.updateDose = function (data) {
  return api.put(`/api/v1/doses/${data?.id}`, data, doseBaseUrl);
};

ApiMedication.deleteDose = function (id) {
  return api.delete(`/api/v1/doses/${id}`, doseBaseUrl);
};

export default ApiMedication;
