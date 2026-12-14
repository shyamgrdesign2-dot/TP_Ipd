/**
 * IPD local mock: Consultant Notes fixtures (GET /consultant-notes or /genx2/consultant-notes,
 * PUT /consultant-notes). Dev-only design-testing data. Every name here is fictional.
 *
 * Shapes are derived from the consuming code (read, never edited):
 *   - api: src/api/services/ipd/ApiConsultantNotes.js (GenX hospitals GET /genx2/consultant-notes,
 *     same query and same bare-array response; PUT is always /consultant-notes)
 *   - slice: src/redux/ipd/consultantNotesSlice.js (Array.isArray(result); sorts by
 *     consultationNotes.date + time parsed strictly as "YYYY-MM-DD HH:mm:ss", else createdAt;
 *     on GenX it also runs normalizeConsultantNote)
 *   - typed body: src/hooks/useConsultantNotesRequestData.js. date is "YYYY-MM-DD" and time is
 *     "HH:mm:ss" (24 hour): the editor parses time with API_TIME_FORMAT, so a 12-hour string
 *     would not load back into the form.
 *   - medication rows: prescriptionSlice medicationData rows (tmm_* fields, see
 *     utils/utils.js convertCurrentMedicationToPrescription and MedicationReadonlyTable.jsx);
 *     currentMedication is convertMedicationFormat(medication).
 *   - lab rows: the request mapping plus the editor names (investigation_name, note) and the
 *     recurring fields LabInvestigationTable reads.
 *   - written body: tabRx/services/writtenEntriesApi.js saveTabRxEntry with formAdapters.js
 *     (bag "consultationNotes", typed fields cleared to CONSULTANT_TYPED_DEFAULTS).
 *   - preview: ConsultantNotesPreview.jsx / v2 ConsultantNoteBodyV2.jsx, FilledByCards
 *     (createdByName / createdByRole / createdAt and the last entry of `updates`).
 */
import { at, mockId, pageFiles, MOCK_DOCTORS, MOCK_PATIENTS } from "./common";

const FORM_KEY = "consultantNotes";
const TEMPLATE_ID = `ipdmock-tpl-${FORM_KEY}`;
const TEMPLATE_TITLE = "Consultant Notes (Demo)";

const clone = (value) => JSON.parse(JSON.stringify(value));

/* ------------------------------------------------------------------ time helpers */

const clockParts = (clock) => {
  const match = String(clock).match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) throw new Error(`ipd mock: bad clock "${clock}"`);
  let hours = Number(match[1]) % 12;
  if (match[3].toUpperCase() === "PM") hours += 12;
  return { hours, minutes: match[2] };
};

/** "2:05 PM" -> "14:05:00", the API_TIME_FORMAT the typed editor saves. */
const apiTime = (clock) => {
  const { hours, minutes } = clockParts(clock);
  return `${String(hours).padStart(2, "0")}:${minutes}:00`;
};

/** Same boundaries as tabRx/components/periodTitleHelpers.js periodForHour. */
const periodOfClock = (clock) => {
  const h = clockParts(clock).hours;
  if (h >= 4 && h < 12) return "Morning";
  if (h >= 12 && h < 17) return "Afternoon";
  if (h >= 17 && h < 21) return "Evening";
  return "Night";
};

/** Calendar day (YYYY-MM-DD) of an ISO timestamp in IST. */
const istDay = (iso) => {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  return new Date(ms + 330 * 60 * 1000).toISOString().slice(0, 10);
};

/** Add minutes to an ISO timestamp. */
const plusMinutes = (iso, minutes) =>
  new Date(Date.parse(iso) + minutes * 60 * 1000).toISOString();

/* ------------------------------------------------------------------ rich text */

const para = (...lines) =>
  lines.map((text) => ({ type: "paragraph", children: [{ text }] }));

const bullets = (items) => [
  {
    type: "bulleted-list",
    children: items.map((text) => ({ type: "list-item", children: [{ text }] })),
  },
];

/* ------------------------------------------------------------------ examination */

// Ids and option values from IPD.DEFAULT_CONSULTANT_NOTES_FORM_STRUCTURE[3] (utils/locale.js).
const EXAM_OPTIONS = {
  pallor: { Present: 1, Absent: 2 },
  clubbing: { Present: 1, Absent: 2 },
  cynosis: { Present: 1, Absent: 2 },
  lymphadenopathy: { Present: 1, Absent: 2 },
  edema: { Present: 1, Absent: 2 },
  hydration: { Normal: 1, Dehydrated: 2 },
  cvs: { WNL: 1, Abnormal: 2 },
  breast_chest: { WNL: 1, Abnormal: 2 },
  abdomen: { WNL: 1, Abnormal: 2 },
  neurological_psychosocial: { WNL: 1, Abnormal: 2 },
  back: { WNL: 1, Abnormal: 2 },
  heent: { WNL: 1, Abnormal: 2 },
};

