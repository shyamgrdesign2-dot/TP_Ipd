/**
 * Admission Assessment fixtures for the IPD local mock mode (formKey "assessment").
 * Dev-only design-testing data. Every name here is fictional.
 *
 * Endpoints (ApiAssessment, ipd_api_url):
 *   GET /assessments?patientId&admissionId            -> buildAssessment(patientKey)
 *   PUT /assessments?patientId&admissionId&_id         -> applyAssessmentSave + assessmentSaveResponse
 *   POST /assessments?patientId&admissionId            -> same, data as an array (unused by the UI)
 *   GET /assessments/prescriptions/last-prescription-date?patientId -> buildLastPrescriptionDate()
 *   GET /assessments/prescriptions/last-prescription?patientId&caseId -> buildLastPrescription()
 *
 * Shapes come from assessmentsFormSlice (GET result: { _id, assessment, createdBy... }),
 * useAssessmentDataStore / patientDetails addDataToStore (what each section reads),
 * useAssessmentRequestData (what the typed editor PUTs) and, for the stylus patient,
 * tabRx writtenEntriesApi.saveTabRxEntry + formAdapters.assessment (bag key "assessment",
 * typedDefaults {} so nothing typed is cleared) and the digital preview
 * (toTypedBody("assessment") + assessmentDigitalSections).
 */
import { MOCK_PATIENTS, at, mockId, pageFiles } from "./common";

const FORM_KEY = "assessment";
const TEMPLATE_ID = `ipdmock-tpl-${FORM_KEY}`;
const TEMPLATE_TITLE = "Admission Assessment (Demo)";
const STYLUS_SLUG = "stylus-assessment";

const clone = (value) => JSON.parse(JSON.stringify(value));

/* ---------------------------------------------------------------------------------------
 * Slate rich text helpers (the RichTextEditWrapper value shape).
 * ------------------------------------------------------------------------------------- */
const para = (text) => ({ type: "paragraph", children: [{ text }] });
const paras = (...lines) => lines.map(para);
const bullets = (...items) => [
  {
    type: "bulleted-list",
    children: items.map((text) => ({ type: "list-item", children: [{ text }] })),
  },
];

/* ---------------------------------------------------------------------------------------
 * Typed patient: every section of the typed Admission Assessment filled.
 * ------------------------------------------------------------------------------------- */
const TABLET_UNITS = [
  { tmu_id: 2, tmu_title: "Tablet" },
  { tmu_id: 5, tmu_title: "units" },
];
const CAPSULE_UNITS = [
  { tmu_id: 3, tmu_title: "Capsule" },
  { tmu_id: 5, tmu_title: "units" },
];

const homeMedication = ({
  n,
  tmmId,
  name,
  generic,
  company,
  freq,
  freqName,
  block,
  times,
  timeId,
  timeName,
  remarks,
  capsule = false,
}) => {
  const units = capsule ? CAPSULE_UNITS : TABLET_UNITS;
  const unitName = units[0].tmu_title;
  const [m, a, e, nt] = times;
  return {
    tmm_id: tmmId,
    tmm_medicine_name: name,
    tmm_generic: generic,
    tmm_company: company,
    tmm_type: capsule ? "6" : "5",
    tmm_days: "0",
    tmm_duration_type: "to be continued",
    tmm_days_duration_type: "To be continued",
    tmm_dosage: `1 ${unitName}`,
    tmm_dosage_unit_name: `1 ${unitName}`,
    tmm_unit: units[0].tmu_id,
    tmu_id: units[0].tmu_id,
    tmm_unit_name: unitName,
    other_tmu_id: "5",
    medicineUnit: units,
    tcm_tmm_freq_morning: m,
    tcm_tmm_freq_afternoon: a,
    tcm_tmm_freq_evening: e,
    tcm_tmm_freq_night: nt,
    tmm_freq_type: freq,
    tmm_freq_type_name: freqName,
    tmf_block: 1,
    tmf_block_val: block,
    tmm_time: timeId,
    tmm_time_name: timeName,
    tmm_remarks: remarks,
    tcm_tmr_type: "M",
    pms_default: 0,
    objectID: `ipdmock-typed-med-${n}`,
    unique_id: mockId("assessment-med", "typed", n),
  };
};

