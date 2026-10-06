// Built-in sample forms so the playground works without the AI proxy. Each is a
// FormSchema (see engine/schema.js) with a couple of value templates.

const sexField = { id: "sex", label: "Sex", type: "select", options: ["Male", "Female", "Other"] };

export const DISCHARGE_SUMMARY = {
  schemaVersion: 1,
  id: "frm_sample_discharge_summary",
  title: "Discharge Summary",
  description: "Inpatient discharge summary. Sample form.",
  sections: [
    {
      id: "patient_details",
      title: "Patient Details",
      hideTitle: true,
      columns: 3,
      fields: [
        { id: "patient_name", label: "Patient Name", type: "text", required: true },
        { id: "uhid", label: "UHID No.", type: "text", required: true },
        { id: "age", label: "Age", type: "number", unit: "yrs" },
        sexField,
        { id: "ward", label: "Ward", type: "text" },
        { id: "bed_no", label: "Bed No.", type: "text" },
        { id: "date_of_admission", label: "Date of Admission", type: "date", required: true },
        { id: "date_of_discharge", label: "Date of Discharge", type: "date", required: true },
        { id: "consultant", label: "Consultant", type: "text" },
        {
          id: "blood_group",
          label: "Blood Group",
          type: "select",
          control: "search",
          options: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
        },
      ],
    },
    {
      id: "diagnosis",
      title: "Diagnosis",
      columns: 2,
      fields: [
        { id: "provisional_diagnosis", label: "Provisional Diagnosis", type: "text" },
        { id: "final_diagnosis", label: "Final Diagnosis", type: "textarea", minRows: 2 },
        { id: "icd_code", label: "ICD-10 Code", type: "text" },
      ],
    },
    {
      id: "clinical_summary",
      title: "Clinical Summary",
      columns: 1,
      fields: [
        { id: "presenting_complaints", label: "Presenting Complaints", type: "list" },
        { id: "past_history", label: "Past History", type: "textarea", minRows: 2 },
        { id: "smoking", label: "Smoking", type: "toggle" },
        { id: "alcohol", label: "Alcohol", type: "toggle" },
        { id: "tobacco", label: "Tobacco", type: "toggle" },
        { id: "drug_allergy", label: "Drug allergy", type: "toggle" },
        { id: "course_in_hospital", label: "Course in Hospital", type: "textarea", control: "large", minRows: 6 },
      ],
    },
    {
      id: "vitals_at_discharge",
      title: "Vitals at Discharge",
      columns: 3,
      fields: [
        { id: "bp", label: "BP", type: "text", placeholder: "120/80", hint: "mmHg" },
        { id: "pulse", label: "Pulse", type: "number", unit: "bpm" },
        { id: "temperature", label: "Temperature", type: "number", unit: "°F" },
        { id: "spo2", label: "SpO2", type: "number", unit: "%" },
        { id: "resp_rate", label: "Resp. Rate", type: "number", unit: "/min" },
        { id: "weight", label: "Weight", type: "number", unit: "kg" },
        {
          id: "pain_score",
          label: "Pain Score",
          type: "select",
          options: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
        },
      ],
    },
    {
      id: "investigations",
      title: "Significant Investigations",
      mapsTo: "investigations",
      columns: 1,
      fields: [
        {
          id: "investigations",
          label: "Investigations",
          type: "table",
          span: "full",
          minRows: 3,
          columns: [
            { id: "test", label: "Test", type: "text" },
            { id: "result", label: "Result", type: "text" },
            { id: "unit", label: "Unit", type: "text" },
            { id: "date", label: "Date", type: "date" },
          ],
        },
      ],
    },
    {
      id: "procedures",
      title: "Procedures",
      columns: 2,
      fields: [
        { id: "procedures_performed", label: "Procedures Performed", type: "textarea", minRows: 2 },
        { id: "anaesthesia", label: "Anaesthesia", type: "select", options: ["GA", "SA", "LA", "None"] },
      ],
    },
    {
      id: "discharge_medications",
      title: "Medications on Discharge",
      mapsTo: "medications",
      columns: 1,
      fields: [
        {
          id: "medications",
          label: "Medications",
          type: "table",
          span: "full",
          minRows: 4,
          columns: [
            { id: "medicine", label: "Medicine", type: "text" },
            { id: "dose", label: "Dose", type: "text" },
            { id: "frequency", label: "Frequency", type: "text" },
            { id: "duration", label: "Duration", type: "text" },
            { id: "notes", label: "Notes", type: "text" },
          ],
        },
      ],
    },
    {
      id: "condition_and_advice",
      title: "Condition and Advice",
      columns: 2,
      fields: [
        {
          id: "condition_at_discharge",
          label: "Condition at Discharge",
          type: "select",
          control: "checkboxes",
          options: ["Stable", "Improved", "Referred", "LAMA"],
        },
        { id: "diet", label: "Diet", type: "select", options: ["Normal", "Diabetic", "Low salt", "Soft", "Liquid"] },
        {
          id: "activity",
          label: "Activity",
          type: "multiselect",
          span: "full",
          options: ["Bed rest", "Walk as tolerated", "No heavy lifting", "Physiotherapy"],
        },
        { id: "advice", label: "Advice", type: "textarea", minRows: 3 },
        { id: "follow_up_date", label: "Follow-up Date", type: "date" },
        { id: "warning_signs_explained", label: "Warning signs explained to patient", type: "checkbox" },
        { id: "doctor_signature", label: "Doctor's Name and Signature", type: "text" },
      ],
    },
  ],
};