const TYPED_EXAM_BASE = {
  pallor: ["Absent", "Conjunctiva pink"],
  clubbing: ["Absent", "No clubbing"],
  cynosis: ["Absent", "No central or peripheral cyanosis"],
  lymphadenopathy: ["Absent", "No palpable inguinal nodes"],
  edema: ["Absent", "No pedal edema"],
  hydration: ["Normal", "Tongue moist, good skin turgor"],
  cvs: ["WNL", "S1 S2 heard, no murmur"],
  breast_chest: ["WNL", "Bilateral air entry equal, chest clear"],
  abdomen: ["WNL", "Soft, non-tender, no organomegaly"],
  neurological_psychosocial: ["Abnormal", "Loss of protective sensation both feet (10 g monofilament)"],
  back: ["WNL", "No sacral sore, spine non-tender"],
  heent: ["WNL", "No icterus, oral cavity normal"],
};

const buildExam = (overrides = {}) => {
  const spec = { ...TYPED_EXAM_BASE, ...overrides };
  return Object.fromEntries(
    Object.keys(EXAM_OPTIONS).map((id) => {
      const [title, note] = spec[id];
      return [id, { title, notes: para(note), value: EXAM_OPTIONS[id][title] }];
    })
  );
};

/* ------------------------------------------------------------------ medication rows */

const UNITS = {
  tablet: { tmu_id: 2, tmu_title: "Tablets" },
  capsule: { tmu_id: 3, tmu_title: "Capsule" },
  units: { tmu_id: 5, tmu_title: "units" },
  vial: { tmu_id: 9, tmu_title: "Vial" },
  syringe: { tmu_id: 11, tmu_title: "Prefilled Syringe" },
};

const TIMINGS = {
  none: { id: 0, name: "None" },
  beforeFood: { id: 1, name: "Before Food" },
  afterFood: { id: 2, name: "After Food" },
  emptyStomach: { id: 4, name: "Empty Stomach" },
  bedtime: { id: 5, name: "At Bedtime" },
};

// Indian brand (shown as the medicine) with the generic (shown under it).
const MEDICINES = {
  clindaIv: { tmm_id: 990101, name: "Dalacin C 600mg Injection", generic: "Clindamycin (600 mg/4 mL)", company: "Pfizer", unit: "vial" },
  levoIv: { tmm_id: 990102, name: "Glevo 750mg Infusion", generic: "Levofloxacin (750 mg/150 mL)", company: "Glenmark", unit: "vial" },
  pantoIv: { tmm_id: 990103, name: "Pantocid 40mg Injection", generic: "Pantoprazole (40 mg)", company: "Sun Pharma", unit: "vial" },
  paraIv: { tmm_id: 990104, name: "Perfalgan 1g Infusion", generic: "Paracetamol (1000 mg/100 mL)", company: "Bristol-Myers Squibb", unit: "vial" },
  thyronorm: { tmm_id: 990105, name: "Thyronorm 75mcg Tablet", generic: "Thyroxine Sodium (75 mcg)", company: "Abbott", unit: "tablet" },
  lantus: { tmm_id: 990106, name: "Lantus 100IU/mL Solostar", generic: "Insulin Glargine (100 IU/mL)", company: "Sanofi", unit: "units" },
  novorapid: { tmm_id: 990107, name: "NovoRapid 100IU/mL FlexPen", generic: "Insulin Aspart (100 IU/mL)", company: "Novo Nordisk", unit: "units" },
  clexane: { tmm_id: 990108, name: "Clexane 40mg Injection", generic: "Enoxaparin Sodium (40 mg/0.4 mL)", company: "Sanofi", unit: "syringe" },
  pregeb: { tmm_id: 990109, name: "Pregeb 75mg Capsule", generic: "Pregabalin (75 mg)", company: "Intas", unit: "capsule" },
  clindaOral: { tmm_id: 990110, name: "Dalacin C 300mg Capsule", generic: "Clindamycin (300 mg)", company: "Pfizer", unit: "capsule" },
  levoOral: { tmm_id: 990111, name: "Glevo 750mg Tablet", generic: "Levofloxacin (750 mg)", company: "Glenmark", unit: "tablet" },
};

/**
 * One prescription row as MedicationsBox keeps it (custom frequency: tmf_block 0 with the
 * morning / afternoon / evening / night counts; the preview prints "1 - 0 - 1").
 */
