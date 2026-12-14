/**
 * OT Notes fixtures for the IPD local mock mode. Dev-only design-testing data,
 * every name is fictional (MOCK_DOCTORS).
 *
 * GET /ot-notes?patientId&admissionId[&filterStartDate&filterEndDate&_id]
 *   axiosService unwraps response.data, and getOtNotesData() rejects anything
 *   that is not an array, so the response body is the bare row array.
 * PUT /ot-notes?patientId&admissionId[&_id]   (typed save and Write Form save)
 * POST /ot-notes?patientId&admissionId        (not used by any screen today)
 *   body = the nested `otNotes` bag; the row keeps its id and audit fields.
 *
 * Row shape (read by otNotesSlice, useOtNotesTimelineController, v2 otNoteModel,
 * FilledByCards, unwrapRowToTabRx, discharge summary helpers):
 *   { _id, patientId, admissionId, doctorId, createdBy, createdByName,
 *     createdByRole, createdAt, updatedAt, updates: [{ updatedBy,
 *     updatedByName, updatedAt }], otNotes: {...bag} }
 *
 * STYLUS rows are Write Form entries (bag carries smartIpdFiles), saved the way
 * saveTabRxEntry persists them: typed sections cleared to OT_TYPED_DEFAULTS,
 * surgeryDetails keeps surgeryDate / surgeryStartTime / surgeryEndTime /
 * procedureName and surgeryTeam keeps primarySurgeon; digitized values live
 * only in ocrData / reviewedData.
 * TYPED rows carry every typed section, as useOtNotesRequestData builds them.
 */
import { MOCK_DOCTORS, MOCK_PATIENTS, at, mockId, pageFiles } from "./common";

/* ------------------------------------------------------------------ helpers */

const clone = (value) => JSON.parse(JSON.stringify(value));

/** Slate rich text, one paragraph per line (the RichTextEditor value shape). */
const rich = (...lines) =>
  lines.map((text) => ({ type: "paragraph", children: [{ text }] }));

/** Surgery team member as the doctor filter returns it ({ id, name, role }). */
const doctor = (doc) => ({ id: doc.id, name: doc.name, role: "Doctor" });
const nurse = (staff) => ({ id: staff.id, name: staff.name, role: "Nurse" });

const author = (doc) => ({
  doctorId: doc.id,
  createdBy: doc.id,
  createdByName: doc.name,
  createdByRole: doc.role,
});

const update = (doc, iso) => ({
  updatedBy: doc.id,
  updatedByName: doc.name,
  updatedAt: iso,
});

/** Write Form page metadata (buildPageMetadata shape, blank pages). */
const blankPages = (title, count) => ({
  templateId: "ipdmock-tpl-otNotes",
  templateTitle: title,
  pages: Array.from({ length: count }, (_, i) => ({
    page_order: i + 1,
    page_type: "blank",
    template_page_index: null,
  })),
});

/** OT_TYPED_DEFAULTS of formAdapters.js (cleared on every Write Form save). */
const OT_TYPED_DEFAULTS = () => ({
  surgeryDetails: {},
  surgeryTeam: {},
  operativeNotes: {},
  intraOperativeNotes: {},
  postOperativeNotes: {},
});

/* -------------------------------------------- GenX lookups (Zydus / MAHE) */

/**
 * GET /genx2/masters/lookup/SURGERY_CLASSIFICATION and /SURGERY_GRADE
 * (ApiIpdService.getGenxLookupByType). Only called when
 * isGenxIntegratedIpdHospital() is true. Response: { lookUpEntityList: [...] }.
 */
export const OT_GENX_LOOKUPS = Object.freeze({
  SURGERY_CLASSIFICATION: [
    { lookUpId: "ipdmock-lk-sc-1", lookupName: "Elective", lookupCode: "ELECTIVE", isActive: true, displayOrder: 1 },
    { lookUpId: "ipdmock-lk-sc-2", lookupName: "Emergency", lookupCode: "EMERGENCY", isActive: true, displayOrder: 2 },
    { lookUpId: "ipdmock-lk-sc-3", lookupName: "Day Care", lookupCode: "DAY_CARE", isActive: true, displayOrder: 3 },
  ],
  SURGERY_GRADE: [
    { lookUpId: "ipdmock-lk-sg-1", lookupName: "Minor", lookupCode: "MINOR", isActive: true, displayOrder: 1 },
    { lookUpId: "ipdmock-lk-sg-2", lookupName: "Intermediate", lookupCode: "INTERMEDIATE", isActive: true, displayOrder: 2 },
    { lookUpId: "ipdmock-lk-sg-3", lookupName: "Major", lookupCode: "MAJOR", isActive: true, displayOrder: 3 },
  ],
});

