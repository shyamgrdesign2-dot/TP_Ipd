/**
 * IPD local mock: Progress Notes fixtures (GET / PUT /progress-notes).
 * Dev-only design-testing data. Every name here is fictional.
 *
 * Shapes are derived from the consuming code (read, never edited):
 *   - api: src/api/services/ipd/ApiProgressNotes.js
 *   - slice: src/redux/ipd/progressNotesSlice.js (GET must resolve to a bare array, `result.length`)
 *   - typed body: src/hooks/useProgressNotesRequestData.js (date / time are ISO strings,
 *     rich text sections are Slate nodes, examination is { [id]: { title, notes, value } })
 *   - written body: src/pages/ipd/tabRx/services/writtenEntriesApi.js saveTabRxEntry and
 *     formAdapters.js (bag "progressNotes", typed fields cleared to PROGRESS_TYPED_DEFAULTS)
 *   - digitized values: { root, vitals, ... } as in tabRx/services/prescoToProgressNote.js and the
 *     Progress fallback review form (tabRx/ipdTabRxReviewHelpers.js valuesToForm)
 *   - timeline: progressNotesView/useProgressNotesViewController.js (typed card time and edit
 *     window come from row.createdAt; written card from progressNotes.date)
 *
 * The list is returned oldest first: Agent Alex shows progressNotes[length - 1] as the latest
 * note and the editor autofill keeps the last typed row it meets.
 */
import { at, mockId, pageFiles, MOCK_DOCTORS, MOCK_PATIENTS } from "./common";

const FORM_KEY = "progress";
const TEMPLATE_ID = `ipdmock-tpl-${FORM_KEY}`;
const TEMPLATE_TITLE = "Progress Notes (Demo)";

const clone = (value) => JSON.parse(JSON.stringify(value));

/* ------------------------------------------------------------------ time helpers */

const clockHour = (clock) => {
  const match = String(clock).match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) throw new Error(`ipd mock: bad clock "${clock}"`);
  let hours = Number(match[1]) % 12;
  if (match[3].toUpperCase() === "PM") hours += 12;
  return hours;
};

/** Same boundaries as tabRx/components/periodTitleHelpers.js periodForHour. */
const periodOfClock = (clock) => {
  const h = clockHour(clock);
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

// Ids and option values from IPD.DEFAULT_PROGRESS_NOTES_FORM_STRUCTURE (utils/locale.js).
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
  lymphadenopathy: ["Present", "Tender left inguinal nodes"],
  edema: ["Present", "Pitting edema of left foot and ankle"],
  hydration: ["Normal", "Tongue moist, good skin turgor"],
  cvs: ["WNL", "S1 S2 heard, no murmur"],
  breast_chest: ["WNL", "Bilateral air entry equal, chest clear"],
  abdomen: ["WNL", "Soft, non-tender, no organomegaly"],
  neurological_psychosocial: ["Abnormal", "Loss of protective sensation both feet (10 g monofilament)"],
  back: ["WNL", "No sacral sore, spine non-tender"],
  heent: ["WNL", "No icterus, oral cavity normal"],
};

/** { [id]: { title, notes, value } } exactly as useProgressNotesRequestData serialises it. */
const buildExam = (overrides = {}) => {
  const spec = { ...TYPED_EXAM_BASE, ...overrides };
  return Object.fromEntries(
    Object.keys(EXAM_OPTIONS).map((id) => {
      const [title, note] = spec[id];
      return [id, { title, notes: para(note), value: EXAM_OPTIONS[id][title] }];
    })
  );
};

/* ------------------------------------------------------------------ typed patient */

const TYPED_HEIGHT = "156";

// Vitals keys from VITALS_CONFIG (utils/locale.js). Values are bare numbers as typed;
// the previews add the units.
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