const med = (key, { dose = "1", freq, timing, days, remarks, uid }) => {
  const m = MEDICINES[key];
  const unit = UNITS[m.unit];
  const time = TIMINGS[timing];
  const [morning, afternoon, evening, night] = freq;
  const freqName = [morning, afternoon, evening !== "0" ? evening : null, night]
    .filter((v) => v !== null)
    .join(" - ");
  return {
    tmm_id: m.tmm_id,
    tcm_tmr_type: "M",
    tmm_medicine_name: m.name,
    tmm_generic: m.generic,
    tmm_company: m.company,
    tmm_type: 5,
    tmm_days: days,
    tmm_duration_type: "days",
    tmm_dosage: dose,
    tmm_unit: unit.tmu_id,
    tcm_tmm_freq_morning: morning,
    tcm_tmm_freq_afternoon: afternoon,
    tcm_tmm_freq_evening: evening,
    tcm_tmm_freq_night: night,
    tmm_time: time.id,
    tmm_freq_type: 0,
    tmf_block: 0,
    tmu_id: unit.tmu_id,
    tmm_remarks: remarks,
    medicineUnit: Object.values(UNITS).map((u) => ({ ...u })),
    pms_default: 0,
    tmm_unit_name: unit.tmu_title,
    tmm_freq_type_name: freqName,
    tmf_block_val: "",
    tmm_time_name: time.name,
    tmm_dosage_unit_name: `${dose} ${unit.tmu_title}`,
    tmm_days_duration_type: `${days} days`,
    unique_id: `ipdmock-med-${uid}`,
  };
};

/** utils/utils.js convertMedicationFormat, which the editor stores as currentMedication. */
const toCurrentMedication = (rows) =>
  rows.map((row) => {
    let schedule = [];
    if (row.tcm_tmm_freq_morning === "1") schedule.push("Morning");
    if (row.tcm_tmm_freq_afternoon === "1") schedule.push("Afternoon");
    if (row.tcm_tmm_freq_evening === "1") schedule.push("Evening");
    if (row.tcm_tmm_freq_night === "1") schedule.push("Night");
    if (row.tmm_time_name) schedule = [row.tmm_time_name];
    return {
      name: row.tmm_medicine_name || "",
      unitPerDose: row.tmm_generic || "",
      frequency: row.tmm_freq_type_name || "Once daily",
      schedule: schedule.join(", ") || "As needed",
      duration: row.tmm_duration_type || "as needed",
      notes: row.tmm_remarks || "",
    };
  });

/* ------------------------------------------------------------------ lab investigation rows */

const RECUR_UNITS = {
  hour: { id: "ipdmock-uom-hour", label: "Hour(s)" },
  day: { id: "ipdmock-uom-day", label: "Day(s)" },
};

/**
 * Saved row (useConsultantNotesRequestData) plus the editor names (investigation_name, note).
 * Every row is recurring so the Recurring column reads "Every ... Till ...".
 */
const lab = (name, code, notes, every, unitKey, till) => {
  const unit = RECUR_UNITS[unitKey];
  return {
    name,
    investigation_name: name,
    notes,
    note: notes,
    service_code: code,
    is_genx_investigation: false,
    isRecurringService: true,
    recurringIntervalValue: String(every),
    recurringIntervalUnit: unit.id,
    recurringIntervalUnitName: unit.label,
    recurringDuration: till,
    recurring: {
      enabled: true,
      intervalValue: String(every),
      intervalUnit: unit.id,
      intervalUnitName: unit.label,
      duration: till,
    },
  };
};

/* ------------------------------------------------------------------ typed patient */

const TYPED_HEIGHT = "156";

const vitals = ([pulse, bloodPressure, temperature, spo2, respiratoryRate, weight, generalRbs]) => ({
  pulse,
  bloodPressure,
  temperature,
  spo2,
  respiratoryRate,
  weight,
  height: TYPED_HEIGHT,
  generalRbs,
});

const fluid = (fluidInput, fluidOutput) => ({
  fluidInput,
  fluidOutput,
  balance: fluidInput - fluidOutput,
});