const typedMedications = () => [
  homeMedication({
    n: 1,
    tmmId: "900101",
    name: "Glycomet 1gm Tablet SR",
    generic: "Metformin (1000mg)",
    company: "USV Ltd",
    freq: "2",
    freqName: "Twice a day",
    block: "2",
    times: ["1", "0", "0", "1"],
    timeId: "2",
    timeName: "After Food",
    remarks: "Home dose. Held during admission, on insulin",
  }),
  homeMedication({
    n: 2,
    tmmId: "900102",
    name: "Amaryl 2mg Tablet",
    generic: "Glimepiride (2mg)",
    company: "Sanofi India Ltd",
    freq: "1",
    freqName: "Once a day",
    block: "1",
    times: ["1", "0", "0", "0"],
    timeId: "1",
    timeName: "Before Food",
    remarks: "Home dose. Held during admission, on insulin",
  }),
  homeMedication({
    n: 3,
    tmmId: "900103",
    name: "Thyronorm 75mcg Tablet",
    generic: "Thyroxine (75mcg)",
    company: "Abbott India Ltd",
    freq: "1",
    freqName: "Once a day",
    block: "1",
    times: ["1", "0", "0", "0"],
    timeId: "3",
    timeName: "Empty Stomach",
    remarks: "Continue, 30 minutes before breakfast",
  }),
  homeMedication({
    n: 4,
    tmmId: "900104",
    name: "Pregeb 75mg Capsule",
    generic: "Pregabalin (75mg)",
    company: "Intas Pharmaceuticals Ltd",
    freq: "1",
    freqName: "Once a day",
    block: "1",
    times: ["0", "0", "0", "1"],
    timeId: "4",
    timeName: "Bed Time",
    remarks: "Continue for neuropathic pain",
    capsule: true,
  }),
  homeMedication({
    n: 5,
    tmmId: "900105",
    name: "Atorva 10mg Tablet",
    generic: "Atorvastatin (10mg)",
    company: "Zydus Healthcare Ltd",
    freq: "1",
    freqName: "Once a day",
    block: "1",
    times: ["0", "0", "0", "1"],
    timeId: "2",
    timeName: "After Food",
    remarks: "Continue",
  }),
];

/** Same output as utils convertMedicationFormat (what useAssessmentRequestData saves). */
const toCurrentMedications = (medications) =>
  medications.map((med) => ({
    name: med.tmm_medicine_name,
    unitPerDose: med.tmm_generic,
    frequency: med.tmm_freq_type_name,
    schedule: med.tmm_time_name,
    duration: med.tmm_duration_type,
    notes: med.tmm_remarks,
  }));

const range = (min, max, unit) => ({
  isConditional: false,
  ranges: [{ gender: "ALL", value: "", min, max, unit }],
});
const genderRange = (male, female, unit) => ({
  isConditional: true,
  ranges: [
    { gender: "MALE", value: "MALE", min: male[0], max: male[1], unit },
    { gender: "FEMALE", value: "FEMALE", min: female[0], max: female[1], unit },
  ],
});
const lab = (reportName, testName, value, units, arrowDirection, refRange) => ({
  reportName,
  testName,
  value,
  arrowDirection,
  refRange,
  units,
  recentlyUpdated: true,
});

const CBC = "Complete Blood Count - CBC";
const RFT = "Renal Function Test - RFT";
const GLY = "Diabetes Profile";
const INF = "Inflammatory Markers";
const ELEC = "Serum Electrolytes";

const typedLabResults = () => [
  {
    date: "2026-11-30",
    createdAt: "2026-11-30",
    inputs: [
      lab(CBC, "Haemoglobin (Hb)", "10.4", "Gms/dL", "down", genderRange(["13", "17"], ["12", "15"], "Gms/dL")),
      lab(CBC, "Total WBC Count", "16800", "cells/mm³", "up", range("4000", "11000", "cells/mm³")),
      lab(CBC, "Neutrophils", "84", "%", "up", range("40", "75", "%")),
      lab(CBC, "Platelet Count", "3.6", "lakhs/mm³", "", range("1.5", "4.5", "lakhs/mm³")),
      lab(GLY, "Random Blood Sugar (RBS)", "342", "mg/dL", "up", range("70", "140", "mg/dL")),
      lab(GLY, "HbA1c", "10.2", "%", "up", range("4", "5.6", "%")),
      lab(RFT, "Serum Creatinine", "1.1", "mg/dL", "", genderRange(["0.7", "1.3"], ["0.6", "1.1"], "mg/dL")),
      lab(RFT, "Blood Urea", "38", "mg/dL", "", range("15", "40", "mg/dL")),
      lab(ELEC, "Serum Sodium", "133", "mmol/L", "down", range("135", "145", "mmol/L")),
      lab(ELEC, "Serum Potassium", "4.2", "mmol/L", "", range("3.5", "5.1", "mmol/L")),
      lab(INF, "C-Reactive Protein (CRP)", "96", "mg/L", "up", range("0", "5", "mg/L")),
      lab(INF, "Erythrocyte Sedimentation Rate (ESR)", "68", "mm/hour", "up", range("0", "20", "mm/hour")),
    ],
  },
  {
    date: "2026-12-01",
    createdAt: "2026-12-01",
    inputs: [
      lab(CBC, "Haemoglobin (Hb)", "10.1", "Gms/dL", "down", genderRange(["13", "17"], ["12", "15"], "Gms/dL")),
      lab(CBC, "Total WBC Count", "14200", "cells/mm³", "up", range("4000", "11000", "cells/mm³")),
      lab(GLY, "Fasting Blood Sugar (FBS)", "214", "mg/dL", "up", range("70", "100", "mg/dL")),
      lab(RFT, "Serum Creatinine", "1.0", "mg/dL", "", genderRange(["0.7", "1.3"], ["0.6", "1.1"], "mg/dL")),
      lab(INF, "C-Reactive Protein (CRP)", "71", "mg/L", "up", range("0", "5", "mg/L")),
    ],
  },
];