const TYPED_NOTES = [
  {
    day: "2026-11-30",
    clock: "8:15 PM",
    author: "kavya",
    chiefComplaint: [
      "Swelling and pain over left sole for 10 days",
      "Foul smelling discharge from left foot for 5 days",
      "Fever with chills for 3 days",
    ],
    findings: [
      "4 x 3 cm ulcer with slough over plantar aspect of left 1st MTP joint",
      "Fluctuant plantar swelling with foul pus, cellulitis up to mid-foot",
      "Left dorsalis pedis pulse feeble, posterior tibial pulse palpable",
      "X-ray left foot: soft tissue swelling, no gas, no bony erosion",
    ],
    vitals: ["108", "150/92", "101.2", "96", "22", "68", "386"],
    exam: { hydration: ["Dehydrated", "Dry tongue, reduced skin turgor"] },
    remarks:
      "Wagner grade 3 left diabetic foot with plantar abscess. Plan incision and drainage with debridement tomorrow under spinal anaesthesia. IV clindamycin and levofloxacin started in view of penicillin allergy. Insulin infusion started, endocrinology referral sent.",
  },
  {
    day: "2026-12-01",
    clock: "7:30 AM",
    author: "sana",
    chiefComplaint: ["Throbbing pain left foot, 6/10", "Fever spike of 100.6 °F at 2:00 AM"],
    findings: [
      "Cellulitis margin marked, not progressing",
      "CBG 210 to 290 mg/dL on insulin infusion",
      "Hb 10.8 g/dL, TLC 16,800 /cu mm, creatinine 1.1 mg/dL",
    ],
    vitals: ["100", "140/86", "99.8", "97", "20", "68", "244"],
    exam: { hydration: ["Dehydrated", "Mildly dry tongue"] },
    remarks:
      "NPO since midnight. Consent taken for incision and drainage with debridement. Pre-anaesthetic fitness given by Dr. Meera Iyer.",
  },
  {
    day: "2026-12-01",
    clock: "5:30 PM",
    author: "kavya",
    chiefComplaint: ["Pain at operated site, 4/10", "No fresh complaints"],
    findings: [
      "Incision and drainage with wound debridement of left foot done today",
      "About 60 mL pus drained, necrotic tissue excised, wound packed",
      "Pus sent for culture and sensitivity",
    ],
    vitals: ["96", "132/80", "99.4", "98", "18", "68", "198"],
    exam: {},
    remarks:
      "Limb elevation and daily dressing. Continue IV antibiotics. Basal-bolus insulin as advised by Dr. Farah Siddiqui.",
  },
  {
    day: "2026-12-02",
    clock: "10:00 AM",
    author: "kavya",
    chiefComplaint: ["Pain reduced, 3/10", "Afebrile since last evening"],
    findings: [
      "Dressing moderately soaked, wound bed with patchy slough",
      "Cellulitis regressing, edema reduced",
      "CBG 180 to 240 mg/dL",
    ],
    vitals: ["90", "134/82", "98.8", "98", "18", "68", "212"],
    exam: { edema: ["Present", "Edema of left foot reducing"] },
    remarks:
      "Daily povidone-iodine dressing. Glargine increased to 20 units at bedtime. High protein diabetic diet.",
  },
  {
    day: "2026-12-03",
    clock: "9:00 AM",
    author: "rohan",
    chiefComplaint: ["Mild pain at wound site", "Taking diet well"],
    findings: [
      "Pus culture: MSSA and Klebsiella pneumoniae, both sensitive to clindamycin and levofloxacin",
      "Healthy granulation at wound margins",
      "TLC 11,200 /cu mm",
    ],
    vitals: ["86", "130/80", "98.6", "98", "18", "67.5", "176"],
    exam: {
      lymphadenopathy: ["Present", "Inguinal nodes smaller, non-tender"],
      edema: ["Present", "Mild edema of left foot"],
    },
    remarks:
      "Continue culture-directed antibiotics. Negative pressure wound therapy applied. Plan split skin graft once wound bed is healthy.",
  },
  {
    day: "2026-12-03",
    clock: "9:30 PM",
    author: "sana",
    chiefComplaint: ["Sleeping comfortably", "No fever or fresh pain"],
    findings: [
      "NPWT working, canister 30 mL serosanguinous",
      "Bedtime CBG 168 mg/dL",
    ],
    vitals: ["82", "126/78", "98.4", "98", "16", "67.5", "168"],
    exam: {
      lymphadenopathy: ["Present", "Inguinal nodes smaller, non-tender"],
      edema: ["Present", "Mild edema of left foot"],
    },
    remarks: "Continue NPWT at 125 mmHg. Night dose of glargine given.",
  },
  {
    day: "2026-12-04",
    clock: "2:00 PM",
    author: "kavya",
    chiefComplaint: ["No pain at rest", "Asking about graft surgery"],
    findings: [
      "Wound 5 x 4 cm with healthy red granulation, no slough",
      "Edema resolved, cellulitis settled",
      "Hb 10.4 g/dL, HbA1c 9.8%",
    ],
    vitals: ["80", "128/76", "98.4", "99", "16", "67.5", "158"],
    exam: {
      lymphadenopathy: ["Absent", "No palpable inguinal nodes"],
      edema: ["Absent", "No pedal edema"],
    },
    remarks:
      "Split thickness skin graft planned tomorrow with Dr. Ananya Bose. NPO after midnight, consent taken, one unit blood reserved.",
  },
  {
    day: "2026-12-05",
    clock: "7:00 PM",
    author: "rohan",
    chiefComplaint: ["Pain at donor site on left thigh, 4/10"],
    findings: [
      "STSG done over left foot wound today, donor site left thigh",
      "Graft dressing intact, no soakage",
      "Donor site dressing dry",
    ],
    vitals: ["88", "124/78", "99.0", "98", "18", "67.5", "182"],
    exam: {
      lymphadenopathy: ["Absent", "No palpable inguinal nodes"],
      edema: ["Absent", "No pedal edema"],
    },
    remarks:
      "Strict limb elevation and immobilisation. Bed rest for 72 hours. Continue IV antibiotics.",
  },
  {
    day: "2026-12-07",
    clock: "9:15 AM",
    author: "kavya",
    chiefComplaint: ["Itching at donor site", "Comfortable, no fever"],
    findings: [
      "Graft dressing intact and dry, no foul smell",
      "Donor site healing with mild serous ooze",
      "Fasting CBG 132 mg/dL, post meal 176 mg/dL",
    ],
    vitals: ["78", "122/76", "98.2", "99", "16", "67.5", "142"],
    exam: {
      lymphadenopathy: ["Absent", "No palpable inguinal nodes"],
      edema: ["Absent", "No pedal edema"],
    },
    remarks:
      "First graft inspection on 9 Dec. Antibiotics switched to oral. Diabetic foot care and offloading footwear counselling done. Discharge planned on 9 Dec.",
  },
];

