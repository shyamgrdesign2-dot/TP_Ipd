// Prototype structured forms for reviewing digitized Tab Rx entries, one per IPD
// form. Field types:
//   text      single line            textarea  free text
//   vitals    fixed vital inputs     list      bullet items (strings)
//   meds      medication rows        exam      examination items (label -> finding)
//   group     small set of inputs    select    one of options
// `from` lists keys to look for (anywhere) in the AI response when pre-filling.
import {
  DISCHARGE_REVIEW_SCHEMA,
  DISCHARGE_SAMPLE_VALUES,
  readDischargeData,
  toDischargeSummaryData,
} from "./dischargeReview";

export const VITAL_FIELDS = [
  { key: "pulse", label: "Pulse", unit: "/min", from: ["pulse", "pulseRate", "heartRate"] },
  { key: "bloodPressure", label: "Blood Pressure", unit: "mmHg", from: ["bloodPressure", "bp", "blood_press"] },
  { key: "temperature", label: "Temperature", unit: "°F", from: ["temperature", "temp"] },
  { key: "spo2", label: "SpO2", unit: "%", from: ["spo2", "spO2", "oxygenSaturation"] },
  { key: "respiratoryRate", label: "Respiratory Rate", unit: "/min", from: ["respiratoryRate", "rr"] },
  { key: "weight", label: "Weight", unit: "kg", from: ["weight"] },
  { key: "height", label: "Height", unit: "cm", from: ["height"] },
  { key: "rbs", label: "General RBS", unit: "mg/dl", from: ["generalRBS", "rbs", "randomBloodSugar"] },
];

const EXAM_ITEMS = [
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

const vitals = { key: "vitals", title: "Vitals", type: "vitals", from: ["vitals"] };
const examination = {
  key: "examination",
  title: "General Examination",
  type: "exam",
  items: EXAM_ITEMS,
  from: ["examination", "generalExamination", "physicalExamination"],
};
const meds = (title = "Medication") => ({
  key: "medications",
  title,
  type: "meds",
  from: ["medication", "medications", "currentMedication", "currentMedications"],
});

export const REVIEW_SCHEMAS = {
  assessment: [
    vitals,
    { key: "presentingComplaints", title: "Presenting Complaints", type: "list", from: ["presentingComplaints", "chiefComplaint", "complaints", "symptoms"] },
    { key: "historyOfPresentIllness", title: "History of Present Illness", type: "textarea", from: ["historyOfPresentIllness", "hpi"] },
    { key: "pastMedicalHistory", title: "Past Medical History", type: "list", from: ["pastMedicalHistory", "medicalHistory"] },
    meds("Current Medications"),
    examination,
    { key: "provisionalDiagnosis", title: "Provisional Diagnosis", type: "list", from: ["provisionalDiagnosis", "diagnosis"] },
    {
      key: "functionalAssessment",
      title: "Functional Assessment",
      type: "group",
      from: ["functionalAssessment"],
      fields: [
        { key: "bedActivity", label: "Bed Activity", options: ["Independent", "Needs Assistance", "Dependent"] },
        { key: "sitting", label: "Sitting", options: ["Independent", "Needs Assistance", "Dependent"] },
        { key: "ambulation", label: "Ambulation", options: ["Independent", "Needs Assistance", "Dependent"] },
      ],
    },
    { key: "treatmentPlan", title: "Treatment Plan", type: "textarea", from: ["treatmentPlan", "plan"] },
    { key: "additionalNotes", title: "Additional Notes", type: "textarea", from: ["additionalNotes", "notes", "others"] },
  ],
  progress: [
    vitals,
    { key: "chiefComplaint", title: "Chief Complaint", type: "textarea", from: ["chiefComplaint", "complaints"] },
    { key: "findings", title: "Findings", type: "textarea", from: ["findings"] },
    examination,
    { key: "additionalRemarks", title: "Additional Remarks", type: "textarea", from: ["additionalRemarks", "remarks"] },
  ],
  consultantNotes: [
    vitals,
    { key: "clinicalAssessmentPlan", title: "Clinical Assessment & Plan", type: "textarea", from: ["clinicalAssessmentPlan", "assessmentPlan", "plan"] },
    meds(),
    { key: "labInvestigation", title: "Lab Investigation", type: "list", from: ["labInvestigation", "investigations", "tests"] },
    examination,
    {
      key: "fluidBalance",
      title: "Fluid Balance",
      type: "group",
      from: ["fluidBalance"],
      fields: [
        { key: "fluidInput", label: "Input (ml)" },
        { key: "fluidOutput", label: "Output (ml)" },
        { key: "balance", label: "Balance (ml)" },
      ],
    },
    { key: "additionalRemarks", title: "Additional Remarks", type: "textarea", from: ["additionalRemarks", "remarks"] },
  ],
  // OT Notes / Cross Referral use `path` so values land exactly where the existing
  // readable components (SurgeryDetails, OperativeNotes, ReferralInformationView...) read them.
  otNotes: [
    {
      key: "surgeryDetails",
      title: "Surgery Details",
      type: "group",
      path: ["surgeryDetails"],
      fields: [
        { key: "procedureName", label: "Surgery / Procedure Name" },
        { key: "anaesthesiaType", label: "Anaesthesia Type", options: ["General", "Spinal", "Epidural", "Regional", "Local", "Sedation"] },
        { key: "surgeryDate", label: "Surgery Date" },
        { key: "surgeryStartTime", label: "Start Time" },
        { key: "surgeryEndTime", label: "End Time" },
        { key: "diagnosis", label: "Diagnosis" },
      ],
    },
    {
      key: "surgeryTeam",
      title: "Surgery Team",
      type: "group",
      path: ["surgeryTeam"],
      fields: [
        { key: "primarySurgeon", label: "Primary Surgeon" },
        { key: "secondarySurgeon", label: "Secondary Surgeon" },
        { key: "assistant", label: "Assistant" },
        { key: "anaesthesiologist", label: "Anaesthesiologist" },
        { key: "scrubNurse", label: "Scrub Nurse" },
        { key: "floorCirculatingNurse", label: "Floor / Circulating Nurse" },
      ],
    },
    { key: "operativeFindings", title: "Operative Findings", type: "textarea", path: ["operativeNotes", "operativeFindings"] },
    { key: "procedures", title: "Procedures", type: "textarea", path: ["operativeNotes", "procedures"] },
    { key: "operativeAdditionalNotes", title: "Additional Notes", type: "textarea", path: ["operativeNotes", "additionalNotes"] },
    { key: "complicationsSeverity", title: "Complication & Severity", type: "textarea", path: ["intraOperativeNotes", "complicationsSeverity"] },
    { key: "specimensSent", title: "Specimens Sent", type: "textarea", path: ["intraOperativeNotes", "specimensSent"] },
    { key: "implantsUsed", title: "Implants / Prosthetics Used", type: "textarea", path: ["intraOperativeNotes", "implantsUsed"] },
    { key: "postOpDestination", title: "Post-op Destination", type: "text", path: ["postOperativeNotes", "postOpDestination"] },
    { key: "additionalInstructions", title: "Additional Instructions", type: "textarea", path: ["postOperativeNotes", "additionalInstructions"] },
  ],
  crossReferral: [
    {
      key: "referralInformation",
      title: "Referral Information",
      type: "group",
      path: ["referralInformation"],
      fields: [
        { key: "referringDepartment", label: "Referring Department" },
        { key: "referringTo", label: "Referring To", nameObject: true },
        { key: "referralDate", label: "Referral Date" },
      ],
    },
    { key: "reasonForReferral", title: "Reason for Referral", type: "textarea", path: ["referralInformation", "reasonForReferral"] },
    { key: "clinicalAssessment", title: "Clinical Assessment", type: "textarea", path: ["consultantNotes", 0, "clinicalAssessment"] },
    { key: "impression", title: "Impression & Advise", type: "textarea", path: ["consultantNotes", 0, "impression"] },
    { key: "additionalRemarks", title: "Additional Remarks", type: "textarea", path: ["consultantNotes", 0, "additionalRemarks"] },
    { key: "followUp", title: "Follow up", type: "text", path: ["consultantNotes", 0, "followUp"] },
  ],
  // The whole summary, grouped by its sections (see dischargeReview.js).
  dischargeSummary: DISCHARGE_REVIEW_SCHEMA,
};

export const getReviewSchema = (formKey) => REVIEW_SCHEMAS[formKey] || REVIEW_SCHEMAS.progress;

// ---- AI response -> form values ------------------------------------------------

const lc = (s) => String(s || "").toLowerCase();

const slateToText = (v) => {
  if (!Array.isArray(v) || !v.every((n) => n && typeof n === "object" && Array.isArray(n.children))) return null;
  const walk = (n) => (typeof n?.text === "string" ? n.text : (n?.children || []).map(walk).join(""));
  return v.map(walk).join("\n").trim();
};

export const toText = (v) => {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "number") return v === 0 ? "" : String(v);
  if (typeof v === "boolean") return v ? "Yes" : "";
  const slate = slateToText(v);
  if (slate !== null) return slate;
  if (Array.isArray(v)) return v.map(itemText).filter(Boolean).join(", ");
  if (typeof v === "object") {
    if ("title" in v && "value" in v) return [v.title, toText(v.notes)].filter(Boolean).join(". ");
    return Object.entries(v)
      .map(([k, x]) => [k, toText(x)])
      .filter(([, x]) => x)
      .map(([k, x]) => `${k}: ${x}`)
      .join(", ");
  }
  return "";
};

