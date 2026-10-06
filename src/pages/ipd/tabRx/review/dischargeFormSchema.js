// Form Studio schema (src/pages/formStudio/engine/schema.js format) for a
// handwritten IPD Discharge Summary. Used only when the backend smart-rx digitizer
// (schemaKey DISCHARGED_SUMMARY) is unavailable: the local form AI proxy reads the
// pages against this schema, and fromFormValues() maps its answer into the review
// values of DISCHARGE_REVIEW_SCHEMA (dischargeReview.js).

const VITALS = [
  ["pulse", "Pulse", "/min"],
  ["bloodPressure", "Blood Pressure", "mmHg"],
  ["temperature", "Temperature", "°F"],
  ["spo2", "SpO2", "%"],
  ["respiratoryRate", "Respiratory Rate", "/min"],
  ["weight", "Weight", "kg"],
  ["height", "Height", "cm"],
  ["rbs", "General RBS", "mg/dl"],
];

export const DISCHARGE_EXAM_ITEMS = [
  "Pallor",
  "Icterus",
  "Clubbing",
  "Cyanosis",
  "Lymphadenopathy",
  "Edema",
  "Hydration",
  "CVS",
  "RS",
  "Abdomen",
  "CNS",
];

const snake = (s) => String(s).replace(/([a-z])([A-Z])/g, "$1_$2").toLowerCase();

const vitalFields = (prefix) =>
  VITALS.map(([key, label, unit]) => ({
    id: `${prefix}_${snake(key)}`,
    label,
    type: key === "bloodPressure" ? "text" : "number",
    ...(key === "bloodPressure" ? {} : { unit }),
  }));

const lines = (id, label, hint) => ({
  id,
  label,
  type: "textarea",
  hint: hint || "One item per line",
});

export const DISCHARGE_FORM_SCHEMA = {
  schemaVersion: 1,
  id: "frm_ipd_discharge_summary",
  title: "Discharge Summary",
  description: "IPD discharge summary written by hand by the treating doctor.",
  sections: [
    {
      id: "diagnosis_and_surgery",
      title: "Diagnosis & Surgery",
      columns: 1,
      fields: [
        lines("provisional_diagnosis", "Provisional Diagnosis"),
        lines("final_diagnosis", "Final Diagnosis"),
        lines("surgeries_performed", "Surgeries Performed", "One surgery per line, with the date if written"),
      ],
    },
    {
      id: "patient_history",
      title: "Patient History",
      columns: 1,
      fields: [
        lines("presenting_complaints", "Presenting Complaints"),
        lines("past_medical_history", "Past Medical History"),
      ],
    },
    {
      id: "examination_at_admission",
      title: "Physical Examination at Admission",
      columns: 3,
      fields: [
        ...vitalFields("admission"),
        ...DISCHARGE_EXAM_ITEMS.map((label) => ({
          id: `exam_${snake(label)}`,
          label,
          type: "text",
        })),
      ],
    },
    {
      id: "course_in_hospital",
      title: "Course in Hospital",
      columns: 1,
      fields: [
        { id: "course_in_hospital", label: "Course in Hospital", type: "textarea" },
        lines("treatment_given", "Treatment Given"),
      ],
    },
    {
      id: "discharge_notes",
      title: "Discharge Notes",
      columns: 3,
      fields: [
        { id: "patient_condition", label: "Condition at Discharge", type: "textarea", span: "full" },
        ...vitalFields("discharge"),
        {
          id: "discharge_medications",
          label: "Discharge Medications",
          type: "table",
          columns: [
            { id: "name", label: "Medicine", type: "text" },
            { id: "dose", label: "Dose", type: "text" },
            { id: "frequency", label: "Frequency", type: "text" },
            { id: "duration", label: "Duration", type: "text" },
            { id: "notes", label: "Notes", type: "text" },
          ],
        },
      ],
    },
    {
      id: "discharge_advice",
      title: "Discharge Advice",
      columns: 1,
      fields: [
        lines("diet", "Diet"),
        lines("physical_activity", "Physical Activity"),
        { id: "warning_signs", label: "When to Seek Urgent Care", type: "textarea" },
        { id: "other_advice", label: "Other Advice", type: "textarea" },
      ],
    },
    {
      id: "follow_up",
      title: "Follow-up",
      columns: 2,
      fields: [
        { id: "follow_up_date", label: "Follow-up Date", type: "text", hint: "As written, e.g. 12 Oct 2026 or After 7 days" },
        { id: "follow_up_doctor", label: "Follow-up With", type: "text" },
        { id: "follow_up_instructions", label: "Follow-up Instructions", type: "textarea", span: "full" },
      ],
    },
  ],
};

const str = (v) => (v == null ? "" : String(v).trim());
const toLines = (v) =>
  (Array.isArray(v) ? v.map(str) : str(v).split(/\n|;/))
    .map((s) => s.replace(/^[-*•\d.)\s]+/, "").trim())
    .filter(Boolean);

const readVitals = (fv, prefix) =>
  Object.fromEntries(VITALS.map(([key]) => [key, str(fv[`${prefix}_${snake(key)}`])]));

// Form AI values (field id -> value) -> discharge review values.
export const fromFormValues = (fv = {}) => ({
  provisionalDiagnosis: toLines(fv.provisional_diagnosis),
  finalDiagnosis: toLines(fv.final_diagnosis),
  surgeriesPerformed: toLines(fv.surgeries_performed),
  presentingComplaints: toLines(fv.presenting_complaints),
  pastMedicalHistory: toLines(fv.past_medical_history),
  admissionVitals: readVitals(fv, "admission"),
  examination: Object.fromEntries(DISCHARGE_EXAM_ITEMS.map((label) => [label, str(fv[`exam_${snake(label)}`])])),
  courseInHospital: str(fv.course_in_hospital),
  treatmentGiven: toLines(fv.treatment_given),
  patientCondition: str(fv.patient_condition),
  dischargeVitals: readVitals(fv, "discharge"),
  dischargeMedications: (Array.isArray(fv.discharge_medications) ? fv.discharge_medications : [])
    .map((row) => ({
      name: str(row?.name),
      dose: str(row?.dose),
      frequency: str(row?.frequency),
      duration: str(row?.duration),
      notes: str(row?.notes),
    }))
    .filter((m) => m.name),
  diet: toLines(fv.diet),
  physicalActivities: toLines(fv.physical_activity),
  warningSigns: str(fv.warning_signs),
  otherAdvice: str(fv.other_advice),
  followUp: { date: str(fv.follow_up_date), doctor: str(fv.follow_up_doctor) },
  followUpNotes: str(fv.follow_up_instructions),
});