const tag = (tmmhstId, title, fields) => ({
  tmmhst_id: tmmhstId,
  title,
  pms_default: 0,
  enable: "Y",
  ...fields,
});

const typedPastMedicalHistory = () => [
  {
    title: "Medical Condition",
    tmmhs_id: 2,
    no_know_history: false,
    medical_history_remarks:
      "Cut on left sole while walking barefoot 3 weeks ago, did not notice due to numbness",
    tags: [
      tag(91001, "Diabetes Mellitus", {
        since: "15 Year(s)",
        status: "Active",
        medication: "Yes",
        note: "Type 2, poorly controlled, HbA1c 10.2%",
      }),
      tag(91002, "Hypothyroidism", {
        since: "6 Year(s)",
        status: "Active",
        medication: "Yes",
        note: "On Thyroxine 75 mcg",
      }),
      tag(91003, "Peripheral Neuropathy", {
        since: "4 Year(s)",
        status: "Active",
        medication: "Yes",
        note: "Both feet, glove and stocking sensory loss",
      }),
      tag(91004, "Hypertension", { note: "Not hypertensive", enable: "N" }),
    ],
  },
  {
    title: "Allergies",
    tmmhs_id: 4,
    no_know_history: false,
    tags: [
      tag(91011, "Penicillin", {
        since: "10 Year(s)",
        status: "Active",
        note: "Urticaria after Amoxicillin",
      }),
    ],
  },
  {
    title: "Family History",
    tmmhs_id: 3,
    no_know_history: false,
    tags: [
      tag(91021, "Diabetes", { relationship: "Mother", note: "On insulin" }),
      tag(91022, "Hypertension", { relationship: "Father", note: "On treatment" }),
    ],
  },
  {
    title: "Lifestyle",
    tmmhs_id: 1,
    no_know_history: false,
    tags: [
      tag(91031, "Diet", {
        since: "20 Year(s)",
        status: "Active",
        note: "Vegetarian, irregular meal timings",
      }),
      tag(91032, "Physical Activity", {
        since: "5 Year(s)",
        status: "Active",
        note: "Sedentary, walks 15 minutes a day",
      }),
    ],
  },
  {
    title: "Surgical History",
    tmmhs_id: 5,
    no_know_history: false,
    tags: [
      tag(91041, "Cataract Surgery", {
        date: "2021",
        status: "Inactive",
        note: "Right eye, uneventful",
      }),
      tag(91042, "Caesarean Section", {
        date: "1990",
        status: "Inactive",
        note: "LSCS for fetal distress",
      }),
    ],
  },
];

const typedGyneacHistory = () => ({
  lmp: at("2012-06-15", "12:00 AM"),
  ageAtMenarche: 13,
  menarcheNotes: "Normal onset",
  cycle: "Regular",
  intervalOfCycle: 28,
  cycleNotes: "Regular cycles until menopause",
  flow: "Moderate",
  durationOfMenstrualFlow: 5,
  clots: false,
  numberOfPadsPerDay: 3,
  flowNotes: "No intermenstrual bleeding",
  pain: "Mild",
  occurrenceOfPain: "During menses",
  painNotes: "Relieved with rest",
  reproductiveLifeStages: "Menopause",
  ageAtMenopause: 50,
  typeOfMenopause: "Normal",
  reproductiveNotes: "No postmenopausal bleeding",
  notes: "No gynaecological complaints at present",
});