const buildTypedRow = (patient, note, index) => {
  const doctor = MOCK_DOCTORS[note.author];
  const when = at(note.day, note.clock);
  const period = periodOfClock(note.clock);
  return {
    _id: mockId("pn", patient.key, index + 1),
    patientId: patient.patientId,
    admissionId: patient.admissionId,
    createdByName: doctor.name,
    createdByRole: doctor.role,
    createdAt: when,
    updatedAt: when,
    progressNotes: {
      vitals: vitals(note.vitals),
      chiefComplaint: bullets(note.chiefComplaint),
      findings: bullets(note.findings),
      examination: buildExam(note.exam),
      additionalRemarks: para(note.remarks),
      date: when,
      time: when,
      // The typed editor does not send a period; the timeline reads period || timePeriod.
      period,
      timePeriod: period,
      customModules: [],
    },
  };
};

/* ------------------------------------------------------------------ stylus patient */

// Digitized values: { root, vitals, examination, plan }. `root` holds the top-level Progress
// fields (prescoToProgressNote.toTypedBody and the fallback review form read root.chiefComplaint,
// root.findings, root.additionalRemarks and vitals.bloodPressure / heartRate / temperature /
// respiratoryRate). Units sit inside the strings so labels read well on the Digital tab.
const STYLUS_NOTES = [
  {
    day: "2026-12-01",
    clock: "11:30 AM",
    author: "sana",
    pages: 2,
    values: {
      root: {
        chiefComplaint:
          "Right upper abdominal pain 3 days, fever with chills 2 days, vomiting, yellow urine 1 day",
        findings:
          "Tender right hypochondrium, Murphy sign positive, mild icterus. USG: GB calculi, wall 5 mm, CBD 11 mm",
        additionalRemarks:
          "Sulfonamide allergy noted. Known T2DM and HTN on Metformin and Telmisartan.",
      },
      vitals: {
        bloodPressure: "142/88 mmHg",
        heartRate: "104 /min",
        temperature: "100.8 °F",
        respiratoryRate: "20 /min",
        spo2: "97%",
      },
      examination: {
        pallor: "Absent",
        icterus: "Mild",
        abdomen: "Tender right hypochondrium with guarding, no mass",
      },
      plan: [
        { name: "NPO, IV Ringer lactate 100 mL/hr" },
        { name: "Inj. Piperacillin-Tazobactam 4.5 g IV 8 hourly" },
        { name: "LFT, amylase, lipase, MRCP" },
      ],
    },
  },
  {
    day: "2026-12-01",
    clock: "8:30 PM",
    author: "arjun",
    pages: 1,
    values: {
      root: {
        chiefComplaint: "Pain reduced to 5/10, one fever spike of 100.4 °F",
        findings:
          "MRCP: two CBD calculi up to 8 mm, CBD 11 mm, GB calculi with wall edema. Bilirubin 3.8 mg/dL",
        additionalRemarks:
          "ERCP followed by lap chole in the same admission explained to patient and wife.",
      },
      vitals: {
        bloodPressure: "136/84 mmHg",
        heartRate: "96 /min",
        temperature: "100.4 °F",
        respiratoryRate: "18 /min",
        spo2: "98%",
      },
      examination: { icterus: "Mild", abdomen: "Tender right hypochondrium, soft" },
      plan: [
        { name: "ERCP with CBD clearance tomorrow by Dr. Vivek Menon" },
        { name: "Cardiology fitness from Dr. Nikhil Varma" },
        { name: "Insulin sliding scale, RBS 238 mg/dL" },
      ],
    },
  },
  {
    day: "2026-12-02",
    clock: "7:45 AM",
    author: "sana",
    pages: 1,
    values: {
      root: {
        chiefComplaint: "No fresh complaints, NPO for ERCP",
        findings:
          "Afebrile overnight. INR 1.1, platelets 2.1 lakh. Cardiology: fit, moderate risk",
        additionalRemarks: "Consent for ERCP taken. Metformin withheld.",
      },
      vitals: {
        bloodPressure: "132/82 mmHg",
        heartRate: "88 /min",
        temperature: "99.2 °F",
        respiratoryRate: "18 /min",
        spo2: "98%",
      },
      examination: { icterus: "Mild", abdomen: "Mild tenderness right hypochondrium" },
      plan: [
        { name: "Shift to endoscopy suite at 10:00 AM" },
        { name: "Continue IV antibiotics and fluids" },
      ],
    },
  },
  {
    day: "2026-12-02",
    clock: "6:15 PM",
    author: "arjun",
    pages: 1,
    values: {
      root: {
        chiefComplaint: "Mild epigastric discomfort after ERCP",
        findings:
          "ERCP: sphincterotomy, 2 CBD stones extracted, 10 Fr plastic stent placed. Amylase 86 U/L",
        additionalRemarks: "No post-ERCP pancreatitis. Sips of water from tomorrow morning.",
      },
      vitals: {
        bloodPressure: "128/80 mmHg",
        heartRate: "86 /min",
        temperature: "98.8 °F",
        respiratoryRate: "16 /min",
        spo2: "98%",
      },
      examination: { icterus: "Mild", abdomen: "Soft, mild epigastric tenderness" },
      plan: [{ name: "NPO till morning" }, { name: "Repeat LFT tomorrow" }],
    },
  },
  {
    day: "2026-12-03",
    clock: "2:30 PM",
    author: "arjun",
    pages: 1,
    values: {
      root: {
        chiefComplaint: "Tolerating liquids, pain 2/10",
        findings: "Bilirubin down to 1.9 mg/dL, TLC 9,800 /cu mm. Afebrile for 24 hours",
        additionalRemarks: "PAC done by Dr. Meera Iyer, fit under GA. Lap chole tomorrow.",
      },
      vitals: {
        bloodPressure: "126/78 mmHg",
        heartRate: "82 /min",
        temperature: "98.6 °F",
        respiratoryRate: "16 /min",
        spo2: "99%",
      },
      examination: { icterus: "Resolving", abdomen: "Soft, non-tender" },
      plan: [
        { name: "NPO after midnight" },
        { name: "Consent for laparoscopic cholecystectomy" },
      ],
    },
  },
  {
    day: "2026-12-04",
    clock: "7:15 AM",
    author: "sana",
    pages: 1,
    values: {
      root: {
        chiefComplaint: "No complaints, NPO since midnight",
        findings: "Fasting CBG 128 mg/dL. Consent and surgical safety checklist complete",
        additionalRemarks: "Shifted to OT 1 at 8:30 AM under Dr. Arjun Mehta.",
      },
      vitals: {
        bloodPressure: "130/80 mmHg",
        heartRate: "80 /min",
        temperature: "98.4 °F",
        respiratoryRate: "16 /min",
        spo2: "99%",
      },
      examination: { icterus: "Absent", abdomen: "Soft, non-tender" },
      plan: [{ name: "Inj. Cefuroxime 1.5 g IV at induction" }],
    },
  },
  {
    day: "2026-12-04",
    clock: "9:30 PM",
    author: "rohan",
    pages: 1,
    values: {
      root: {
        chiefComplaint: "Port site pain 4/10, passed urine",
        findings: "POD 0 lap chole. Drain 40 mL serous. Abdomen soft",
        additionalRemarks: "Uneventful surgery. Sips allowed from 10:00 PM.",
      },
      vitals: {
        bloodPressure: "124/78 mmHg",
        heartRate: "90 /min",
        temperature: "99.0 °F",
        respiratoryRate: "18 /min",
        spo2: "98%",
      },
      examination: { abdomen: "Soft, port sites dry" },
      plan: [
        { name: "Inj. Paracetamol 1 g IV 8 hourly" },
        { name: "Ambulate tomorrow morning" },
      ],
    },
  },
  {
    day: "2026-12-05",
    clock: "10:00 AM",
    author: "arjun",
    pages: 1,
    values: {
      root: {
        chiefComplaint: "Pain 2/10, passed flatus",
        findings: "POD 1. Drain 15 mL, removed. Bilirubin 1.2 mg/dL",
        additionalRemarks: "Soft diet started. Ambulating well.",
      },
      vitals: {
        bloodPressure: "122/76 mmHg",
        heartRate: "78 /min",
        temperature: "98.4 °F",
        respiratoryRate: "16 /min",
        spo2: "99%",
      },
      examination: { icterus: "Absent", abdomen: "Soft, port sites healthy" },
      plan: [
        { name: "Switch IV antibiotic to oral" },
        { name: "Restart Metformin with meals" },
      ],
    },
  },
  {
    day: "2026-12-07",
    clock: "8:45 AM",
    author: "arjun",
    pages: 1,
    values: {
      root: {
        chiefComplaint: "No complaints, eating well",
        findings: "POD 3. Port sites healthy. Sugars 130 to 170 mg/dL on oral drugs",
        additionalRemarks:
          "Fit for discharge on 8 Dec. CBD stent removal after 4 weeks with Dr. Vivek Menon.",
      },
      vitals: {
        bloodPressure: "120/78 mmHg",
        heartRate: "76 /min",
        temperature: "98.2 °F",
        respiratoryRate: "16 /min",
        spo2: "99%",
      },
      examination: { abdomen: "Soft, port sites healing" },
      plan: [
        { name: "Prepare discharge summary" },
        { name: "Gallbladder histopathology awaited" },
      ],
    },
  },
  // 07 Dec has five entries (morning to night) so the Progress Notes day row shows its
  // horizontal scroll. They reuse earlier page images (pagesFrom) and need no new assets.
  ...[
    ["12:40 PM", "sana", "pn-8", "Lunch tolerated, walking in corridor", "RBS 162 mg/dL pre lunch", "98.4 °F", "78 /min", "118/76 mmHg"],
    ["4:10 PM", "arjun", "pn-7", "Mild port site discomfort, settled with paracetamol", "Dressing dry, no discharge", "98.6 °F", "80 /min", "122/80 mmHg"],
    ["7:30 PM", "sana", "pn-6", "Comfortable, family counselled on discharge", "Drain site clean", "98.2 °F", "74 /min", "120/78 mmHg"],
    ["10:45 PM", "arjun", "pn-5", "Sleeping well, no fresh complaints", "RBS 148 mg/dL bedtime", "98.0 °F", "72 /min", "116/74 mmHg"],
  ].map(([clock, author, pagesFrom, chiefComplaint, findings, temperature, heartRate, bloodPressure]) => ({
    day: "2026-12-07",
    clock,
    author,
    pages: 1,
    pagesFrom,
    // The 4:10 PM entry stays handwriting only, so the demo shows the "Digitize" call to action.
    digitized: clock !== "4:10 PM",
    values: {
      root: { chiefComplaint, findings, additionalRemarks: "Continue oral medicines, discharge planned 8 Dec." },
      vitals: { bloodPressure, heartRate, temperature, respiratoryRate: "16 /min", spo2: "99%" },
      examination: { abdomen: "Soft, port sites healing" },
      plan: [{ name: "Continue current plan" }],
    },
  })),
];

