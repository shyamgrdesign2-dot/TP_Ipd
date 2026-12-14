import config from "../../../config";
import api from "../axiosService";
const baseUrl = { customBaseUrl: config.ipd_api_url };

const ApiResearchDashboard = {};

ApiResearchDashboard.markForResearch = function ({
  admissionId,
  patientId,
  researchName,
}) {
  return api.post(
    `/research-dashboard/mark`,
    { admissionId, patientId, researchName },
    baseUrl
  );
};

const buildListQuery = ({ page, limit, researchName, startDate, endDate }) => {
  const params = new URLSearchParams();
  if (page) params.append("page", page);
  if (limit) params.append("limit", limit);
  if (researchName) params.append("researchName", researchName);
  if (startDate) params.append("startDate", startDate);
  if (endDate) params.append("endDate", endDate);
  return params.toString();
};

ApiResearchDashboard.getResearchList = function ({
  page,
  limit,
  researchName,
  startDate,
  endDate,
} = {}) {
  return api.get(
    `/research-dashboard?${buildListQuery({ page, limit, researchName, startDate, endDate })}`,
    baseUrl
  );
};

ApiResearchDashboard.getResearchDetailById = function (id) {
  return api.get(`/research-dashboard/${id}`, baseUrl);
};

ApiResearchDashboard.exportResearchData = function ({
  page,
  limit,
  researchName,
  startDate,
  endDate,
} = {}) {
  return api.get(
    `/research-dashboard/export?${buildListQuery({ page, limit, researchName, startDate, endDate })}`,
    baseUrl
  );
};

export default ApiResearchDashboard;