const typedObstetricHistory = () => ({
  // Not pregnant (64 years): pregnancy-only fields (LMP, EDD, gestation, ANC,
  // immunisation, antenatal examination) do not apply and are left out.
  currentPregnancy: {
    blood: "O+",
    husbandsBlood: "B+",
    consang: false,
    maritialStatus: "married",
    marriageDurationYears: 42,
    marriageDurationMonths: 3,
    gravidity: 2,
    parity: 2,
    livingChildren: 2,
    abortion: 0,
    ectopicPregnancies: 0,
    diagnosisNotes: "G2P2L2, both deliveries at term",
    createdBy: MOCK_PATIENTS.typed.doctor.id,
    createdAt: at("2026-11-30", "7:30 PM"),
    modifiedBy: MOCK_PATIENTS.typed.doctor.id,
    modifiedAt: at("2026-11-30", "7:30 PM"),
  },
  pregnancyHistory: [
    {
      gravidity: 1,
      outcome: "Live",
      termLength: "Term",
      deliveryMode: "FTND",
      typeOfDelivery: "date",
      dateOfDelivery: at("1987-03-10", "12:00 AM"),
      gender: "Male",
      babysWeight: 3.1,
      remarks: "Uneventful, son Suresh",
      createdBy: MOCK_PATIENTS.typed.doctor.id,
      createdAt: at("2026-11-30", "7:30 PM"),
    },
    {
      gravidity: 2,
      outcome: "Live",
      termLength: "Term",
      deliveryMode: "LSCS",
      typeOfDelivery: "date",
      dateOfDelivery: at("1990-11-22", "12:00 AM"),
      gender: "Female",
      babysWeight: 2.8,
      remarks: "Emergency LSCS for fetal distress",
      createdBy: MOCK_PATIENTS.typed.doctor.id,
      createdAt: at("2026-11-30", "7:30 PM"),
    },
  ],
  createdBy: MOCK_PATIENTS.typed.doctor.id,
  createdAt: at("2026-11-30", "7:30 PM"),
  modifiedBy: MOCK_PATIENTS.typed.doctor.id,
  modifiedAt: at("2026-11-30", "7:30 PM"),
});

const exam = (value, title, note) => ({ value, title, notes: paras(note) });

const typedExamination = () => ({
  pallor: exam(1, "Present", "Mild pallor of conjunctiva and palms"),
  clubbing: exam(2, "Absent", "No clubbing"),
  cynosis: exam(2, "Absent", "No central or peripheral cyanosis"),
  lymphadenopathy: exam(1, "Present", "Tender left inguinal lymph nodes, 1 cm"),
  edema: exam(1, "Present", "Pitting oedema left foot and ankle"),
  hydration: exam(1, "Normal", "Tongue moist, skin turgor normal"),
  cvs: exam(1, "WNL", "S1 S2 heard, no murmur"),
  breast_chest: exam(1, "WNL", "Bilateral air entry equal, no added sounds"),
  abdomen: exam(1, "WNL", "Soft, non-tender, no organomegaly"),
  neurological_psychosocial: exam(
    2,
    "Abnormal",
    "Reduced vibration and monofilament sense in both feet"
  ),
  back: exam(1, "WNL", "No sacral or heel pressure sores"),
  heent: exam(1, "WNL", "No icterus, pupils equal and reacting, oral cavity normal"),
});

const diagnosis = (n, tdsName, icd, notes) => {
  const key = mockId("assessment-dx", "typed", n);
  return {
    tds_id: 0,
    tds_name: tdsName,
    name: tdsName,
    icd_code: icd,
    icdCode: icd,
    notes,
    key,
    objectID: key,
    unique_id: key,
  };
};

const typedProvisionalDiagnosis = () => [
  diagnosis(
    1,
    "Diabetic foot ulcer with plantar abscess, left foot (Wagner grade 3)",
    "E11.621",
    "Plantar abscess, plan incision and drainage"
  ),
  diagnosis(2, "Type 2 diabetes mellitus, uncontrolled", "E11.65", "HbA1c 10.2%, start basal bolus insulin"),
  diagnosis(3, "Hypothyroidism", "E03.9", "Stable on Thyroxine 75 mcg"),
  diagnosis(4, "Diabetic peripheral neuropathy", "E11.42", "Bilateral sensory neuropathy"),
];