export const genxLookupResponse = (lookupType) => ({
  lookUpEntityList: clone(OT_GENX_LOOKUPS[lookupType] || []),
});

/** POST /genx2/ot-requests (createGenxOtRequest). The result is not read. */
export const genxOtRequestResponse = (body = {}) => ({
  message: "OT request created successfully.",
  data: { otRequestId: `ipdmock-otreq-${body.otNotesId || "new"}`, status: "REQUESTED" },
});

const lookup = (type, code) => {
  const entry = OT_GENX_LOOKUPS[type].find((item) => item.lookupCode === code);
  return { lookUpId: entry.lookUpId, lookupName: entry.lookupName, lookupCode: entry.lookupCode };
};

/**
 * GET {lab_params_api_url}/api/v1/surgeries/list?search=<q> (ApiSurgical.searchExamination,
 * non GenX). searchSurgeryProcedures keeps the bare array; options use item.name.
 */
export const OT_PROCEDURE_OPTIONS = Object.freeze([
  { id: "ipdmock-surg-1", name: "ERCP with CBD stone extraction and stenting" },
  { id: "ipdmock-surg-2", name: "Laparoscopic cholecystectomy" },
  { id: "ipdmock-surg-3", name: "Incision and drainage of left plantar abscess" },
  { id: "ipdmock-surg-4", name: "Wound debridement, left foot" },
  { id: "ipdmock-surg-5", name: "Split thickness skin grafting, left foot" },
  { id: "ipdmock-surg-6", name: "Skin graft harvest, left thigh" },
]);

export const searchOtProcedures = (query = "") => {
  const q = String(query || "").trim().toLowerCase();
  return clone(OT_PROCEDURE_OPTIONS.filter((item) => !q || item.name.toLowerCase().includes(q)));
};

/* ---------------------------------------------------------- stylus (Write) */

const D = MOCK_DOCTORS;

/** One digitized Write Form OT row, exactly as saveTabRxEntry stores it. */
const writtenOtRow = ({ patientKey, n, slug, pages, title, startDay, startClock, endClock, procedureName, primarySurgeon, createdAt, updatedAt, reviewedData }) => {
  const patient = MOCK_PATIENTS[patientKey];
  const when = at(startDay, startClock);
  const [, hh, ampm] = startClock.match(/^(\d{1,2}):\d{2}\s*(AM|PM)$/i);
  const hour = (Number(hh) % 12) + (ampm.toUpperCase() === "PM" ? 12 : 0);
  // periodForHour of the Write Form editor.
  const timePeriod = hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : hour < 21 ? "Evening" : "Night";
  const [y, m, d] = startDay.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return {
    _id: mockId("ot", patientKey, n),
    patientId: patient.patientId,
    admissionId: patient.admissionId,
    ...author(patient.doctor),
    createdAt,
    updatedAt,
    updates: [update(patient.doctor, updatedAt)],
    otNotes: {
      ...OT_TYPED_DEFAULTS(),
      date: when,
      time: when,
      timePeriod,
      smartIpdFiles: pageFiles(slug, pages),
      smartIpdUuid: `ipdmock-${slug}`,
      prescoTemplateId: "ipdmock-tpl-otNotes",
      pageMetadata: blankPages(title, pages),
      contentVersion: 1,
      ocrData: clone(reviewedData),
      reviewedData: clone(reviewedData),
      filledBy: patient.doctor.name,
      surgeryDetails: {
        surgeryDate: `${d} ${months[m - 1]} ${y}`,
        surgeryStartTime: startClock,
        surgeryEndTime: endClock,
        procedureName,
      },
      surgeryTeam: {
        primarySurgeon,
      },
    },
  };
};

