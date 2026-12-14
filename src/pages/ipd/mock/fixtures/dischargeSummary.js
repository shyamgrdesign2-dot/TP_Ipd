/**
 * Discharge Summary fixtures for the IPD local mock mode. Dev-only design-testing data.
 * Every name is fictional (MOCK_DOCTORS / MOCK_PATIENTS from ./common).
 *
 * Shapes are derived from the consuming code:
 *   src/api/services/ipd/ApiDischargeSummary.js        endpoints
 *   src/redux/ipd/dischargeSummarySlice.js              GET / versions / history / mutations
 *   src/utils/dischargeDataMapper.js                    GET body -> redux (section item shapes)
 *   src/hooks/useDischargeSummaryRequestData.js         PUT body (what saves send back)
 *   src/utils/dischargeSummaryBody.js                   revisionDraft + write-form keys
 *   src/components/PDFGenerator/sections/discharge/**   read-only + print rendering
 *   src/pages/ipd/patientDetails/patientDetails.jsx     workflow / versions / CTA gating
 *   src/pages/ipd/tabRx/** + v2/handwritten/**          handwritten (stylus) summary
 *
 * Workflow chosen (both patients): the live document is edition v0, APPROVED earlier on
 * 7 Dec, and a revision v1 is open as a DRAFT (revisionDraft.status "Draft"). That gives the
 * version picker two editions (v1 Draft on screen, v0 Approved opens the printable history
 * preview), a "Draft" status chip, Edit Summary enabled (the draft edition is editable), the
 * "Send New Version For Approval" primary CTA (or "Approve Discharge Summary" when the viewer is
 * the admitting doctor), print enabled (printEnabled true), and nothing locked
 * (billingCleared / finallyDischarged false, patient still admitted).
 *
 * The edition history is kept on the document itself under workflow.audit.editions. `workflow`
 * is a workflow-envelope key (stripped from every clinical PUT body by clinicalDischargeBody),
 * and no screen reads workflow.audit, so it never leaks into the UI.
 */
import { at, findMockPatient, MOCK_DOCTORS, MOCK_PATIENTS, mockId, pageFiles } from "./common";

/* ------------------------------------------------------------------------------------------ */
/* Constants                                                                                  */
/* ------------------------------------------------------------------------------------------ */

/** Live document / revision draft status values (what the GET payload carries). */
export const DISCHARGE_STATUS = Object.freeze({
  DRAFT: "Draft",
  PENDING: "Pending",
  APPROVED: "Approved",
  REVOKED: "Revoked",
});

/** Edition status values (what GET /discharged-summary/versions carries per edition). */
export const EDITION_STATUS = Object.freeze({
  DRAFT: "DRAFT",
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REVOKED: "REVOKED",
});

/** Response messages the slice compares against (updateDischargeSummaryData). */
export const DISCHARGE_MESSAGES = Object.freeze({
  created: "discharge summary created successfully.",
  updated: "discharge summary updated successfully.",
});

/** Handwritten (TabRx Write Form) keys for the stylus patient. */
export const DISCHARGE_WRITE_FORM = Object.freeze({
  formKey: "dischargeSummary",
  smartIpdUuid: "ipdmock-stylus-ds",
  prescoTemplateId: "ipdmock-tpl-dischargeSummary",
  templateTitle: "Discharge Summary (Demo)",
  smartIpdFiles: Object.freeze(pageFiles("stylus-ds", 2)),
});

/**
 * GET /discharged-summary/mock-values: the search options of the Diet and Physical Activities
 * pickers (DietPickerTable / PhysicalActivitiesPickerTable read `result.data.diet` and
 * `result.data.physicalActivities`). Not patient specific.
 */
export const DISCHARGE_MOCK_VALUES = Object.freeze({
  diet: [
    { id: 1, name: "Diabetic diet", note: "Measured carbohydrate portions" },
    { id: 2, name: "Low-fat diet", note: "Avoid fried and oily food" },
    { id: 3, name: "Low-salt diet", note: "Less than 5 g salt per day" },
    { id: 4, name: "High-protein diet", note: "For wound healing" },
    { id: 5, name: "Soft diet", note: "For 1 week" },
    { id: 6, name: "Small frequent meals", note: "5 to 6 meals a day" },
    { id: 7, name: "High-fiber diet", note: "Fruits, vegetables, whole grains" },
    { id: 8, name: "Clear liquid diet", note: "First 24 hours" },
    { id: 9, name: "Full diet", note: "As tolerated" },
    { id: 10, name: "Renal diet", note: "Avoid high potassium foods" },
  ],
  physicalActivities: [
    { id: 11, name: "Gradual walking", note: "10 minutes, 3 times a day" },
    { id: 12, name: "Avoid heavy lifting", note: "Nothing over 5 kg for 4 weeks" },
    { id: 13, name: "Non weight bearing on operated foot", note: "Use walker" },
    { id: 14, name: "Leg elevation", note: "While sitting or lying" },
    { id: 15, name: "Breathing exercises", note: "Incentive spirometry 10 times an hour" },
    { id: 16, name: "Climbing stairs", note: "Only after 1 week" },
    { id: 17, name: "Physiotherapy guided exercises", note: "As advised" },
    { id: 18, name: "Avoid driving", note: "For 2 weeks" },
    { id: 19, name: "Light stretching", note: "5 minutes twice a day" },
    { id: 20, name: "Bed rest", note: "Strict bed rest for 2 days" },
  ],
});

/** GET /discharged-summary/mock-values response (thunk reads `result.data`). */
export const buildDischargeMockValues = () => ({ data: clone(DISCHARGE_MOCK_VALUES) });

/** GET /genx2/mrd/legal-hold?admissionId= response (only read as `res.legalHold === true`). */
export const buildMrdLegalHold = (admissionId) => ({
  admissionId: admissionId || null,
  legalHold: false,
});

