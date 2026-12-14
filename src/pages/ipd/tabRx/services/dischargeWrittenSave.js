import ApiDischargeSummary from "../../../../api/services/ipd/ApiDischargeSummary";
import {
  activeDischargeContent,
  clinicalDischargeBody,
  normalizeDischargeSummaryBody,
} from "../../../../utils/dischargeSummaryBody";

const apiMessage = (result) => {
  const payload = result?.status ? result.data : result;
  const message = payload?.message || payload?.error;
  if (Array.isArray(message)) return message.join(", ");
  if (typeof message === "string" && message) return message;
  return "Could not save the written summary";
};

const assertSaved = (result) => {
  const httpStatus = result?.status;
  const payload = httpStatus ? result.data : result;
  if (
    (typeof httpStatus === "number" && httpStatus >= 400) ||
    (typeof payload?.statusCode === "number" && payload.statusCode >= 400)
  ) {
    throw new Error(apiMessage(result));
  }
  return payload;
};

/**
 * Store handwritten pages on the existing discharge summary.
 * Clinical sections stay as they are. Only the write-form keys are added,
 * and object sections that arrived as arrays are corrected so the PUT validates.
 */
export const saveWrittenDischargeSummary = async ({
  patientId,
  admissionId,
  fileNames,
  entryUuid,
  prescoTemplateId,
  pageMetadata,
  ocrData,
  reviewedData,
  clearReviewed,
}) => {
  const loaded = await ApiDischargeSummary.getDischargeSummary({
    patientId,
    admissionId,
  });
  if (typeof loaded?.status === "number" && loaded.status >= 400) {
    throw new Error(apiMessage(loaded));
  }

  const { draft, id } = activeDischargeContent(loaded);
  const clinical = normalizeDischargeSummaryBody(clinicalDischargeBody(loaded));
  const next = {
    ...clinical,
    smartIpdFiles: fileNames?.length ? fileNames : clinical.smartIpdFiles || [],
    smartIpdUuid: entryUuid || clinical.smartIpdUuid,
    prescoTemplateId: prescoTemplateId || clinical.prescoTemplateId || undefined,
    ...(pageMetadata && typeof pageMetadata === "object"
      ? { pageMetadata }
      : clinical.pageMetadata
        ? { pageMetadata: clinical.pageMetadata }
        : {}),
    ...(ocrData !== undefined ? { ocrData } : {}),
    ...(clearReviewed
      ? { reviewedData: null }
      : reviewedData !== undefined
        ? { reviewedData }
        : {}),
  };

  const result = draft
    ? await ApiDischargeSummary.updateDraftRevision({
        patientId,
        admissionId,
        dischargedSummary: next,
      })
    : await ApiDischargeSummary.updateDischargeSummary({
        patientId,
        admissionId,
        _id: id,
        data: next,
      });

  assertSaved(result);
  return { id: id || admissionId, data: next };
};
