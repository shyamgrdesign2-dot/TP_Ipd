/**
 * Medical records fixtures for the IPD local mock patients.
 * Dev-only design-testing data. Every name here is fictional.
 *
 * GET /docs?patientId&admissionId&category=medical_records returns a BARE ARRAY of rows
 * (medicalRecordsSlice stores the body as-is). VisitMedicalRecords reads per row:
 *   _id, docs.subCategory (prescription | radiology | pathology | other), docs.name / filename,
 *   docs.fileUrl (preview + download), docs.thubmnailFileUrl (sic, card background),
 *   docs.date (card date), docs.notes (notes popover).
 * File URLs are plain static paths; DocumentPreview shows anything without ".pdf" / video
 * extensions as an image, so PNGs open in the image viewer. No signed URL step exists here.
 */
import { MOCK_PATIENTS, at, mockId } from "./common";
import { mockDocUrl } from "./labResults";

const RECORDS = {
  stylus: [
    {
      n: 1, subCategory: "prescription", day: "2026-10-14", clock: "11:30 AM", uploaded: ["2026-12-01", "11:05 AM"],
      name: "Previous Prescription: Diabetology OPD", asset: "stylus-previous-prescription-diabetology",
      notes: "OPD prescription from 14 Oct 2026. Metformin 500 mg twice daily, Glimepiride 1 mg once daily, Telmisartan 40 mg once daily.",
      by: "Sr. Anjali Pawar",
    },
    {
      n: 2, subCategory: "pathology", day: "2026-11-30", clock: "6:45 PM", uploaded: ["2026-12-01", "11:08 AM"],
      name: "Outside Lab Report: LFT and CBC", asset: "stylus-outside-lft-cbc-report",
      notes: "Done at City Diagnostics a day before admission. Total bilirubin 4.2 mg/dL, ALP 451 U/L, TLC 15200 cells/cumm.",
      by: "Sr. Anjali Pawar",
    },
    {
      n: 3, subCategory: "radiology", day: "2026-11-30", clock: "5:20 PM", uploaded: ["2026-12-01", "11:10 AM"],
      name: "Outside USG Abdomen Report", asset: "stylus-outside-usg-abdomen-report",
      notes: "Referral scan from City Diagnostics. Cholelithiasis with GB wall thickening, CBD 9 mm.",
      by: "Sr. Anjali Pawar",
    },
    {
      n: 4, subCategory: "other", day: "2026-12-01", clock: "3:40 PM", uploaded: ["2026-12-01", "3:45 PM"],
      name: "Insurance Pre-Authorisation Approval", asset: "stylus-insurance-preauth-approval",
      notes: "Demo TPA Services approval for ERCP and laparoscopic cholecystectomy. Initial amount sanctioned.",
      by: "Ms. Neha Kulkarni",
    },
    {
      n: 5, subCategory: "other", day: "2026-12-02", clock: "11:30 AM", uploaded: ["2026-12-02", "11:35 AM"],
      name: "Consent Form: ERCP", asset: "stylus-consent-ercp",
      notes: "Informed high-risk consent for ERCP with sphincterotomy and stenting, signed by patient and wife.",
      by: "Dr. Sana Qureshi",
    },
    {
      n: 6, subCategory: "other", day: "2026-12-03", clock: "4:00 PM", uploaded: ["2026-12-03", "4:05 PM"],
      name: "Consent Form: Laparoscopic Cholecystectomy", asset: "stylus-consent-lap-cholecystectomy",
      notes: "Consent includes possible conversion to open surgery. Anaesthesia consent taken separately.",
      by: "Dr. Sana Qureshi",
    },
  ],
  typed: [
    {
      n: 1, subCategory: "prescription", day: "2026-09-18", clock: "10:15 AM", uploaded: ["2026-11-30", "7:40 PM"],
      name: "Previous Prescription: Endocrinology OPD", asset: "typed-previous-prescription-endocrinology",
      notes: "OPD prescription from 18 Sep 2026. Insulin glargine 14 units at bedtime, Metformin 1 g twice daily, Thyroxine 50 mcg once daily.",
      by: "Sr. Lincy Mathew",
    },
    {
      n: 2, subCategory: "pathology", day: "2026-11-28", clock: "9:30 AM", uploaded: ["2026-11-30", "7:42 PM"],
      name: "Outside Lab Report: HbA1c and RBS", asset: "typed-outside-hba1c-rbs-report",
      notes: "Neighbourhood lab report from 28 Nov 2026. HbA1c 10.1 percent, RBS 342 mg/dL.",
      by: "Sr. Lincy Mathew",
    },
    {
      n: 3, subCategory: "radiology", day: "2026-11-29", clock: "12:10 PM", uploaded: ["2026-11-30", "7:45 PM"],
      name: "Outside X-Ray Left Foot", asset: "typed-outside-xray-left-foot",
      notes: "Taken at a local clinic. Soft tissue swelling of the forefoot, no bony erosion reported.",
      by: "Sr. Lincy Mathew",
    },
    {
      n: 4, subCategory: "other", day: "2026-11-30", clock: "6:50 PM", uploaded: ["2026-11-30", "6:55 PM"],
      name: "Wound Photograph: Day 0 (on admission)", asset: "typed-wound-photo-day0",
      notes: "Plantar ulcer 3 x 2.5 cm over first metatarsal head with surrounding cellulitis and fluctuant swelling.",
      by: "Dr. Kavya Raghavan",
    },
    {
      n: 5, subCategory: "other", day: "2026-12-01", clock: "8:30 AM", uploaded: ["2026-12-01", "8:35 AM"],
      name: "Consent Form: Incision and Drainage", asset: "typed-consent-incision-drainage",
      notes: "Consent for incision, drainage and wound debridement under spinal anaesthesia, signed by patient and son.",
      by: "Dr. Kavya Raghavan",
    },
    {
      n: 6, subCategory: "other", day: "2026-12-01", clock: "4:10 PM", uploaded: ["2026-12-01", "4:15 PM"],
      name: "Insurance Pre-Authorisation Approval", asset: "typed-insurance-preauth-approval",
      notes: "Demo TPA Services approval for incision and drainage with debridement. Enhancement to be raised for skin grafting.",
      by: "Ms. Neha Kulkarni",
    },
    {
      n: 7, subCategory: "other", day: "2026-12-04", clock: "11:00 AM", uploaded: ["2026-12-04", "11:05 AM"],
      name: "Wound Photograph: Day 4 (post debridement)", asset: "typed-wound-photo-day4",
      notes: "Healthy red granulation tissue, no slough, minimal serous discharge. Fit for split-thickness skin grafting.",
      by: "Dr. Ananya Bose",
    },
    {
      n: 8, subCategory: "other", day: "2026-12-04", clock: "5:30 PM", uploaded: ["2026-12-04", "5:35 PM"],
      name: "Consent Form: Split-thickness Skin Graft", asset: "typed-consent-skin-graft",
      notes: "Consent for split-thickness skin graft from left thigh donor site, signed by patient and son.",
      by: "Dr. Ananya Bose",
    },
  ],
};

