/**
 * InPatients list rows for the two demo patients (GET /patients response items).
 * Shape follows formatPatientsForTable (src/pages/ipd/inPatients/staticData.js) and the
 * patientDetails fields the workspace reads from router state.
 */
import { MOCK_PATIENTS } from "./common";

const clone = (value) => JSON.parse(JSON.stringify(value));

export const buildPatientRow = (patientKey) => {
  const p = MOCK_PATIENTS[patientKey];
  if (!p) return null;
  return clone({
    _id: p.admissionDocId,
    admissionId: p.admissionId,
    admissionNo: p.admissionNo,
    mrno: p.uhid,
    uhid: p.uhid,
    patient_unique_id: p.patientId,
    details: {
      id: p.patientId,
      name: p.name,
      gender: p.gender,
      age: p.age,
      dob: p.dob,
      contact: p.contact,
      phone: p.contact,
      email: p.email,
      address: p.address,
      bloodGroup: p.bloodGroup,
      uhid: p.uhid,
      mrno: p.uhid,
      patient_unique_id: p.patientId,
    },
    ward: p.ward,
    room: p.room,
    bed: p.room.title,
    doctor: { id: p.doctor.id, name: p.doctor.name },
    doctorId: p.doctor.id,
    primaryConsultant: {
      id: p.doctor.id,
      name: p.doctor.name,
      role: p.doctor.role,
      speciality: p.doctor.department,
    },
    department: p.department,
    admittedOn: p.admittedOn,
    admissionDate: p.admittedOn,
    attendant: p.attendant,
    insurance: p.insurance,
    referral: false,
    isDischarged: false,
    isIntimateDischarged: false,
    sentForApproval: false,
    isDischargePlanned: false,
    createdAt: p.admittedOn,
    updatedAt: p.admittedOn,
  });
};

/** Rows for the active InPatients bucket, filtered by the list search text. */
export const buildPatientRows = ({ search = "" } = {}) => {
  const term = String(search || "").trim().toLowerCase();
  return Object.keys(MOCK_PATIENTS)
    .map(buildPatientRow)
    .filter((row) => {
      if (!term) return true;
      return [row.details.name, row.details.contact, row.uhid, row.admissionNo]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });
};
