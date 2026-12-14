import config from "../../../config";
import api from "../axiosService";
import axios from "axios";
import { getGenxAccessToken } from "../../../utils/genxToken";
import { PERSISTANT_STORAGE_KEY_AUTH_TOKEN } from "../../../utils/constants";
const baseUrl = { customBaseUrl: config.ipd_api_url };
const zydusProxyUrl = { customBaseUrl: config.zydus_proxy_url };

const ApiLabResults = {};

ApiLabResults.getPathologyResults = function ({
  patientId,
  admissionId,
  filterStartDate,
  filterEndDate,
  search,
  selected,
}) {
  return api.get(
    `/lab-results/pathology-results/available?patientId=${patientId}&admissionId=${admissionId}${
      filterStartDate ? `&filterStartDate=${filterStartDate}` : ""
    }${filterEndDate ? `&filterEndDate=${filterEndDate}` : ""}${
      search ? `&search=${search}` : ""
    }${selected ? `&selected=${selected}` : ""}`,
    baseUrl
  );
};

ApiLabResults.updatePathologyResults = function ({
  patientId,
  admissionId,
  data,
}) {
  return api.put(
    `/lab-results/pathology-results?patientId=${patientId}&admissionId=${admissionId}`,
    data,
    baseUrl
  );
};

ApiLabResults.getScanResults = function ({
  patientId,
  admissionId,
  subCategory,
  filterStartDate,
  filterEndDate,
}) {
  return api.get(
    `/docs?patientId=${patientId}&admissionId=${admissionId}&category=scan_results${
      subCategory ? `&subCategory=${subCategory}` : ""
    }${filterStartDate ? `&filterStartDate=${filterStartDate}` : ""}${
      filterEndDate ? `&filterEndDate=${filterEndDate}` : ""
    }`,
    baseUrl
  );
};

ApiLabResults.getZydusLabResults = function ({ mrno, noOfDays }) {
  return api.get(
    `/ictApiProxy/emr/lab/result/list?mrno=${mrno}&noOfDays=${noOfDays}`,
    zydusProxyUrl
  );
};

ApiLabResults.getAddedToDischargeSummaryTests = function ({
  patientId,
  admissionId,
}) {
  return api.get(
    `/lab-results/pathology-results?patientId=${patientId}&admissionId=${admissionId}`,
    baseUrl
  );
};

ApiLabResults.getZydusRadiologyOrders = function ({ mrno, noOfDays }) {
  return api.get(
    `/ictApiProxy/emr/serviceorder/radiology/orders?mrno=${mrno}&noOfDays=${noOfDays}`,
    zydusProxyUrl
  );
};

// GenX/HMIS lab report — returns the report PDF directly (blob) for a UHID/MRN.
ApiLabResults.getGenxLabReportPdf = function ({ uhid, signal }) {
  const token = getGenxAccessToken();
  return axios.get(
    `${config.genx_diagnostic_url}/api/v1/lab-reports/pdf`,
    {
      params: { uhid },
      responseType: "blob",
      signal,
      headers: {
        accept: "application/pdf",
        Authorization: `Bearer ${token}`,
        genxaccesstoken: token,
      },
    }
  );
};

const readStoredToken = (storageKey) => {
  try {
    const raw = localStorage.getItem(storageKey);
    return raw == null ? null : JSON.parse(raw);
  } catch (error) {
    return null;
  }
};

ApiLabResults.getGenx2LabResults = function ({ uhid, page = 0 }) {
  const authToken = readStoredToken(PERSISTANT_STORAGE_KEY_AUTH_TOKEN);
  const genxToken = getGenxAccessToken();
  return axios
    .get(`${config.ipd_api_url}/genx2/lab-results`, {
      params: { uhid, page },
      headers: {
        Authorization: `Bearer ${authToken}`,
        ...(genxToken && { genxaccesstoken: genxToken }),
      },
    })
    .then((response) => response.data)
    .catch(() => ({ data: [] }));
};

export default ApiLabResults;
