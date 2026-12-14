/**
 * Activity log fixtures for the IPD local mock patients.
 * Dev-only design-testing data. Every name here is fictional.
 *
 * GET /activity-logs?admissionId returns a BARE ARRAY (the host renders
 * state.inPatients.activityLogs.data, which is the response body). Each row:
 *   { _id, status, datetime, info: [string], doctor: { name } }
 * datetime is UTC "DD-MM-YYYY hh:mm A"; useActivityLogsController converts it to IST.
 * Rows come newest first.
 */
import { MOCK_DOCTORS, MOCK_PATIENTS, at, mockId } from "./common";
import { LAB_STAFF, listLabRuns, listScans } from "./labResults";

const STAFF = {
  admissionDesk: { id: "ipdmock-staff-neha", name: "Ms. Neha Kulkarni", role: "Admission Desk" },
  nurseStylus: { id: "ipdmock-staff-anjali", name: "Sr. Anjali Pawar", role: "Staff Nurse" },
  nurseTyped: { id: "ipdmock-staff-lincy", name: "Sr. Lincy Mathew", role: "Staff Nurse" },
  labTech: { id: "ipdmock-staff-snehal", name: LAB_STAFF.labTech, role: "Lab Technologist" },
  radTech: { id: "ipdmock-staff-rahul", name: LAB_STAFF.radTech, role: "Radiology Technician" },
  ecgTech: { id: "ipdmock-staff-ajay", name: LAB_STAFF.ecgTech, role: "ECG Technician" },
};

const D = MOCK_DOCTORS;