const patientOf = (patientKey) => MOCK_PATIENTS[patientKey] || MOCK_PATIENTS.stylus;

const recordRow = (patientKey, rec) => {
  const patient = patientOf(patientKey);
  const uploadedAt = at(rec.uploaded[0], rec.uploaded[1]);
  return {
    _id: mockId("mr", patientKey, rec.n),
    patientId: patient.patientId,
    admissionId: patient.admissionId,
    category: "medical_records",
    createdAt: uploadedAt,
    updatedAt: uploadedAt,
    uploadedBy: { name: rec.by },
    docs: {
      category: "medical_records",
      subCategory: rec.subCategory,
      name: rec.name,
      filename: `${rec.asset}.png`,
      fileUrl: mockDocUrl(rec.asset),
      thubmnailFileUrl: mockDocUrl(rec.asset),
      mimeType: "image/png",
      date: at(rec.day, rec.clock),
      notes: rec.notes,
    },
  };
};

const newestFirst = (rows) =>
  [...rows].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

/** Seed medical record rows for a patient, newest upload first. */
export const buildMedicalRecords = (patientKey) =>
  newestFirst((RECORDS[patientKey] || RECORDS.stylus).map((rec) => recordRow(patientKey, rec)));

const SUB_CATEGORIES = ["prescription", "radiology", "pathology", "other"];
const cleanSub = (value, fallback) => {
  const text = String(value || "").trim().toLowerCase();
  return SUB_CATEGORIES.includes(text) ? text : fallback || "other";
};