const typedBag = () => {
  const p = MOCK_PATIENTS.typed;
  const when = at(p.admittedDay, "7:30 PM");
  const medications = typedMedications();
  return {
    date: when,
    time: when,
    basicInfo: {
      topInformant: `Self and son (${p.attendant.name})`,
      presentingComplaints: bullets(
        "Swelling and pus discharge from left sole for 5 days",
        "Fever with chills for 3 days",
        "Foul smelling wound and pain on walking for 3 days",
        "High sugar readings at home (300 to 380 mg/dL) for 1 week"
      ),
      historyOfPresentIllness: paras(
        "Small cut on left sole 3 weeks ago while walking barefoot, not noticed due to numbness.",
        "Progressive swelling and redness for 5 days with pus discharge since 2 days.",
        "Fever up to 101 °F with chills, reduced appetite. No vomiting, no chest pain."
      ),
      currentMedications: toCurrentMedications(medications),
      medications,
      labResults: typedLabResults(),
      pastMedicalHistory: typedPastMedicalHistory(),
      gyneacHistory: typedGyneacHistory(),
      obstetricHistory: typedObstetricHistory(),
    },
    physicalExamination: {
      vitals: {
        pulse: "98",
        bloodPressure: "138/82",
        temperature: "100.4",
        spo2: "97",
        respiratoryRate: "20",
        weight: "68",
        height: "156",
        generalRbs: "342",
      },
      examination: typedExamination(),
      others: paras(
        "Local examination, left foot: 4 x 3 cm ulcer over plantar aspect of 1st metatarsal head.",
        "Fluctuant swelling with purulent foul smelling discharge, surrounding cellulitis up to ankle.",
        "Dorsalis pedis and posterior tibial pulses feeble but palpable."
      ),
    },
    provisionalDiagnosis: typedProvisionalDiagnosis(),
    functionalAssessment: {
      bedActivity: "Independent",
      sitting: "Independent",
      standing: "Needs Assistance",
      ambulation: "Needs Assistance",
      stairClimbing: "Dependent",
      bedSoreOnAdmission: "No",
      others: paras(
        "Non weight bearing on left foot advised. Walker for toilet use. High fall risk due to neuropathy."
      ),
      referredToPhysiotherapyForReview: "In-house Physiotherapy Team",
    },
    treatmentPlan: {
      immediateManagement: bullets(
        "Inj Clindamycin 600 mg IV 8 hourly and Inj Ciprofloxacin 400 mg IV 12 hourly (penicillin allergy)",
        "Inj Human Actrapid as per sliding scale, Inj Glargine 12 units SC at bedtime",
        "Incision and drainage with wound debridement under spinal anaesthesia on 1 Dec",
        "Pus culture and sensitivity, X-ray left foot AP and oblique, arterial Doppler left lower limb"
      ),
      monitoringPlan: bullets(
        "CBG 6 hourly (pre-meals and 3 AM)",
        "Vitals 4 hourly with temperature charting",
        "Daily wound inspection and dressing",
        "CBC, CRP and creatinine on alternate days"
      ),
      desiredOutcome: bullets(
        "Infection controlled with no fresh pus",
        "CBG between 140 and 180 mg/dL",
        "Healthy granulation tissue, fit for split skin grafting"
      ),
      preventiveActions: bullets(
        "Offloading of left foot and heel pressure care",
        "DVT prophylaxis with Inj Enoxaparin 40 mg SC once daily",
        "Foot care education, no barefoot walking",
        "Endocrinology referral for glycaemic control"
      ),
    },
    additionalNotes: {
      specialInstructions: paras(
        "Strict non weight bearing on left foot. Diabetic diet 1500 kcal per day.",
        "Avoid penicillin group antibiotics."
      ),
      dischargeCriteria: paras(
        "Afebrile for 48 hours, wound clean with no fresh pus, CBG stable on subcutaneous insulin, mobilising with walker."
      ),
    },
    customModules: [
      {
        module_id: "ipdmock-cm-assessment-diabetic-foot",
        module_name: "Diabetic Foot Screening",
        content: paras(
          "Monofilament: sensation absent at 6 of 10 sites on both feet.",
          "ABI: left 0.92, right 1.0. Footwear: ill-fitting, no diabetic footwear."
        ),
      },
    ],
  };
};

/* ---------------------------------------------------------------------------------------
 * Stylus patient: handwritten Write Form (Presco) entry, digitized and reviewed.
 * Digitize values use the Presco category convention read by toTypedBody("assessment"):
 *   root -> top level, "physicalExamination__vitals" -> physicalExamination.vitals, others nested.
 * Field ids match ASSESSMENT_TEMPLATE.formJson below.
 * ------------------------------------------------------------------------------------- */