const stylusRows = () => [
  writtenOtRow({
    patientKey: "stylus",
    n: 1,
    slug: "stylus-ot-1",
    pages: 1,
    title: "OT Notes (Demo)",
    startDay: "2026-12-02",
    startClock: "11:00 AM",
    endClock: "11:50 AM",
    procedureName: ["ERCP with CBD stone extraction and stenting"],
    primarySurgeon: [doctor(D.vivek)],
    createdAt: at("2026-12-02", "12:15 PM"),
    updatedAt: at("2026-12-02", "1:05 PM"),
    reviewedData: {
      surgeryDetails: {
        procedureName: "ERCP with CBD stone extraction and stenting",
        surgeryDate: "2 Dec 2026",
        surgeryStartTime: "11:00 AM",
        surgeryEndTime: "11:50 AM",
        primarySurgeon: "Dr. Vivek Menon",
        anaesthesiaType: "Sedation",
        diagnosis: "Choledocholithiasis with acute calculous cholecystitis",
      },
      surgeryTeam: {
        primarySurgeon: "Dr. Vivek Menon (Endoscopist)",
        secondarySurgeon: "Dr. Arjun Mehta",
        anaesthesiologist: "Dr. Meera Iyer",
        scrubNurse: "Sr. Priya Thomas",
        floorCirculatingNurse: "Br. Joseph D'Souza",
      },
      operativeNotes: {
        operativeFindings: "CBD dilated to 11 mm with two calculi, largest 9 mm. Papilla normal.",
        procedures: "Selective CBD cannulation, sphincterotomy and balloon sweep. Stones cleared.",
        additionalNotes: "10 Fr x 7 cm plastic stent placed. Good bile drainage at the end.",
      },
      intraOperativeNotes: {
        complicationsSeverity: "None. Vitals stable throughout.",
        specimensSent: [{ name: "Bile", sentFor: "Culture and sensitivity" }],
        implantsUsed: [{ name: "Plastic biliary stent 10 Fr x 7 cm", batchNo: "BS-10F7-2611" }],
        estimatedBloodLoss: "Minimal",
        sutureType: "Not applicable",
      },
      postOperativeNotes: {
        postOpDestination: "Recovery, then Surgical Ward",
        additionalInstructions: "NPO for 4 hours, then clear liquids. Amylase and lipase at 6 hours.",
      },
    },
  }),
  writtenOtRow({
    patientKey: "stylus",
    n: 2,
    slug: "stylus-ot-2",
    pages: 2,
    title: "OT Notes (Demo)",
    startDay: "2026-12-04",
    startClock: "9:30 AM",
    endClock: "11:00 AM",
    procedureName: ["Laparoscopic cholecystectomy"],
    primarySurgeon: [doctor(D.arjun)],
    createdAt: at("2026-12-04", "11:40 AM"),
    updatedAt: at("2026-12-04", "12:30 PM"),
    reviewedData: {
      surgeryDetails: {
        procedureName: "Laparoscopic cholecystectomy",
        surgeryDate: "4 Dec 2026",
        surgeryStartTime: "9:30 AM",
        surgeryEndTime: "11:00 AM",
        primarySurgeon: "Dr. Arjun Mehta",
        anaesthesiaType: "General",
        diagnosis: "Acute calculous cholecystitis, post ERCP and CBD clearance",
      },
      surgeryTeam: {
        primarySurgeon: "Dr. Arjun Mehta",
        secondarySurgeon: "Dr. Rohan Kulkarni",
        assistant: "Dr. Sana Qureshi",
        anaesthesiologist: "Dr. Meera Iyer",
        scrubNurse: "Sr. Priya Thomas",
        floorCirculatingNurse: "Br. Joseph D'Souza",
      },
      operativeNotes: {
        operativeFindings: "Oedematous GB with omental adhesions. Calot triangle inflamed but defined.",
        procedures: "Four port technique. Critical view of safety achieved. Cystic duct and artery clipped.",
        additionalNotes: "GB removed in retrieval bag. 20 Fr subhepatic drain placed.",
      },
      intraOperativeNotes: {
        complicationsSeverity: "Minor GB perforation, bile suctioned. No stone spill.",
        specimensSent: [{ name: "Gall bladder", sentFor: "Histopathology" }],
        implantsUsed: [{ name: "Titanium Ligaclips, medium large", quantity: "4", batchNo: "LC-ML-2611" }],
        estimatedBloodLoss: "50 ml",
        swabCount: "8 used, 8 retrieved",
        fluidCount: "1200 ml crystalloid",
        sutureType: "Vicryl 1-0 sheath, Ethilon 3-0 skin",
      },
      postOperativeNotes: {
        postOpDestination: "Surgical Ward",
        additionalInstructions: "Sips after 6 hours. Chart drain output. Ambulate in the evening.",
      },
    },
  }),
];

