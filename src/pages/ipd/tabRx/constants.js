// IPD Tab Rx: handwritten (stylus/mouse) entry mode for the patient-details forms.

export const ENTRY_MODES = {
  TAB_RX: "tabRx",
  TYPE_RX: "typeRx",
};

export const ENTRY_MODE_OPTIONS = [
  {
    key: ENTRY_MODES.TAB_RX,
    label: "Write Form",
    description: "Handwrite on a canvas with stylus or mouse",
  },
  {
    key: ENTRY_MODES.TYPE_RX,
    label: "Type Form",
    description: "Point and click on the structured form",
  },
];

// Keyed by the patient-details menu item id (IPD.PATIENT_DETAILS_MENU).
// schemaKey drives the existing IPD Snap Rx digitization endpoint.
export const TAB_RX_FORMS = {
  assessment: {
    title: "Admission Assessment",
    entryLabel: "Admission Assessment",
    schemaKey: "ASSESSMENTS",
    singleEntry: true,
  },
  progress: {
    title: "Progress Notes",
    entryLabel: "Progress Note",
    schemaKey: "PROGRESS_NOTES",
    editWindowHours: 24,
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
  // Hybrid with the existing point-and-click summary ("Automated"). One per
  // admission. The backend smart-rx schema for the summary is DISCHARGED_SUMMARY
  // (the key the summary's own Snap Rx and section dictation use); when it fails,
  // the local form AI proxy reads the pages against dischargeFormSchema.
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

// What the Write / Type entry CTA calls the entry: the notes timelines read
// "Write Notes" / "Type Notes", the other forms "Write Form" / "Type Form".
const NOTES_FORMS = ["progress", "consultantNotes", "otNotes"];
export const entryNounFor = (formKey) => {
  if (formKey === "dischargeSummary") return "Summary";
  return NOTES_FORMS.includes(formKey) ? "Notes" : "Form";
};

// Discharge Summary's second mode is today's point-and-click flow, which builds
// the summary from the stay: "Automated", not "Type".
export const AUTOMATED_MODE_META = {
  title: "Automated",
  hint: "Build it from the stay, point and click",
  icon: "magic-star",
};