const stylusReviewedData = () => {
  const p = MOCK_PATIENTS.stylus;
  return {
    root: {
      date: p.admittedDay,
      time: "10:15 AM",
    },
    basicInfo: {
      topInformant: `Self and wife (${p.attendant.name.split(" ")[0]})`,
      presentingComplaints:
        "Pain right upper abdomen 3 days, fever with chills 2 days, yellow eyes 1 day, vomiting 4 times",
      historyOfPresentIllness:
        "Colicky RUQ pain radiating to right shoulder, worse after meals. Dark urine and pale stools since yesterday.",
      currentMedications: [
        { name: "Tab Metformin 500 mg", dose: "1 tab", frequency: "1-0-1", duration: "Ongoing" },
        { name: "Tab Glimepiride 1 mg", dose: "1 tab", frequency: "1-0-0", duration: "Ongoing" },
        { name: "Tab Telmisartan 40 mg", dose: "1 tab", frequency: "1-0-0", duration: "Ongoing" },
      ],
      labResults: [
        { name: "Hb", value: "12.8 g/dL" },
        { name: "TLC", value: "14,600 /cumm" },
        { name: "T. Bilirubin", value: "4.6 mg/dL" },
        { name: "ALP", value: "412 U/L" },
        { name: "RBS", value: "236 mg/dL" },
      ],
      pastMedicalHistory: "Type 2 DM 8 yrs on oral drugs. HTN 5 yrs. No previous surgery.",
      allergies: "Sulfonamides (skin rash)",
    },
    physicalExamination__vitals: {
      pulse: "104",
      bloodPressure: "146/88",
      temperature: "101.2",
      spo2: "96",
      respiratoryRate: "22",
      weight: "78",
      height: "170",
      generalRbs: "236",
    },
    physicalExamination__examination: {
      pallor: "Absent",
      icterus: "Present",
      cyanosis: "Absent",
      clubbing: "Absent",
      lymphadenopathy: "Absent",
      edema: "Absent",
      hydration: "Mildly dehydrated",
      cvs: "S1 S2 normal, no murmur",
      respiratory: "Bilateral air entry equal, clear",
      abdomen: "Tender RUQ, Murphy sign positive, guarding",
      cns: "Conscious, oriented, no deficit",
    },
    physicalExamination: {
      others: "Gallbladder palpable and tender. No free fluid clinically.",
    },
    functionalAssessment: {
      bedActivity: "Independent",
      sitting: "Independent",
      standing: "Independent",
      ambulation: "Needs Assistance",
      stairClimbing: "Needs Assistance",
      bedSoreOnAdmission: "No",
    },
    provisionalDiagnosis: {
      diagnosis: "Acute calculous cholecystitis with choledocholithiasis",
      icdCode: "K80.42",
      comorbidities: "Type 2 DM, Hypertension",
    },
    treatmentPlan: {
      immediateManagement:
        "NPO, IV RL 100 ml/hr, Inj Piperacillin-Tazobactam 4.5 g IV 8 hourly, Inj Pantoprazole 40 mg IV OD",
      monitoringPlan: "Vitals 4 hourly, CBG 6 hourly, I/O charting, LFT daily",
      desiredOutcome: "Fever and pain settle, bilirubin falls, fit for ERCP on 2 Dec",
      preventiveActions: "Hold Metformin, insulin sliding scale, DVT prophylaxis, incentive spirometry",
    },
    additionalNotes: {
      specialInstructions: "Cardiology fitness before ERCP. USG abdomen and MRCP today.",
      dischargeCriteria: "Afebrile 48 hrs, tolerating oral diet, LFT improving",
    },
  };
};

/** Raw digitize output before the doctor's review: two fields missed, one misread. */
const stylusOcrData = () => {
  const ocr = stylusReviewedData();
  delete ocr.basicInfo.allergies;
  delete ocr.provisionalDiagnosis.icdCode;
  ocr.physicalExamination__vitals.temperature = "101.7";
  return ocr;
};

const stylusBag = () => {
  const p = MOCK_PATIENTS.stylus;
  const when = at(p.admittedDay, "10:15 AM");
  return {
    date: when,
    time: when,
    timePeriod: "Morning",
    smartIpdFiles: pageFiles(STYLUS_SLUG, 2),
    smartIpdUuid: `ipdmock-${STYLUS_SLUG}`,
    prescoTemplateId: TEMPLATE_ID,
    pageMetadata: {
      templateId: TEMPLATE_ID,
      templateTitle: TEMPLATE_TITLE,
      pages: [
        { page_order: 1, page_type: "blank", template_page_index: null },
        { page_order: 2, page_type: "blank", template_page_index: null },
      ],
    },
    ocrData: stylusOcrData(),
    reviewedData: stylusReviewedData(),
    filledBy: p.doctor.name,
  };
};

/* ---------------------------------------------------------------------------------------
 * GET /assessments
 * ------------------------------------------------------------------------------------- */
const DOC_META = {
  typed: {
    createdClock: "7:30 PM",
    updates: [{ day: "2026-12-01", clock: "9:20 AM" }],
    bag: typedBag,
  },
  stylus: {
    createdClock: "10:15 AM",
    updates: [{ day: "2026-12-01", clock: "11:05 AM" }],
    bag: stylusBag,
  },
};

/**
 * Exact response body of GET /assessments?patientId&admissionId for a mock patient
 * (axios interceptor unwraps response.data, so this is what the thunk resolves to).
 * Fresh object on every call.
 */
export const buildAssessment = (patientKey) => {
  const p = MOCK_PATIENTS[patientKey];
  const meta = DOC_META[patientKey];
  if (!p || !meta) return {};
  const createdAt = at(p.admittedDay, meta.createdClock);
  const updates = meta.updates.map((u) => ({
    updatedBy: p.doctor.id,
    updatedByName: p.doctor.name,
    updatedByRole: p.doctor.role,
    updatedAt: at(u.day, u.clock),
  }));
  return clone({
    _id: mockId(FORM_KEY, patientKey, 1),
    patientId: p.patientId,
    admissionId: p.admissionId,
    doctorId: p.doctor.id,
    createdBy: p.doctor.id,
    createdByName: p.doctor.name,
    createdByRole: p.doctor.role,
    createdAt,
    updatedAt: updates.length ? updates[updates.length - 1].updatedAt : createdAt,
    updates,
    assessment: meta.bag(),
  });
};

