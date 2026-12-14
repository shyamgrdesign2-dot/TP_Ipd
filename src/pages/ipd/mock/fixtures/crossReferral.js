/**
 * Cross Referral fixtures for the IPD local mock mode. Dev-only design-testing
 * data, every name is fictional (MOCK_DOCTORS).
 *
 * GET /cross-referral?patientId&admissionId[&filterStartDate&filterEndDate&_id]
 *   axiosService unwraps response.data, and getCrossReferralData() rejects
 *   anything that is not an array, so the response body is the bare row array.
 * PUT /cross-referral?patientId&admissionId[&_id]   (request form, consultant
 *   response form, Write Form save) body = the nested `crossReferral` bag.
 * POST /cross-referral?patientId&admissionId        (not used by any screen)
 * PUT /cross-referral/cancel?patientId&admissionId&_id   body {}
 *
 * Row shape (read by crossReferralSlice, useCrossReferralTimelineController,
 * crossReferralGates, ReferralInformationView, unwrapRowToTabRx, editors):
 *   { _id, patientId, admissionId, doctorId, createdBy, createdByName,
 *     createdByRole, createdAt, updatedAt, updates, cancel, crossReferral }
 *
 * STYLUS: a Write Form referral (smartIpdFiles in the bag). saveTabRxEntry
 * clears referralInformation to {} and consultantNotes to [] on every write
 * save, and written rows render only through the TabRx card (Written | Digital),
 * never through the typed consultant-note UI. So the Cardiology reply lives on
 * handwritten page 2 and in reviewedData.consultantReply.
 * TYPED: request + two consultant notes, as useCrossReferralRequestData sends.
 */
import { MOCK_DOCTORS, MOCK_PATIENTS, at, mockId, pageFiles } from "./common";

const clone = (value) => JSON.parse(JSON.stringify(value));

const rich = (...lines) =>
  lines.map((text) => ({ type: "paragraph", children: [{ text }] }));

const D = MOCK_DOCTORS;

/** referringTo shape (department doctor option: { id, name, role, speciality }). */
const referee = (doc) => ({ id: doc.id, name: doc.name, role: "Doctor", speciality: doc.department });

/** informedByDoctor shape (doctor filter row { id, name, role }, plus speciality for v2). */
const informer = (doc) => ({ id: doc.id, name: doc.name, role: "Doctor", speciality: doc.department });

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

/* ---------------------------------------- lookups the referral form calls */

/**
 * GET /patients/doctors-departments-roles (doctorDepartmentRoles thunk). Bare
 * array; the Referring Department select lists item.department and Referring
 * To lists item.doctors (doctorId, doctorName, role, speciality).
 */
export const crossReferralDepartmentRoles = () =>
  [D.nikhil, D.farah, D.vivek, D.ananya, D.arjun, D.kavya].map((doc, i) => ({
    departmentId: `ipdmock-dept-${i + 1}`,
    department: doc.department,
    doctors: [{ doctorId: doc.id, doctorName: doc.name, role: "Doctor", speciality: doc.department }],
  }));

/* ------------------------------------------------------- stylus (Write) */