const NAME_KEYS = ["name", "title", "lineItem", "refinedName", "medicineName", "drugName", "investigation_name", "testName", "complaint", "diagnosis", "label"];

function itemText(item) {
  if (item === null || item === undefined) return "";
  if (typeof item !== "object") return toText(item);
  const slate = slateToText(item);
  if (slate !== null) return slate;
  if (["enable", "enabled", "selected", "checked"].some((k) => ["N", false, 0].includes(item[k]))) return "";
  const nameKey = NAME_KEYS.find((k) => typeof item[k] === "string" && item[k].trim());
  return nameKey ? item[nameKey].trim() : toText(item);
}

// Depth-first search for the first non-empty value under any of `keys`.
const findDeep = (data, keys, depth = 0) => {
  if (!data || typeof data !== "object" || depth > 6) return undefined;
  const wanted = keys.map(lc);
  for (const [k, v] of Object.entries(data)) {
    if (wanted.includes(lc(k)) && toText(v)) return v;
  }
  for (const v of Object.values(data)) {
    if (v && typeof v === "object") {
      const hit = findDeep(v, keys, depth + 1);
      if (hit !== undefined) return hit;
    }
  }
  return undefined;
};

const toList = (v) => {
  if (v === undefined) return [];
  if (Array.isArray(v)) {
    const slate = slateToText(v);
    if (slate !== null) return slate.split("\n").map((s) => s.trim()).filter(Boolean);
    return v.map(itemText).filter(Boolean);
  }
  return toText(v).split(/\n|;/).map((s) => s.trim()).filter(Boolean);
};

