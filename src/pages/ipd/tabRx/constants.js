// IPD Write Form entry modes and form keys.

export const ENTRY_MODES = {
  TAB_RX: "tabRx",
  TYPE_RX: "typeRx",
};

export const TAB_RX_FORMS = {
  progress: {
    title: "Progress Notes",
    entryLabel: "Progress Note",
    schemaKey: "PROGRESS_NOTES",
    editWindowHours: 24,
  },
  assessment: {
    title: "Admission Assessment",
    entryLabel: "Admission Assessment",
    schemaKey: "ASSESSMENTS",
    singleEntry: true,
  },
  consultantNotes: {
    title: "Consultant Notes",
    entryLabel: "Consultant Note",
    schemaKey: "CONSULTANT_NOTES",
  },
  otNotes: {
    title: "OT Notes",
    entryLabel: "OT Note",
    schemaKey: "OT_NOTES",
  },
  crossReferral: {
    title: "Cross Referral",
    entryLabel: "Cross Referral",
    schemaKey: "CROSS_REFERRAL",
  },
  dischargeSummary: {
    title: "Discharge Summary",
    entryLabel: "Discharge Summary",
    schemaKey: "DISCHARGED_SUMMARY",
    singleEntry: true,
  },
};

export const isTabRxForm = (formKey) => !!TAB_RX_FORMS[formKey];

export const DIGITIZE_STATUS = {
  NONE: "none",
  PROCESSING: "processing",
  DONE: "done",
  FAILED: "failed",
};

export const TAB_RX_EDITOR_ROUTE = "/ipd/patient-details/tab-rx";
export const TAB_RX_REVIEW_ROUTE = "/ipd/patient-details/tab-rx/review";

const NOTES_FORMS = ["progress", "consultantNotes", "otNotes"];
export const entryNounFor = (formKey) => {
  if (formKey === "dischargeSummary") return "Summary";
  return NOTES_FORMS.includes(formKey) ? "Notes" : "Form";
};
