import config from "../../../config";
import api from "../axiosService";
import { isGenxIntegratedIpdHospital } from "../../../utils/utils";

const baseUrl = { customBaseUrl: config.ipd_api_url };

const ApiConsultantNotes = {};

ApiConsultantNotes.getConsultantNotes = function ({
  patientId,
  admissionId,
  filterStartDate,
  filterEndDate,
}) {
  const endpoint = isGenxIntegratedIpdHospital()
    ? "/genx2/consultant-notes"
    : "/consultant-notes";

  return api.get(
    `${endpoint}?patientId=${patientId}&admissionId=${admissionId}${
      filterStartDate ? `&filterStartDate=${filterStartDate}` : ""
    }${filterEndDate ? `&filterEndDate=${filterEndDate}` : ""}`,
    baseUrl
  );
};

ApiConsultantNotes.updateConsultantNotes = function ({
  patientId,
  admissionId,
  _id,
  data,
}) {
  return api.put(
    `/consultant-notes?patientId=${patientId}&admissionId=${admissionId}${
      _id ? `&_id=${_id}` : ""
    }`,
    data,
    baseUrl
  );
};

export default ApiConsultantNotes;