const toMeds = (v) =>
  (Array.isArray(v) ? v : [])
    .map((m) => {
      if (!m || typeof m !== "object") return { name: toText(m) };
      const s = m.grounding?.[0]?.structuralMedicationData || {};
      return {
        name: itemText(m) || toText(s.name || s.brandName),
        dose: toText(m.dose || m.dosage || s.dose),
        frequency: toText(m.frequency || s.frequency),
        duration: toText(m.duration || s.duration),
        notes: toText(m.notes || m.instructions),
      };
    })
    .filter((m) => m.name);

export const EMPTY_MED = { name: "", dose: "", frequency: "", duration: "", notes: "" };

export const buildInitialValues = (formKey, data) => {
  if (formKey === "assessment" && isAssessmentShaped(data)) return readAssessment(data);
  if (formKey === "dischargeSummary") return readDischargeData(data);
  const schema = getReviewSchema(formKey);
  const values = {};
  schema.forEach((section) => {
    const raw = !data
      ? undefined
      : section.path
      ? getAt(data, section.path)
      : findDeep(data, section.from || [section.key]);
    switch (section.type) {
      case "vitals": {
        const src = raw && typeof raw === "object" ? raw : data || {};
        values.vitals = {};
        VITAL_FIELDS.forEach((f) => {
          values.vitals[f.key] = toText(findDeep(src, f.from));
        });
        break;
      }
      case "list":
        values[section.key] = toList(raw);
        break;
      case "meds":
        values[section.key] = toMeds(raw);
        break;
      case "exam": {
        // Progress / consultant notes store findings under the IPD config ids
        // (e.g. "cynosis", "breast_chest"); items without a slot are kept as
        // "Label: finding" lines in Additional Remarks (see applyReviewToData).
        const remarkLines = richLines(findDeep(data, ["additionalRemarks", "remarks"])) || [];
        values[section.key] = {};
        section.items.forEach((label) => {
          const hit = raw && typeof raw === "object" ? findDeep(raw, examAliases(label)) : undefined;
          let text = toText(hit);
          if (!text && !ASSESSMENT_EXAM_SLOTS[label]) {
            const line = remarkLines.find((l) => examLineRe(label).test(l));
            text = line ? line.replace(examLineRe(label), "").trim() : "";
          }
          values[section.key][label] = text;
        });
        break;
      }
      case "group": {
        values[section.key] = {};
        section.fields.forEach((f) => {
          const v = raw && typeof raw === "object" ? (section.path ? raw[f.key] : findDeep(raw, [f.key])) : undefined;
          values[section.key][f.key] = f.nameObject && v && typeof v === "object" ? toText(v.name) : toText(v);
        });
        break;
      }
      default:
        values[section.key] = toText(raw);
    }
  });
  // Unslotted exam lines written into Additional Remarks belong to the exam section.
  const exam = schema.find((s) => s.type === "exam");
  if (exam && typeof values.additionalRemarks === "string") {
    const unslotted = exam.items.filter((label) => !ASSESSMENT_EXAM_SLOTS[label]);
    values.additionalRemarks = values.additionalRemarks
      .split("\n")
      .filter((line) => !unslotted.some((label) => examLineRe(label).test(line)))
      .join("\n")
      .trim();
  }
  return values;
};

// Keys an exam finding may be stored under (label, label without spaces, config id).
const examAliases = (label) =>
  [label, label.replace(/\s/g, ""), ASSESSMENT_EXAM_SLOTS[label]].filter(Boolean);
const examLineRe = (label) => new RegExp(`^\\s*${label}\\s*:\\s*`, "i");

// ---- helpers for preview -------------------------------------------------------

export const isSectionEmpty = (section, value) => {
  switch (section.type) {
    case "list":
      return !(value || []).some((s) => String(s).trim());
    case "meds":
      return !(value || []).some((m) => m?.name?.trim());
    case "vitals":
    case "exam":
    case "group":
      return !Object.values(value || {}).some((s) => String(s || "").trim());
    default:
      return !String(value || "").trim();
  }
};

// Reviewed data is the backend-shaped object plus { __reviewed, __values }.
export const isReviewedData = (data) => !!data && data.__reviewed === true && !!data.__values;

// ---- review values -> backend-shaped data --------------------------------------
// The digitized output is kept in the same shape the IPD forms save, so the
// existing readable previews (with their section icons) render it unchanged.
// Edits from the review form are written back into that shape.

// Where each section lives when the AI response did not include it.
const DEFAULT_PATHS = {
  assessment: {
    vitals: ["physicalExamination", "vitals"],
    presentingComplaints: ["basicInfo", "presentingComplaints"],
    historyOfPresentIllness: ["basicInfo", "historyOfPresentIllness"],
    pastMedicalHistory: ["basicInfo", "pastMedicalHistory"],
    medications: ["basicInfo", "currentMedications"],
    examination: ["physicalExamination", "examination"],
    provisionalDiagnosis: ["provisionalDiagnosis"],
    functionalAssessment: ["functionalAssessment"],
    treatmentPlan: ["treatmentPlan"],
    additionalNotes: ["additionalNotes"],
  },
  consultantNotes: { medications: ["medication"] },
  otNotes: {},
  crossReferral: { referral: ["referralInformation"] },
  progress: {},
};

const findPath = (data, keys, path = [], depth = 0) => {
  if (!data || typeof data !== "object" || Array.isArray(data) || depth > 6) return null;
  const wanted = keys.map(lc);
  for (const k of Object.keys(data)) {
    if (wanted.includes(lc(k))) return [...path, k];
  }
  for (const [k, v] of Object.entries(data)) {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const hit = findPath(v, keys, [...path, k], depth + 1);
      if (hit) return hit;
    }
  }
  return null;
};