/* ---------------------------------------------------------------------------------------
 * PUT / POST /assessments
 * ------------------------------------------------------------------------------------- */

/**
 * Stored document after a save. The body is the whole nested bag (typed editor: the
 * useAssessmentRequestData payload; Write Form: saveTabRxEntry merges the prior bag
 * itself), so the bag is REPLACED, not merged. Date objects in the body become ISO
 * strings. A first save (no prev, or _id "undefined") creates the document.
 *
 * @param {object|null} prev   stored doc (buildAssessment shape) or null
 * @param {object} body        request body (string or object)
 * @param {{ patientKey: string, user?: {id, name, role}, now?: string }} opts
 * @returns {object} the new stored doc (GET shape)
 */
export const applyAssessmentSave = (prev, body, { patientKey, user, now } = {}) => {
  const p = MOCK_PATIENTS[patientKey];
  const actor = user && user.name ? user : p?.doctor || {};
  const stamp = now || new Date().toISOString();
  const raw = typeof body === "string" ? JSON.parse(body || "{}") : body || {};
  const bag = clone(raw);
  const exists = !!(prev && prev._id);

  if (!exists) {
    return {
      _id: mockId(FORM_KEY, patientKey, 1),
      patientId: p?.patientId,
      admissionId: p?.admissionId,
      doctorId: p?.doctor?.id,
      createdBy: actor.id,
      createdByName: actor.name,
      createdByRole: actor.role,
      createdAt: stamp,
      updatedAt: stamp,
      updates: [],
      assessment: bag,
    };
  }

  const next = clone(prev);
  next.assessment = bag;
  next.updatedAt = stamp;
  next.updates = [
    ...(Array.isArray(prev.updates) ? prev.updates : []),
    {
      updatedBy: actor.id,
      updatedByName: actor.name,
      updatedByRole: actor.role,
      updatedAt: stamp,
    },
  ];
  return next;
};

/**
 * Body PUT/POST should resolve to.
 * - updateAssessmentsData thunk returns result.data; the typed save only checks
 *   payload.error and reads payload.basicInfo.medications (GenX), and the reducer puts
 *   payload into state.assessmentsData (the bag), so data = bag + _id.
 * - saveTabRxEntry reads result.data._id.
 * - message must be one of the two strings the thunk checks.
 * - POST (addAssessmentsData, unused by the UI) needs data to be a non-empty array.
 * Pass created: true when prev had no stored doc (first save).
 */
export const assessmentSaveResponse = (doc, { created = false, method = "put" } = {}) => {
  const verb = String(method).toLowerCase();
  const data = { ...clone(doc?.assessment || {}), _id: doc?._id };
  return {
    message: created ? "assessment created successfully." : "assessment updated successfully.",
    data: verb === "post" ? [data] : data,
  };
};

/* ---------------------------------------------------------------------------------------
 * Last OPD prescription (autofill). The demo patients have no OPD history.
 * ------------------------------------------------------------------------------------- */

/**
 * GET /assessments/prescriptions/last-prescription-date?patientId=<patient_unique_id>.
 * The thunk stores the whole body; components read { lastRxDate }. A truthy body makes
 * the editor call last-prescription with caseId = body.caseId.
 */
export const buildLastPrescriptionDate = () => ({ lastRxDate: null, caseId: null });

/**
 * GET /assessments/prescriptions/last-prescription?patientId&caseId.
 * The thunk returns body.prescription (rejects when it is falsy). An empty object keeps
 * every "Autofill from OPD" control hidden without a rejected thunk in the console.
 */
export const buildLastPrescription = () => ({ prescription: {} });

/* ---------------------------------------------------------------------------------------
 * Presco template the stylus entry points at (prescoTemplateId). Serve it from the Presco
 * template list mock (type "ipd", formKey "assessment") so the Digital tab and the review
 * screen get labels and units that match the reviewedData field ids above.
 * ------------------------------------------------------------------------------------- */
const field = (id, label, type = "text", extra = {}) => ({ id, label, type, ...extra });
const PRESENCE = ["Present", "Absent"];
const FUNCTIONAL = ["Independent", "Needs Assistance", "Dependent"];