/* ------------------------------------------------------------ typed (forms) */

/**
 * One fully typed OT row. operativeNotes / postOperativeNotes also carry the
 * section-id aliases (procedures, additionalNotes) that the discharge summary
 * helpers read (useDischargeSummaryRequestData), next to the redux keys the
 * editor, timeline and PDF read (operativeProcedure, operativeAdditionalNotes).
 */
const typedOtRow = ({ n, createdAt, updatedAt, updatedBy, details, team, operative, intra, post }) => {
  const patient = MOCK_PATIENTS.typed;
  return {
    _id: mockId("ot", "typed", n),
    patientId: patient.patientId,
    admissionId: patient.admissionId,
    ...author(patient.doctor),
    createdAt,
    updatedAt,
    updates: [update(updatedBy, updatedAt)],
    otNotes: {
      date: createdAt,
      time: createdAt,
      surgeryDetails: details,
      surgeryTeam: team,
      operativeNotes: {
        operativeFindings: operative.findings,
        operativeProcedure: operative.procedure,
        operativeAdditionalNotes: operative.additional,
        procedures: operative.procedure,
        additionalNotes: operative.additional,
      },
      intraOperativeNotes: intra,
      postOperativeNotes: post,
      customModules: [],
    },
  };
};

const typedRows = () => [
  typedOtRow({
    n: 1,
    createdAt: at("2026-12-01", "1:10 PM"),
    updatedAt: at("2026-12-01", "6:30 PM"),
    updatedBy: D.kavya,
    details: {
      procedureName: [
        "Incision and drainage of left plantar abscess",
        "Wound debridement, left foot",
      ],
      anaesthesiaType: "Spinal",
      surgeryDate: "1 Dec 2026",
      surgeryStartTime: "11:30 AM",
      surgeryEndTime: "12:45 PM",
      diagnosis: rich(
        "Left diabetic foot ulcer with plantar abscess (Wagner grade 3).",
        "Uncontrolled type 2 diabetes mellitus."
      ),
      surgeryClassification: lookup("SURGERY_CLASSIFICATION", "EMERGENCY"),
      surgeryGrade: lookup("SURGERY_GRADE", "INTERMEDIATE"),
      genxService: { serviceMasterId: "ipdmock-svc-id-foot", name: "Incision and drainage of left plantar abscess" },
    },
    team: {
      primarySurgeon: [doctor(D.kavya)],
      secondarySurgeon: [doctor(D.rohan)],
      assistant: [doctor(D.sana)],
      anaesthesiologist: D.meera.name,
      scrubNurse: [nurse(D.priyaNurse)],
      floorCirculatingNurse: [nurse(D.joseph)],
    },
    operative: {
      findings: rich(
        "Plantar abscess of left foot with about 40 ml of foul smelling pus.",
        "Necrotic slough over a 5 x 4 cm plantar ulcer. Probe to bone negative."
      ),
      procedure: rich(
        "Supine position under spinal anaesthesia. Painted and draped.",
        "Longitudinal plantar incision, pus drained and sent for culture.",
        "Loculi broken, necrotic tissue excised to bleeding margins.",
        "Washed with 2 litres normal saline and povidone iodine. Packed with betadine gauze."
      ),
      additional: rich(
        "Dorsalis pedis pulse feeble but palpable.",
        "Relook on day 3. Skin grafting once the wound bed is healthy."
      ),
    },
    intra: {
      complicationsSeverity: rich("No intra-operative complications. Haemodynamically stable."),
      specimensSent: rich(
        "Pus for culture and sensitivity.",
        "Debrided tissue for histopathology."
      ),
      implantsUsed: rich("No implants. Betadine gauze pack, 1 roll (Batch BG-2611)."),
      estimatedBloodLoss: 80,
      swabCount: 12,
      fluidCount: 1000,
      sutureType: "Ethilon 2-0 x 2, loose approximation",
    },
    post: {
      postOpDestination: MOCK_PATIENTS.typed.ward.title,
      additionalInstructions: rich(
        "Strict limb elevation. Daily dressing, wound review on day 2.",
        "IV Clindamycin 600 mg 8 hourly and IV Ciprofloxacin 400 mg 12 hourly (penicillin allergy).",
        "Basal bolus insulin as per endocrinology. CBG 6 hourly."
      ),
      additionalNotes: rich("Relook and further debridement planned on day 3 if needed."),
    },
  }),
  typedOtRow({
    n: 2,
    createdAt: at("2026-12-05", "12:20 PM"),
    updatedAt: at("2026-12-05", "4:45 PM"),
    updatedBy: D.ananya,
    details: {
      procedureName: [
        "Split thickness skin grafting, left foot",
        "Skin graft harvest, left thigh",
      ],
      anaesthesiaType: "Spinal",
      surgeryDate: "5 Dec 2026",
      surgeryStartTime: "10:00 AM",
      surgeryEndTime: "11:40 AM",
      diagnosis: rich(
        "Healthy granulating post-debridement wound, left plantar foot, 6 x 5 cm.",
        "Type 2 diabetes mellitus, now controlled on insulin."
      ),
      surgeryClassification: lookup("SURGERY_CLASSIFICATION", "ELECTIVE"),
      surgeryGrade: lookup("SURGERY_GRADE", "MAJOR"),
      genxService: { serviceMasterId: "ipdmock-svc-stsg", name: "Split thickness skin grafting, left foot" },
    },
    team: {
      primarySurgeon: [doctor(D.ananya)],
      secondarySurgeon: [doctor(D.kavya)],
      assistant: [doctor(D.sana)],
      anaesthesiologist: D.meera.name,
      scrubNurse: [nurse(D.priyaNurse)],
      floorCirculatingNurse: [nurse(D.joseph)],
    },
    operative: {
      findings: rich(
        "Healthy red granulation over the left plantar wound, 6 x 5 cm, no slough.",
        "Donor site, left anterolateral thigh, healthy."
      ),
      procedure: rich(
        "Wound bed freshened and haemostasis achieved.",
        "0.012 inch graft harvested from left thigh with Humby knife, meshed 1.5:1.",
        "Graft placed and fixed with staples. Tie-over bolster dressing applied.",
        "Donor site covered with paraffin gauze."
      ),
      additional: rich("Graft take to be checked on post-op day 5. Offloading footwear before discharge."),
    },
    intra: {
      complicationsSeverity: rich("Mild ooze from donor site, controlled with adrenaline soaked pads. Severity: minor."),
      specimensSent: rich("Wound edge tissue for culture and sensitivity."),
      implantsUsed: rich("Skin stapler 35W, 1 unit (Batch SS-35W-2612). Paraffin gauze dressing."),
      estimatedBloodLoss: 150,
      swabCount: 15,
      fluidCount: 1200,
      sutureType: "Skin staples x 24, Vicryl 3-0 x 1",
    },
    post: {
      postOpDestination: MOCK_PATIENTS.typed.ward.title,
      additionalInstructions: rich(
        "Strict bed rest with limb elevated. No weight bearing on the left foot.",
        "Bolster dressing not to be disturbed till day 5. Donor dressing to stay intact.",
        "Continue insulin as per endocrinology plan."
      ),
      additionalNotes: rich("Graft inspection on 10 Dec 2026 in the ward."),
    },
  }),
];

