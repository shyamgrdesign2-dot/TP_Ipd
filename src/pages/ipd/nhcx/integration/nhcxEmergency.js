/**
 * Emergency admission document (Admission Type = EMERGENCY).
 * Uploaded into the pseudo package "Emergency" with code MAND0408; the backend
 * picks it from documents at submit, so it is never put in a payload.
 */
export const ADMISSION_DETAILS_QUESTIONNAIRE_ID = "100020";
export const ADMISSION_TYPE_LINK_ID = "100073";
export const EMERGENCY_PACKAGE_CODE = "Emergency";
export const EMERGENCY_DOCUMENT_CODE = "MAND0408";
export const EMERGENCY_DOCUMENT_NAME =
  "Clinical notes detailing history and Admission notes showing vitals and examination findings";

/**
 * Admission Type (link 100073, Admission Details 100020) from an answers bag:
 * { [questionnaire_id]: { [link_id]: value } }. Looked up by link id in any
 * questionnaire, so a differently keyed Admission Details card still counts.
 */
export function isEmergencyAdmission(bag = {}) {
  const groups = bag && typeof bag === "object" ? bag : {};
  const value = groups[ADMISSION_DETAILS_QUESTIONNAIRE_ID]?.[ADMISSION_TYPE_LINK_ID]
    ?? Object.values(groups).map((group) => group?.[ADMISSION_TYPE_LINK_ID]).find((v) => v != null && v !== "");
  return String(value ?? "").trim().toUpperCase() === "EMERGENCY";
}

export function isEmergencyDocument(doc) {
  return String(doc?.package_code || "").trim().toLowerCase() === EMERGENCY_PACKAGE_CODE.toLowerCase()
    && doc?.code === EMERGENCY_DOCUMENT_CODE;
}

/** documents/upload fields for the emergency document. */
export function emergencyUploadFields(uniqueId, stage) {
  return {
    unique_id: uniqueId,
    stage,
    package_code: EMERGENCY_PACKAGE_CODE,
    code: EMERGENCY_DOCUMENT_CODE,
    name: EMERGENCY_DOCUMENT_NAME,
  };
}

/**
 * The active emergency document from documents/list rows. The claim uses its
 * own upload, else the pre-auth one (same as the backend).
 */
export function pickEmergencyDocument(docs, stage) {
  const rows = (Array.isArray(docs) ? docs : []).filter(isEmergencyDocument);
  const ofStage = (s) => rows.filter((d) => d.stage === s).pop() || null;
  const row = (stage === "claim" ? ofStage("claim") : null) || ofStage("pre_auth");
  if (!row) return null;
  return {
    document_id: row.document_id,
    stage: row.stage,
    url: row.url,
    fileName: row.fileName || row.name || EMERGENCY_DOCUMENT_NAME,
    contentType: row.contentType,
    ...(/^https?:\/\//i.test(String(row.preview_url || "")) ? { preview_url: row.preview_url } : {}),
  };
}

export function emergencyDocumentError(isEmergency, doc) {
  if (!isEmergency) return "";
  return doc?.url ? "" : "Upload the emergency clinical / admission notes (Admission Type is Emergency)";
}
