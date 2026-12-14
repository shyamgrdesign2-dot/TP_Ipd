// Discharge summary PUT is strict: several sections must be objects.
// An empty array (obstetricHistory: []) is rejected as
// "body/patientHistory/obstetricHistory must be object".

const asObject = (value) =>
  value && typeof value === "object" && !Array.isArray(value) ? value : {};

/** Keys that belong to the workflow envelope, not the clinical PUT body. */
const ENVELOPE_KEYS = [
  "_id",
  "id",
  "workflow",
  "status",
  "printEnabled",
  "finalPrintReady",
  "finallyDischarged",
  "isDischarged",
  "billingCleared",
  "locked",
  "revisionDraft",
  "message",
  "error",
  "statusCode",
];

export const WRITE_NOTE_KEYS = [
  "smartIpdFiles",
  "smartIpdUuid",
  "prescoTemplateId",
  "pageMetadata",
  "ocrData",
  "reviewedData",
];

export const isPlainObject = (value) =>
  !!value && typeof value === "object" && !Array.isArray(value);

/**
 * The editable clinical document. A Draft/Pending revision lives under
 * revisionDraft.dischargedSummary; otherwise the GET payload itself is the document.
 */
export const activeDischargeContent = (payload) => {
  if (!isPlainObject(payload)) return { body: {}, draft: false, id: null };
  const draft = payload.revisionDraft;
  const draftBody = draft?.dischargedSummary;
  if (
    isPlainObject(draftBody) &&
    Object.keys(draftBody).length &&
    (draft.status === "Draft" || draft.status === "Pending")
  ) {
    return { body: draftBody, draft: true, id: payload._id || payload.id || null };
  }
  return { body: payload, draft: false, id: payload._id || payload.id || null };
};

/** Copy the clinical document without workflow envelope fields. */
export const clinicalDischargeBody = (payload) => {
  const { body } = activeDischargeContent(payload);
  const next = {};
  Object.keys(body || {}).forEach((key) => {
    if (!ENVELOPE_KEYS.includes(key)) next[key] = body[key];
  });
  return next;
};

/**
 * Force object sections that the API rejects when they arrive as arrays.
 * Array sections (complaints, past history, surgeries) are left as arrays.
 */
export const normalizeDischargeSummaryBody = (body) => {
  const next = isPlainObject(body) ? { ...body } : {};

  if (next.patientInformation != null || "patientInformation" in next) {
    next.patientInformation = asObject(next.patientInformation);
  }

  if (next.patientHistory != null || "patientHistory" in next) {
    const history = asObject(next.patientHistory);
    next.patientHistory = {
      ...history,
      gyneacHistory: asObject(history.gyneacHistory),
      obstetricHistory: asObject(history.obstetricHistory),
    };
  }

  if (next.physicalExamination != null || "physicalExamination" in next) {
    const exam = asObject(next.physicalExamination);
    next.physicalExamination = {
      ...exam,
      vitals: asObject(exam.vitals),
      generalExamination: asObject(exam.generalExamination),
    };
  }

  if (
    next.functionalAssessmentTimeOfAdmission != null ||
    "functionalAssessmentTimeOfAdmission" in next
  ) {
    const functional = asObject(next.functionalAssessmentTimeOfAdmission);
    next.functionalAssessmentTimeOfAdmission = {
      ...functional,
      assessment: asObject(functional.assessment),
    };
  }

  if (next.dischargeNotes != null || "dischargeNotes" in next) {
    const notes = asObject(next.dischargeNotes);
    next.dischargeNotes = {
      ...notes,
      dischargeVitals: asObject(notes.dischargeVitals),
    };
  }

  ["diagnosisAndSurgery", "courseInHospital", "otNotes", "dischargeAdvice"].forEach(
    (key) => {
      if (next[key] != null) next[key] = asObject(next[key]);
    }
  );

  return next;
};

/** Keep handwritten file names and template ids already stored on the summary. */
export const preservedWriteNoteFields = (payload) => {
  const body = clinicalDischargeBody(payload);
  const kept = {};
  WRITE_NOTE_KEYS.forEach((key) => {
    if (body[key] != null) kept[key] = body[key];
  });
  return kept;
};