const TYPED_NOTES = [
  {
    day: "2026-11-30",
    clock: "9:00 PM",
    author: "kavya",
    updatedBy: "kavya",
    updatedClock: "9:40 PM",
    assessment:
      "Left diabetic foot ulcer with plantar abscess, Wagner grade 3. Uncontrolled T2DM (RBS 386 mg/dL), hypothyroidism, peripheral neuropathy. Penicillin allergy.",
    plan: [
      "Incision and drainage with debridement under spinal anaesthesia on 1 Dec",
      "IV clindamycin with levofloxacin",
      "Insulin infusion, then basal-bolus regimen",
      "Endocrinology referral for glycaemic control",
    ],
    vitals: ["106", "150/90", "101.0", "96", "22", "68", "386"],
    fluid: [1800, 1200],
    exam: {
      lymphadenopathy: ["Present", "Tender left inguinal nodes"],
      edema: ["Present", "Pitting edema of left foot and ankle"],
      hydration: ["Dehydrated", "Dry tongue, reduced skin turgor"],
    },
    meds: [
      ["clindaIv", { freq: ["1", "1", "0", "1"], timing: "none", days: 7, remarks: "Infuse over 30 minutes" }],
      ["levoIv", { freq: ["1", "0", "0", "0"], timing: "none", days: 7, remarks: "Infuse over 90 minutes" }],
      ["pantoIv", { freq: ["1", "0", "0", "0"], timing: "beforeFood", days: 5, remarks: "Slow IV push" }],
      ["paraIv", { freq: ["1", "1", "0", "1"], timing: "none", days: 3, remarks: "If temperature above 100 °F or pain" }],
      ["thyronorm", { freq: ["1", "0", "0", "0"], timing: "emptyStomach", days: 30, remarks: "Continue home dose" }],
    ],
    labs: [
      ["Complete Blood Count (CBC)", "PATH0101", "Morning sample", 1, "day", "5 Day(s)"],
      ["Capillary Blood Glucose (CBG)", "PATH0214", "Before meals and at bedtime", 6, "hour", "3 Day(s)"],
      ["Serum Creatinine and Electrolytes", "PATH0132", "Watch for AKI on IV antibiotics", 2, "day", "6 Day(s)"],
      ["C-Reactive Protein (CRP)", "PATH0157", "Track sepsis response", 3, "day", "9 Day(s)"],
    ],
    remarks:
      "Diagnosis, need for surgery and risk of minor amputation explained to patient and son. Strict glycaemic control is key to wound healing.",
  },
  {
    day: "2026-12-01",
    clock: "6:30 PM",
    author: "kavya",
    updatedBy: "sana",
    updatedClock: "7:10 PM",
    assessment:
      "Post incision and drainage with debridement, day 0. About 60 mL pus drained, necrotic plantar fascia excised. Haemodynamically stable.",
    plan: [
      "Continue IV antibiotics, await pus culture",
      "Basal-bolus insulin as per Dr. Farah Siddiqui",
      "Daily dressing with limb elevation",
      "DVT prophylaxis with enoxaparin",
    ],
    vitals: ["94", "132/80", "99.4", "98", "18", "68", "198"],
    fluid: [2600, 1900],
    exam: {
      lymphadenopathy: ["Present", "Tender left inguinal nodes"],
      edema: ["Present", "Pitting edema of left foot"],
    },
    meds: [
      ["clindaIv", { freq: ["1", "1", "0", "1"], timing: "none", days: 7, remarks: "Infuse over 30 minutes" }],
      ["levoIv", { freq: ["1", "0", "0", "0"], timing: "none", days: 7, remarks: "Infuse over 90 minutes" }],
      ["lantus", { dose: "18", freq: ["0", "0", "0", "1"], timing: "bedtime", days: 7, remarks: "Subcutaneous, rotate sites" }],
      ["novorapid", { dose: "8", freq: ["1", "1", "0", "1"], timing: "beforeFood", days: 7, remarks: "Subcutaneous, 15 minutes before meals" }],
      ["clexane", { freq: ["0", "0", "1", "0"], timing: "none", days: 5, remarks: "Subcutaneous, abdominal wall" }],
    ],
    labs: [
      ["Complete Blood Count (CBC)", "PATH0101", "Morning sample", 1, "day", "5 Day(s)"],
      ["Capillary Blood Glucose (CBG)", "PATH0214", "Before meals and at bedtime", 6, "hour", "3 Day(s)"],
      ["C-Reactive Protein (CRP)", "PATH0157", "Track sepsis response", 3, "day", "9 Day(s)"],
    ],
    remarks:
      "Son counselled about daily dressings and an expected stay of 8 to 10 days.",
  },
  {
    day: "2026-12-03",
    clock: "11:00 AM",
    author: "kavya",
    updatedBy: "rohan",
    updatedClock: "11:45 AM",
    assessment:
      "Pus culture: MSSA and Klebsiella pneumoniae, both sensitive to clindamycin and levofloxacin. Wound bed granulating, sepsis settling.",
    plan: [
      "Continue current antibiotics for 7 more days",
      "Negative pressure wound therapy, change every 72 hours",
      "Split skin graft on 5 Dec with plastic surgery",
    ],
    vitals: ["84", "128/78", "98.6", "98", "18", "67.5", "176"],
    fluid: [2400, 2000],
    exam: {
      lymphadenopathy: ["Present", "Inguinal nodes smaller, non-tender"],
      edema: ["Present", "Mild edema of left foot"],
    },
    meds: [
      ["clindaIv", { freq: ["1", "1", "0", "1"], timing: "none", days: 7, remarks: "Infuse over 30 minutes" }],
      ["levoIv", { freq: ["1", "0", "0", "0"], timing: "none", days: 7, remarks: "Infuse over 90 minutes" }],
      ["lantus", { dose: "20", freq: ["0", "0", "0", "1"], timing: "bedtime", days: 7, remarks: "Dose increased from 18 units" }],
      ["novorapid", { dose: "8", freq: ["1", "1", "0", "1"], timing: "beforeFood", days: 7, remarks: "Subcutaneous, 15 minutes before meals" }],
      ["pregeb", { freq: ["0", "0", "0", "1"], timing: "bedtime", days: 30, remarks: "For neuropathic pain" }],
    ],
    labs: [
      ["Complete Blood Count (CBC)", "PATH0101", "Alternate day sample", 2, "day", "6 Day(s)"],
      ["Capillary Blood Glucose (CBG)", "PATH0214", "Before meals and at bedtime", 6, "hour", "5 Day(s)"],
      ["Serum Albumin", "PATH0176", "Nutrition status before grafting", 3, "day", "6 Day(s)"],
    ],
    remarks:
      "Nutrition consult for high protein diabetic diet. Physiotherapy for non-weight bearing mobilisation.",
  },
  {
    day: "2026-12-05",
    clock: "8:00 PM",
    author: "ananya",
    updatedBy: "ananya",
    updatedClock: "8:30 PM",
    assessment:
      "Split thickness skin graft to left foot done today. Graft 0.012 inch from left thigh, meshed 1.5:1, well applied with bolster dressing.",
    plan: [
      "Strict limb elevation, no weight bearing",
      "First graft inspection on POD 4 (9 Dec)",
      "Donor site: paraffin gauze, keep dry",
    ],
    vitals: ["88", "124/78", "99.0", "98", "18", "67.5", "182"],
    fluid: [2200, 1700],
    exam: {},
    meds: [
      ["clindaIv", { freq: ["1", "1", "0", "1"], timing: "none", days: 2, remarks: "Infuse over 30 minutes" }],
      ["levoIv", { freq: ["1", "0", "0", "0"], timing: "none", days: 2, remarks: "Infuse over 90 minutes" }],
      ["paraIv", { freq: ["1", "1", "0", "1"], timing: "none", days: 2, remarks: "For donor site pain" }],
      ["lantus", { dose: "20", freq: ["0", "0", "0", "1"], timing: "bedtime", days: 7, remarks: "Subcutaneous, rotate sites" }],
      ["clexane", { freq: ["0", "0", "1", "0"], timing: "none", days: 3, remarks: "Subcutaneous, abdominal wall" }],
    ],
    labs: [
      ["Complete Blood Count (CBC)", "PATH0101", "Post-operative Hb check", 1, "day", "3 Day(s)"],
      ["Capillary Blood Glucose (CBG)", "PATH0214", "Before meals and at bedtime", 6, "hour", "3 Day(s)"],
    ],
    remarks:
      "Do not open the graft dressing before 9 Dec. Inform plastic surgery for any soakage or foul smell.",
  },
  {
    day: "2026-12-07",
    clock: "11:30 AM",
    author: "kavya",
    updatedBy: "kavya",
    updatedClock: "12:05 PM",
    assessment:
      "POD 2 after STSG, POD 6 after debridement. Afebrile, sugars controlled on basal-bolus insulin. Graft dressing dry.",
    plan: [
      "Switch to oral antibiotics from today",
      "Discharge on 9 Dec after first graft inspection",
      "Diabetic foot care and offloading footwear advice",
    ],
    vitals: ["78", "122/76", "98.2", "99", "16", "67.5", "142"],
    fluid: [2000, 1800],
    exam: {},
    meds: [
      ["clindaOral", { freq: ["1", "1", "0", "1"], timing: "afterFood", days: 7, remarks: "Take with a full glass of water" }],
      ["levoOral", { freq: ["1", "0", "0", "0"], timing: "afterFood", days: 7, remarks: "Avoid antacids within 2 hours" }],
      ["lantus", { dose: "20", freq: ["0", "0", "0", "1"], timing: "bedtime", days: 30, remarks: "Subcutaneous, rotate sites" }],
      ["novorapid", { dose: "6", freq: ["1", "1", "0", "1"], timing: "beforeFood", days: 30, remarks: "Dose reduced from 8 units" }],
      ["thyronorm", { freq: ["1", "0", "0", "0"], timing: "emptyStomach", days: 30, remarks: "Continue home dose" }],
      ["pregeb", { freq: ["0", "0", "0", "1"], timing: "bedtime", days: 30, remarks: "For neuropathic pain" }],
    ],
    labs: [
      ["Capillary Blood Glucose (CBG)", "PATH0214", "Before meals and at bedtime", 6, "hour", "2 Day(s)"],
      ["Fasting and Post Prandial Blood Sugar", "PATH0209", "Fasting sample at 7:00 AM", 1, "day", "2 Day(s)"],
    ],
    remarks:
      "Endocrinology follow-up with Dr. Farah Siddiqui 2 weeks after discharge. Review in surgery OPD on 16 Dec.",
  },
];

