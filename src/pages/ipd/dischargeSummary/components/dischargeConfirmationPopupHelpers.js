/**
 * dischargeConfirmationPopupHelpers: the copy of the discharge confirmation popup (title,
 * confirm button label and warning body per apiToCall), shared by the legacy view
 * (DischargeConfirmationPopup.jsx) and the v2 view
 * (v2/discharge/preview/DischargeConfirmationPopupV2.jsx).
 * Moved VERBATIM from DischargeConfirmationPopup.jsx lines 25-56 (git HEAD 69d3d75dc).
 * Do not edit behaviour or copy here.
 *
 * @param {string} apiToCall
 * @returns {{ confirmTitle: string, confirmButtonLabel: string, warningBody: string }}
 */
export const getDischargeConfirmationCopy = (apiToCall) => {
  const confirmTitle =
    apiToCall === "markPatientAsDischarged"
      ? "Confirm Discharge"
      : apiToCall === "markIntimationDischarge"
      ? "Confirm Intimate Discharge"
      : apiToCall === "updateDischargeDetails"
      ? "Confirm Edit Discharge Details"
      : apiToCall === "initiateDischarge"
      ? "Confirm Intimate Discharge"
      : "Confirm Send Summary for Approval";

  const confirmButtonLabel =
    apiToCall === "markPatientAsDischarged"
      ? "Yes, Discharge Patient"
      : apiToCall === "markIntimationDischarge"
      ? "Yes, Mark Intimate Discharge"
      : apiToCall === "updateDischargeDetails"
      ? "Yes, Save Changes"
      : apiToCall === "initiateDischarge"
      ? "Yes, Intimate Discharge"
      : "Yes, Send Summary for Approval";

  const warningBody =
    apiToCall === "markPatientAsDischarged"
      ? "Once discharged, you will not be able to add or edit any details. Please ensure all information is complete and approved before proceeding."
      : apiToCall === "markIntimationDischarge"
      ? "Once intimate discharge is marked, please ensure all information is correct before proceeding."
      : apiToCall === "updateDischargeDetails"
      ? "This updates the discharge type, reason, priority, planned date, or remarks for the active discharge."
      : apiToCall === "initiateDischarge"
      ? "This records the patient as fit for discharge, moves them to the Discharge Queue, and notifies the hospital team to begin discharge planning."
      : "This will send the discharge summary for approval. Please ensure the summary details are complete before proceeding.";

  return { confirmTitle, confirmButtonLabel, warningBody };
};

export default getDischargeConfirmationCopy;
