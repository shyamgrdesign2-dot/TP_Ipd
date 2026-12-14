/**
 * Shared identity, dates and helpers for the IPD local mock patients.
 * Dev-only design-testing data. Every name here is fictional.
 *
 * Every id carries the token "ipdmock" (or the DEMO-IPD UHID), which is how the
 * interceptor recognises a mock request. Never reuse these ids for real data.
 */

/** IST offset used for every fixture timestamp. */
const IST = "+05:30";

/**
 * ISO timestamp for a calendar day and a 12-hour clock, in IST.
 *   at("2026-12-01", "9:40 AM") -> "2026-12-01T04:10:00.000Z"
 */
export const at = (day, clock = "9:00 AM") => {
  const match = String(clock)
    .trim()
    .match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) throw new Error(`ipd mock: bad clock "${clock}"`);
  let hours = Number(match[1]) % 12;
  if (match[3].toUpperCase() === "PM") hours += 12;
  const hh = String(hours).padStart(2, "0");
  return new Date(`${day}T${hh}:${match[2]}:00${IST}`).toISOString();
};

/** Small deterministic id helper: mockId("pn", "stylus", 3) -> "ipdmock-stylus-pn-3". */
export const mockId = (kind, patientKey, n = 1) =>
  `ipdmock-${patientKey}-${kind}-${n}`;

/**
 * Handwritten page file names. They follow the Presco Write Form pattern
 * (smartipd_<uuid>_page_<n>.jpeg) so extractSmartIpdUuid() still works.
 * The interceptor answers GET /presco/file-url for them with
 * /ipd-mock/pages/<same name>.png (generated into public/ipd-mock/pages).
 */
export const pageFiles = (slug, count = 1) =>
  Array.from(
    { length: count },
    (_, i) => `smartipd_ipdmock-${slug}_page_${i + 1}.jpeg`
  );

export const MOCK_DOCTORS = Object.freeze({
  // Stylus patient, admitting consultant (General and Laparoscopic Surgery)
  arjun: { id: "ipdmock-doc-arjun", name: "Dr. Arjun Mehta", role: "Consultant", department: "General Surgery", qualification: "MS, FMAS", registrationNo: "MMC-2009-11872" },
  // Typed patient, admitting consultant (General Surgery)
  kavya: { id: "ipdmock-doc-kavya", name: "Dr. Kavya Raghavan", role: "Consultant", department: "General Surgery", qualification: "MS, DNB", registrationNo: "KMC-2011-40921" },
  // Cross referral consultants
  nikhil: { id: "ipdmock-doc-nikhil", name: "Dr. Nikhil Varma", role: "Consultant", department: "Cardiology", qualification: "MD, DM (Cardiology)", registrationNo: "MMC-2007-09315" },
  farah: { id: "ipdmock-doc-farah", name: "Dr. Farah Siddiqui", role: "Consultant", department: "Endocrinology", qualification: "MD, DM (Endocrinology)", registrationNo: "KMC-2012-51207" },
  // Anaesthesia, assistants, scrub, residents
  meera: { id: "ipdmock-doc-meera", name: "Dr. Meera Iyer", role: "Anaesthetist", department: "Anaesthesiology", qualification: "MD (Anaesthesia)" },
  rohan: { id: "ipdmock-doc-rohan", name: "Dr. Rohan Kulkarni", role: "Assistant Surgeon", department: "General Surgery", qualification: "MS" },
  sana: { id: "ipdmock-doc-sana", name: "Dr. Sana Qureshi", role: "Resident", department: "General Surgery", qualification: "MBBS" },
  vivek: { id: "ipdmock-doc-vivek", name: "Dr. Vivek Menon", role: "Gastroenterologist", department: "Gastroenterology", qualification: "MD, DM (Gastroenterology)" },
  ananya: { id: "ipdmock-doc-ananya", name: "Dr. Ananya Bose", role: "Plastic Surgeon", department: "Plastic Surgery", qualification: "MS, MCh (Plastic Surgery)" },
  priyaNurse: { id: "ipdmock-staff-priya", name: "Sr. Priya Thomas", role: "Scrub Nurse", department: "Operation Theatre" },
  joseph: { id: "ipdmock-staff-joseph", name: "Br. Joseph D'Souza", role: "Circulating Nurse", department: "Operation Theatre" },
});