const buildTypedRow = (patient, note, index) => {
  const n = index + 1;
  const doctor = MOCK_DOCTORS[note.author];
  const updater = MOCK_DOCTORS[note.updatedBy];
  const when = at(note.day, note.clock);
  const period = periodOfClock(note.clock);
  const medication = note.meds.map(([key, opts], i) =>
    med(key, { ...opts, uid: `${patient.key}-cn${n}-${i + 1}` })
  );
  return {
    _id: mockId("cn", patient.key, n),
    patientId: patient.patientId,
    admissionId: patient.admissionId,
    createdByName: doctor.name,
    createdByRole: doctor.role,
    createdAt: when,
    updatedAt: at(note.day, note.updatedClock),
    updates: [
      {
        updatedBy: updater.id,
        updatedByName: updater.name,
        updatedAt: at(note.day, note.updatedClock),
      },
    ],
    consultationNotes: {
      clinicalAssessmentPlan: [...para(note.assessment), ...bullets(note.plan)],
      vitals: vitals(note.vitals),
      currentMedication: toCurrentMedication(medication),
      examination: buildExam(note.exam),
      fluidBalance: fluid(...note.fluid),
      medication,
      labInvestigation: note.labs.map((args) => lab(...args)),
      additionalRemarks: para(note.remarks),
      date: note.day,
      time: apiTime(note.clock),
      // The typed editor does not send a period; the timeline reads consultationNotes.period.
      period,
      timePeriod: period,
      customModules: [],
    },
  };
};