const assessmentFormJson = () => ({
  id: TEMPLATE_ID,
  title: TEMPLATE_TITLE,
  sections: [
    {
      id: "datetime",
      title: "Date and Time",
      mapsTo: "root",
      fields: [field("date", "Date", "date"), field("time", "Time", "time")],
    },
    {
      id: "basic_info",
      title: "Basic Info",
      mapsTo: "basicInfo",
      fields: [
        field("topInformant", "Informant"),
        field("presentingComplaints", "Presenting Complaints", "textarea"),
        field("historyOfPresentIllness", "History of Present Illness", "textarea"),
        field("currentMedications", "Current Medications", "table", {
          columns: [
            { id: "name", label: "Medicine", type: "text" },
            { id: "dose", label: "Dose", type: "text" },
            { id: "frequency", label: "Frequency", type: "text" },
            { id: "duration", label: "Duration", type: "text" },
          ],
          rows: 4,
        }),
        field("labResults", "Lab Results", "table", {
          columns: [
            { id: "name", label: "Test", type: "text" },
            { id: "value", label: "Result", type: "text" },
          ],
          rows: 5,
        }),
        field("pastMedicalHistory", "Past Medical History", "textarea"),
        field("allergies", "Allergies"),
      ],
    },
    {
      id: "vitals",
      title: "Vitals",
      mapsTo: "physicalExamination__vitals",
      fields: [
        field("pulse", "Pulse", "number", { unit: "/min", width: "quarter" }),
        field("bloodPressure", "Blood Pressure", "text", { unit: "mmHg", width: "quarter" }),
        field("temperature", "Temperature", "number", { unit: "°F", width: "quarter" }),
        field("spo2", "SpO2", "number", { unit: "%", width: "quarter" }),
        field("respiratoryRate", "Respiratory Rate", "number", { unit: "breaths/min", width: "quarter" }),
        field("weight", "Weight", "number", { unit: "kg", width: "quarter" }),
        field("height", "Height", "number", { unit: "cms", width: "quarter" }),
        field("generalRbs", "General RBS", "number", { unit: "mg/dl", width: "quarter" }),
      ],
    },
    {
      id: "general_examination",
      title: "General Examination",
      mapsTo: "physicalExamination__examination",
      fields: [
        field("pallor", "Pallor", "select", { options: PRESENCE, width: "third" }),
        field("icterus", "Icterus", "select", { options: PRESENCE, width: "third" }),
        field("cyanosis", "Cyanosis", "select", { options: PRESENCE, width: "third" }),
        field("clubbing", "Clubbing", "select", { options: PRESENCE, width: "third" }),
        field("lymphadenopathy", "Lymphadenopathy", "select", { options: PRESENCE, width: "third" }),
        field("edema", "Edema", "select", { options: PRESENCE, width: "third" }),
        field("hydration", "Hydration"),
        field("cvs", "CVS"),
        field("respiratory", "Respiratory System"),
        field("abdomen", "Abdomen"),
        field("cns", "CNS"),
      ],
    },
    {
      id: "examination_others",
      title: "Physical Examination",
      mapsTo: "physicalExamination",
      fields: [field("others", "Others", "textarea")],
    },
    {
      id: "functional_assessment",
      title: "Functional Assessment",
      mapsTo: "functionalAssessment",
      fields: [
        field("bedActivity", "Bed Activity", "select", { options: FUNCTIONAL, width: "third" }),
        field("sitting", "Sitting", "select", { options: FUNCTIONAL, width: "third" }),
        field("standing", "Standing", "select", { options: FUNCTIONAL, width: "third" }),
        field("ambulation", "Ambulation", "select", { options: FUNCTIONAL, width: "third" }),
        field("stairClimbing", "Stair Climbing", "select", { options: FUNCTIONAL, width: "third" }),
        field("bedSoreOnAdmission", "Bed Sore on Admission", "select", {
          options: ["Yes", "No"],
          width: "third",
        }),
      ],
    },
    {
      id: "provisional_diagnosis",
      title: "Provisional Diagnosis",
      mapsTo: "provisionalDiagnosis",
      fields: [
        field("diagnosis", "Diagnosis", "textarea"),
        field("icdCode", "ICD Code"),
        field("comorbidities", "Comorbidities"),
      ],
    },
    {
      id: "treatment_plan",
      title: "Treatment Plan",
      mapsTo: "treatmentPlan",
      fields: [
        field("immediateManagement", "Immediate Management", "textarea"),
        field("monitoringPlan", "Monitoring Plan", "textarea"),
        field("desiredOutcome", "Desired Outcome", "textarea"),
        field("preventiveActions", "Preventive Actions", "textarea"),
      ],
    },
    {
      id: "additional_notes",
      title: "Additional Notes",
      mapsTo: "additionalNotes",
      fields: [
        field("specialInstructions", "Special Instructions", "textarea"),
        field("dischargeCriteria", "Discharge Criteria", "textarea"),
      ],
    },
  ],
});

/** Presco template record for the Admission Assessment Write Form (fresh each call). */
export const buildAssessmentTemplate = () =>
  clone({
    id: TEMPLATE_ID,
    _id: TEMPLATE_ID,
    title: TEMPLATE_TITLE,
    name: TEMPLATE_TITLE,
    type: "ipd",
    formKey: FORM_KEY,
    status: "published",
    formJson: assessmentFormJson(),
  });

export const ASSESSMENT_TEMPLATE_ID = TEMPLATE_ID;
export const ASSESSMENT_STYLUS_SLUG = STYLUS_SLUG;