/* ------------------------------------------------------------------------------------------ */
/* Small helpers                                                                              */
/* ------------------------------------------------------------------------------------------ */

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-08" -> "8 Dec 2026" (the DS date display format, D MMM YYYY). */
const dayLabel = (day) => {
  const [y, m, d] = String(day).split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

/** Slate paragraph(s). */
const rt = (...lines) => lines.map((text) => ({ type: "paragraph", children: [{ text }] }));

/** Slate bulleted list. */
const rtList = (items) => [
  {
    type: "bulleted-list",
    children: items.map((text) => ({ type: "list-item", children: [{ text }] })),
  },
];

/** A MOCK_DOCTORS entry as the DS doctor chip shape ({ id, name, speciality }). */
const docRef = (doc) => ({ id: doc.id, name: doc.name, speciality: doc.department });

/** Same, for OT team lists (OT notes store people as { id, name }). */
const person = (doc) => ({ id: doc.id, name: doc.name });

const resolveKey = (patientKey) => {
  if (MOCK_PATIENTS[patientKey]) return patientKey;
  const found = findMockPatient(patientKey);
  if (found) return found.key;
  throw new Error(`ipd mock: unknown discharge summary patient "${patientKey}"`);
};

const nowIso = () => new Date().toISOString();

const parseBody = (body) => {
  if (body == null || body === "") return {};
  if (typeof body === "string") {
    try {
      return JSON.parse(body);
    } catch (e) {
      return {};
    }
  }
  return body;
};

/* ------------------------------------------------------------------------------------------ */
/* Medication rows (prescription slice shape, read by CurrentMedications + MedicationTable)   */
/* ------------------------------------------------------------------------------------------ */

const UNITS = {
  tablet: { tmu_id: 2, tmu_title: "Tablets" },
  capsule: { tmu_id: 3, tmu_title: "Capsules" },
  unit: { tmu_id: 5, tmu_title: "Units" },
};

/**
 * @param {object} m
 * @param {string} m.id tmm id
 * @param {string} m.name brand / display name
 * @param {string} m.generic generic composition
 * @param {"tablet"|"capsule"|"unit"} m.unit
 * @param {string} m.dose dose label, eg "1 Tablet" or "20 Units"
 * @param {number[]} m.freq morning, afternoon, evening, night counts
 * @param {string} m.freqName frequency label
 * @param {string} m.days number of days, or "" when durationType is "to be continued"
 * @param {string} m.durationType "day(s)" | "week(s)" | "to be continued"
 * @param {string} m.time tmm_time id
 * @param {string} m.timeName timing label
 * @param {string} m.remarks instructions
 * @param {string} m.qty display quantity
 */
const med = (m) => {
  const unit = UNITS[m.unit];
  const [morning, afternoon, evening, night] = m.freq;
  return {
    tmm_id: m.id,
    tmm_medicine_name: m.name,
    tmm_generic: m.generic,
    tmm_company: "Demo Pharma Pvt. Ltd.",
    tmm_type: m.unit === "unit" ? "8" : "5",
    tmm_days: m.days,
    tmm_duration_type: m.durationType,
    tmm_days_duration_type: m.durationType,
    tmm_dosage: m.dose,
    tmm_dosage_unit_name: m.dose,
    tmm_unit: unit.tmu_id,
    tmu_id: unit.tmu_id,
    tmm_unit_name: unit.tmu_title,
    medicineUnit: [unit],
    tcm_tmm_freq_morning: String(morning),
    tcm_tmm_freq_afternoon: String(afternoon),
    tcm_tmm_freq_evening: String(evening),
    tcm_tmm_freq_night: String(night),
    tmf_block: 0,
    tmf_block_val: String(morning + afternoon + evening + night),
    tmm_freq_type: "2",
    tmm_freq_type_name: m.freqName,
    tmm_time: m.time,
    tmm_time_name: m.timeName,
    tmm_remarks: m.remarks,
    display_qty: m.qty,
    is_dosage_decimal: 0,
    tcm_tmr_type: "M",
    pms_default: 0,
    objectID: `ipdmock-med-${m.id}`,
    unique_id: `ipdmock-med-${m.id}`,
  };
};

/* ------------------------------------------------------------------------------------------ */
/* Clinical content: STYLUS (58 M, cholecystitis + choledocholithiasis)                       */
/* ------------------------------------------------------------------------------------------ */

const STYLUS_LABS_ADMISSION = {
  date: "2026-12-01",
  inputs: [
    { reportName: "Complete Blood Count - CBC", testName: "Haemoglobin (Hb)", value: "13.2", arrowDirection: "", units: "g/dL", refRange: { isConditional: false, ranges: [{ gender: "ALL", value: "", min: "13", max: "17", unit: "g/dL" }] } },
    { reportName: "Complete Blood Count - CBC", testName: "Total Leucocyte Count (TLC)", value: "14800", arrowDirection: "up", units: "/cumm", refRange: { isConditional: false, ranges: [{ gender: "ALL", value: "", min: "4000", max: "11000", unit: "/cumm" }] } },
    { reportName: "Liver Function Test - LFT", testName: "Total Bilirubin", value: "3.4", arrowDirection: "up", units: "mg/dL", refRange: { isConditional: false, ranges: [{ gender: "ALL", value: "", min: "0.3", max: "1.2", unit: "mg/dL" }] } },
    { reportName: "Liver Function Test - LFT", testName: "Direct Bilirubin", value: "2.6", arrowDirection: "up", units: "mg/dL", refRange: { isConditional: false, ranges: [{ gender: "ALL", value: "", min: "0", max: "0.3", unit: "mg/dL" }] } },
    { reportName: "Liver Function Test - LFT", testName: "Alkaline Phosphatase (ALP)", value: "412", arrowDirection: "up", units: "U/L", refRange: { isConditional: false, ranges: [{ gender: "ALL", value: "", min: "44", max: "147", unit: "U/L" }] } },
    { reportName: "Liver Function Test - LFT", testName: "SGPT (ALT)", value: "168", arrowDirection: "up", units: "U/L", refRange: { isConditional: false, ranges: [{ gender: "ALL", value: "", min: "7", max: "56", unit: "U/L" }] } },
    { reportName: "Blood Sugar", testName: "Random Blood Sugar", value: "268", arrowDirection: "up", units: "mg/dL", refRange: { isConditional: false, ranges: [{ gender: "ALL", value: "", min: "70", max: "140", unit: "mg/dL" }] } },
  ],
};

const STYLUS_LABS_POST_ERCP = {
  date: "2026-12-03",
  inputs: [
    { reportName: "Complete Blood Count - CBC", testName: "Haemoglobin (Hb)", value: "12.9", arrowDirection: "down", units: "g/dL" },
    { reportName: "Complete Blood Count - CBC", testName: "Total Leucocyte Count (TLC)", value: "10900", arrowDirection: "", units: "/cumm" },
    { reportName: "Liver Function Test - LFT", testName: "Total Bilirubin", value: "1.6", arrowDirection: "up", units: "mg/dL" },
    { reportName: "Liver Function Test - LFT", testName: "Direct Bilirubin", value: "0.9", arrowDirection: "up", units: "mg/dL" },
    { reportName: "Liver Function Test - LFT", testName: "Alkaline Phosphatase (ALP)", value: "236", arrowDirection: "up", units: "U/L" },
    { reportName: "Liver Function Test - LFT", testName: "SGPT (ALT)", value: "84", arrowDirection: "up", units: "U/L" },
    { reportName: "Blood Sugar", testName: "Random Blood Sugar", value: "182", arrowDirection: "up", units: "mg/dL" },
  ],
};

const STYLUS_LABS_PRE_DISCHARGE = {
  date: "2026-12-07",
  inputs: [
    { reportName: "Complete Blood Count - CBC", testName: "Haemoglobin (Hb)", value: "12.8", arrowDirection: "down", units: "g/dL" },
    { reportName: "Complete Blood Count - CBC", testName: "Total Leucocyte Count (TLC)", value: "8200", arrowDirection: "", units: "/cumm" },
    { reportName: "Liver Function Test - LFT", testName: "Total Bilirubin", value: "0.9", arrowDirection: "", units: "mg/dL" },
    { reportName: "Liver Function Test - LFT", testName: "Direct Bilirubin", value: "0.3", arrowDirection: "", units: "mg/dL" },
    { reportName: "Liver Function Test - LFT", testName: "Alkaline Phosphatase (ALP)", value: "138", arrowDirection: "", units: "U/L" },
    { reportName: "Liver Function Test - LFT", testName: "SGPT (ALT)", value: "42", arrowDirection: "", units: "U/L" },
    { reportName: "Blood Sugar", testName: "Random Blood Sugar", value: "142", arrowDirection: "up", units: "mg/dL" },
  ],
};

const stylusMedications = () => [
  med({ id: "ipdmock-tmm-5101", name: "Tab Augmentin 625 Duo", generic: "Amoxicillin (500mg) + Clavulanic Acid (125mg)", unit: "tablet", dose: "1 Tablet", freq: [1, 0, 0, 1], freqName: "Twice a day", days: "5", durationType: "day(s)", time: "2", timeName: "After Food", remarks: "Complete the full course", qty: "10" }),
  med({ id: "ipdmock-tmm-5102", name: "Tab Pan 40", generic: "Pantoprazole (40mg)", unit: "tablet", dose: "1 Tablet", freq: [1, 0, 0, 0], freqName: "Once a day", days: "14", durationType: "day(s)", time: "1", timeName: "Before Food", remarks: "30 minutes before breakfast", qty: "14" }),
  med({ id: "ipdmock-tmm-5103", name: "Tab Dolo 650", generic: "Paracetamol (650mg)", unit: "tablet", dose: "1 Tablet", freq: [1, 1, 0, 1], freqName: "Thrice a day", days: "5", durationType: "day(s)", time: "2", timeName: "After Food", remarks: "Only if pain or fever", qty: "15" }),
  med({ id: "ipdmock-tmm-5104", name: "Tab Udiliv 300", generic: "Ursodeoxycholic Acid (300mg)", unit: "tablet", dose: "1 Tablet", freq: [1, 0, 0, 1], freqName: "Twice a day", days: "4", durationType: "week(s)", time: "2", timeName: "After Food", remarks: "Till review", qty: "56" }),
  med({ id: "ipdmock-tmm-5105", name: "Tab Glycomet 500 SR", generic: "Metformin (500mg)", unit: "tablet", dose: "1 Tablet", freq: [1, 0, 0, 1], freqName: "Twice a day", days: "", durationType: "to be continued", time: "2", timeName: "After Food", remarks: "Continue regular medicine", qty: "60" }),
  med({ id: "ipdmock-tmm-5106", name: "Tab Amaryl 1", generic: "Glimepiride (1mg)", unit: "tablet", dose: "1 Tablet", freq: [1, 0, 0, 0], freqName: "Once a day", days: "", durationType: "to be continued", time: "1", timeName: "Before Food", remarks: "Skip if not eating", qty: "30" }),
  med({ id: "ipdmock-tmm-5107", name: "Tab Telma 40", generic: "Telmisartan (40mg)", unit: "tablet", dose: "1 Tablet", freq: [1, 0, 0, 0], freqName: "Once a day", days: "", durationType: "to be continued", time: "2", timeName: "After Food", remarks: "Continue regular medicine", qty: "30" }),
];

const stylusBody = (edition) => {
  const p = MOCK_PATIENTS.stylus;
  const D = MOCK_DOCTORS;
  const revision = edition >= 1;
  const finalDiagnosis = [
    { key: "ipdmock-stylus-fdx-1", objectID: "ipdmock-stylus-fdx-1", tds_id: 910421, tds_name: "Acute calculous cholecystitis with choledocholithiasis", icd_code: "K80.42", notes: "Managed with ERCP and stenting, then laparoscopic cholecystectomy" },
    { key: "ipdmock-stylus-fdx-2", objectID: "ipdmock-stylus-fdx-2", tds_id: 910422, tds_name: "Type 2 diabetes mellitus", icd_code: "E11.9", notes: "8 years, on oral agents, controlled at discharge" },
    { key: "ipdmock-stylus-fdx-3", objectID: "ipdmock-stylus-fdx-3", tds_id: 910423, tds_name: "Essential hypertension", icd_code: "I10", notes: "5 years, controlled on telmisartan" },
  ];
  const provisionalDiagnosis = [
    { key: "ipdmock-stylus-pdx-1", objectID: "ipdmock-stylus-pdx-1", tds_id: 910431, tds_name: "Acute cholecystitis", icd_code: "K81.0", notes: "USG: distended gallbladder with calculi, wall 5 mm" },
    { key: "ipdmock-stylus-pdx-2", objectID: "ipdmock-stylus-pdx-2", tds_id: 910432, tds_name: "Obstructive jaundice, suspected choledocholithiasis", icd_code: "K83.1", notes: "CBD 9 mm on USG, bilirubin 3.4 mg/dL" },
  ];
  const surgeriesPerformed = [
    { procedureName: ["ERCP with sphincterotomy, CBD stone extraction and stenting"], surgeryDate: "2 Dec 2026", surgeryStartTime: "11:00 AM", surgeryEndTime: "11:50 AM", otNoteId: mockId("ot", "stylus", 1) },
    { procedureName: ["Laparoscopic cholecystectomy"], surgeryDate: "4 Dec 2026", surgeryStartTime: "9:30 AM", surgeryEndTime: "11:00 AM", otNoteId: mockId("ot", "stylus", 2) },
  ];
  const chronologicalSummary = [
    { day: "Day 1", date: at("2026-12-01", "9:40 AM"), type: "paragraph", module: "Assessment", subModule: "Admission Assessment", children: [{ text: "Admitted with right upper abdominal pain for 3 days, fever and jaundice. USG and MRCP showed calculous cholecystitis with an 8 mm distal CBD stone. Started on IV piperacillin-tazobactam, IV fluids, nil by mouth and insulin sliding scale." }] },
    { day: "Day 2", date: at("2026-12-02", "11:00 AM"), type: "paragraph", module: "OT Notes", subModule: "Surgery Details", children: [{ text: "Cardiology cleared for anaesthesia (moderate risk). ERCP with sphincterotomy, CBD stone extraction and 10 Fr plastic stent placement by Dr. Vivek Menon under MAC. Uneventful." }] },
    { day: "Day 3", date: at("2026-12-03", "9:30 AM"), type: "paragraph", module: "Progress Notes", subModule: "Progress Note", children: [{ text: "Afebrile, bilirubin down to 1.6 mg/dL. Oral liquids started. Sugars 160 to 190 mg/dL on insulin." }] },
    { day: "Day 4", date: at("2026-12-04", "9:30 AM"), type: "paragraph", module: "OT Notes", subModule: "Surgery Details", children: [{ text: "Laparoscopic cholecystectomy under GA. Oedematous gallbladder with multiple calculi, critical view of safety achieved, subhepatic drain placed." }] },
    { day: "Day 5", date: at("2026-12-05", "9:15 AM"), type: "paragraph", module: "Progress Notes", subModule: "Progress Note", children: [{ text: "Drain 40 ml serous. Soft diet tolerated. Ambulating with support." }] },
    { day: "Day 6", date: at("2026-12-06", "10:00 AM"), type: "paragraph", module: "Consultant Notes", subModule: "Clinical Assessment", children: [{ text: "Drain removed. Port sites healthy. Oral antidiabetics restarted, insulin stopped." }] },
  ];
  if (revision) {
    chronologicalSummary.push({ day: "Day 7", date: at("2026-12-07", "9:00 AM"), type: "paragraph", module: "Laboratory Report", subModule: "Liver Function Test", children: [{ text: "LFT normalised (bilirubin 0.9 mg/dL). Switched to oral antibiotics. Fit for discharge on 8 Dec." }] });
  }
  const followUp = [
    { id: "ipdmock-stylus-fu-1", followUpInput: "1 Week", date: "15 Dec 2026", doctor: [docRef(D.arjun)], dateOptions: [] },
  ];
  if (revision) {
    followUp.push({ id: "ipdmock-stylus-fu-2", followUpInput: "8 Weeks", date: "2 Feb 2027", doctor: [docRef(D.vivek)], dateOptions: [] });
  }
  const labResults = revision
    ? [STYLUS_LABS_ADMISSION, STYLUS_LABS_POST_ERCP, STYLUS_LABS_PRE_DISCHARGE]
    : [STYLUS_LABS_ADMISSION, STYLUS_LABS_POST_ERCP];

  return {
    assessmentId: mockId("assessment", "stylus"),
    assessmentLastUpdateAt: at("2026-12-01", "11:15 AM"),
    date: at("2026-12-07", "10:20 AM"),
    dateOfDischarge: dayLabel(p.plannedDischargeDay),
    timeOfDischarge: "11:00 AM",
    plannedDischargeDate: dayLabel(p.plannedDischargeDay),
    dischargeType: "Normal",
    dischargeSummaryType: "Normal",
    dischargeRemarks: "Planned discharge after ERCP and laparoscopic cholecystectomy, recovering well",
    patientInformation: {
      patientName: p.name,
      patientId: p.patientId,
      age: String(p.age),
      gender: p.gender,
      contactNumber: p.contact,
      admissionId: p.admissionId,
      admissionDate: p.admittedOn,
      wardBedNo: `${p.ward.title} - ${p.room.title}`,
      address: p.address,
      bloodGroup: p.bloodGroup,
      dischargeSummaryNo: "DS-DEMO-0001",
      dischargeType: "Normal",
      dateOfDischarge: dayLabel(p.plannedDischargeDay),
      timeOfDischarge: "11:00 AM",
      doctorName: D.arjun.name,
      mrnNo: p.uhid,
      admissionNo: p.admissionNo,
      payer: p.insurance.payer,
      payerType: "Insurance",
      abhaId: "demostylus@abdm",
      abhaRegistrationNumber: "91-0000-0000-0001",
      pmjayId: "Not applicable",
      primaryConsultant: { ...docRef(D.arjun), qualification: D.arjun.qualification, registrationNo: D.arjun.registrationNo },
    },
    diagnosisAndSurgery: {
      finalDiagnosis,
      provisionalDiagnosis,
      surgeriesPerformed,
    },
    surgeriesPerformed: clone(surgeriesPerformed),
    dayWiseDiagnosisComparison: [
      { id: "ipdmock-stylus-dw-1", date: "1 Dec 2026", dayWiseDiagnosis: "Acute cholecystitis, suspected choledocholithiasis", dischargeDiagnosis: "Acute calculous cholecystitis with choledocholithiasis" },
      { id: "ipdmock-stylus-dw-2", date: "2 Dec 2026", dayWiseDiagnosis: "Choledocholithiasis, post ERCP stenting", dischargeDiagnosis: "Acute calculous cholecystitis with choledocholithiasis" },
      { id: "ipdmock-stylus-dw-3", date: "4 Dec 2026", dayWiseDiagnosis: "Calculous cholecystitis, post laparoscopic cholecystectomy", dischargeDiagnosis: "Acute calculous cholecystitis with choledocholithiasis" },
      { id: "ipdmock-stylus-dw-4", date: "7 Dec 2026", dayWiseDiagnosis: "Post operative, recovering, T2DM and HTN controlled", dischargeDiagnosis: "Acute calculous cholecystitis with choledocholithiasis" },
    ],
    patientHistory: {
      presentingComplaints: rtList([
        "Pain in right upper abdomen for 3 days, colicky, radiating to the back",
        "Fever with chills for 2 days",
        "Nausea and 3 to 4 episodes of vomiting",
        "Yellowish discolouration of eyes and dark urine for 1 day",
      ]),
      pastMedicalHistory: [
        {
          title: "Medical Condition",
          tmmhs_id: 2,
          no_know_history: false,
          tags: [
            { tmmhst_id: 91001, title: "Diabetes Mellitus", pms_default: 1, since: "8 Year(s)", status: "Active", medication: "Yes", note: "Metformin and glimepiride", enable: "Y" },
            { tmmhst_id: 91002, title: "Hypertension", pms_default: 1, since: "5 Year(s)", status: "Active", medication: "Yes", note: "Telmisartan 40 mg", enable: "Y" },
          ],
          medical_history_remarks: "No prior abdominal surgery",
        },
        {
          title: "Allergies",
          tmmhs_id: 4,
          no_know_history: false,
          tags: [
            { tmmhst_id: 91011, title: "Sulfonamides", pms_default: 0, since: "10 Year(s)", status: "Active", medication: "No", note: "Skin rash", enable: "Y" },
          ],
          medical_history_remarks: "Allergy band applied",
        },
        {
          title: "Lifestyle",
          tmmhs_id: 6,
          no_know_history: false,
          tags: [
            { tmmhst_id: 91021, title: "Ex smoker", pms_default: 0, since: "6 Year(s)", status: "Inactive", medication: "No", note: "Quit 6 years ago", enable: "Y" },
          ],
          medical_history_remarks: "Occasional alcohol, none for 1 year",
        },
      ],
      gyneacHistory: {},
      obstetricHistory: {},
      labResults: clone(labResults),
    },
    physicalExamination: {
      vitals: { pulse: "104", bloodPressure: "142/88", temperature: "101.2", spo2: "96", respiratoryRate: "20", weight: "75", height: "170", generalRbs: "268", generalRBS: "268" },
      generalExamination: {
        pallor: { value: 2, title: "Absent" },
        clubbing: { value: 2, title: "Absent" },
        cynosis: { value: 2, title: "Absent" },
        lymphadenopathy: { value: 2, title: "Absent" },
        edema: { value: 2, title: "Absent" },
        hydration: { value: 2, title: "Dehydrated", notes: "Mild, dry tongue" },
        cvs: { value: 1, title: "WNL", notes: "S1 S2 heard, no murmur" },
        breast_chest: { value: 1, title: "WNL", notes: "Bilateral air entry equal" },
        abdomen: { value: 2, title: "Abnormal", notes: "Tenderness in right hypochondrium, Murphy's sign positive, no guarding" },
        neurological_psychosocial: { value: 1, title: "WNL", notes: "Conscious, oriented" },
        back: { value: 1, title: "WNL", notes: "No renal angle tenderness" },
        heent: { value: 2, title: "Abnormal", notes: "Scleral icterus present" },
      },
      others: rt("Icterus present. Gallbladder not palpable. Bowel sounds present."),
    },
    functionalAssessmentTimeOfAdmission: {
      assessment: {
        bedActivity: "Independent",
        sitting: "Independent",
        standing: "Independent",
        ambulation: "Needs Assistance",
        stairClimbing: "Needs Assistance",
        bedSoreOnAdmission: "No",
        referredToPhysiotherapyForReview: { id: "ipdmock-dept-physio", name: "Physiotherapy Department" },
      },
      others: rt("Fall risk low. Pain score 7 of 10 on admission."),
    },
    courseInHospital: {
      chronologicalSummary,
      treatmentGiven: [
        { key: "ipdmock-stylus-tx-1", name: "Inj Piperacillin-Tazobactam 4.5 g IV 8 hourly", givenDate: "01 Dec 2026", duration: "7 days", notes: "Switched to oral antibiotic on 7 Dec", module: "Consultant Notes", subModule: "Medication" },
        { key: "ipdmock-stylus-tx-2", name: "Inj Pantoprazole 40 mg IV once daily", givenDate: "01 Dec 2026", duration: "5 days", notes: "Then oral", module: "Consultant Notes", subModule: "Medication" },
        { key: "ipdmock-stylus-tx-3", name: "Inj Human Actrapid insulin as per sliding scale", givenDate: "01 Dec 2026", duration: "5 days", notes: "Stopped on 6 Dec, oral agents restarted", module: "Progress Notes", subModule: "Medication" },
        { key: "ipdmock-stylus-tx-4", name: "Inj Paracetamol 1 g IV 8 hourly", givenDate: "01 Dec 2026", duration: "5 days", notes: "For pain and fever", module: "Consultant Notes", subModule: "Medication" },
        { key: "ipdmock-stylus-tx-5", name: "IV fluids Ringer Lactate 100 ml per hour", givenDate: "01 Dec 2026", duration: "3 days", notes: "Till oral intake adequate", module: "Progress Notes", subModule: "Medication" },
      ],
    },
    otNotes: {
      surgeries: [
        {
          _id: mockId("ot", "stylus", 1),
          procedureName: ["ERCP with sphincterotomy, CBD stone extraction and stenting"],
          dateOfSurgery: "2 Dec 2026",
          surgeryStartTime: "11:00 AM",
          surgeryEndTime: "11:50 AM",
          duration: "50 mins",
          surgeon: [person(D.vivek)],
          secondarySurgeon: [person(D.arjun)],
          assistant: [person(D.sana)],
          anaesthetist: [person(D.meera)],
          scrubNurse: [person(D.priyaNurse)],
          floorCirculatingNurse: [person(D.joseph)],
          anaesthetistType: "Monitored Anaesthesia Care (MAC)",
          operativeFindings: rt("Bulging papilla. Cholangiogram showed a dilated CBD (10 mm) with a single 8 mm distal filling defect."),
          procedure: rt("Biliary sphincterotomy done. Stone extracted with balloon sweep. 10 Fr x 7 cm plastic stent placed in CBD with good bile drainage."),
          additionalNotes: rt("Nil by mouth for 6 hours, then clear liquids. Watch for pain and fever."),
        },
        {
          _id: mockId("ot", "stylus", 2),
          procedureName: ["Laparoscopic cholecystectomy"],
          dateOfSurgery: "4 Dec 2026",
          surgeryStartTime: "9:30 AM",
          surgeryEndTime: "11:00 AM",
          duration: "1 hr 35 mins",
          surgeon: [person(D.arjun)],
          secondarySurgeon: [person(D.rohan)],
          assistant: [person(D.sana)],
          anaesthetist: [person(D.meera)],
          scrubNurse: [person(D.priyaNurse)],
          floorCirculatingNurse: [person(D.joseph)],
          anaesthetistType: "General Anaesthesia",
          operativeFindings: rt("Oedematous gallbladder with omental adhesions, multiple mixed calculi, wall 5 mm. No bile leak."),
          procedure: rt("Four port technique. Adhesiolysis, Calot's triangle dissected, critical view of safety achieved. Cystic duct and artery clipped and divided. Gallbladder removed in an endobag. 20 Fr subhepatic drain placed."),
          additionalNotes: rt("Gallbladder sent for histopathology. Drain care, early ambulation."),
        },
      ],
    },
    dischargeNotes: {
      dischargeVitals: { pulse: "78", bloodPressure: "128/80", temperature: "98.4", spo2: "98", respiratoryRate: "16", weight: "74", height: "170", generalRbs: "142", generalRBS: "142" },
      patientCondition: rt("Stable. Afebrile, tolerating soft diet, ambulant without support. Port sites healthy with no discharge. Bowel and bladder normal."),
      dischargeMedications: stylusMedications(),
    },
    crossReferral: [
      { id: mockId("cr", "stylus", 1), name: D.nikhil.name, speciality: D.nikhil.department, date: "2 Dec 2026", reason: "Pre-operative cardiac fitness" },
    ],
    labResults: clone(labResults),
    dischargeAdvice: {
      diet: [
        { id: 1, name: "Diabetic diet", note: "Measured carbohydrate portions" },
        { id: 2, name: "Low-fat diet", note: "Avoid fried and oily food for 4 weeks" },
        { id: 6, name: "Small frequent meals", note: "5 to 6 meals a day" },
      ],
      physicalActivities: [
        { id: 11, name: "Gradual walking", note: "10 minutes, 3 times a day" },
        { id: 12, name: "Avoid heavy lifting", note: "Nothing over 5 kg for 4 weeks" },
        { id: 18, name: "Avoid driving", note: "For 2 weeks" },
      ],
      otherAdvice: revision
        ? rtList([
          "Keep port sites clean and dry, dressing change on 10 Dec",
          "Check blood sugar fasting and 2 hours after meals daily, keep a log",
          "A biliary stent is in place. Carry the stent card and get it removed in 8 weeks",
        ])
        : rtList([
          "Keep port sites clean and dry, dressing change on 10 Dec",
          "Check blood sugar fasting and 2 hours after meals daily, keep a log",
        ]),
      warningSigns: rtList([
        "Fever above 100.4 F or chills",
        "Yellowing of eyes or dark urine",
        "Severe abdominal pain, swelling or repeated vomiting",
        "Redness, pain or discharge from any port site",
        "Blood sugar above 300 mg/dL or below 70 mg/dL",
      ]),
      preventiveMeasures: rtList([
        "Do not stop diabetes and blood pressure medicines on your own",
        "Avoid alcohol and smoking",
        "Maintain healthy weight with regular walking",
      ]),
      emergencyContact: rt("Surgical Ward nursing station: 9000000101 (24 hours). Emergency: 108"),
    },
    followUp,
    followUpAdditionalNotes: revision
      ? rt("Bring histopathology report and sugar log. Stent removal ERCP to be booked with Dr. Vivek Menon after 8 weeks.")
      : rt("Bring histopathology report and sugar log."),
    preparedBy: [docRef(D.arjun), docRef(D.sana)],
    customModules: [],
    // Handwritten (TabRx Write Form) summary on the same document.
    smartIpdFiles: [...DISCHARGE_WRITE_FORM.smartIpdFiles],
    smartIpdUuid: DISCHARGE_WRITE_FORM.smartIpdUuid,
    prescoTemplateId: DISCHARGE_WRITE_FORM.prescoTemplateId,
    pageMetadata: {
      templateId: DISCHARGE_WRITE_FORM.prescoTemplateId,
      templateTitle: DISCHARGE_WRITE_FORM.templateTitle,
      pages: [
        { page_order: 1, page_type: "template", template_page_index: 0 },
        { page_order: 2, page_type: "template", template_page_index: 1 },
      ],
    },
    ocrData: stylusOcrData(),
    reviewedData: stylusReviewedData(),
  };
};

/** Raw digitize output (before the doctor's review): terse, as read off the handwriting. */
function stylusOcrData() {
  return {
    admissionDetails: {
      dateOfAdmission: "1/12/2026",
      dateOfDischarge: "8/12/2026",
      consultant: "Dr Arjun Mehta",
      department: "Gen Surgery",
    },
    diagnosis: {
      finalDiagnosis: "Ac calculous cholecystitis c choledocholithiasis",
      icdCode: "K80.42",
      comorbidities: "T2DM, HTN",
    },
    presentingComplaints: "RUQ pain 3 days, fever, vomiting, icterus 1 day",
    proceduresDone: [
      { name: "ERCP + CBD stone extraction + stent", date: "2/12/2026", operatedBy: "Dr Vivek Menon" },
      { name: "Lap cholecystectomy", date: "4/12/2026", operatedBy: "Dr Arjun Mehta" },
    ],
    courseInHospital: "IV antibiotics, ERCP stenting, lap chole, drain removed D6, uneventful",
    conditionAtDischarge: { generalCondition: "Stable, afebrile", pulse: "78", bp: "128/80" },
    dischargeMedications: [
      { medicineName: "Augmentin 625", frequency: "1-0-1", duration: "5 days" },
      { medicineName: "Pan 40", frequency: "1-0-0", duration: "14 days" },
      { medicineName: "Dolo 650", frequency: "SOS", duration: "5 days" },
      { medicineName: "Udiliv 300", frequency: "1-0-1", duration: "4 wks" },
    ],
    followUp: { date: "15/12/2026", doctor: "Dr Arjun Mehta" },
  };
}

/** Doctor-confirmed digitized values (what the Digitized tab renders). */
function stylusReviewedData() {
  return {
    admissionDetails: {
      dateOfAdmission: "1 Dec 2026",
      timeOfAdmission: "9:40 AM",
      dateOfDischarge: "8 Dec 2026",
      timeOfDischarge: "11:00 AM",
      consultant: MOCK_DOCTORS.arjun.name,
      department: "General Surgery",
    },
    diagnosis: {
      finalDiagnosis: "Acute calculous cholecystitis with choledocholithiasis",
      icdCode: "K80.42",
      comorbidities: "Type 2 diabetes mellitus (8 years), essential hypertension (5 years)",
      allergies: "Sulfonamides (skin rash)",
    },
    presentingComplaints:
      "Pain in right upper abdomen for 3 days with fever, vomiting and yellowish eyes for 1 day",
    proceduresDone: [
      { name: "ERCP with sphincterotomy, CBD stone extraction and 10 Fr stent", date: "2 Dec 2026", operatedBy: MOCK_DOCTORS.vivek.name, anaesthesia: "MAC" },
      { name: "Laparoscopic cholecystectomy", date: "4 Dec 2026", operatedBy: MOCK_DOCTORS.arjun.name, anaesthesia: "General" },
    ],
    keyInvestigations: [
      { name: "Total bilirubin", atAdmission: "3.4 mg/dL", atDischarge: "0.9 mg/dL" },
      { name: "TLC", atAdmission: "14800 /cumm", atDischarge: "8200 /cumm" },
      { name: "ALP", atAdmission: "412 U/L", atDischarge: "138 U/L" },
      { name: "Random blood sugar", atAdmission: "268 mg/dL", atDischarge: "142 mg/dL" },
    ],
    courseInHospital:
      "Treated with IV antibiotics, fluids and insulin. ERCP with stone extraction and stenting on 2 Dec after cardiology clearance. Laparoscopic cholecystectomy on 4 Dec. Drain removed on 6 Dec. Recovery uneventful, LFT normal on 7 Dec.",
    conditionAtDischarge: {
      generalCondition: "Stable, afebrile, tolerating soft diet, ambulant",
      pulse: "78",
      bp: "128/80",
      temperature: "98.4",
      woundStatus: "Port sites healthy, no discharge",
    },
    dischargeMedications: [
      { medicineName: "Tab Augmentin 625 Duo", dose: "1 tablet", frequency: "1-0-1", duration: "5 days", instructions: "After food" },
      { medicineName: "Tab Pan 40", dose: "1 tablet", frequency: "1-0-0", duration: "14 days", instructions: "Before breakfast" },
      { medicineName: "Tab Dolo 650", dose: "1 tablet", frequency: "1-1-1", duration: "5 days", instructions: "Only if pain or fever" },
      { medicineName: "Tab Udiliv 300", dose: "1 tablet", frequency: "1-0-1", duration: "4 weeks", instructions: "After food" },
      { medicineName: "Tab Glycomet 500 SR", dose: "1 tablet", frequency: "1-0-1", duration: "Continue", instructions: "After food" },
      { medicineName: "Tab Telma 40", dose: "1 tablet", frequency: "1-0-0", duration: "Continue", instructions: "After food" },
    ],
    advice: {
      diet: "Low fat diabetic diet, small frequent meals",
      activity: "Walk daily, no heavy lifting for 4 weeks, no driving for 2 weeks",
      woundCare: "Keep port sites dry, dressing change on 10 Dec",
    },
    warningSigns: [
      "Fever above 100.4 F",
      "Yellowing of eyes or dark urine",
      "Severe abdominal pain or vomiting",
      "Redness or discharge from wound",
    ],
    followUp: {
      date: "15 Dec 2026",
      time: "10:30 AM",
      doctor: MOCK_DOCTORS.arjun.name,
      notes: "Bring histopathology report. Stent removal ERCP after 8 weeks.",
    },
    signedBy: {
      name: MOCK_DOCTORS.arjun.name,
      registrationNo: MOCK_DOCTORS.arjun.registrationNo,
      signedOn: "7 Dec 2026",
      signedAt: "10:20 AM",
    },
  };
}

/* ------------------------------------------------------------------------------------------ */
/* Clinical content: TYPED (64 F, left diabetic foot ulcer with plantar abscess)              */
/* ------------------------------------------------------------------------------------------ */

const TYPED_LABS_ADMISSION = {
  date: "2026-11-30",
  inputs: [
    { reportName: "Complete Blood Count - CBC", testName: "Haemoglobin (Hb)", value: "10.4", arrowDirection: "down", units: "g/dL", refRange: { isConditional: false, ranges: [{ gender: "ALL", value: "", min: "12", max: "15", unit: "g/dL" }] } },
    { reportName: "Complete Blood Count - CBC", testName: "Total Leucocyte Count (TLC)", value: "18200", arrowDirection: "up", units: "/cumm", refRange: { isConditional: false, ranges: [{ gender: "ALL", value: "", min: "4000", max: "11000", unit: "/cumm" }] } },
    { reportName: "Inflammatory Markers", testName: "C-Reactive Protein (CRP)", value: "142", arrowDirection: "up", units: "mg/L", refRange: { isConditional: false, ranges: [{ gender: "ALL", value: "", min: "0", max: "5", unit: "mg/L" }] } },
    { reportName: "Blood Sugar", testName: "Random Blood Sugar", value: "386", arrowDirection: "up", units: "mg/dL", refRange: { isConditional: false, ranges: [{ gender: "ALL", value: "", min: "70", max: "140", unit: "mg/dL" }] } },
    { reportName: "Blood Sugar", testName: "HbA1c", value: "10.8", arrowDirection: "up", units: "%", refRange: { isConditional: false, ranges: [{ gender: "ALL", value: "", min: "4", max: "5.6", unit: "%" }] } },
    { reportName: "Renal Function Test - RFT", testName: "Serum Creatinine", value: "1.1", arrowDirection: "", units: "mg/dL", refRange: { isConditional: false, ranges: [{ gender: "ALL", value: "", min: "0.6", max: "1.2", unit: "mg/dL" }] } },
    { reportName: "Thyroid Profile", testName: "TSH", value: "6.8", arrowDirection: "up", units: "mIU/L", refRange: { isConditional: false, ranges: [{ gender: "ALL", value: "", min: "0.4", max: "4.5", unit: "mIU/L" }] } },
  ],
};

const TYPED_LABS_POST_DEBRIDEMENT = {
  date: "2026-12-03",
  inputs: [
    { reportName: "Complete Blood Count - CBC", testName: "Haemoglobin (Hb)", value: "10.1", arrowDirection: "down", units: "g/dL" },
    { reportName: "Complete Blood Count - CBC", testName: "Total Leucocyte Count (TLC)", value: "12400", arrowDirection: "up", units: "/cumm" },
    { reportName: "Inflammatory Markers", testName: "C-Reactive Protein (CRP)", value: "64", arrowDirection: "up", units: "mg/L" },
    { reportName: "Blood Sugar", testName: "Random Blood Sugar", value: "212", arrowDirection: "up", units: "mg/dL" },
    { reportName: "Renal Function Test - RFT", testName: "Serum Creatinine", value: "1.0", arrowDirection: "", units: "mg/dL" },
  ],
};

const TYPED_LABS_PRE_DISCHARGE = {
  date: "2026-12-07",
  inputs: [
    { reportName: "Complete Blood Count - CBC", testName: "Haemoglobin (Hb)", value: "10.6", arrowDirection: "down", units: "g/dL" },
    { reportName: "Complete Blood Count - CBC", testName: "Total Leucocyte Count (TLC)", value: "9100", arrowDirection: "", units: "/cumm" },
    { reportName: "Inflammatory Markers", testName: "C-Reactive Protein (CRP)", value: "18", arrowDirection: "up", units: "mg/L" },
    { reportName: "Blood Sugar", testName: "Fasting Blood Sugar", value: "128", arrowDirection: "up", units: "mg/dL" },
    { reportName: "Blood Sugar", testName: "Post Prandial Blood Sugar", value: "176", arrowDirection: "up", units: "mg/dL" },
  ],
};

const typedMedications = (revision) => [
  med({ id: "ipdmock-tmm-6101", name: "Inj Lantus Solostar", generic: "Insulin Glargine (100 IU/ml)", unit: "unit", dose: revision ? "20 Units" : "18 Units", freq: [0, 0, 0, 1], freqName: "Once a day", days: "", durationType: "to be continued", time: "4", timeName: "Bed Time", remarks: "Subcutaneous, rotate sites", qty: "1 pen" }),
  med({ id: "ipdmock-tmm-6102", name: "Inj Novorapid Flexpen", generic: "Insulin Aspart (100 IU/ml)", unit: "unit", dose: "6 Units", freq: [1, 1, 0, 1], freqName: "Thrice a day", days: "", durationType: "to be continued", time: "1", timeName: "Before Food", remarks: "15 minutes before each main meal, skip if not eating", qty: "1 pen" }),
  med({ id: "ipdmock-tmm-6103", name: "Tab Glycomet 500", generic: "Metformin (500mg)", unit: "tablet", dose: "1 Tablet", freq: [1, 0, 0, 1], freqName: "Twice a day", days: "", durationType: "to be continued", time: "2", timeName: "After Food", remarks: "Continue regular medicine", qty: "60" }),
  med({ id: "ipdmock-tmm-6104", name: "Tab Thyronorm 88", generic: "Levothyroxine (88mcg)", unit: "tablet", dose: "1 Tablet", freq: [1, 0, 0, 0], freqName: "Once a day", days: "", durationType: "to be continued", time: "3", timeName: "Empty Stomach", remarks: "Dose increased from 75 mcg, take 30 minutes before breakfast", qty: "30" }),
  med({ id: "ipdmock-tmm-6105", name: "Tab Levoflox 750", generic: "Levofloxacin (750mg)", unit: "tablet", dose: "1 Tablet", freq: [1, 0, 0, 0], freqName: "Once a day", days: "7", durationType: "day(s)", time: "2", timeName: "After Food", remarks: "As per pus culture sensitivity", qty: "7" }),
  med({ id: "ipdmock-tmm-6106", name: "Cap Dalacin C 300", generic: "Clindamycin (300mg)", unit: "capsule", dose: "1 Capsule", freq: [1, 1, 0, 1], freqName: "Thrice a day", days: "7", durationType: "day(s)", time: "2", timeName: "After Food", remarks: "Complete the full course", qty: "21" }),
  med({ id: "ipdmock-tmm-6107", name: "Tab Pregaba 75", generic: "Pregabalin (75mg)", unit: "tablet", dose: "1 Tablet", freq: [0, 0, 0, 1], freqName: "Once a day", days: "4", durationType: "week(s)", time: "4", timeName: "Bed Time", remarks: "For burning feet, may cause drowsiness", qty: "28" }),
  med({ id: "ipdmock-tmm-6108", name: "Tab Dolo 650", generic: "Paracetamol (650mg)", unit: "tablet", dose: "1 Tablet", freq: [1, 1, 0, 1], freqName: "Thrice a day", days: "5", durationType: "day(s)", time: "2", timeName: "After Food", remarks: "Only if pain or fever", qty: "15" }),
  med({ id: "ipdmock-tmm-6109", name: "Tab Pan 40", generic: "Pantoprazole (40mg)", unit: "tablet", dose: "1 Tablet", freq: [1, 0, 0, 0], freqName: "Once a day", days: "14", durationType: "day(s)", time: "1", timeName: "Before Food", remarks: "While on antibiotics", qty: "14" }),
];

const typedBody = (edition) => {
  const p = MOCK_PATIENTS.typed;
  const D = MOCK_DOCTORS;
  const revision = edition >= 1;
  const finalDiagnosis = [
    { key: "ipdmock-typed-fdx-1", objectID: "ipdmock-typed-fdx-1", tds_id: 920421, tds_name: "Type 2 diabetes mellitus with left diabetic foot ulcer (Wagner grade 3)", icd_code: "E11.621", notes: "Plantar ulcer, debrided and grafted" },
    { key: "ipdmock-typed-fdx-2", objectID: "ipdmock-typed-fdx-2", tds_id: 920422, tds_name: "Cutaneous abscess of left foot", icd_code: "L02.612", notes: "Pus culture: MSSA and Klebsiella pneumoniae" },
    { key: "ipdmock-typed-fdx-3", objectID: "ipdmock-typed-fdx-3", tds_id: 920423, tds_name: "Type 2 diabetes mellitus with hyperglycaemia", icd_code: "E11.65", notes: "HbA1c 10.8%, now on basal bolus insulin" },
    { key: "ipdmock-typed-fdx-4", objectID: "ipdmock-typed-fdx-4", tds_id: 920424, tds_name: "Hypothyroidism", icd_code: "E03.9", notes: "TSH 6.8, levothyroxine increased to 88 mcg" },
    { key: "ipdmock-typed-fdx-5", objectID: "ipdmock-typed-fdx-5", tds_id: 920425, tds_name: "Diabetic peripheral neuropathy", icd_code: "E11.42", notes: "Loss of protective sensation both feet" },
  ];
  const provisionalDiagnosis = [
    { key: "ipdmock-typed-pdx-1", objectID: "ipdmock-typed-pdx-1", tds_id: 920431, tds_name: "Left diabetic foot with plantar abscess", icd_code: "E11.621", notes: "Rule out osteomyelitis" },
    { key: "ipdmock-typed-pdx-2", objectID: "ipdmock-typed-pdx-2", tds_id: 920432, tds_name: "Uncontrolled type 2 diabetes mellitus", icd_code: "E11.65", notes: "RBS 386 mg/dL on admission" },
  ];
  const surgeriesPerformed = [
    { procedureName: ["Incision and drainage with wound debridement, left foot"], surgeryDate: "1 Dec 2026", surgeryStartTime: "11:30 AM", surgeryEndTime: "12:45 PM", otNoteId: mockId("ot", "typed", 1) },
    { procedureName: ["Split thickness skin grafting, left foot"], surgeryDate: "5 Dec 2026", surgeryStartTime: "10:00 AM", surgeryEndTime: "11:40 AM", otNoteId: mockId("ot", "typed", 2) },
  ];
  const chronologicalSummary = [
    { day: "Day 1", date: at("2026-11-30", "6:15 PM"), type: "paragraph", module: "Assessment", subModule: "Admission Assessment", children: [{ text: "Admitted with left foot swelling and pus discharge from a plantar ulcer for 10 days and fever for 4 days. RBS 386 mg/dL, TLC 18200. X-ray: no gas or bony erosion. USG: 3.2 x 2.1 cm plantar abscess. Started IV clindamycin and IV levofloxacin, insulin infusion." }] },
    { day: "Day 2", date: at("2026-12-01", "11:30 AM"), type: "paragraph", module: "OT Notes", subModule: "Surgery Details", children: [{ text: "Incision and drainage with debridement under spinal anaesthesia, 30 ml pus drained, necrotic plantar fascia excised, bone not involved. Endocrinology referral: basal bolus insulin started." }] },
    { day: "Day 3", date: at("2026-12-02", "10:00 AM"), type: "paragraph", module: "Progress Notes", subModule: "Progress Note", children: [{ text: "Afebrile. Wound clean, negative pressure wound therapy applied. Pus culture grew MSSA and Klebsiella pneumoniae sensitive to levofloxacin and clindamycin." }] },
    { day: "Day 5", date: at("2026-12-04", "10:30 AM"), type: "paragraph", module: "Consultant Notes", subModule: "Clinical Assessment", children: [{ text: "Healthy granulation tissue over 5 x 4 cm defect. Plastic surgery review for skin grafting. Sugars 150 to 200 mg/dL." }] },
    { day: "Day 6", date: at("2026-12-05", "10:00 AM"), type: "paragraph", module: "OT Notes", subModule: "Surgery Details", children: [{ text: "Split thickness skin graft from left thigh to the left foot defect by Dr. Ananya Bose under spinal anaesthesia." }] },
  ];
  if (revision) {
    chronologicalSummary.push({ day: "Day 8", date: at("2026-12-07", "11:30 AM"), type: "paragraph", module: "Cross Referral", subModule: "Endocrinology", children: [{ text: "First graft dressing: about 95 percent take, donor site healthy. FBS 128, PPBS 176 mg/dL. Endocrinology increased glargine to 20 units. Planned discharge on 9 Dec." }] });
  }
  const followUp = [
    { id: "ipdmock-typed-fu-1", followUpInput: "3 Days", date: "12 Dec 2026", doctor: [docRef(D.kavya)], dateOptions: [] },
    { id: "ipdmock-typed-fu-2", followUpInput: "1 Week", date: "16 Dec 2026", doctor: [docRef(D.ananya)], dateOptions: [] },
  ];
  if (revision) {
    followUp.push({ id: "ipdmock-typed-fu-3", followUpInput: "2 Weeks", date: "23 Dec 2026", doctor: [docRef(D.farah)], dateOptions: [] });
  }
  const labResults = revision
    ? [TYPED_LABS_ADMISSION, TYPED_LABS_POST_DEBRIDEMENT, TYPED_LABS_PRE_DISCHARGE]
    : [TYPED_LABS_ADMISSION, TYPED_LABS_POST_DEBRIDEMENT];

  return {
    assessmentId: mockId("assessment", "typed"),
    assessmentLastUpdateAt: at("2026-11-30", "8:05 PM"),
    date: at("2026-12-07", "10:00 AM"),
    dateOfDischarge: dayLabel(p.plannedDischargeDay),
    timeOfDischarge: "12:00 PM",
    plannedDischargeDate: dayLabel(p.plannedDischargeDay),
    dischargeType: "Normal",
    dischargeSummaryType: "Normal",
    dischargeRemarks: "Planned discharge after debridement and skin grafting, graft take satisfactory",
    patientInformation: {
      patientName: p.name,
      patientId: p.patientId,
      age: String(p.age),
      gender: p.gender,
      contactNumber: p.contact,
      admissionId: p.admissionId,
      admissionDate: p.admittedOn,
      wardBedNo: `${p.ward.title} - ${p.room.title}`,
      address: p.address,
      bloodGroup: p.bloodGroup,
      dischargeSummaryNo: "DS-DEMO-0002",
      dischargeType: "Normal",
      dateOfDischarge: dayLabel(p.plannedDischargeDay),
      timeOfDischarge: "12:00 PM",
      doctorName: D.kavya.name,
      mrnNo: p.uhid,
      admissionNo: p.admissionNo,
      payer: p.insurance.payer,
      payerType: "Insurance",
      abhaId: "demotyped@abdm",
      abhaRegistrationNumber: "91-0000-0000-0002",
      pmjayId: "Not applicable",
      primaryConsultant: { ...docRef(D.kavya), qualification: D.kavya.qualification, registrationNo: D.kavya.registrationNo },
    },
    diagnosisAndSurgery: {
      finalDiagnosis,
      provisionalDiagnosis,
      surgeriesPerformed,
    },
    surgeriesPerformed: clone(surgeriesPerformed),
    dayWiseDiagnosisComparison: [
      { id: "ipdmock-typed-dw-1", date: "30 Nov 2026", dayWiseDiagnosis: "Left diabetic foot with plantar abscess, uncontrolled T2DM", dischargeDiagnosis: "T2DM with left diabetic foot ulcer (Wagner grade 3)" },
      { id: "ipdmock-typed-dw-2", date: "1 Dec 2026", dayWiseDiagnosis: "Plantar abscess, post incision and drainage with debridement", dischargeDiagnosis: "T2DM with left diabetic foot ulcer (Wagner grade 3)" },
      { id: "ipdmock-typed-dw-3", date: "5 Dec 2026", dayWiseDiagnosis: "Granulating foot wound, post split thickness skin graft", dischargeDiagnosis: "T2DM with left diabetic foot ulcer (Wagner grade 3)" },
      { id: "ipdmock-typed-dw-4", date: "7 Dec 2026", dayWiseDiagnosis: "Graft take 95 percent, glycaemia improving", dischargeDiagnosis: "T2DM with left diabetic foot ulcer (Wagner grade 3)" },
    ],
    patientHistory: {
      presentingComplaints: rtList([
        "Non healing ulcer on the sole of left foot for 10 days",
        "Swelling, redness and pus discharge from the ulcer for 5 days",
        "Fever with chills for 4 days",
        "Burning and numbness of both feet for 2 years",
      ]),
      pastMedicalHistory: [
        {
          title: "Medical Condition",
          tmmhs_id: 2,
          no_know_history: false,
          tags: [
            { tmmhst_id: 92001, title: "Diabetes Mellitus", pms_default: 1, since: "15 Year(s)", status: "Active", medication: "Yes", note: "Poor compliance, on metformin", enable: "Y" },
            { tmmhst_id: 92002, title: "Hypothyroidism", pms_default: 1, since: "6 Year(s)", status: "Active", medication: "Yes", note: "Levothyroxine 75 mcg", enable: "Y" },
            { tmmhst_id: 92003, title: "Peripheral Neuropathy", pms_default: 0, since: "2 Year(s)", status: "Active", medication: "No", note: "Both feet", enable: "Y" },
          ],
          medical_history_remarks: "Previous minor ulcer on right great toe 2 years ago, healed with dressings",
        },
        {
          title: "Allergies",
          tmmhs_id: 4,
          no_know_history: false,
          tags: [
            { tmmhst_id: 92011, title: "Penicillin", pms_default: 0, since: "20 Year(s)", status: "Active", medication: "No", note: "Urticaria", enable: "Y" },
          ],
          medical_history_remarks: "Allergy band applied, beta lactams avoided",
        },
        {
          title: "Surgical History",
          tmmhs_id: 5,
          no_know_history: false,
          tags: [
            { tmmhst_id: 92021, title: "Hysterectomy", pms_default: 0, since: "14 Year(s)", status: "Inactive", medication: "No", note: "Abdominal, for fibroid uterus", enable: "Y" },
          ],
          medical_history_remarks: "No anaesthesia complications",
        },
      ],
      gyneacHistory: {
        ageAtMenarche: 13,
        menarcheNotes: "Regular cycles till menopause",
        reproductiveLifeStages: "Menopause",
        ageAtMenopause: 50,
        typeOfMenopause: "Surgical",
        reproductiveNotes: "Hysterectomy at 50 years for fibroid uterus",
        notes: "No postmenopausal bleeding",
      },
      obstetricHistory: {
        currentPregnancy: {
          gravidity: 2,
          parity: 2,
          livingChildren: 2,
          abortion: 0,
          maritialStatus: "married",
          marriageDurationYears: 42,
        },
        pregnancyHistory: [
          { termLength: "Term", outcome: "Live birth", deliveryMode: "FTND", typeOfDelivery: "date", dateOfDelivery: "1987-06-14T00:00:00.000Z", gender: "Male", babysWeight: 3.1, gravidity: 1 },
          { termLength: "Term", outcome: "Live birth", deliveryMode: "LSCS", typeOfDelivery: "date", dateOfDelivery: "1991-02-03T00:00:00.000Z", gender: "Female", babysWeight: 2.9, gravidity: 2 },
        ],
      },
      labResults: clone(labResults),
    },
    physicalExamination: {
      vitals: { pulse: "112", bloodPressure: "136/84", temperature: "101.8", spo2: "97", respiratoryRate: "22", weight: "68", height: "156", generalRbs: "386", generalRBS: "386" },
      generalExamination: {
        pallor: { value: 1, title: "Present", notes: "Mild" },
        clubbing: { value: 2, title: "Absent" },
        cynosis: { value: 2, title: "Absent" },
        lymphadenopathy: { value: 1, title: "Present", notes: "Tender left inguinal nodes" },
        edema: { value: 1, title: "Present", notes: "Left foot and ankle, pitting" },
        hydration: { value: 2, title: "Dehydrated", notes: "Mild" },
        cvs: { value: 1, title: "WNL", notes: "S1 S2 heard, tachycardia" },
        breast_chest: { value: 1, title: "WNL", notes: "Clear lung fields" },
        abdomen: { value: 1, title: "WNL", notes: "Soft, healed lower midline scar" },
        neurological_psychosocial: { value: 2, title: "Abnormal", notes: "Loss of monofilament sensation both feet, ankle jerks absent" },
        back: { value: 1, title: "WNL", notes: "No sacral sores" },
        heent: { value: 1, title: "WNL", notes: "Thyroid not enlarged" },
      },
      others: rt(
        "Local examination: 3 x 2 cm ulcer over left first metatarsal head with fluctuant plantar swelling, cellulitis up to the ankle. Dorsalis pedis and posterior tibial pulses palpable."
      ),
    },
    functionalAssessmentTimeOfAdmission: {
      assessment: {
        bedActivity: "Independent",
        sitting: "Independent",
        standing: "Needs Assistance",
        ambulation: "Needs Assistance",
        stairClimbing: "Dependent",
        bedSoreOnAdmission: "No",
        referredToPhysiotherapyForReview: { id: "ipdmock-dept-physio", name: "Physiotherapy Department" },
      },
      others: rt("High fall risk due to neuropathy and foot pain. Non weight bearing on left foot advised."),
    },
    courseInHospital: {
      chronologicalSummary,
      treatmentGiven: [
        { key: "ipdmock-typed-tx-1", name: "Inj Clindamycin 600 mg IV 8 hourly", givenDate: "30 Nov 2026", duration: "7 days", notes: "Penicillin allergy, beta lactams avoided", module: "Consultant Notes", subModule: "Medication" },
        { key: "ipdmock-typed-tx-2", name: "Inj Levofloxacin 750 mg IV once daily", givenDate: "30 Nov 2026", duration: "7 days", notes: "As per culture sensitivity", module: "Consultant Notes", subModule: "Medication" },
        { key: "ipdmock-typed-tx-3", name: "Insulin infusion as per protocol", givenDate: "30 Nov 2026", duration: "1 day", notes: "Changed to basal bolus on 1 Dec", module: "Progress Notes", subModule: "Medication" },
        { key: "ipdmock-typed-tx-4", name: "Inj Insulin Glargine and Insulin Aspart SC", givenDate: "01 Dec 2026", duration: "7 days", notes: "Doses titrated by Endocrinology", module: "Cross Referral", subModule: "Endocrinology" },
        { key: "ipdmock-typed-tx-5", name: "Negative pressure wound therapy, left foot", givenDate: "02 Dec 2026", duration: "3 days", notes: "Changed every 48 hours till grafting", module: "Progress Notes", subModule: "Procedure" },
        { key: "ipdmock-typed-tx-6", name: "Inj Enoxaparin 40 mg SC once daily", givenDate: "01 Dec 2026", duration: "7 days", notes: "DVT prophylaxis", module: "Consultant Notes", subModule: "Medication" },
      ],
    },
    otNotes: {
      surgeries: [
        {
          _id: mockId("ot", "typed", 1),
          procedureName: ["Incision and drainage with wound debridement, left foot"],
          dateOfSurgery: "1 Dec 2026",
          surgeryStartTime: "11:30 AM",
          surgeryEndTime: "12:45 PM",
          duration: "1 hr 5 mins",
          surgeon: [person(D.kavya)],
          secondarySurgeon: [person(D.rohan)],
          assistant: [person(D.sana)],
          anaesthetist: [person(D.meera)],
          scrubNurse: [person(D.priyaNurse)],
          floorCirculatingNurse: [person(D.joseph)],
          anaesthetistType: "Spinal Anaesthesia",
          operativeFindings: rt("Plantar abscess with about 30 ml of foul smelling pus. Necrotic plantar fascia and slough. First metatarsal head not exposed, bone hard."),
          procedure: rt("Plantar incision, pus drained and sent for culture. All necrotic tissue excised to bleeding margins. Wound irrigated with saline and packed."),
          additionalNotes: rt("Limb elevation, strict glycaemic control, NPWT from day 2."),
        },
        {
          _id: mockId("ot", "typed", 2),
          procedureName: ["Split thickness skin grafting, left foot"],
          dateOfSurgery: "5 Dec 2026",
          surgeryStartTime: "10:00 AM",
          surgeryEndTime: "11:40 AM",
          duration: "1 hr 20 mins",
          surgeon: [person(D.ananya)],
          secondarySurgeon: [person(D.kavya)],
          assistant: [person(D.rohan)],
          anaesthetist: [person(D.meera)],
          scrubNurse: [person(D.priyaNurse)],
          floorCirculatingNurse: [person(D.joseph)],
          anaesthetistType: "Spinal Anaesthesia",
          operativeFindings: rt("Healthy granulating bed 5 x 4 cm over the left plantar forefoot, no slough."),
          procedure: rt("Split thickness graft harvested from the left anterolateral thigh, meshed 1.5 to 1 and fixed with staples. Tie over bolster dressing. Donor site covered with paraffin gauze."),
          additionalNotes: rt("Strict non weight bearing, first graft check on day 2."),
        },
      ],
    },
    dischargeNotes: {
      dischargeVitals: { pulse: "84", bloodPressure: "130/80", temperature: "98.2", spo2: "98", respiratoryRate: "16", weight: "67", height: "156", generalRbs: "176", generalRBS: "176" },
      patientCondition: rt("Stable and afebrile. Graft take about 95 percent, donor site healing. Mobilising non weight bearing with a walker. Sugars controlled on insulin."),
      dischargeMedications: typedMedications(revision),
    },
    crossReferral: [
      { id: mockId("cr", "typed", 1), name: D.farah.name, speciality: D.farah.department, date: "1 Dec 2026", reason: "Glycaemic control and thyroid optimisation" },
    ],
    labResults: clone(labResults),
    dischargeAdvice: {
      diet: [
        { id: 1, name: "Diabetic diet", note: "1500 kcal, measured carbohydrate portions" },
        { id: 4, name: "High-protein diet", note: "For wound healing, eggs, dal, paneer" },
        { id: 7, name: "High-fiber diet", note: "Fruits, vegetables, whole grains" },
      ],
      physicalActivities: [
        { id: 13, name: "Non weight bearing on operated foot", note: "Use walker for 3 weeks" },
        { id: 14, name: "Leg elevation", note: "While sitting or lying" },
        { id: 17, name: "Physiotherapy guided exercises", note: "Ankle and knee range of motion" },
      ],
      otherAdvice: revision
        ? rtList([
          "Do not remove or wet the graft dressing, next dressing on 12 Dec",
          "Check blood sugar before each meal and at bedtime, keep a log",
          "Insulin glargine increased to 20 units at bedtime from 7 Dec",
          "Inspect both feet daily with a mirror, wear the offloading footwear given",
        ])
        : rtList([
          "Do not remove or wet the graft dressing, next dressing on 12 Dec",
          "Check blood sugar before each meal and at bedtime, keep a log",
          "Inspect both feet daily with a mirror, wear the offloading footwear given",
        ]),
      warningSigns: rtList([
        "Fever above 100.4 F or chills",
        "Foul smell, pus or bleeding from the graft or donor site",
        "Increasing pain, redness or swelling of the left foot",
        "Blood sugar below 70 mg/dL (sweating, shaking, confusion) or above 300 mg/dL",
        "Calf pain or swelling",
      ]),
      preventiveMeasures: rtList([
        "Never walk barefoot, check footwear before wearing",
        "Keep feet clean and dry, moisturise but not between toes",
        "Take insulin and thyroid medicine daily without missing doses",
        "Annual eye, kidney and foot screening",
      ]),
      emergencyContact: rt("Female Surgical Ward nursing station: 9000000102 (24 hours). Diabetes helpline: 9000000103. Emergency: 108"),
    },
    followUp,
    followUpAdditionalNotes: revision
      ? rt("Bring sugar log to every visit. Repeat TSH after 6 weeks. Endocrinology review on 23 Dec with FBS and PPBS.")
      : rt("Bring sugar log to every visit. Repeat TSH after 6 weeks."),
    preparedBy: [docRef(D.kavya), docRef(D.sana)],
    customModules: [],
  };
};

/* ------------------------------------------------------------------------------------------ */
/* Document assembly                                                                          */
/* ------------------------------------------------------------------------------------------ */

const STORY = {
  stylus: {
    body: stylusBody,
    createdAt: at("2026-12-07", "10:20 AM"),
    approvedAt: at("2026-12-07", "11:30 AM"),
    revisionAt: at("2026-12-07", "3:45 PM"),
    revisionNote: "Added pre-discharge LFT and the stent removal follow-up",
    author: MOCK_DOCTORS.sana,
    approver: MOCK_DOCTORS.arjun,
  },
  typed: {
    body: typedBody,
    createdAt: at("2026-12-07", "10:00 AM"),
    approvedAt: at("2026-12-07", "12:15 PM"),
    revisionAt: at("2026-12-07", "5:10 PM"),
    revisionNote: "Insulin glargine increased to 20 units after endocrinology review",
    author: MOCK_DOCTORS.sana,
    approver: MOCK_DOCTORS.kavya,
  },
};

/** Fresh copy of one edition's clinical body. */
const clinicalFor = (key, edition) => clone(STORY[key].body(edition));

/** Workflow envelope keys (mirrors ENVELOPE_KEYS of src/utils/dischargeSummaryBody.js). */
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

/** Server-owned keys a client body never overwrites. */
const SERVER_KEYS = [
  ...ENVELOPE_KEYS,
  "patientId",
  "admissionId",
  "doctorId",
  "hospitalId",
  "documentVersion",
  "createdAt",
  "createdBy",
  "createdByName",
  "updatedAt",
  "updatedBy",
  "updatedByName",
  "phrPublishStatus",
  "sentForApproval",
  "sentForApprovalAt",
  "revokeReason",
  "dischargeCancelled",
];

const clinicalOf = (doc) => {
  const next = {};
  Object.keys(doc || {}).forEach((k) => {
    if (!SERVER_KEYS.includes(k)) next[k] = doc[k];
  });
  return clone(next);
};

const sanitizeIncoming = (body) => {
  const next = {};
  Object.keys(body || {}).forEach((k) => {
    if (SERVER_KEYS.includes(k)) return;
    // reqData sends date: null when the course in hospital did not change; keep the stored one.
    if (k === "date" && !body[k]) return;
    next[k] = body[k];
  });
  return next;
};

/** Object sections the API stores as objects (same rule as normalizeDischargeSummaryBody). */
const normalizeSections = (body) => {
  const asObject = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const next = { ...body };
  if ("patientInformation" in next) next.patientInformation = asObject(next.patientInformation);
  if ("patientHistory" in next) {
    const h = asObject(next.patientHistory);
    next.patientHistory = { ...h, gyneacHistory: asObject(h.gyneacHistory), obstetricHistory: asObject(h.obstetricHistory) };
  }
  if ("physicalExamination" in next) {
    const e = asObject(next.physicalExamination);
    next.physicalExamination = { ...e, vitals: asObject(e.vitals), generalExamination: asObject(e.generalExamination) };
  }
  if ("dischargeNotes" in next) {
    const n = asObject(next.dischargeNotes);
    next.dischargeNotes = { ...n, dischargeVitals: asObject(n.dischargeVitals) };
  }
  return next;
};

const mergeClinical = (current, incoming) =>
  normalizeSections({ ...clinicalOf(current), ...sanitizeIncoming(incoming) });

const editionsOf = (doc) => doc?.workflow?.audit?.editions || [];

const workflowOf = (doc, editions) => ({
  status: doc.status,
  locked: doc.locked,
  printEnabled: doc.printEnabled,
  finallyDischarged: doc.finallyDischarged,
  billingCleared: doc.billingCleared,
  finalPrintReady: doc.finalPrintReady,
  phrPublishStatus: doc.phrPublishStatus,
  audit: { editions: editions || editionsOf(doc) },
});

/** Recompute the derived envelope fields after a transition. */
const refreshEnvelope = (doc, editions) => {
  const approved = doc.status === DISCHARGE_STATUS.APPROVED;
  doc.printEnabled = approved;
  doc.locked = approved;
  doc.workflow = workflowOf(doc, editions);
  return doc;
};

/**
 * GET /discharged-summary?patientId=&admissionId= response. The thunk stores the resolved value
 * as is (no envelope), so this IS the response body. Fresh object on every call.
 */
export const buildDischargeSummary = (patientKey) => {
  const key = resolveKey(patientKey);
  const p = MOCK_PATIENTS[key];
  const story = STORY[key];
  const live = clinicalFor(key, 0);
  const draftBody = clinicalFor(key, 1);
  const editions = [
    {
      version: 0,
      status: EDITION_STATUS.APPROVED,
      createdAt: story.createdAt,
      createdByName: story.author.name,
      approvedAt: story.approvedAt,
      approvedBy: { id: story.approver.id, name: story.approver.name },
      approvedByRole: story.approver.role,
    },
    {
      version: 1,
      status: EDITION_STATUS.DRAFT,
      createdAt: story.revisionAt,
      createdByName: story.author.name,
      note: story.revisionNote,
      approvedAt: null,
      approvedBy: null,
      approvedByRole: null,
    },
  ];
  const doc = {
    _id: mockId("ds", key),
    patientId: p.patientId,
    admissionId: p.admissionId,
    doctorId: p.doctor.id,
    documentVersion: 0,
    createdAt: story.createdAt,
    createdBy: story.author.id,
    createdByName: story.author.name,
    updatedAt: story.revisionAt,
    updatedBy: story.author.id,
    updatedByName: story.author.name,
    status: DISCHARGE_STATUS.APPROVED,
    locked: true,
    printEnabled: true,
    finalPrintReady: false,
    finallyDischarged: false,
    isDischarged: false,
    billingCleared: false,
    phrPublishStatus: "NOT_PUBLISHED",
    revisionDraft: {
      _id: mockId("ds-rev", key, 1),
      version: 1,
      status: DISCHARGE_STATUS.DRAFT,
      editionStatus: EDITION_STATUS.DRAFT,
      createdAt: story.revisionAt,
      createdBy: story.author.id,
      createdByName: story.author.name,
      updatedAt: story.revisionAt,
      note: story.revisionNote,
      dischargedSummary: draftBody,
    },
    ...live,
  };
  return refreshEnvelope(doc, editions);
};

const currentVersionOf = (doc) =>
  doc?.revisionDraft ? doc.revisionDraft.version : doc?.documentVersion ?? 0;

/**
 * GET /discharged-summary/versions?patientId=&admissionId= response.
 * The slice reads `payload.data ?? payload`; the `{ data }` envelope matches Pm-IPD.
 * Pass the adapter's current document to reflect mutations; without it the seed is used.
 */
export const buildDischargeVersions = (patientKey, doc) => {
  const source = doc || buildDischargeSummary(patientKey);
  const editions = editionsOf(source);
  const current = currentVersionOf(source);
  const currentEdition = editions.find((e) => e.version === current) || {};
  const draft = source.revisionDraft
    ? {
      version: source.revisionDraft.version,
      status: source.revisionDraft.status,
      editionStatus: source.revisionDraft.editionStatus,
      createdAt: source.revisionDraft.createdAt,
      createdByName: source.revisionDraft.createdByName,
      note: source.revisionDraft.note,
      dischargedSummary: clone(source.revisionDraft.dischargedSummary),
    }
    : null;
  return {
    data: {
      documentVersion: current,
      editionStatus: currentEdition.status || EDITION_STATUS.DRAFT,
      status: source.status,
      locked: !!source.locked,
      draft,
      versions: editions.map((e) => ({
        version: e.version,
        status: e.status,
        approvedAt: e.approvedAt || null,
        approvedByRole: e.approvedByRole || null,
        current: e.version === current,
      })),
    },
  };
};

/**
 * GET /discharged-summary/history/:version?patientId=&admissionId=&reconstruct=true response.
 * patientDetails reads `payload.document || payload.dischargeSummary || payload`, so the summary
 * goes under `document` (NOT wrapped in `data`). Returns null when the version does not exist;
 * the adapter should answer 404 then.
 */
export const buildDischargeHistoryVersion = (patientKey, version, doc) => {
  const source = doc || buildDischargeSummary(patientKey);
  const v = Number(version);
  const edition = editionsOf(source).find((e) => e.version === v);
  if (!edition) return null;
  let body = null;
  if (source.revisionDraft && source.revisionDraft.version === v) {
    body = clone(source.revisionDraft.dischargedSummary);
  } else if ((source.documentVersion ?? 0) === v) {
    body = clinicalOf(source);
  } else if (edition.snapshot) {
    body = clone(edition.snapshot);
  } else {
    // Seed editions without a stored snapshot (only possible for a custom doc): rebuild.
    body = clinicalFor(resolveKey(patientKey), Math.min(v, 1));
  }
  return {
    version: v,
    status: edition.status,
    approvedAt: edition.approvedAt || null,
    approvedByRole: edition.approvedByRole || null,
    document: {
      _id: source._id,
      patientId: source.patientId,
      admissionId: source.admissionId,
      documentVersion: v,
      status: edition.status === EDITION_STATUS.APPROVED ? DISCHARGE_STATUS.APPROVED : DISCHARGE_STATUS.DRAFT,
      finalPrintReady: false,
      ...body,
    },
  };
};

/* ------------------------------------------------------------------------------------------ */
/* Mutations                                                                                  */
/* ------------------------------------------------------------------------------------------ */

const conflict = (doc, code, message) => ({
  doc,
  status: 409,
  response: { statusCode: 409, error: "Conflict", code, message, details: { reason: code } },
});

/** Workflow envelope for approve / revoke / cancel / draft-revision responses. */
const envelopeResponse = (doc, message) => ({
  message,
  _id: doc._id,
  status: doc.status,
  locked: doc.locked,
  printEnabled: doc.printEnabled,
  finalPrintReady: doc.finalPrintReady,
  finallyDischarged: doc.finallyDischarged,
  billingCleared: doc.billingCleared,
  phrPublishStatus: doc.phrPublishStatus,
  documentVersion: doc.documentVersion,
  workflow: clone(doc.workflow),
  revisionDraft: doc.revisionDraft ? clone(doc.revisionDraft) : null,
});

const stripQuery = (path) => String(path || "").split("?")[0].replace(/\/+$/, "");

/** Resolve which operation a request is. Works with a full URL or a bare path. */
const operationOf = (method, path) => {
  const m = String(method || "get").toUpperCase();
  const p = stripQuery(path);
  if (/\/patients\/mark-discharged-approval$/.test(p)) return m === "PUT" ? "sendForApproval" : null;
  if (/\/discharged-summary\/draft-revision\/send$/.test(p)) return m === "POST" ? "sendDraft" : null;
  if (/\/discharged-summary\/draft-revision$/.test(p)) {
    if (m === "POST") return "createDraft";
    if (m === "PUT") return "updateDraft";
    return null;
  }
  if (/\/discharged-summary\/approve$/.test(p)) return m === "POST" ? "approve" : null;
  if (/\/discharged-summary\/revoke$/.test(p)) return m === "POST" ? "revoke" : null;
  if (/\/discharged-summary\/cancel-discharge$/.test(p)) return m === "POST" ? "cancelDischarge" : null;
  if (/\/discharged-summary$/.test(p)) {
    if (m === "POST") return "create";
    if (m === "PUT") return "update";
  }
  return null;
};

/**
 * Apply a discharge-summary mutation to the adapter's stored document.
 *
 * @param {object|null} doc current stored document (the GET body); null before a POST create
 * @param {{ method: string, body: any, path: string }} req axios method, request data (object or
 *        JSON string), and url (with or without query string / base url)
 * @returns {{ doc: object, response: object, status: number }} the next stored document, the
 *        response body to resolve with, and the HTTP status (409 = reject with
 *        `{ response: { status: 409, data: response } }` so toIpdError reads code/message).
 */
export const applyDischargeSave = (doc, { method, body, path } = {}) => {
  const op = operationOf(method, path);
  const payload = parseBody(body);
  const now = nowIso();

  if (!op) {
    return {
      doc,
      status: 404,
      response: { statusCode: 404, error: "Not Found", message: `ipd mock: no discharge route for ${method} ${path}` },
    };
  }

  if (op === "create") {
    if (doc) {
      // Already exists: behave as an update of the live document.
      const next = clone(doc);
      Object.assign(next, mergeClinical(next, payload), { updatedAt: now });
      return { doc: next, status: 200, response: { message: DISCHARGE_MESSAGES.updated, data: [clinicalWithId(next)] } };
    }
    const owner = findMockPatient(payload.patientId) || findMockPatient(payload.admissionId);
    const key = owner ? owner.key : "stylus";
    const p = MOCK_PATIENTS[key];
    const editions = [{ version: 0, status: EDITION_STATUS.DRAFT, createdAt: now, approvedAt: null, approvedBy: null, approvedByRole: null }];
    const created = refreshEnvelope(
      {
        _id: mockId("ds", key),
        patientId: p.patientId,
        admissionId: p.admissionId,
        doctorId: p.doctor.id,
        documentVersion: 0,
        createdAt: now,
        updatedAt: now,
        status: DISCHARGE_STATUS.DRAFT,
        finalPrintReady: false,
        finallyDischarged: false,
        isDischarged: false,
        billingCleared: false,
        phrPublishStatus: "NOT_PUBLISHED",
        revisionDraft: null,
        ...normalizeSections(sanitizeIncoming(payload)),
      },
      editions
    );
    return { doc: created, status: 200, response: { message: DISCHARGE_MESSAGES.created, data: [clinicalWithId(created)] } };
  }

  if (!doc) {
    return conflict(doc, "discharge_summary_not_found", "No discharge summary exists for this admission");
  }

  const next = clone(doc);
  const editions = clone(editionsOf(next));
  const draft = next.revisionDraft;
  const draftOpen = !!draft && [DISCHARGE_STATUS.DRAFT, DISCHARGE_STATUS.PENDING].includes(draft.status);
  const setEdition = (version, patch) => {
    const e = editions.find((x) => x.version === version);
    if (e) Object.assign(e, patch);
  };

  switch (op) {
    case "update": {
      // Plain PUT. With an open revision the working edition is the draft, so the edit lands
      // there (Pm-IPD would 409 the locked live doc; MAHE routes through PUT draft-revision).
      if (draftOpen) {
        draft.dischargedSummary = mergeClinical(draft.dischargedSummary, payload);
        draft.updatedAt = now;
        refreshEnvelope(next, editions);
        return { doc: next, status: 200, response: { message: DISCHARGE_MESSAGES.updated, data: { _id: next._id, ...clone(draft.dischargedSummary) } } };
      }
      Object.assign(next, mergeClinical(next, payload), { updatedAt: now });
      refreshEnvelope(next, editions);
      return { doc: next, status: 200, response: { message: DISCHARGE_MESSAGES.updated, data: clinicalWithId(next) } };
    }

    case "updateDraft": {
      if (!draftOpen) return conflict(doc, "revision_draft_not_found", "There is no draft revision to save");
      draft.dischargedSummary = mergeClinical(draft.dischargedSummary, payload.dischargedSummary || {});
      draft.updatedAt = now;
      refreshEnvelope(next, editions);
      return { doc: next, status: 200, response: { message: "Draft revision saved", data: { revisionDraft: clone(draft) } } };
    }

    case "createDraft": {
      if (draftOpen) return conflict(doc, "revision_draft_exists", "A new version is already in progress");
      if (next.status !== DISCHARGE_STATUS.APPROVED) {
        return conflict(doc, "revision_requires_approved", "Only an approved summary can get a new version");
      }
      const version = Math.max(...editions.map((e) => e.version), next.documentVersion ?? 0) + 1;
      editions.push({ version, status: EDITION_STATUS.DRAFT, createdAt: now, approvedAt: null, approvedBy: null, approvedByRole: null });
      next.revisionDraft = {
        _id: `${next._id}-rev-${version}`,
        version,
        status: DISCHARGE_STATUS.DRAFT,
        editionStatus: EDITION_STATUS.DRAFT,
        createdAt: now,
        updatedAt: now,
        dischargedSummary: clinicalOf(next),
      };
      refreshEnvelope(next, editions);
      return { doc: next, status: 200, response: envelopeResponse(next, "New discharge summary version created") };
    }

    case "sendDraft": {
      if (!draftOpen) return conflict(doc, "revision_draft_not_found", "There is no draft revision to send");
      if (draft.status !== DISCHARGE_STATUS.DRAFT) {
        return conflict(doc, "revision_draft_already_sent", "This version is already waiting for approval");
      }
      draft.status = DISCHARGE_STATUS.PENDING;
      draft.editionStatus = EDITION_STATUS.PENDING;
      draft.sentAt = now;
      setEdition(draft.version, { status: EDITION_STATUS.PENDING });
      refreshEnvelope(next, editions);
      return { doc: next, status: 200, response: envelopeResponse(next, "New version sent for approval") };
    }

    case "sendForApproval": {
      // PUT /patients/mark-discharged-approval (send the live summary for approval).
      if (draftOpen || next.status === DISCHARGE_STATUS.APPROVED) {
        return conflict(doc, "already_approved", "The summary is already approved");
      }
      next.status = DISCHARGE_STATUS.PENDING;
      next.sentForApproval = true;
      next.sentForApprovalAt = now;
      setEdition(next.documentVersion ?? 0, { status: EDITION_STATUS.PENDING });
      refreshEnvelope(next, editions);
      return { doc: next, status: 200, response: envelopeResponse(next, "Discharge summary sent for approval") };
    }

    case "approve": {
      if (draftOpen) {
        // Promote the revision: the old live edition keeps a snapshot for history/<version>.
        setEdition(next.documentVersion ?? 0, { snapshot: clinicalOf(next) });
        const promoted = clone(draft.dischargedSummary);
        Object.keys(clinicalOf(next)).forEach((k) => {
          delete next[k];
        });
        Object.assign(next, promoted);
        next.documentVersion = draft.version;
        next.revisionDraft = null;
      } else if (next.status === DISCHARGE_STATUS.APPROVED) {
        return conflict(doc, "already_approved", "The summary is already approved");
      }
      setEdition(next.documentVersion ?? 0, {
        status: EDITION_STATUS.APPROVED,
        approvedAt: now,
        approvedBy: { id: next.doctorId, name: next.patientInformation?.primaryConsultant?.name || null },
        approvedByRole: "Consultant",
      });
      next.status = DISCHARGE_STATUS.APPROVED;
      next.sentForApproval = false;
      next.updatedAt = now;
      refreshEnvelope(next, editions);
      return { doc: next, status: 200, response: envelopeResponse(next, "Discharge summary approved") };
    }

    case "revoke": {
      if (draftOpen || next.status !== DISCHARGE_STATUS.APPROVED) {
        return conflict(doc, "not_approved", "Only the approved latest version can be revoked");
      }
      setEdition(next.documentVersion ?? 0, {
        status: EDITION_STATUS.REVOKED,
        revokedAt: now,
        revokeReason: payload.reason || "Revoked for correction",
      });
      next.status = DISCHARGE_STATUS.REVOKED;
      next.revokeReason = payload.reason || "Revoked for correction";
      next.updatedAt = now;
      refreshEnvelope(next, editions);
      return { doc: next, status: 200, response: envelopeResponse(next, "Approval revoked") };
    }

    case "cancelDischarge": {
      // Patient stays admitted: drop the discharge request. An open (unapproved) send goes back
      // to Draft; an approved summary stays approved. Nothing here locks the record.
      if (next.status === DISCHARGE_STATUS.PENDING) {
        next.status = DISCHARGE_STATUS.DRAFT;
        setEdition(next.documentVersion ?? 0, { status: EDITION_STATUS.DRAFT });
      }
      next.sentForApproval = false;
      next.finallyDischarged = false;
      next.isDischarged = false;
      next.billingCleared = false;
      next.finalPrintReady = false;
      next.dischargeCancelled = { at: now, reason: payload.reason || "Discharge cancelled" };
      next.updatedAt = now;
      refreshEnvelope(next, editions);
      return { doc: next, status: 200, response: envelopeResponse(next, "Discharge cancelled") };
    }

    default:
      return { doc, status: 404, response: { statusCode: 404, error: "Not Found", message: "Unknown operation" } };
  }
};

function clinicalWithId(doc) {
  return { _id: doc._id, ...clinicalOf(doc) };
}