/* ------------------------------------------------------------------ stylus patient */

// Digitized values, one object per section, lists as arrays of objects.
const STYLUS_NOTES = [
  {
    day: "2026-12-01",
    clock: "12:30 PM",
    author: "arjun",
    pages: 2,
    values: {
      clinicalAssessment: {
        diagnosis: "Acute calculous cholecystitis with choledocholithiasis, Tokyo grade II",
        comorbidities: "T2DM 8 years, HTN 5 years, sulfonamide allergy",
        plan: "ERCP with CBD clearance, then lap chole in the same admission",
      },
      vitals: {
        bloodPressure: "140/86 mmHg",
        heartRate: "100 /min",
        temperature: "100.6 °F",
        spo2: "97%",
      },
      fluidBalance: { input: "2200 mL", output: "1650 mL", balance: "+550 mL" },
      medications: [
        { name: "Inj. Piperacillin-Tazobactam 4.5 g (Piptaz)", dose: "4.5 g IV", frequency: "8 hourly", duration: "5 days" },
        { name: "Inj. Pantoprazole 40 mg (Pantocid)", dose: "40 mg IV", frequency: "Once daily", duration: "5 days" },
        { name: "Inj. Ondansetron 4 mg (Emeset)", dose: "4 mg IV", frequency: "SOS", duration: "3 days" },
        { name: "Inj. Human Actrapid", dose: "As per sliding scale", frequency: "Before meals", duration: "While NPO" },
      ],
      investigations: [
        { name: "MRCP", note: "Today" },
        { name: "LFT, amylase, lipase", note: "Daily" },
        { name: "HbA1c, coagulation profile", note: "Once" },
      ],
      additionalRemarks: { remarks: "Cardiology fitness requested before ERCP." },
    },
  },
  {
    day: "2026-12-02",
    clock: "7:00 PM",
    author: "arjun",
    pages: 1,
    values: {
      clinicalAssessment: {
        diagnosis: "Post ERCP day 0, CBD cleared and stented",
        assessment: "No post-ERCP pancreatitis, amylase 86 U/L",
        plan: "Liquids tomorrow, lap chole on 4 Dec if LFT improves",
      },
      vitals: {
        bloodPressure: "128/80 mmHg",
        heartRate: "86 /min",
        temperature: "98.8 °F",
        spo2: "98%",
      },
      fluidBalance: { input: "2400 mL", output: "1900 mL", balance: "+500 mL" },
      medications: [
        { name: "Inj. Piperacillin-Tazobactam 4.5 g (Piptaz)", dose: "4.5 g IV", frequency: "8 hourly", duration: "3 days" },
        { name: "Inj. Pantoprazole 40 mg (Pantocid)", dose: "40 mg IV", frequency: "Once daily", duration: "3 days" },
        { name: "Inj. Drotaverine 40 mg (Drotin)", dose: "40 mg IV", frequency: "SOS", duration: "2 days" },
      ],
      investigations: [{ name: "LFT, serum amylase", note: "Tomorrow 6:00 AM" }],
      additionalRemarks: {
        remarks: "Cardiology clearance by Dr. Nikhil Varma noted. Continue Telmisartan.",
      },
    },
  },
  {
    day: "2026-12-04",
    clock: "6:00 PM",
    author: "arjun",
    pages: 1,
    values: {
      clinicalAssessment: {
        diagnosis: "POD 0 laparoscopic cholecystectomy",
        assessment: "Uneventful surgery, drain 40 mL serous, haemodynamically stable",
        plan: "Sips tonight, soft diet tomorrow, remove drain if under 30 mL",
      },
      vitals: {
        bloodPressure: "126/78 mmHg",
        heartRate: "88 /min",
        temperature: "99.0 °F",
        spo2: "98%",
      },
      fluidBalance: { input: "2000 mL", output: "1500 mL", balance: "+500 mL" },
      medications: [
        { name: "Inj. Cefuroxime 1.5 g (Supacef)", dose: "1.5 g IV", frequency: "12 hourly", duration: "2 days" },
        { name: "Inj. Paracetamol 1 g (Perfalgan)", dose: "1 g IV", frequency: "8 hourly", duration: "2 days" },
        { name: "Inj. Pantoprazole 40 mg (Pantocid)", dose: "40 mg IV", frequency: "Once daily", duration: "2 days" },
        { name: "Inj. Ondansetron 4 mg (Emeset)", dose: "4 mg IV", frequency: "SOS", duration: "1 day" },
      ],
      investigations: [
        { name: "CBC, LFT", note: "Tomorrow morning" },
        { name: "Capillary blood glucose", note: "6 hourly" },
      ],
      additionalRemarks: { remarks: "Gallbladder sent for histopathology." },
    },
  },
  {
    day: "2026-12-06",
    clock: "11:00 AM",
    author: "arjun",
    pages: 1,
    values: {
      clinicalAssessment: {
        diagnosis: "POD 2 lap chole, post ERCP stenting",
        assessment: "Afebrile, tolerating soft diet, port sites healthy",
        plan: "Discharge on 8 Dec, stent removal after 4 weeks",
      },
      vitals: {
        bloodPressure: "122/78 mmHg",
        heartRate: "78 /min",
        temperature: "98.4 °F",
        spo2: "99%",
      },
      fluidBalance: { input: "2200 mL", output: "2000 mL", balance: "+200 mL" },
      medications: [
        { name: "Tab. Cefuroxime 500 mg (Ceftum)", dose: "1 tablet", frequency: "Twice daily", duration: "5 days" },
        { name: "Tab. Pantoprazole 40 mg (Pan 40)", dose: "1 tablet", frequency: "Before breakfast", duration: "14 days" },
        { name: "Tab. Metformin 500 mg (Glycomet)", dose: "1 tablet", frequency: "Twice daily", duration: "30 days" },
        { name: "Tab. Telmisartan 40 mg (Telma)", dose: "1 tablet", frequency: "Once daily", duration: "30 days" },
        { name: "Tab. Paracetamol 650 mg (Dolo 650)", dose: "1 tablet", frequency: "SOS", duration: "5 days" },
      ],
      investigations: [{ name: "Fasting and post meal blood sugar", note: "Tomorrow" }],
      additionalRemarks: { remarks: "Low fat diabetic diet. Review in OPD on 15 Dec." },
    },
  },
];

