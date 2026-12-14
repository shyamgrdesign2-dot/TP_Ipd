import api from "./axiosService";
import axios from "axios";
import config from "../../config";
import ApiMedication from "./ApiMedication";

const baseUrl = { customBaseUrl: config.lab_params_api_url };
const genxMasterSearchBaseUrl = `${(
  config.genx_master_url || ""
).replace(/\/+$/, "")}/master-service`;

const ApiSurgical = {};

// Zydus — surgery/procedure options come from the GenX service master
// (serviceType=INVASIVE_PROCEDURE), not the TP surgeries list.
ApiSurgical.searchGenxInvasiveProcedures = async function (query) {
  const token = await ApiMedication.getGenxAccessToken();
  const businessGroupId = await ApiMedication.getGenxBusinessGroupId(token);
  const response = await axios.get(
    `${genxMasterSearchBaseUrl}/api/v1/service-master/search`,
    {
      params: {
        query: `%${query || ""}%`,
        active: true,
        businessGroupId,
        serviceType: "NON_INVASIVE_PROCEDURE,INVASIVE_PROCEDURE",
        // serviceType: "",
        page: 0,
        size: 20,
      },
      headers: {
        accept: "*/*",
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return Array.isArray(response.data)
    ? response.data
    : response.data?.content || [];
};

// Zydus/MAHE — Primary Surgeon options come from the GenX employee master (surgeons only).
ApiSurgical.searchGenxSurgeons = async function () {
  const token = await ApiMedication.getGenxAccessToken();
  const claims = ApiMedication.decodeGenxAccessToken(token);
  const response = await axios.get(
    `${genxMasterSearchBaseUrl}/api/v1/employee/advanced-search`,
    {
      params: {
        businessGroup: claims?.businessGroupId,
        branchId: claims?.branchId,
        isAdmittingDoctor: true,
        isConsultingDoctor: true,
        isSurgeon: true,
        isLabCertifyDoctor: false,
        isActive: true,
        page: 0,
        size: 50,
        sort: JSON.stringify(["string"]),
      },
      headers: {
        accept: "*/*",
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return Array.isArray(response.data)
    ? response.data
    : response.data?.content || [];
};

ApiSurgical.addTemplate = function (template) {
  return api.post(`/api/v1/surgery-templates`, template, baseUrl);
};

ApiSurgical.updateTemplate = function (template, templateId) {
  return api.put(`/api/v1/surgery-templates/${templateId}`, template, baseUrl);
};

ApiSurgical.deleteTemplate = function (templateId) {
  return api.delete(`/api/v1/surgery-templates/${templateId}`, baseUrl);
};

ApiSurgical.getExaminationTemplates = function (query) {
  return api.get(`/api/v1/surgery-templates/list`, baseUrl);
};

ApiSurgical.searchExamination = function (query) {
  return api.get(`/api/v1/surgeries/list?search=${query}`, baseUrl);
};

ApiSurgical.createSurgery = function (payload) {
  return api.post(`/api/v1/surgeries`, payload, baseUrl);
};

export default ApiSurgical;