const isPdfName = (name) => /\.pdf$/i.test(String(name || ""));
const isImageName = (name) => /\.(png|jpe?g|gif|webp)$/i.test(String(name || ""));

/**
 * PUT /docs?patientId&admissionId(&_id), multipart.
 * fields: { category, subCategory, name, notes, date, fileUrl, thumbnailUrl? } extracted by the
 * adapter (fileUrl / thumbnailUrl are object URLs it made from the "file" / "thumbnail" parts).
 * With _id: edit (only subCategory, notes, date arrive; name and file are not sent).
 * Without _id: new upload.
 * Returns { rows, record }: record is the PUT response body (the slice unshifts it into the list
 * before the follow-up GET refresh replaces the list).
 */
export const applyMedicalRecordPut = (rows, { _id, fields = {}, patientKey } = {}) => {
  const list = Array.isArray(rows) ? rows : [];
  const now = new Date().toISOString();

  if (_id) {
    let updated = null;
    const next = list.map((row) => {
      if (row._id !== _id) return row;
      updated = {
        ...row,
        updatedAt: now,
        docs: {
          ...row.docs,
          subCategory: cleanSub(fields.subCategory, row.docs?.subCategory),
          notes: fields.notes !== undefined ? fields.notes : row.docs?.notes,
          date: fields.date || row.docs?.date,
        },
      };
      return updated;
    });
    return { rows: next, record: updated || { _id, success: false, message: "Document not found" } };
  }

  const patient = patientOf(patientKey);
  const name = String(fields.name || "Uploaded document").trim();
  let fileUrl = String(fields.fileUrl || "");
  // Blob URLs carry no extension; DocumentPreview picks the PDF viewer only when ".pdf" appears.
  if (fileUrl && isPdfName(name) && !fileUrl.includes(".pdf")) fileUrl = `${fileUrl}#${encodeURIComponent(name)}`;
  const thumb = fields.thumbnailUrl || (isImageName(name) ? fileUrl : "");
  const record = {
    _id: mockId("mr", patientKey || "stylus", `upload-${Date.now()}`),
    patientId: patient.patientId,
    admissionId: patient.admissionId,
    category: fields.category || "medical_records",
    createdAt: now,
    updatedAt: now,
    uploadedBy: { name: patient.doctor.name },
    docs: {
      category: fields.category || "medical_records",
      subCategory: cleanSub(fields.subCategory, "other"),
      name,
      filename: name,
      fileUrl,
      thubmnailFileUrl: thumb,
      mimeType: isPdfName(name) ? "application/pdf" : isImageName(name) ? "image/png" : "application/octet-stream",
      date: fields.date || now.slice(0, 10),
      notes: fields.notes || "",
    },
  };
  return { rows: [record, ...list], record };
};

/**
 * DELETE /docs?patientId&_id&admissionId. Returns { rows, response }.
 * The slice ignores the body (it filters by the id it sent), so any 200 works.
 */
export const applyMedicalRecordDelete = (rows, _id) => {
  const list = Array.isArray(rows) ? rows : [];
  const next = list.filter((row) => row._id !== _id);
  return {
    rows: next,
    response: {
      success: next.length !== list.length,
      message: next.length !== list.length ? "Document deleted successfully" : "Document not found",
      _id,
    },
  };
};

/** Every PNG asset the medical record fixtures point at, with what the image should show. */
export const MEDICAL_RECORD_ASSETS = Object.freeze(
  Object.entries(RECORDS).flatMap(([key, recs]) =>
    recs.map((rec) => ({
      path: mockDocUrl(rec.asset),
      patientKey: key,
      describe: `${rec.name} for ${patientOf(key).name}: ${rec.notes}`,
    }))
  )
);
