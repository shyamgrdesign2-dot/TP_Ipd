import api from "./axiosService";
import config from '../../config';
import axios from "axios";
import ApiMedication from "./ApiMedication";

const baseUrl = { customBaseUrl: config.investigation_api_url }
const baseSearchEngineUrl = { customBaseUrl: config.searchengine_url };
const genxMasterSearchBaseUrl = "https://hmis-v3.tatvacare.in/master-service";

const ApiInvestigation = {};

ApiInvestigation.addTemplate = function (template) {
  return api.post(`/api/v1/investigation/addTemplate`, template, baseUrl);
};

ApiInvestigation.updateTemplate = function (template) {
  return api.post(`/api/v1/investigation/editTemplate`, template, baseUrl);
};

ApiInvestigation.deleteTemplate = function (templateId) {
  return api.get(`/api/v1/investigation/deleteTemplate/${templateId}`, baseUrl);
};

ApiInvestigation.getInvestigationTemplates = function (query) {
  return api.get(`/api/v1/investigation/listTemplate`, baseUrl);
};

ApiInvestigation.getFrequentlySearchedInvestigation = function () {
  return api.get(`/api/v1/investigation/frequentlyInvestigations`, baseSearchEngineUrl);
};

// ApiInvestigation.getFrequentlySearchedInvestigation = function () {
//   return api.post(`/api/v1/investigation/searchInvestigation`, {
//       search: "li"
//   }, baseUrl);
// };

ApiInvestigation.searchInvestigation = function (query) {
  return api.post(`/api/v1/investigation/search`, {
    search: query
  }, baseSearchEngineUrl);
};

ApiInvestigation.fetchGenxAccessToken = function () {
  return ApiMedication.getGenxAccessToken();
};

ApiInvestigation.searchGenxInvestigation = async function (query) {
  const token = await ApiMedication.getGenxAccessToken();
  const businessGroupId = await ApiMedication.getGenxBusinessGroupId(token);
  const response = await axios.get(
    `${genxMasterSearchBaseUrl}/api/v1/service-master/search`,
    {
      params: {
        query: `%${query}%`,
        active: true,
        businessGroupId,
        page: 0,
        size: 10,
      },
      headers: {
        accept: "*/*",
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return Array.isArray(response.data) ? response.data : response.data?.content || [];
};

ApiInvestigation.getDurationUomLookup = function () {
  return api.get(
    `/genx2/masters/lookup?categoryCode=DURATION_UOM`,
    { customBaseUrl: config.ipd_api_url }
  );
};

export default ApiInvestigation;
