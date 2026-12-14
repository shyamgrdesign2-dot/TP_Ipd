/**
 * consultantNotesEditorHelpers: pure helpers and constants of the Consultant Notes editor, shared
 * by the legacy view (ConsultantNotes.jsx), useConsultantNotesController.js and the v2 view
 * (v2/consultant/editor/ConsultantNotesEditorV2.jsx).
 * Moved VERBATIM from ConsultantNotes.jsx lines 75 and 81-197 (git HEAD 69d3d75dc); only the
 * `export` keywords were added. Do not edit behaviour here.
 */
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { isEmptyRichText } from "../../../components/PDFGenerator";
import { isWrittenConsultantNote } from "../tabRx/services/writtenEntriesApi";
import {
  normalizeGenxInvestigationForCpoeOrder,
  normalizeGenxMedicationForCpoeOrder,
} from "../../../utils/genxMedicationUtils";
dayjs.extend(customParseFormat);

export const DATE_FORMAT = "DD MMM YYYY";
export const TIME_FORMAT = "hh:mm A";
export const API_DATE_FORMAT = "YYYY-MM-DD";
export const API_TIME_FORMAT = "HH:mm:ss";

export const mapConsultantNoteLabInvestigation = (investigation = {}) => {
  const serviceMasterId =
    investigation?.genx_service_master_id ||
    investigation?.serviceId ||
    investigation?.serviceMasterId ||
    investigation?.service_master_id;
  const serviceCode =
    investigation?.genx_service_code || investigation?.service_code || "";
  const serviceName =
    investigation?.genx_service_name ||
    investigation?.name ||
    investigation?.investigation_name ||
    "";

  return {
    ...investigation,
    investigation_name: serviceName,
    note: investigation?.notes || investigation?.note || "",
    service_code: serviceCode,
    genx_service_master_id: serviceMasterId,
    genx_service_code: serviceCode,
    genx_service_name: serviceName,
    is_genx_investigation:
      investigation?.is_genx_investigation || Boolean(serviceMasterId),
  };
};

export const isMeaningfulLabInvestigation = (investigation = {}) =>
  [
    investigation?.investigation_name,
    investigation?.name,
    investigation?.genx_service_name,
    investigation?.service_code,
    investigation?.genx_service_code,
    investigation?.genx_service_master_id,
    investigation?.serviceId,
    investigation?.note,
    investigation?.notes,
  ].some((value) => String(value || "").trim());

export const mapMeaningfulConsultantNoteLabInvestigations = (investigations = []) =>
  Array.isArray(investigations)
    ? investigations
        .map(mapConsultantNoteLabInvestigation)
        .filter(isMeaningfulLabInvestigation)
    : [];

export const hasIncompleteRecurringLabInvestigation = (investigations = []) =>
  Array.isArray(investigations) &&
  investigations.some(
    (investigation) =>
      investigation?.isRecurringService &&
      (!String(investigation?.recurringIntervalValue || "").trim() ||
        !String(investigation?.recurringIntervalUnit || "").trim() ||
        !String(investigation?.recurringDuration || "").trim())
  );

export const withGenx2OrderFields = (consultationNotes = {}) => {
  const medication = consultationNotes?.medication || [];
  const labInvestigation = consultationNotes?.labInvestigation || [];
  const orderMedication = normalizeGenxMedicationForCpoeOrder(medication);
  const orderLabInvestigation =
    normalizeGenxInvestigationForCpoeOrder(labInvestigation);

  return {
    ...consultationNotes,
    medication: medication.map((item) => {
      const orderItem = normalizeGenxMedicationForCpoeOrder([item])[0];
      return orderItem ? { ...item, ...orderItem } : item;
    }),
    labInvestigation: labInvestigation.map((item) => {
      const orderItem = normalizeGenxInvestigationForCpoeOrder([item])[0];
      return orderItem
        ? {
            ...item,
            ...orderItem,
            recurring: {
              ...(item.recurring || {}),
              ...(orderItem.recurring || {}),
              intervalUnitName:
                item?.recurring?.intervalUnitName ||
                item?.recurringIntervalUnitName ||
                "",
            },
          }
        : item;
    }),
    genx2OrderPayload: {
      medication: orderMedication,
      labInvestigation: orderLabInvestigation,
    },
  };
};

export const consultantNoteHasTypedData = (row) => {
  if (!row || isWrittenConsultantNote(row)) return false;
  const bag = row.consultationNotes || {};
  const vitals = bag.vitals;
  const vitalFilled =
    vitals &&
    typeof vitals === "object" &&
    Object.values(vitals).some((value) => value != null && String(value).trim() !== "");
  return (
    !isEmptyRichText(bag.clinicalAssessmentPlan) ||
    !isEmptyRichText(bag.additionalRemarks) ||
    vitalFilled ||
    (Array.isArray(bag.medication) && bag.medication.length > 0) ||
    (Array.isArray(bag.currentMedication) && bag.currentMedication.length > 0) ||
    (Array.isArray(bag.currentMedications) && bag.currentMedications.length > 0) ||
    (Array.isArray(bag.labInvestigation) && bag.labInvestigation.length > 0)
  );
};