export const LAB_REQUEST = {
  schemaVersion: 1,
  id: "frm_sample_lab_request",
  title: "Laboratory Investigation Request",
  description: "Lab requisition for inpatients and OPD. Sample form.",
  sections: [
    {
      id: "patient",
      title: "Patient",
      hideTitle: true,
      columns: 3,
      fields: [
        { id: "patient_name", label: "Patient Name", type: "text", required: true },
        { id: "uhid", label: "UHID No.", type: "text", required: true },
        { id: "age", label: "Age", type: "number", unit: "yrs" },
        sexField,
        { id: "ward_opd", label: "Ward / OPD", type: "text" },
        { id: "referring_doctor", label: "Referring Doctor", type: "text" },
        { id: "request_date", label: "Date", type: "date" },
        { id: "request_time", label: "Time", type: "time" },
      ],
    },
    {
      id: "clinical_details",
      title: "Clinical Details",
      columns: 2,
      fields: [
        { id: "clinical_history", label: "Clinical History", type: "textarea", minRows: 2 },
        { id: "provisional_diagnosis", label: "Provisional Diagnosis", type: "text" },
        { id: "fasting", label: "Fasting", type: "toggle" },
        { id: "on_anticoagulants", label: "On anticoagulants", type: "toggle" },
        { id: "pregnancy", label: "Pregnancy", type: "select", control: "radio", options: ["Yes", "No", "NA"] },
        { id: "last_dose", label: "Last anticoagulant dose", type: "number", unitOptions: ["mg", "units", "ml"] },
      ],
    },
    {
      id: "sample",
      title: "Sample",
      columns: 3,
      fields: [
        {
          id: "sample_type",
          label: "Sample Type",
          type: "select",
          options: ["Blood", "Urine", "Stool", "Sputum", "CSF", "Swab", "Other"],
          allowOther: true,
        },
        { id: "priority", label: "Priority", type: "radio", options: ["Routine", "Urgent", "STAT"] },
        { id: "collection_time", label: "Collection Time", type: "time" },
        { id: "collected_by", label: "Collected By", type: "text" },
      ],
    },
    {
      id: "tests_requested",
      title: "Tests Requested",
      columns: 1,
      fields: [
        {
          id: "haematology",
          label: "Haematology",
          type: "multiselect",
          options: ["CBC", "ESR", "PT/INR", "aPTT", "Blood group"],
        },
        {
          id: "biochemistry",
          label: "Biochemistry",
          type: "multiselect",
          options: ["LFT", "RFT", "Lipid profile", "HbA1c", "Electrolytes", "FBS", "PPBS"],
        },
        {
          id: "serology",
          label: "Serology",
          type: "multiselect",
          options: ["HIV", "HBsAg", "HCV", "VDRL", "Dengue NS1"],
        },
        {
          id: "other_tests",
          label: "Other Tests",
          type: "table",
          span: "full",
          minRows: 2,
          columns: [
            { id: "test", label: "Test", type: "text" },
            { id: "specimen", label: "Specimen", type: "select", options: ["Blood", "Urine", "Swab", "Other"] },
            { id: "remarks", label: "Remarks", type: "text" },
          ],
        },
      ],
    },
    {
      id: "for_lab_use",
      title: "For Lab Use",
      columns: 3,
      fields: [
        { id: "received_at", label: "Received At", type: "time" },
        { id: "lab_no", label: "Lab No.", type: "text" },
        { id: "received_by", label: "Received By", type: "text" },
      ],
    },
  ],
};

export const SAMPLE_FORMS = [DISCHARGE_SUMMARY, LAB_REQUEST];

export const SAMPLE_TEMPLATES = {
  [DISCHARGE_SUMMARY.id]: [
    {
      id: "tpl_sample_discharge_advice",
      formId: DISCHARGE_SUMMARY.id,
      name: "Routine discharge advice",
      scope: "section",
      sectionId: "condition_and_advice",
      values: {
        condition_at_discharge: "Stable",
        diet: "Normal",
        activity: ["Walk as tolerated", "No heavy lifting"],
        advice: "Continue medicines as advised.\nReview in OPD with reports.\nReturn to emergency if fever, breathlessness or bleeding.",
        warning_signs_explained: true,
      },
      createdAt: "2026-10-01T09:00:00.000Z",
    },
  ],
  [LAB_REQUEST.id]: [
    {
      id: "tpl_sample_preop_panel",
      formId: LAB_REQUEST.id,
      name: "Pre-op panel",
      scope: "section",
      sectionId: "tests_requested",
      values: {
        haematology: ["CBC", "PT/INR", "aPTT", "Blood group"],
        biochemistry: ["RFT", "FBS", "Electrolytes"],
        serology: ["HIV", "HBsAg", "HCV"],
      },
      createdAt: "2026-10-01T09:00:00.000Z",
    },
  ],
};