function getAt(obj, path) {
  return path.reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
const setAt = (obj, path, value) => {
  let o = obj;
  path.slice(0, -1).forEach((k, i) => {
    if (!o[k] || typeof o[k] !== "object") o[k] = typeof path[i + 1] === "number" ? [] : {};
    o = o[k];
  });
  o[path[path.length - 1]] = value;
};

export const textToSlate = (text) =>
  String(text || "")
    .split("\n")
    .map((line) => ({ type: "paragraph", children: [{ text: line }] }));

const isSlate = (v) => Array.isArray(v) && v.length > 0 && v.every((n) => n && Array.isArray(n.children));

const writeText = (original, text) => (isSlate(original) || original === undefined ? textToSlate(text) : text);

const writeList = (original, items, nameKey) => {
  const prev = Array.isArray(original) ? original : [];
  return items
    .filter((s) => String(s).trim())
    .map((s) => {
      const match = prev.find((o) => o && typeof o === "object" && itemText(o) === s);
      if (match) return match;
      if (prev.length && typeof prev[0] === "string") return s;
      return { [nameKey || "name"]: s };
    });
};

const writeMeds = (original, meds) => {
  const prev = Array.isArray(original) ? original : [];
  return meds
    .filter((m) => m.name?.trim())
    .map((m) => {
      const match = prev.find((o) => o && typeof o === "object" && itemText(o) === m.name);
      return { ...(match || {}), name: m.name, dose: m.dose, frequency: m.frequency, duration: m.duration, notes: m.notes };
    });
};

export const applyReviewToData = (formKey, raw, values) => {
  const out = JSON.parse(JSON.stringify(raw || {}));
  if (formKey === "assessment") return writeAssessment(out, values || {});
  // Discharge: the summary data shape; `raw` is the digitizer output or the saved
  // written data (its records are reused for unchanged items).
  if (formKey === "dischargeSummary") return toDischargeSummaryData(values || {}, raw);
  const unslottedExam = [];
  let remarksPath = null;
  getReviewSchema(formKey).forEach((section) => {
    const value = values[section.key];
    const path =
      section.path ||
      findPath(out, section.from || [section.key]) ||
      DEFAULT_PATHS[formKey]?.[section.key] || [section.key];
    const original = getAt(out, path);
    switch (section.type) {
      case "vitals": {
        // Canonical IPD vital ids (rbs -> generalRbs), so the readable cards show
        // their labels and units; aliases from the AI response are folded in.
        const target = original && typeof original === "object" ? { ...original } : {};
        VITAL_FIELDS.forEach((f) => {
          const canon = ASSESSMENT_VITAL_KEYS[f.key] || f.key;
          const aliases = [canon, f.key, ...f.from].map(lc);
          Object.keys(target).forEach((k) => {
            if (k !== canon && aliases.includes(lc(k))) delete target[k];
          });
          target[canon] = String(value?.[f.key] || "").trim();
        });
        setAt(out, path, target);
        break;
      }
      case "list":
        setAt(out, path, writeList(original, value || [], section.key === "labInvestigation" ? "investigation_name" : "name"));
        break;
      case "meds":
        setAt(out, path, writeMeds(original, value || []));
        break;
      case "exam": {
        // Findings go to the IPD config ids the readable cards list; items with
        // no slot (Icterus) are appended to Additional Remarks below.
        const target = original && typeof original === "object" ? { ...original } : {};
        section.items.forEach((label) => {
          const text = String(value?.[label] || "").trim();
          const slot = ASSESSMENT_EXAM_SLOTS[label];
          const aliases = examAliases(label).map(lc);
          const prevKey = Object.keys(target).find((k) => aliases.includes(lc(k)));
          const prev = prevKey ? target[prevKey] : undefined;
          Object.keys(target).forEach((k) => {
            if (aliases.includes(lc(k))) delete target[k];
          });
          if (!slot) {
            if (text) unslottedExam.push(`${label}: ${text}`);
            return;
          }
          if (!text) return;
          const base = prev && typeof prev === "object" ? prev : {};
          // The review box shows title + notes together; keep notes only when
          // they are not already part of the edited text.
          const noteText = richToText(base.notes);
          target[slot] = {
            ...base,
            title: text,
            value: EXAM_OPTION_VALUES[lc(text)] || (base.title === text && base.value) || 0,
            notes: noteText && !text.includes(noteText) ? base.notes : textToSlate(""),
          };
        });
        setAt(out, path, target);
        break;
      }
      case "group": {
        const target = original && typeof original === "object" ? { ...original } : {};
        section.fields.forEach((f) => {
          const text = String(value?.[f.key] || "").trim();
          if (f.nameObject) {
            const prev = target[f.key] && typeof target[f.key] === "object" ? target[f.key] : {};
            if (text) target[f.key] = { ...prev, name: text };
            else delete target[f.key];
          } else if (text) {
            target[f.key] = text;
          } else {
            // Empty fields are left out so the readable cards do not show empty labels.
            delete target[f.key];
          }
        });
        // A blank group with no saved shape is not created at all.
        if (Object.keys(target).length || original !== undefined) setAt(out, path, target);
        break;
      }
      case "text":
        setAt(out, path, value || "");
        break;
      default:
        if (section.key === "additionalRemarks") remarksPath = path;
        setAt(out, path, writeText(original, value));
    }
  });
  // Exam findings with no slot in the readable card: "Label: finding" lines at
  // the end of Additional Remarks (read back into the exam section on reopen).
  if (unslottedExam.length && remarksPath) {
    const text = [String(values.additionalRemarks || "").trim(), ...unslottedExam].filter(Boolean).join("\n");
    setAt(out, remarksPath, textToSlate(text));
  }
  return out;
};

// ---- Admission Assessment <-> backend shape ------------------------------------
// The assessment readable view (AssessmentsForm, isEditable=false) is fed through
// useAssessmentDataStore().addDataToStore(data, true), so values are written to the
// exact paths/shapes that hook and the section components read:
//   basicInfo.presentingComplaints     slate rich text (ChiefComplaint, isEmptyRichText)
//   basicInfo.historyOfPresentIllness  slate rich text (HistoryOfPresentIllness)
//   basicInfo.pastMedicalHistory       [{ title, tmmhs_id, tags: [{ title, enable: "Y" }] }] (MedicalHistoryList)
//   basicInfo.currentMedications       [{ name, unitPerDose, frequency, duration, notes,
//                                         grounding: [{ structuralMedicationData }] }]
//                                       (medications without grounding[0] are dropped)
//   physicalExamination.vitals         keyed by VITALS_CONFIG ids (rbs -> generalRbs)
//   physicalExamination.examination    { [configId]: { title, value, notes } } (ExaminationSection)
//   physicalExamination.others         slate; exam findings with no config slot land here
//   provisionalDiagnosis               [{ name, tds_name }] (sanitizeProvisionalDiagnosis)
//   functionalAssessment               { bedActivity, sitting, ambulation, ... } strings
//   treatmentPlan.immediateManagement  slate (TreatmentPlan renders immediate/desired/preventive)
//   additionalNotes.specialInstructions slate (NoteSection renders special/discharge)

const ASSESSMENT_TOP_KEYS = [
  "basicInfo",
  "physicalExamination",
  "functionalAssessment",
  "treatmentPlan",
  "additionalNotes",
  "provisionalDiagnosis",
];

function isAssessmentShaped(data) {
  return !!data && typeof data === "object" && ASSESSMENT_TOP_KEYS.some((k) => data[k] !== undefined);
}

// VITALS_CONFIG ids in utils/locale.js (what Vitals.jsx reads by config.id).
const ASSESSMENT_VITAL_KEYS = {
  pulse: "pulse",
  bloodPressure: "bloodPressure",
  temperature: "temperature",
  spo2: "spo2",
  respiratoryRate: "respiratoryRate",
  weight: "weight",
  height: "height",
  rbs: "generalRbs",
};

// General Examination config ids in IPD.DEFAULT_ASSESSMENTS_FORM_STRUCTURE
// (note the backend id "cynosis"). Items without a slot go to "Others".
const ASSESSMENT_EXAM_SLOTS = {
  Pallor: "pallor",
  Clubbing: "clubbing",
  Cyanosis: "cynosis",
  Lymphadenopathy: "lymphadenopathy",
  Edema: "edema",
  Hydration: "hydration",
  CVS: "cvs",
  RS: "breast_chest",
  Abdomen: "abdomen",
  CNS: "neurological_psychosocial",
};

// Radio option values used by the examination config (label -> value).
const EXAM_OPTION_VALUES = { present: 1, absent: 2, normal: 1, dehydrated: 2, wnl: 1, abnormal: 2 };

const TREATMENT_PLAN_KEYS = ["immediateManagement", "monitoringPlan", "desiredOutcome", "preventiveActions"];
const ADDITIONAL_NOTES_KEYS = ["specialInstructions", "dischargeCriteria"];

const PE = "physicalExamination";

// One line per paragraph / list item (slateToText merges list items into one line).
function richLines(v) {
  if (typeof v === "string") return v.split("\n");
  if (!isSlate(v)) return null;
  const lines = [];
  const leafText = (n) => (typeof n?.text === "string" ? n.text : (n?.children || []).map(leafText).join(""));
  const collect = (nodes) =>
    nodes.forEach((n) => {
      const kids = Array.isArray(n?.children) ? n.children : [];
      if (kids.some((k) => Array.isArray(k?.children))) collect(kids);
      else lines.push(leafText(n));
    });
  collect(v);
  return lines;
}

function richToText(v) {
  const lines = richLines(v);
  return lines ? lines.join("\n").trim() : toText(v);
}

const toRich = (text) => (String(text || "").trim() ? textToSlate(String(text).trim()) : []);

const toBulletedRich = (items) => {
  const clean = (items || []).map((s) => String(s).trim()).filter(Boolean);
  return clean.length
    ? [{ type: "bulleted-list", children: clean.map((t) => ({ type: "list-item", children: [{ text: t }] })) }]
    : [];
};

const asObject = (v) => (v && typeof v === "object" && !Array.isArray(v) ? { ...v } : {});

const medStruct = (m) => m?.grounding?.[0]?.structuralMedicationData || m?.grounding?.[0] || {};
const medName = (m) =>
  toText(m?.name || m?.medicineName || m?.drugName || medStruct(m).name || medStruct(m).tmm_medicine_name || medStruct(m).brandName);

const isMedicalConditionSection = (s) => lc(String(s?.title || "").trim()) === "medical condition" || Number(s?.tmmhs_id) === 2;

function readAssessment(data) {
  const values = {};
  const vitals = asObject(getAt(data, [PE, "vitals"]));
  values.vitals = {};
  VITAL_FIELDS.forEach((f) => {
    const aliases = [ASSESSMENT_VITAL_KEYS[f.key], ...f.from].map(lc);
    const key = Object.keys(vitals).find((k) => aliases.includes(lc(k)) && toText(vitals[k]));
    values.vitals[f.key] = key ? toText(vitals[key]) : "";
  });

  const complaints = getAt(data, ["basicInfo", "presentingComplaints"]);
  const complaintLines = isSlate(complaints) ? richLines(complaints) : null;
  values.presentingComplaints = complaintLines
    ? complaintLines.map((s) => s.trim()).filter(Boolean)
    : toList(complaints);

  values.historyOfPresentIllness = richToText(getAt(data, ["basicInfo", "historyOfPresentIllness"]));

  const pmh = getAt(data, ["basicInfo", "pastMedicalHistory"]);
  const pmhItems = [];
  (Array.isArray(pmh) ? pmh : []).forEach((s) => {
    if (typeof s === "string") pmhItems.push(s.trim());
    else if (Array.isArray(s?.tags)) {
      s.tags.forEach((t) => {
        if (t && t.enable !== "N" && toText(t.title)) pmhItems.push(toText(t.title));
      });
    } else if (s && typeof s === "object" && toText(s.name)) pmhItems.push(toText(s.name));
  });
  values.pastMedicalHistory = [...new Set(pmhItems.filter(Boolean))];

  const meds = getAt(data, ["basicInfo", "currentMedications"]);
  values.medications = (Array.isArray(meds) ? meds : [])
    .map((m) => {
      if (!m || typeof m !== "object") return { ...EMPTY_MED, name: toText(m) };
      const s = medStruct(m);
      return {
        name: medName(m),
        dose: toText(m.dose || m.unitPerDose || m.dosage || s.dose),
        frequency: toText(m.frequency || s.frequency),
        duration: toText(m.duration || s.duration),
        notes: toText(m.notes || m.instructions),
      };
    })
    .filter((m) => m.name);

  const exam = asObject(getAt(data, [PE, "examination"]));
  const othersLines = richLines(getAt(data, [PE, "others"])) || [];
  values.examination = {};
  EXAM_ITEMS.forEach((label) => {
    const slot = ASSESSMENT_EXAM_SLOTS[label] || (exam[lc(label)] ? lc(label) : null);
    const item = slot ? exam[slot] : undefined;
    let text = item && typeof item === "object" ? toText(item.title) || richToText(item.notes) : toText(item);
    if (!text) {
      const re = new RegExp(`^\\s*${label}\\s*:\\s*`, "i");
      const line = othersLines.find((l) => re.test(l));
      text = line ? line.replace(re, "").trim() : "";
    }
    values.examination[label] = text;
  });

  const dx = data.provisionalDiagnosis;
  values.provisionalDiagnosis = Array.isArray(dx)
    ? dx.map((d) => (d && typeof d === "object" ? toText(d.name || d.tds_name) : toText(d))).filter(Boolean)
    : toList(dx);

  const fa = asObject(data.functionalAssessment);
  values.functionalAssessment = {};
  getReviewSchema("assessment")
    .find((s) => s.key === "functionalAssessment")
    .fields.forEach((f) => {
      values.functionalAssessment[f.key] = toText(fa[f.key]);
    });

  const tp = data.treatmentPlan;
  values.treatmentPlan =
    tp && typeof tp === "object" && !Array.isArray(tp)
      ? TREATMENT_PLAN_KEYS.map((k) => richToText(tp[k])).filter(Boolean).join("\n")
      : richToText(tp);

  const notes = data.additionalNotes;
  values.additionalNotes =
    notes && typeof notes === "object" && !Array.isArray(notes)
      ? ADDITIONAL_NOTES_KEYS.map((k) => richToText(notes[k])).filter(Boolean).join("\n")
      : richToText(notes);

  return values;
}

function writeAssessment(out, values) {
  // Vitals: canonical config ids only (aliases such as generalRBS would not render).
  const vitals = asObject(getAt(out, [PE, "vitals"]));
  VITAL_FIELDS.forEach((f) => {
    const canon = ASSESSMENT_VITAL_KEYS[f.key];
    const aliases = [canon, ...f.from].map(lc);
    Object.keys(vitals).forEach((k) => {
      if (k !== canon && aliases.includes(lc(k))) delete vitals[k];
    });
    vitals[canon] = String(values.vitals?.[f.key] || "").trim();
  });
  setAt(out, [PE, "vitals"], vitals);

  // Presenting complaints / HPI: slate rich text.
  setAt(out, ["basicInfo", "presentingComplaints"], toBulletedRich(values.presentingComplaints));
  setAt(out, ["basicInfo", "historyOfPresentIllness"], toRich(values.historyOfPresentIllness));

  // Past medical history: sections with tags; new items go under "Medical Condition".
  const wanted = [...new Set((values.pastMedicalHistory || []).map((s) => String(s).trim()).filter(Boolean))];
  const prevPmh = getAt(out, ["basicInfo", "pastMedicalHistory"]);
  const sections = (Array.isArray(prevPmh) ? prevPmh : [])
    .filter((s) => s && typeof s === "object" && Array.isArray(s.tags))
    .map((s) => ({
      ...s,
      tags: s.tags.filter((t) => t && (t.enable === "N" || wanted.includes(toText(t.title)))),
    }));
  const present = new Set(
    sections.flatMap((s) => s.tags.filter((t) => t.enable !== "N").map((t) => toText(t.title))),
  );
  const toAdd = wanted.filter((s) => !present.has(s));
  if (toAdd.length) {
    let target = sections.find(isMedicalConditionSection);
    if (!target) {
      target = { title: "Medical Condition", tmmhs_id: 2, no_know_history: false, tags: [] };
      sections.push(target);
    }
    target.tags = [
      ...target.tags,
      ...toAdd.map((title) => ({
        title,
        pms_default: 0,
        since: "",
        status: "",
        medication: "",
        note: "",
        enable: "Y",
      })),
    ];
  }
  setAt(
    out,
    ["basicInfo", "pastMedicalHistory"],
    sections.filter((s) => s.tags.length || s.no_know_history),
  );

  // Current medications: addDataToStore drops meds without grounding[0] and takes
  // the name from it, so synthesize the structural record when missing.
  const prevMeds = getAt(out, ["basicInfo", "currentMedications"]);
  const prevList = Array.isArray(prevMeds) ? prevMeds : [];
  setAt(
    out,
    ["basicInfo", "currentMedications"],
    (values.medications || [])
      .filter((m) => m?.name?.trim())
      .map((m) => {
        const name = m.name.trim();
        const match = prevList.find((o) => o && typeof o === "object" && medName(o) === name);
        const g0 = match?.grounding?.[0];
        const hasGrounding = g0 && typeof g0 === "object" && Object.keys(medStruct(match)).length > 0;
        return {
          ...(match || {}),
          name,
          dose: m.dose || "",
          unitPerDose: m.dose || "",
          frequency: m.frequency || "",
          duration: m.duration || "",
          notes: m.notes || "",
          grounding: hasGrounding
            ? match.grounding
            : [{ structuralMedicationData: { name, tmm_medicine_name: name } }],
        };
      }),
  );

  // General examination: config slots, the rest as "Label: finding" lines in Others.
  const exam = asObject(getAt(out, [PE, "examination"]));
  const unslotted = [];
  EXAM_ITEMS.forEach((label) => {
    const text = String(values.examination?.[label] || "").trim();
    const slot = ASSESSMENT_EXAM_SLOTS[label] || (exam[lc(label)] ? lc(label) : null);
    if (!slot) {
      unslotted.push([label, text]);
      return;
    }
    if (!text) {
      delete exam[slot];
      return;
    }
    const prev = exam[slot] && typeof exam[slot] === "object" ? exam[slot] : {};
    const optionValue = EXAM_OPTION_VALUES[lc(text)];
    exam[slot] = {
      ...prev,
      title: text,
      value: optionValue || (prev.title === text && prev.value) || 0,
      notes: richToText(prev.notes) && richToText(prev.notes) !== text ? prev.notes : textToSlate(""),
    };
  });
  setAt(out, [PE, "examination"], exam);
  const prevOthers = (richLines(getAt(out, [PE, "others"])) || []).filter(
    (line) => !unslotted.some(([label]) => new RegExp(`^\\s*${label}\\s*:`, "i").test(line)),
  );
  const othersLines = [
    ...prevOthers,
    ...unslotted.filter(([, text]) => text).map(([label, text]) => `${label}: ${text}`),
  ].filter((line) => line.trim());
  setAt(out, [PE, "others"], othersLines.length ? textToSlate(othersLines.join("\n")) : []);

  // Provisional diagnosis: sanitizeProvisionalDiagnosis maps name -> tds_name.
  const prevDx = Array.isArray(out.provisionalDiagnosis) ? out.provisionalDiagnosis : [];
  out.provisionalDiagnosis = (values.provisionalDiagnosis || [])
    .map((s) => String(s).trim())
    .filter(Boolean)
    .map((name) => {
      const match = prevDx.find((d) => d && typeof d === "object" && toText(d.name || d.tds_name) === name);
      return match ? { ...match, name, tds_name: name } : { name, tds_name: name, icd_code: "", notes: "" };
    });

  // Functional assessment: plain strings under the field ids.
  const fa = asObject(out.functionalAssessment);
  getReviewSchema("assessment")
    .find((s) => s.key === "functionalAssessment")
    .fields.forEach((f) => {
      fa[f.key] = values.functionalAssessment?.[f.key] || "";
    });
  out.functionalAssessment = fa;

  // Treatment plan / additional notes: one textarea each, written to the first
  // rendered sub-field (reading joins all sub-fields, so nothing is lost).
  const tp = asObject(out.treatmentPlan);
  TREATMENT_PLAN_KEYS.forEach((k) => {
    tp[k] = [];
  });
  tp.immediateManagement = toRich(values.treatmentPlan);
  out.treatmentPlan = tp;

  const notes = asObject(out.additionalNotes);
  ADDITIONAL_NOTES_KEYS.forEach((k) => {
    notes[k] = [];
  });
  notes.specialInstructions = toRich(values.additionalNotes);
  out.additionalNotes = notes;

  return out;
}

// ---- Prototype sample data ---------------------------------------------------------
// Realistic filler per form so a digitized entry always shows content in the
// Digital tab while the AI output is empty or unavailable (prototype only).
const SAMPLE_VITALS = {
  pulse: "88",
  bloodPressure: "132/84",
  temperature: "99.2",
  spo2: "97",
  respiratoryRate: "18",
  weight: "68",
  height: "165",
  rbs: "142",
};

const SAMPLE_EXAM = {
  Pallor: "Absent",
  Icterus: "Absent",
  Clubbing: "Absent",
  Cyanosis: "Absent",
  Lymphadenopathy: "Absent",
  Edema: "Mild pedal edema",
  Hydration: "Adequate",
  CVS: "S1 S2 heard, no murmur",
  RS: "Bilateral air entry equal, fine basal crepts",
  Abdomen: "Soft, non-tender",
  CNS: "Conscious, oriented",
};

const SAMPLE_MEDS = [
  { name: "Tab Paracetamol 650 mg", dose: "1 tab", frequency: "1-1-1", duration: "5 days", notes: "After food" },
  { name: "Inj Ceftriaxone 1 g", dose: "1 g IV", frequency: "1-0-1", duration: "5 days", notes: "" },
  { name: "Tab Pantoprazole 40 mg", dose: "1 tab", frequency: "1-0-0", duration: "7 days", notes: "Before breakfast" },
];

export const SAMPLE_VALUES = {
  assessment: {
    vitals: SAMPLE_VITALS,
    presentingComplaints: ["Fever for 3 days", "Productive cough", "Breathlessness on exertion"],
    historyOfPresentIllness:
      "Fever, high grade with chills, for 3 days. Cough with yellowish sputum. Breathlessness on climbing stairs for 1 day. No chest pain.",
    pastMedicalHistory: ["Type 2 diabetes mellitus, 6 years", "Hypertension, 4 years"],
    medications: SAMPLE_MEDS,
    examination: SAMPLE_EXAM,
    provisionalDiagnosis: ["Community acquired pneumonia", "Type 2 DM, uncontrolled"],
    functionalAssessment: { bedActivity: "Independent", sitting: "Independent", ambulation: "Needs Assistance" },
    treatmentPlan: "IV antibiotics, antipyretics, sugar charting 6 hourly, chest X-ray and CBC, review with reports.",
    additionalNotes: "Relatives counselled about the condition and plan.",
  },
  progress: {
    vitals: SAMPLE_VITALS,
    chiefComplaint: "Fever reduced since morning, cough persists. Slept well.",
    findings: "Afebrile since 6 AM. Chest: fine basal crepts, reduced from yesterday. Sugars 140 to 180 mg/dl.",
    examination: SAMPLE_EXAM,
    additionalRemarks: "Continue IV antibiotics. Review chest X-ray tomorrow.",
  },
  consultantNotes: {
    vitals: SAMPLE_VITALS,
    clinicalAssessmentPlan:
      "Improving community acquired pneumonia. Continue ceftriaxone, add nebulisation. Step down to oral antibiotics after 48 hours afebrile.",
    medications: SAMPLE_MEDS,
    labInvestigation: ["CBC", "CRP", "Chest X-ray PA view", "HbA1c"],
    examination: SAMPLE_EXAM,
    fluidBalance: { fluidInput: "2200", fluidOutput: "1800", balance: "+400" },
    additionalRemarks: "Plan discharge in 2 to 3 days if clinically stable.",
  },
  otNotes: {
    surgeryDetails: {
      procedureName: "Laparoscopic cholecystectomy",
      anaesthesiaType: "General",
      surgeryDate: "29 Sep 2026",
      surgeryStartTime: "10:30 AM",
      surgeryEndTime: "11:45 AM",
      diagnosis: "Symptomatic cholelithiasis",
    },
    surgeryTeam: {
      primarySurgeon: "Dr Sheela BR",
      secondarySurgeon: "Dr Arun Kumar",
      assistant: "Dr Meera N",
      anaesthesiologist: "Dr Rahul Menon",
      scrubNurse: "Sr. Anitha",
      floorCirculatingNurse: "Sr. Divya",
    },
    operativeFindings: "Distended gall bladder with multiple calculi. No adhesions. CBD normal calibre.",
    procedures: "Four port laparoscopic cholecystectomy. Cystic duct and artery clipped and divided. Gall bladder retrieved in endobag.",
    operativeAdditionalNotes: "Haemostasis secured. Ports closed.",
    complicationsSeverity: "None",
    specimensSent: "Gall bladder for histopathology",
    implantsUsed: "None",
    postOpDestination: "Post-op ward",
    additionalInstructions: "NPO for 6 hours, then clear liquids. IV analgesics. Early ambulation.",
  },
  crossReferral: {
    referralInformation: { referringDepartment: "General Medicine", referringTo: "Dr Kavya Rao (Cardiology)", referralDate: "29 Sep 2026" },
    reasonForReferral: "New onset atrial fibrillation on ECG. Kindly evaluate and advise on rate control and anticoagulation.",
    clinicalAssessment: "Irregularly irregular pulse, rate 110/min. BP stable. No signs of failure.",
    impression: "AF with fast ventricular rate. Start Tab Metoprolol 25 mg BD. 2D echo advised.",
    additionalRemarks: "Will review with echo report.",
    followUp: "After 2 days",
  },
  dischargeSummary: { ...readDischargeData({}), ...DISCHARGE_SAMPLE_VALUES },
};

const clone = (v) => JSON.parse(JSON.stringify(v));

// Full sample record for a form.
export const sampleValuesFor = (formKey) => clone(SAMPLE_VALUES[formKey] || SAMPLE_VALUES.progress);

// Fill only the sections that are still empty; keeps anything the AI or doctor wrote.
export const fillEmptyWithSample = (formKey, values = {}) => {
  const sample = sampleValuesFor(formKey);
  const next = { ...values };
  getReviewSchema(formKey).forEach((section) => {
    if (isSectionEmpty(section, next[section.key]) && sample[section.key] !== undefined) {
      next[section.key] = sample[section.key];
    }
  });
  return next;
};

// Medication rows with a dose / frequency / notes but no medicine name: they would
// be dropped on save, so the review page flags them and blocks Save.
export const isNamelessMed = (m) =>
  !!m && !String(m.name || "").trim() && ["dose", "frequency", "duration", "notes"].some((k) => String(m[k] || "").trim());

export const hasNamelessMeds = (formKey, values = {}) =>
  getReviewSchema(formKey).some(
    (section) => section.type === "meds" && (values[section.key] || []).some(isNamelessMed),
  );

export const isFormEmpty = (formKey, values = {}) =>
  getReviewSchema(formKey).every((section) => isSectionEmpty(section, values[section.key]));
