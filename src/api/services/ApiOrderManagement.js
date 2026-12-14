import config from "../../config";
import api from "./axiosService";
import {
  getGenxInvestigationOrderDebugRows,
  getGenxMedicationOrderDebugRows,
  normalizeGenxInvestigationForCpoeOrder,
  normalizeGenxMedicationForCpoeOrder,
} from "../../utils/genxMedicationUtils";

const baseUrl = { customBaseUrl: config.ipd_api_url };
const genx2OrderConfig = { ...baseUrl, timeout: 300000 };

const ApiOrderManagement = {};

ApiOrderManagement.genx2CpoeOrders = function ({
  patientId,
  admissionId,
  consultationId,
  type,
  isCreated,
  medication,
  labInvestigation,
}) {
  console.log(
    "[GenX Medication Order Debug]",
    getGenxMedicationOrderDebugRows(medication)
  );
  console.log(
    "[GenX Investigation Order Debug]",
    getGenxInvestigationOrderDebugRows(labInvestigation)
  );
  const orderMedication = normalizeGenxMedicationForCpoeOrder(medication);
  const orderLabInvestigation = normalizeGenxInvestigationForCpoeOrder(labInvestigation);
  const payload = {
    isCreated,
    medication: orderMedication,
    labInvestigation: orderLabInvestigation,
  };

  if (consultationId) {
    payload.consultationId = consultationId;
  }

  if (type) {
    payload.type = type;
  }

  return api.post(
    `/genx2/cpoe/orders?patientId=${patientId}&admissionId=${admissionId}`,
    payload,
    genx2OrderConfig
  );
};

export default ApiOrderManagement;
