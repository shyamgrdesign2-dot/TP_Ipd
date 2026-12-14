import api from "./axiosService";
import config from "../../config";

const baseUrl = { customBaseUrl: config.ipd_api_url };
const IpdService = {};

IpdService.getPatients = function (params = {}) {
  const requestConfig = params.genrxToken
    ? {
        ...baseUrl,
        headers: {
          genxAccessToken: params.genrxToken,
        },
      }
    : baseUrl;

  return api.get(
    `/patients?page=${params.page}&limit=${params.limit}&search=${params.search}&ward=${params.ward}&patientId=${params.patientId}&startDate=${params.startDate}&endDate=${params.endDate}&doctorIdsFilter=${params.doctorIdsFilter}&sort=${params.sort}&isDischarged=${params.isDischarged}&sentForApproval=${params.sentForApproval}&isIntimateDischarged=${params.isIntimateDischarged}${params.isDischargePlanned ? "&isDischargePlanned=true" : ""}`,
    requestConfig
  );
};

IpdService.getFilters = function (params = {}) {
  return api.get(`/patients/filters?field=${params.field}`, baseUrl);
};

IpdService.getActivityLogs = function (admissionId) {
  return api.get(`/activity-logs?admissionId=${admissionId}`, baseUrl);
};

IpdService.getCrossConsultations = function (params = {}) {
  const queryParams = new URLSearchParams();
  if (params.referredDoctorUserId) {
    queryParams.append("referredDoctorUserId", params.referredDoctorUserId);
  }
  queryParams.append("size", params.size || 10);
  queryParams.append("page", params.page || 0);
  queryParams.append("statusIn", params.statusIn || "ORDERED,SCHEDULED");

  return api.get(`/genx2/cross-consultations?${queryParams.toString()}`, baseUrl);
};

export default IpdService;