/* ---------------------------------------------------------------- exports */

/** Exact GET /ot-notes body for one mock patient (a fresh copy every call). */
export const buildOtNotes = (patientKey) => {
  if (patientKey === "stylus") return stylusRows();
  if (patientKey === "typed") return typedRows();
  return [];
};

/** Calendar day (YYYY-MM-DD, IST) of a row, as the timeline filter dates it. */
const rowDay = (row) => {
  const bag = row?.otNotes || {};
  if (!(Array.isArray(bag.smartIpdFiles) && bag.smartIpdFiles.length)) {
    const match = String(bag.surgeryDetails?.surgeryDate || "").match(/^(\d{1,2})\s+([A-Za-z]{3})[A-Za-z]*\s+(\d{4})$/);
    if (match) {
      const month = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(match[2].toLowerCase()) + 1;
      return `${match[3]}-${String(month).padStart(2, "0")}-${match[1].padStart(2, "0")}`;
    }
  }
  const iso = bag.date || row?.createdAt;
  if (!iso) return null;
  const shifted = new Date(new Date(iso).getTime() + 330 * 60000);
  return Number.isNaN(shifted.getTime()) ? null : shifted.toISOString().slice(0, 10);
};

/**
 * Apply the GET query to the stored rows. No screen sends filterStartDate /
 * filterEndDate (every timeline filters on the client), so they are applied
 * only when both are present (YYYY-MM-DD or ISO, inclusive). `_id` is sent only
 * right after a typed save, and the result REPLACES the whole list in redux, so
 * it returns the full list, not one doc.
 */