/** Typed sections cleared on a Write Form save (formAdapters.js CONSULTANT_TYPED_DEFAULTS). */
const CONSULTANT_TYPED_DEFAULTS = {
  vitals: {},
  clinicalAssessmentPlan: [],
  fluidBalance: {},
  examination: {},
  medication: [],
  medications: [],
  currentMedication: [],
  labInvestigation: [],
  additionalRemarks: [],
};

const buildWrittenRow = (patient, note, index) => {
  const n = index + 1;
  const doctor = MOCK_DOCTORS[note.author];
  const when = at(note.day, note.clock);
  const slug = `${patient.key}-cn-${n}`;
  const files = pageFiles(slug, note.pages);
  return {
    _id: mockId("cn", patient.key, n),
    patientId: patient.patientId,
    admissionId: patient.admissionId,
    createdByName: doctor.name,
    createdByRole: doctor.role,
    createdAt: when,
    updatedAt: plusMinutes(when, 20),
    updates: [],
    // Same key order saveTabRxEntry writes.
    consultationNotes: {
      ...CONSULTANT_TYPED_DEFAULTS,
      date: when,
      time: when,
      timePeriod: periodOfClock(note.clock),
      smartIpdFiles: files,
      smartIpdUuid: `ipdmock-${slug}`,
      prescoTemplateId: TEMPLATE_ID,
      ocrData: clone(note.values),
      reviewedData: clone(note.values),
      filledBy: doctor.name,
      pageMetadata: {
        templateId: TEMPLATE_ID,
        templateTitle: TEMPLATE_TITLE,
        pages: files.map((_, i) => ({
          page_order: i + 1,
          page_type: "blank",
          template_page_index: null,
        })),
      },
    },
  };
};

/* ------------------------------------------------------------------ public API */

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** IST calendar day (YYYY-MM-DD) of a consultant note: typed date as is, written ISO in IST. */
export const consultantNoteDay = (row) => {
  const raw = row?.consultationNotes?.date || row?.createdAt || "";
  if (DATE_ONLY.test(String(raw))) return String(raw);
  return istDay(String(raw).replace(/^(\d{4}-\d{2}-\d{2}) (\d)/, "$1T$2"));
};