/** Typed sections cleared on a Write Form save (formAdapters.js PROGRESS_TYPED_DEFAULTS). */
const PROGRESS_TYPED_DEFAULTS = {
  vitals: {},
  chiefComplaint: [],
  findings: [],
  examination: {},
  additionalRemarks: [],
};

const buildWrittenRow = (patient, note, index) => {
  const n = index + 1;
  const doctor = MOCK_DOCTORS[note.author];
  const when = at(note.day, note.clock);
  const slug = `${patient.key}-pn-${n}`;
  const files = pageFiles(note.pagesFrom ? `${patient.key}-${note.pagesFrom}` : slug, note.pages);
  return {
    _id: mockId("pn", patient.key, n),
    patientId: patient.patientId,
    admissionId: patient.admissionId,
    createdByName: doctor.name,
    createdByRole: doctor.role,
    createdAt: when,
    updatedAt: when,
    // Same key order saveTabRxEntry writes.
    progressNotes: {
      ...PROGRESS_TYPED_DEFAULTS,
      date: when,
      time: when,
      timePeriod: periodOfClock(note.clock),
      smartIpdFiles: files,
      smartIpdUuid: `ipdmock-${slug}`,
      prescoTemplateId: TEMPLATE_ID,
      // `digitized: false` leaves the entry as handwriting only (demo of the Digitize CTA).
      ocrData: note.digitized === false ? null : clone(note.values),
      reviewedData: note.digitized === false ? null : clone(note.values),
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

const rowTime = (row) => Date.parse(row?.progressNotes?.date || row?.createdAt || "") || 0;

/**
 * Exact GET /progress-notes?patientId&admissionId response for a mock patient: a bare array of
 * rows, oldest first. A fresh deep copy on every call.
 */
export const buildProgressNotes = (patientKey) => {
  const patient = MOCK_PATIENTS[patientKey];
  if (!patient) return [];
  const rows =
    patientKey === "stylus"
      ? STYLUS_NOTES.map((note, i) => buildWrittenRow(patient, note, i))
      : TYPED_NOTES.map((note, i) => buildTypedRow(patient, note, i));
  return clone(rows.sort((a, b) => rowTime(a) - rowTime(b)));
};

/** IST calendar day (YYYY-MM-DD) of a progress note: progressNotes.date, else createdAt. */
export const progressNoteDay = (row) =>
  istDay(row?.progressNotes?.date || row?.progressNotes?.time || row?.createdAt || "");

/**
 * Server-side style date filter for GET ?filterStartDate=YYYY-MM-DD&filterEndDate=YYYY-MM-DD
 * (both inclusive, either may be missing).
 */
export const filterProgressNotesByDate = (rows, { filterStartDate, filterEndDate } = {}) =>
  (Array.isArray(rows) ? rows : []).filter((row) => {
    const day = progressNoteDay(row);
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
  // JSON round trip: Dates become ISO strings, undefined keys drop, like the wire.
  return body && typeof body === "object" ? clone(body) : {};
};

const nextNewId = (rows, patientKey) => {
  const prefix = `ipdmock-${patientKey}-pn-new-`;
  const used = new Set(rows.map((row) => String(row?._id)));
  let n = rows.filter((row) => String(row?._id).startsWith(prefix)).length + 1;
  while (used.has(`${prefix}${n}`)) n += 1;
  return `${prefix}${n}`;
};

/**
 * PUT /progress-notes?patientId&admissionId[&_id] upsert. The body is the whole nested
 * `progressNotes` bag (typed: useProgressNotesRequestData; written: saveTabRxEntry, which already
 * merges the prior bag), so it REPLACES the stored bag.
 *   - _id matches a row: bag replaced, updatedAt bumped.
 *   - no _id (or an unknown one): new row appended, id `ipdmock-<patientKey>-pn-new-<n>`
 *     (an unknown _id is kept as given).
 * `author` ({ name, role }) defaults to the patient's admitting consultant.
 * Returns { rows: new array (input untouched), saved: the saved row }.
 */
export const applyProgressNoteSave = (
  rows,
  { _id, body, patientKey, author, now = new Date().toISOString() } = {}
) => {
  const list = Array.isArray(rows) ? clone(rows) : [];
  const patient = MOCK_PATIENTS[patientKey] || {};
  const bag = parseBody(body);
  const index = _id ? list.findIndex((row) => String(row?._id) === String(_id)) : -1;

  if (index !== -1) {
    const saved = { ...list[index], progressNotes: bag, updatedAt: now };
    list[index] = saved;
    return { rows: list, saved: clone(saved) };
  }

  const who = author || patient.doctor || {};
  const saved = {
    _id: _id || nextNewId(list, patientKey),
    patientId: patient.patientId,
    admissionId: patient.admissionId,
    createdByName: who.name,
    createdByRole: who.role,
    createdAt: now,
    updatedAt: now,
    progressNotes: bag,
  };
  list.push(saved);
  return { rows: list, saved: clone(saved) };
};

/**
 * What the PUT resolves to (after axiosService unwraps response.data). saveTabRxEntry reads
 * result._id || result.data._id; the typed editor only checks the thunk was fulfilled and refetches.
 */
export const progressNoteSaveResponse = (saved) => ({
  status: 200,
  success: true,
  message: "Progress notes saved successfully",
  data: clone(saved),
});