export const selectOtNotes = (rows, { filterStartDate, filterEndDate } = {}) => {
  const list = Array.isArray(rows) ? rows : [];
  if (!filterStartDate || !filterEndDate) return clone(list);
  const start = String(filterStartDate).slice(0, 10);
  const end = String(filterEndDate).slice(0, 10);
  return clone(list.filter((row) => {
    const day = rowDay(row);
    return !!day && day >= start && day <= end;
  }));
};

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

const nextNewId = (rows, patientKey, kind) => {
  const prefix = `ipdmock-${patientKey}-${kind}-new-`;
  const max = rows.reduce((top, row) => {
    const id = String(row?._id || "");
    if (!id.startsWith(prefix)) return top;
    const n = Number(id.slice(prefix.length));
    return Number.isFinite(n) && n > top ? n : top;
  }, 0);
  return `${prefix}${max + 1}`;
};

/**
 * POST creates; PUT updates the row with `_id` when it exists, otherwise
 * creates (the typed editor PUTs with no _id for a new note, so does the Write
 * Form for a new entry). PUT replaces the whole nested bag with the body
 * (saveTabRxEntry merges prior fields itself). `user` is optional
 * ({ id, name, role }); it defaults to the patient's admitting doctor.
 */
export const applyOtNoteSave = (rows, { _id, body, patientKey, method = "PUT", user } = {}) => {
  const list = Array.isArray(rows) ? rows : [];
  const patient = MOCK_PATIENTS[patientKey];
  const who = user || patient?.doctor || { id: "ipdmock-user", name: "Demo Doctor", role: "Doctor" };
  const bag = parseBody(body);
  const now = new Date().toISOString();
  const index =
    String(method).toUpperCase() !== "POST" && _id
      ? list.findIndex((row) => String(row._id) === String(_id))
      : -1;

  if (index >= 0) {
    const prior = list[index];
    const saved = {
      ...clone(prior),
      otNotes: bag,
      updatedAt: now,
      updates: [...(Array.isArray(prior.updates) ? clone(prior.updates) : []), update(who, now)],
    };
    const next = list.slice();
    next[index] = saved;
    return { rows: next, saved: clone(saved), created: false };
  }

  const saved = {
    _id: nextNewId(list, patientKey, "ot"),
    patientId: patient?.patientId,
    admissionId: patient?.admissionId,
    doctorId: who.id,
    createdBy: who.id,
    createdByName: who.name,
    createdByRole: who.role || "Doctor",
    createdAt: now,
    updatedAt: now,
    updates: [],
    otNotes: bag,
  };
  return { rows: [...list, saved], saved: clone(saved), created: true };
};

/**
 * Save response envelope. updateOtNotesData returns `data`; saveTabRxEntry
 * reads `data._id` for the saved id; submitGenxOtRequest reads `_id`.
 */
export const otNoteSaveResponse = (saved, { created } = {}) => {
  const isNew =
    created !== undefined
      ? created
      : !(Array.isArray(saved?.updates) && saved.updates.length) && saved?.createdAt === saved?.updatedAt;
  return {
    message: isNew ? "ot notes created successfully." : "ot notes updated successfully.",
    data: clone(saved),
  };
};