const rowTime = (row) => {
  const bag = row?.consultationNotes || {};
  if (DATE_ONLY.test(String(bag.date || "")) && bag.time) {
    return Date.parse(`${bag.date}T${bag.time}+05:30`) || 0;
  }
  return Date.parse(bag.date || row?.createdAt || "") || 0;
};

/**
 * Exact GET /consultant-notes (and /genx2/consultant-notes) response for a mock patient: a bare
 * array of rows, oldest first (the slice re-sorts newest first). Fresh deep copy each call.
 */
export const buildConsultantNotes = (patientKey) => {
  const patient = MOCK_PATIENTS[patientKey];
  if (!patient) return [];
  const rows =
    patientKey === "stylus"
      ? STYLUS_NOTES.map((note, i) => buildWrittenRow(patient, note, i))
      : TYPED_NOTES.map((note, i) => buildTypedRow(patient, note, i));
  return clone(rows.sort((a, b) => rowTime(a) - rowTime(b)));
};

/**
 * Server-side date filter for GET ?filterStartDate=YYYY-MM-DD&filterEndDate=YYYY-MM-DD (both
 * inclusive). The consultant timeline does NOT filter typed rows itself, so apply this.
 */
export const filterConsultantNotesByDate = (rows, { filterStartDate, filterEndDate } = {}) =>
  (Array.isArray(rows) ? rows : []).filter((row) => {
    const day = consultantNoteDay(row);
    if (!day) return !filterStartDate && !filterEndDate;
    if (filterStartDate && day < filterStartDate) return false;
    if (filterEndDate && day > filterEndDate) return false;
    return true;
  });

const parseBody = (body) => {
  if (typeof body === "string") {
    try {
      return JSON.parse(body);
    } catch (e) {
      return {};
    }
  }
  return body && typeof body === "object" ? clone(body) : {};
};

const nextNewId = (rows, patientKey) => {
  const prefix = `ipdmock-${patientKey}-cn-new-`;
  const used = new Set(rows.map((row) => String(row?._id)));
  let n = rows.filter((row) => String(row?._id).startsWith(prefix)).length + 1;
  while (used.has(`${prefix}${n}`)) n += 1;
  return `${prefix}${n}`;
};

/**
 * PUT /consultant-notes?patientId&admissionId[&_id] upsert. The body is the whole nested
 * `consultationNotes` bag (typed: useConsultantNotesRequestData, plus genx2OrderPayload on GenX
 * hospitals; written: saveTabRxEntry, already merged with the prior bag), so it REPLACES the bag.
 *   - _id matches a row: bag replaced, updatedAt bumped, one entry appended to `updates`
 *     (FilledByCards shows the last one as "Last Filled By").
 *   - no _id (or an unknown one): new row appended with updates [], id
 *     `ipdmock-<patientKey>-cn-new-<n>` (an unknown _id is kept as given).
 * `author` ({ id, name, role }) defaults to the patient's admitting consultant.
 * Returns { rows: new array (input untouched), saved: the saved row }.
 */
export const applyConsultantNoteSave = (
  rows,
  { _id, body, patientKey, author, now = new Date().toISOString() } = {}
) => {
  const list = Array.isArray(rows) ? clone(rows) : [];
  const patient = MOCK_PATIENTS[patientKey] || {};
  const who = author || patient.doctor || {};
  const bag = parseBody(body);
  const index = _id ? list.findIndex((row) => String(row?._id) === String(_id)) : -1;

  if (index !== -1) {
    const prior = list[index];
    const saved = {
      ...prior,
      consultationNotes: bag,
      updatedAt: now,
      updates: [
        ...(Array.isArray(prior.updates) ? prior.updates : []),
        { updatedBy: who.id, updatedByName: who.name, updatedAt: now },
      ],
    };
    list[index] = saved;
    return { rows: list, saved: clone(saved) };
  }

  const saved = {
    _id: _id || nextNewId(list, patientKey),
    patientId: patient.patientId,
    admissionId: patient.admissionId,
    createdByName: who.name,
    createdByRole: who.role,
    createdAt: now,
    updatedAt: now,
    updates: [],
    consultationNotes: bag,
  };
  list.push(saved);
  return { rows: list, saved: clone(saved) };
};

/**
 * What the PUT resolves to (after axiosService unwraps response.data). The typed editor reads
 * result.data.consultationNotes and result.data._id (new note id for the GenX2 CPOE order);
 * saveTabRxEntry reads result._id || result.data._id.
 */
export const consultantNoteSaveResponse = (saved) => ({
  status: 200,
  success: true,
  message: "Consultant notes saved successfully",
  data: clone(saved),
});