/** ISO to UTC "DD-MM-YYYY hh:mm A". */
const toUtcStamp = (iso) => {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  const h24 = d.getUTCHours();
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${pad(d.getUTCDate())}-${pad(d.getUTCMonth() + 1)}-${d.getUTCFullYear()} ${pad(h12)}:${pad(d.getUTCMinutes())} ${h24 < 12 ? "AM" : "PM"}`;
};

const ev = (day, clock, status, info, user, module) => ({ day, clock, status, info, user, module });

const labEvents = (patientKey) => {
  const groups = new Map();
  listLabRuns(patientKey).forEach((runItem) => {
    const key = runItem.certifiedAt;
    if (!groups.has(key)) groups.set(key, { ...runItem, names: [] });
    groups.get(key).names.push(runItem.serviceName);
  });
  return Array.from(groups.values()).map((g) =>
    ev(
      g.certifiedDay,
      g.reported,
      "Lab Results Received",
      [...g.names, "Source: Laboratory Information System"],
      STAFF.labTech,
      "labResults"
    )
  );
};

const scanEvents = (patientKey) =>
  listScans(patientKey).map((scan) => {
    let user = STAFF.radTech;
    if (scan.subCategory === "ecg") user = STAFF.ecgTech;
    else if (scan.by === D.nikhil.name) user = D.nikhil;
    return ev(scan.day, scan.clock, "Scan Result Uploaded", [scan.name, `Reported by ${scan.by}`], user, "scanResults");
  });

const STYLUS = () => {
  const p = MOCK_PATIENTS.stylus;
  const hw = "Entry mode: Handwritten (stylus)";
  return [
    ev("2026-12-01", "9:40 AM", "Patient Admitted", [`Admission No: ${p.admissionNo}`, `UHID: ${p.uhid}`, `Admitting Consultant: ${D.arjun.name} (General Surgery)`, `Provisional Diagnosis: ${p.primaryDiagnosis}`], STAFF.admissionDesk, "admission"),
    ev("2026-12-01", "9:48 AM", "Bed Allotted", [`Ward: ${p.ward.title}`, `Bed: ${p.room.title}`], STAFF.admissionDesk, "admission"),
    ev("2026-12-01", "10:30 AM", "Admission Assessment Written", [hw, "Pages: 2"], D.arjun, "assessment"),
    ev("2026-12-01", "10:44 AM", "Admission Assessment Digitized", ["Handwritten pages converted to the structured assessment", "Reviewed and saved by the consultant"], D.arjun, "assessment"),
    ev("2026-12-01", "11:10 AM", "Medical Records Uploaded", ["Previous Prescription: Diabetology OPD", "Outside Lab Report: LFT and CBC", "Outside USG Abdomen Report"], STAFF.nurseStylus, "records"),
    ev("2026-12-01", "3:45 PM", "Medical Record Uploaded", ["Insurance Pre-Authorisation Approval"], STAFF.admissionDesk, "records"),
    ev("2026-12-01", "7:30 PM", "Progress Note Written", ["Evening round", hw], D.sana, "progress"),
    ev("2026-12-01", "7:42 PM", "Progress Note Digitized", ["Evening round note digitized and saved"], D.sana, "progress"),
    ev("2026-12-02", "8:15 AM", "Progress Note Written", ["Morning round", hw], D.arjun, "progress"),
    ev("2026-12-02", "8:28 AM", "Progress Note Digitized", ["Morning round note digitized and saved"], D.arjun, "progress"),
    ev("2026-12-02", "9:00 AM", "Cross Referral Sent", [`To: ${D.nikhil.name} (Cardiology)`, "Reason: Pre-operative cardiac fitness for ERCP and laparoscopic cholecystectomy", "Priority: Routine"], D.arjun, "crossReferral"),
    ev("2026-12-02", "11:05 AM", "Cross Referral Responded", [`From: ${D.nikhil.name} (Cardiology)`, "Opinion: Fit for procedure under anaesthesia, ASA II", "Advice: Continue Telmisartan 40 mg, monitor blood pressure"], D.nikhil, "crossReferral"),
    ev("2026-12-02", "11:35 AM", "Medical Record Uploaded", ["Consent Form: ERCP"], D.sana, "records"),
    ev("2026-12-02", "3:20 PM", "OT Note Written", ["Procedure: ERCP with CBD stone extraction and stenting", `Operating Surgeon: ${D.vivek.name}`, `Anaesthetist: ${D.meera.name}`, hw], D.vivek, "otNotes"),
    ev("2026-12-02", "3:36 PM", "OT Note Digitized", ["ERCP note digitized and saved"], D.vivek, "otNotes"),
    ev("2026-12-03", "8:10 AM", "Progress Note Written", ["Morning round, post ERCP day 1", hw], D.arjun, "progress"),
    ev("2026-12-03", "8:22 AM", "Progress Note Digitized", ["Morning round note digitized and saved"], D.arjun, "progress"),
    ev("2026-12-03", "9:20 AM", "Consultant Note Written", [`Post ERCP review by ${D.vivek.name} (Gastroenterology)`, hw], D.vivek, "consultantNotes"),
    ev("2026-12-03", "9:31 AM", "Consultant Note Digitized", ["Consultant note digitized and saved"], D.vivek, "consultantNotes"),
    ev("2026-12-03", "4:05 PM", "Medical Record Uploaded", ["Consent Form: Laparoscopic Cholecystectomy"], D.sana, "records"),
    ev("2026-12-03", "6:40 PM", "Progress Note Edited", ["Morning round note updated", "Plan: laparoscopic cholecystectomy on 4 Dec, nil by mouth after midnight"], D.arjun, "progress"),
    ev("2026-12-04", "8:00 AM", "Progress Note Written", ["Pre-operative round", hw], D.arjun, "progress"),
    ev("2026-12-04", "8:11 AM", "Progress Note Digitized", ["Pre-operative note digitized and saved"], D.arjun, "progress"),
    ev("2026-12-04", "12:40 PM", "OT Note Written", ["Procedure: Laparoscopic cholecystectomy", `Operating Surgeon: ${D.arjun.name}`, `Assistant Surgeon: ${D.rohan.name}`, `Anaesthetist: ${D.meera.name}`, hw], D.arjun, "otNotes"),
    ev("2026-12-04", "1:02 PM", "OT Note Digitized", ["Laparoscopic cholecystectomy note digitized and saved"], D.arjun, "otNotes"),
    ev("2026-12-04", "1:15 PM", "Specimen Sent for Histopathology", ["Gallbladder with calculi", "Container: 10 percent formalin"], D.priyaNurse, "labResults"),
    ev("2026-12-04", "6:30 PM", "Progress Note Written", ["Post-operative evening round", hw], D.sana, "progress"),
    ev("2026-12-04", "6:41 PM", "Progress Note Digitized", ["Post-operative note digitized and saved"], D.sana, "progress"),
    ev("2026-12-05", "8:10 AM", "Progress Note Written", ["Morning round, post-operative day 1", hw], D.arjun, "progress"),
    ev("2026-12-05", "8:21 AM", "Progress Note Digitized", ["Morning round note digitized and saved"], D.arjun, "progress"),
    ev("2026-12-06", "8:05 AM", "Progress Note Written", ["Morning round, post-operative day 2", hw], D.arjun, "progress"),
    ev("2026-12-06", "8:16 AM", "Progress Note Digitized", ["Morning round note digitized and saved"], D.arjun, "progress"),
    ev("2026-12-06", "9:40 AM", "Consultant Note Written", [`Stent follow-up plan by ${D.vivek.name}`, "Stent removal planned after 6 weeks", hw], D.vivek, "consultantNotes"),
    ev("2026-12-06", "9:52 AM", "Consultant Note Digitized", ["Consultant note digitized and saved"], D.vivek, "consultantNotes"),
    ev("2026-12-07", "8:00 AM", "Progress Note Written", ["Morning round, post-operative day 3", hw], D.arjun, "progress"),
    ev("2026-12-07", "8:12 AM", "Progress Note Digitized", ["Morning round note digitized and saved"], D.arjun, "progress"),
    ev("2026-12-07", "11:30 AM", "Discharge Summary Drafted", ["Version: Draft 1", "Planned discharge: 8 Dec 2026", hw], D.sana, "dischargeSummary"),
    ev("2026-12-07", "11:48 AM", "Discharge Summary Digitized", ["Draft 1 digitized and saved"], D.sana, "dischargeSummary"),
    ev("2026-12-07", "12:10 PM", "Lab Results Added to Discharge Summary", ["Liver Function Test: 6 tests", "Complete Blood Count: 2 tests", "Serum Amylase and Lipase: 2 tests", "Glycated Haemoglobin (HbA1c): 1 test"], D.sana, "labResults"),
    ev("2026-12-07", "12:25 PM", "Discharge Summary Edited", ["Discharge medications and follow-up advice updated"], D.arjun, "dischargeSummary"),
  ];
};

const TYPED = () => {
  const p = MOCK_PATIENTS.typed;
  const tf = "Entry mode: Typed form";
  return [
    ev("2026-11-30", "6:15 PM", "Patient Admitted", [`Admission No: ${p.admissionNo}`, `UHID: ${p.uhid}`, `Admitting Consultant: ${D.kavya.name} (General Surgery)`, `Provisional Diagnosis: ${p.primaryDiagnosis}`], STAFF.admissionDesk, "admission"),
    ev("2026-11-30", "6:22 PM", "Bed Allotted", [`Ward: ${p.ward.title}`, `Bed: ${p.room.title}`], STAFF.admissionDesk, "admission"),
    ev("2026-11-30", "6:55 PM", "Medical Record Uploaded", ["Wound Photograph: Day 0 (on admission)"], D.kavya, "records"),
    ev("2026-11-30", "7:10 PM", "Admission Assessment Created", [tf, "Sections: History, Examination, Wound Assessment, Plan"], D.kavya, "assessment"),
    ev("2026-11-30", "7:45 PM", "Medical Records Uploaded", ["Previous Prescription: Endocrinology OPD", "Outside Lab Report: HbA1c and RBS", "Outside X-Ray Left Foot"], STAFF.nurseTyped, "records"),
    ev("2026-11-30", "10:30 PM", "Progress Note Created", ["Night round", tf], D.sana, "progress"),
    ev("2026-12-01", "8:35 AM", "Medical Record Uploaded", ["Consent Form: Incision and Drainage"], D.kavya, "records"),
    ev("2026-12-01", "11:45 AM", "Cross Referral Sent", [`To: ${D.farah.name} (Endocrinology)`, "Reason: Uncontrolled type 2 diabetes (HbA1c 10.4 percent) and hypothyroidism, peri-operative glycaemic control", "Priority: Urgent"], D.kavya, "crossReferral"),
    ev("2026-12-01", "11:50 AM", "OT Note Created", ["Procedure: Incision and drainage with wound debridement, left foot", `Operating Surgeon: ${D.kavya.name}`, `Assistant Surgeon: ${D.rohan.name}`, `Anaesthetist: ${D.meera.name}`, tf], D.kavya, "otNotes"),
    ev("2026-12-01", "3:20 PM", "Cross Referral Responded", [`From: ${D.farah.name} (Endocrinology)`, "Advice: Basal-bolus insulin, target RBS 140 to 180 mg/dL", "Advice: Increase Thyroxine to 75 mcg once daily"], D.farah, "crossReferral"),
    ev("2026-12-01", "4:15 PM", "Medical Record Uploaded", ["Insurance Pre-Authorisation Approval"], STAFF.admissionDesk, "records"),
    ev("2026-12-01", "6:00 PM", "Progress Note Created", ["Post-operative evening round", tf], D.sana, "progress"),
    ev("2026-12-02", "8:10 AM", "Progress Note Created", ["Morning round, post-operative day 1", tf], D.kavya, "progress"),
    ev("2026-12-02", "11:00 AM", "Progress Note Edited", ["Dressing plan updated: daily povidone-iodine dressing with wound irrigation"], D.kavya, "progress"),
    ev("2026-12-03", "8:15 AM", "Progress Note Created", ["Morning round, post-operative day 2", tf], D.kavya, "progress"),
    ev("2026-12-03", "10:00 AM", "Consultant Note Created", [`Endocrinology follow-up by ${D.farah.name}`, "Insulin doses titrated", tf], D.farah, "consultantNotes"),
    ev("2026-12-03", "5:00 PM", "Progress Note Edited", ["Antibiotic changed to Linezolid as per pus culture sensitivity"], D.kavya, "progress"),
    ev("2026-12-04", "8:10 AM", "Progress Note Created", ["Morning round, post-operative day 3", tf], D.kavya, "progress"),
    ev("2026-12-04", "11:05 AM", "Medical Record Uploaded", ["Wound Photograph: Day 4 (post debridement)"], D.ananya, "records"),
    ev("2026-12-04", "11:30 AM", "Consultant Note Created", [`Plastic surgery review by ${D.ananya.name}`, "Wound bed healthy, fit for split-thickness skin graft", tf], D.ananya, "consultantNotes"),
    ev("2026-12-04", "5:35 PM", "Medical Record Uploaded", ["Consent Form: Split-thickness Skin Graft"], D.ananya, "records"),
    ev("2026-12-05", "12:30 PM", "OT Note Created", ["Procedure: Split-thickness skin grafting, left foot", `Operating Surgeon: ${D.ananya.name}`, `Assistant Surgeon: ${D.kavya.name}`, `Anaesthetist: ${D.meera.name}`, "Donor site: Left thigh", tf], D.ananya, "otNotes"),
    ev("2026-12-05", "6:00 PM", "Progress Note Created", ["Post-operative evening round after skin graft", tf], D.sana, "progress"),
    ev("2026-12-06", "8:10 AM", "Progress Note Created", ["Morning round, post graft day 1", tf], D.kavya, "progress"),
    ev("2026-12-07", "8:10 AM", "Progress Note Created", ["Morning round, post graft day 2", tf], D.kavya, "progress"),
    ev("2026-12-07", "11:00 AM", "Discharge Summary Created", ["Version: Draft 1", "Planned discharge: 9 Dec 2026", tf], D.kavya, "dischargeSummary"),
    ev("2026-12-07", "11:20 AM", "Lab Results Added to Discharge Summary", ["Inflammatory Markers: 2 tests", "Complete Blood Count: 2 tests", "Glycated Haemoglobin (HbA1c): 1 test", "Renal Function Test: 2 tests"], D.kavya, "labResults"),
    ev("2026-12-07", "11:40 AM", "Discharge Summary Edited", ["Insulin regimen and wound care advice updated"], D.kavya, "dischargeSummary"),
  ];
};

/** Activity log rows for a patient, newest first. */
export const buildActivityLogs = (patientKey) => {
  const key = MOCK_PATIENTS[patientKey] ? patientKey : "stylus";
  const patient = MOCK_PATIENTS[key];
  const manual = key === "typed" ? TYPED() : STYLUS();
  const events = [...manual, ...labEvents(key), ...scanEvents(key)]
    .map((e) => ({ ...e, iso: at(e.day, e.clock) }))
    .sort((a, b) => (a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : 0));

  return events
    .map((e, i) => ({
      _id: mockId("log", key, i + 1),
      admissionId: patient.admissionId,
      patientId: patient.patientId,
      module: e.module,
      status: e.status,
      datetime: toUtcStamp(e.iso),
      createdAt: e.iso,
      info: e.info,
      doctor: { _id: e.user.id, name: e.user.name, role: e.user.role },
    }))
    .reverse();
};