/**
 * The two demo patients. Clinical story, so every fixture stays consistent:
 *
 * STYLUS (Demo Stylus Patient, 58 M): acute calculous cholecystitis with
 * choledocholithiasis on a background of type 2 diabetes and hypertension.
 * Admitted 1 Dec 2026 9:40 AM. OT 1: ERCP with CBD stone extraction and
 * stenting (2 Dec). OT 2: laparoscopic cholecystectomy (4 Dec). Cross referral
 * to Cardiology for pre-operative fitness (2 Dec, answered). Discharge summary
 * drafted 7 Dec, planned discharge 8 Dec. Every record is handwritten AND digitized.
 *
 * TYPED (Demo Typed Patient, 64 F): left diabetic foot ulcer with plantar
 * abscess (Wagner grade 3) and uncontrolled type 2 diabetes. Admitted 30 Nov
 * 2026 6:15 PM. OT 1: incision and drainage with wound debridement (1 Dec).
 * OT 2: split-thickness skin grafting of the left foot (5 Dec). Cross referral
 * to Endocrinology for glycaemic control (1 Dec, answered). Discharge summary
 * prepared 7 Dec. Every record is entered through the typed forms.
 */
export const MOCK_PATIENTS = Object.freeze({
  stylus: Object.freeze({
    key: "stylus",
    name: "Demo Stylus Patient",
    gender: "Male",
    age: 58,
    dob: "1968-04-12",
    bloodGroup: "B+",
    contact: "9000000001",
    email: "demo.stylus@example.com",
    address: "14, Lakeview Residency, Baner Road, Pune, Maharashtra 411045",
    patientId: "ipdmock-stylus-patient",
    admissionId: "ipdmock-stylus-admission",
    admissionDocId: "ipdmock-stylus-admission-doc",
    uhid: "DEMO-IPD-0001",
    admissionNo: "IP-DEMO-0001",
    ward: { id: "ipdmock-ward-surgical", title: "Surgical Ward" },
    room: { id: "ipdmock-bed-sw12", title: "SW-12" },
    doctor: MOCK_DOCTORS.arjun,
    department: { id: "ipdmock-dept-gs", name: "General Surgery" },
    admittedDay: "2026-12-01",
    admittedClock: "9:40 AM",
    admittedOn: at("2026-12-01", "9:40 AM"),
    plannedDischargeDay: "2026-12-08",
    attendant: { name: "Rekha Demo", relation: "Wife", contact: "9000000011" },
    insurance: { payer: "Demo Health Insurance Co.", policyNo: "DHI-POL-778812", tpa: "Demo TPA Services" },
    allergies: ["Sulfonamides (skin rash)"],
    primaryDiagnosis: "Acute calculous cholecystitis with choledocholithiasis",
    primaryIcd: { code: "K80.42", name: "Calculus of bile duct with acute cholecystitis without obstruction" },
    comorbidities: ["Type 2 diabetes mellitus (8 years)", "Essential hypertension (5 years)"],
  }),
  typed: Object.freeze({
    key: "typed",
    name: "Demo Typed Patient",
    gender: "Female",
    age: 64,
    dob: "1962-09-03",
    bloodGroup: "O+",
    contact: "9000000002",
    email: "demo.typed@example.com",
    address: "7, Green Park Layout, Indiranagar, Bengaluru, Karnataka 560038",
    patientId: "ipdmock-typed-patient",
    admissionId: "ipdmock-typed-admission",
    admissionDocId: "ipdmock-typed-admission-doc",
    uhid: "DEMO-IPD-0002",
    admissionNo: "IP-DEMO-0002",
    ward: { id: "ipdmock-ward-female-surgical", title: "Female Surgical Ward" },
    room: { id: "ipdmock-bed-fsw07", title: "FSW-07" },
    doctor: MOCK_DOCTORS.kavya,
    department: { id: "ipdmock-dept-gs", name: "General Surgery" },
    admittedDay: "2026-11-30",
    admittedClock: "6:15 PM",
    admittedOn: at("2026-11-30", "6:15 PM"),
    plannedDischargeDay: "2026-12-09",
    attendant: { name: "Suresh Demo", relation: "Son", contact: "9000000012" },
    insurance: { payer: "Demo Health Insurance Co.", policyNo: "DHI-POL-901455", tpa: "Demo TPA Services" },
    allergies: ["Penicillin (urticaria)"],
    primaryDiagnosis: "Left diabetic foot ulcer with plantar abscess (Wagner grade 3)",
    primaryIcd: { code: "E11.621", name: "Type 2 diabetes mellitus with foot ulcer" },
    comorbidities: ["Type 2 diabetes mellitus (15 years), uncontrolled", "Hypothyroidism (6 years)", "Diabetic peripheral neuropathy"],
  }),
});

export const MOCK_PATIENT_KEYS = Object.freeze(Object.keys(MOCK_PATIENTS));

/** Find a mock patient by any of its ids (patientId, admissionId, doc id, UHID). */
export const findMockPatient = (value) => {
  if (value == null || value === "") return null;
  const text = String(value);
  return (
    Object.values(MOCK_PATIENTS).find((p) =>
      [p.patientId, p.admissionId, p.admissionDocId, p.uhid, p.admissionNo].includes(text)
    ) || null
  );
};