const stylusRows = () => {
  const p = MOCK_PATIENTS.stylus;
  const when = at("2026-12-02", "9:15 AM");
  const reviewedData = {
    referralInformation: {
      referredBy: "Dr. Arjun Mehta, General Surgery",
      referringDepartment: "Cardiology",
      referringTo: "Dr. Nikhil Varma",
      referralDate: "2 Dec 2026",
      referralTime: "9:15 AM",
      reasonForReferral: "Pre-operative cardiac fitness for ERCP and laparoscopic cholecystectomy. Known T2DM and hypertension.",
      relativesInformed: "Wife informed by Dr. Arjun Mehta on 2 Dec 2026 at 9:30 AM",
    },
    consultantReply: {
      repliedBy: "Dr. Nikhil Varma, Cardiology",
      replyDate: "2 Dec 2026",
      replyTime: "10:20 AM",
      clinicalAssessment: "BP 138/84 mmHg, HR 82/min regular. ECG sinus rhythm. Echo EF 58%, no RWMA.",
      impression: "Fit for ERCP under sedation and lap cholecystectomy under GA. ASA grade II.",
      additionalRemarks: "Continue Telmisartan 40 mg on the morning of surgery. Avoid fluid overload.",
      followUp: "Review after surgery if needed",
    },
  };
  return [
    {
      _id: mockId("cr", "stylus", 1),
      patientId: p.patientId,
      admissionId: p.admissionId,
      ...author(p.doctor),
      createdAt: at("2026-12-02", "9:25 AM"),
      updatedAt: at("2026-12-02", "10:40 AM"),
      updates: [update(p.doctor, at("2026-12-02", "10:40 AM"))],
      cancel: false,
      crossReferral: {
        referralInformation: {},
        consultantNotes: [],
        date: when,
        time: when,
        timePeriod: "Morning",
        smartIpdFiles: pageFiles("stylus-crossref-1", 2),
        smartIpdUuid: "ipdmock-stylus-crossref-1",
        prescoTemplateId: "ipdmock-tpl-crossReferral",
        pageMetadata: {
          templateId: "ipdmock-tpl-crossReferral",
          templateTitle: "Cross Referral (Demo)",
          pages: [1, 2].map((n) => ({ page_order: n, page_type: "blank", template_page_index: null })),
        },
        contentVersion: 1,
        ocrData: clone(reviewedData),
        reviewedData: clone(reviewedData),
        filledBy: p.doctor.name,
      },
    },
  ];
};

/* ------------------------------------------------------- typed (forms) */

const typedRows = () => {
  const p = MOCK_PATIENTS.typed;
  const reason = rich(
    "64 year old female with left diabetic foot ulcer and plantar abscess, I and D planned today.",
    "CBG 286 to 342 mg/dl on oral agents. Kindly advise on glycaemic control before and after surgery."
  );
  return [
    {
      _id: mockId("cr", "typed", 1),
      patientId: p.patientId,
      admissionId: p.admissionId,
      ...author(p.doctor),
      createdAt: at("2026-12-01", "8:30 AM"),
      updatedAt: at("2026-12-04", "5:10 PM"),
      updates: [update(D.farah, at("2026-12-01", "4:30 PM")), update(D.farah, at("2026-12-04", "5:10 PM"))],
      cancel: false,
      crossReferral: {
        referralInformation: {
          referringDepartment: "Endocrinology",
          referringTo: referee(D.farah),
          referralDate: "1 Dec 2026",
          reasonForReferral: reason,
          // The read-only v2 / legacy referral editor gates the reason on `diagnosis`.
          diagnosis: clone(reason),
          relativesInformed: {
            informedByDoctor: informer(D.kavya),
            informedTo: "Son",
            informedOnDate: "1 Dec 2026",
            informedOnTime: "8:45 AM",
          },
        },
        consultantNotes: [
          {
            clinicalAssessment: rich(
              "T2DM for 15 years on Metformin and Glimepiride, poorly controlled. HbA1c 10.8%.",
              "CBG 286 to 342 mg/dl. Serum ketones negative. Hypothyroid, TSH 3.2 on Thyroxine 50 mcg."
            ),
            impression: rich(
              "Uncontrolled type 2 diabetes with infected diabetic foot.",
              "Stop oral agents. Start Glargine 14 units at night and Aspart 6 units before each meal.",
              "Target CBG 140 to 180 mg/dl."
            ),
            additionalRemarks: rich(
              "CBG before meals and at 3 AM. Correction scale as charted.",
              "Inform if CBG below 70 or above 300 mg/dl. Diabetic diet 1600 kcal."
            ),
            followUp: "4 Dec 2026",
          },
          {
            clinicalAssessment: rich(
              "CBG 148 to 196 mg/dl over the last 48 hours on basal bolus insulin. No hypoglycaemia.",
              "Wound bed healthy as per surgical team."
            ),
            impression: rich("Glycaemic control acceptable. Fit for skin grafting on 5 Dec 2026 from the endocrine side."),
            additionalRemarks: rich(
              "Day of surgery: 80% of Glargine dose, hold Aspart while NPO.",
              "Start insulin dextrose infusion if CBG above 200 mg/dl."
            ),
            followUp: "12 Dec 2026",
          },
        ],
        customModules: [],
      },
    },
  ];
};

/* ---------------------------------------------------------------- exports */

/** Exact GET /cross-referral body for one mock patient (a fresh copy every call). */
export const buildCrossReferrals = (patientKey) => {
  if (patientKey === "stylus") return stylusRows();
  if (patientKey === "typed") return typedRows();
  return [];
};

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Calendar day (YYYY-MM-DD, IST) of a row, as the timeline filter dates it. */
const rowDay = (row) => {
  const bag = row?.crossReferral || {};
  if (!(Array.isArray(bag.smartIpdFiles) && bag.smartIpdFiles.length)) {
    const match = String(bag.referralInformation?.referralDate || "").match(/^(\d{1,2})\s+([A-Za-z]{3})[A-Za-z]*\s+(\d{4})$/);
    if (match) {
      const month = MONTHS.indexOf(match[2].toLowerCase()) + 1;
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
 * filterEndDate (the timeline filters on the client); they are applied only
 * when both are present (YYYY-MM-DD or ISO, inclusive). `_id` is sent only
 * right after a save, and the result REPLACES the list in redux, so it returns
 * the full list, not one doc.
 */
export const selectCrossReferrals = (rows, { filterStartDate, filterEndDate } = {}) => {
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

const nextNewId = (rows, patientKey) => {
  const prefix = `ipdmock-${patientKey}-cr-new-`;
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
 * creates (the request form PUTs with no _id for a new referral). PUT replaces
 * the whole nested bag; `cancel` and audit fields stay on the row. `user` is
 * optional ({ id, name, role }); it defaults to the admitting doctor.
 */
export const applyCrossReferralSave = (rows, { _id, body, patientKey, method = "PUT", user } = {}) => {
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
      crossReferral: bag,
      updatedAt: now,
      updates: [...(Array.isArray(prior.updates) ? clone(prior.updates) : []), update(who, now)],
    };
    const next = list.slice();
    next[index] = saved;
    return { rows: next, saved: clone(saved), created: false };
  }

  const saved = {
    _id: nextNewId(list, patientKey),
    patientId: patient?.patientId,
    admissionId: patient?.admissionId,
    doctorId: who.id,
    createdBy: who.id,
    createdByName: who.name,
    createdByRole: who.role || "Doctor",
    createdAt: now,
    updatedAt: now,
    updates: [],
    cancel: false,
    crossReferral: bag,
  };
  return { rows: [...list, saved], saved: clone(saved), created: true };
};

/**
 * Save response envelope. updateCrossReferralData returns `data`; one row is
 * merged into the redux list by _id. saveTabRxEntry reads `data._id`.
 */
export const crossReferralSaveResponse = (saved, { created } = {}) => {
  const isNew =
    created !== undefined
      ? created
      : !(Array.isArray(saved?.updates) && saved.updates.length) && saved?.createdAt === saved?.updatedAt;
  return {
    message: isNew ? "cross referral created successfully." : "cross referral updated successfully.",
    data: clone(saved),
  };
};

/** PUT /cross-referral/cancel: marks the row cancelled ({ rows, saved }; saved null when not found). */
export const applyCrossReferralCancel = (rows, _id) => {
  const list = Array.isArray(rows) ? rows : [];
  const index = list.findIndex((row) => String(row._id) === String(_id));
  if (index < 0) return { rows: list, saved: null };
  const now = new Date().toISOString();
  const saved = { ...clone(list[index]), cancel: true, cancelledAt: now, updatedAt: now };
  const next = list.slice();
  next[index] = saved;
  return { rows: next, saved: clone(saved) };
};

/** Cancel response; the thunk only needs it to resolve (it refetches the list). */
export const crossReferralCancelResponse = (saved) => ({
  message: "cancel cross referral updated successfully.",
  data: saved ? clone(saved) : null,
});
