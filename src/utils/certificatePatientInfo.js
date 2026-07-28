import { resolvePatientInfoForPdf } from "../hooks/useTpmlReferenceId";
import { store } from "../redux/store";

const firstNonEmpty = (...values) =>
  values.find(
    (value) =>
      value !== null &&
      value !== undefined &&
      String(value).trim() !== "" &&
      String(value).trim().toLowerCase() !== "undefined" &&
      String(value).trim().toLowerCase() !== "null"
  ) || "";

const samePatient = (ipdPatientDetails, patient_data) => {
  if (!ipdPatientDetails || !patient_data) return false;
  const ipdId = String(
    firstNonEmpty(
      ipdPatientDetails.patient_unique_id,
      ipdPatientDetails.details?.id,
      ipdPatientDetails.details?.pm_pid
    )
  );
  const opdId = String(
    firstNonEmpty(
      patient_data.patient_unique_id,
      patient_data.pm_pid,
      patient_data.pm_id,
      patient_data?.details?.id,
      patient_data?.details?.pm_pid
    )
  );
  if (!ipdId || !opdId) return false;
  return ipdId === opdId;
};

const hasAdmissionContext = (patientDetails) =>
  Boolean(
    patientDetails?.admissionId ||
      patientDetails?.admittedOn ||
      patientDetails?.ward?.title ||
      patientDetails?.doctor?.name
  );

/**
 * Maps OPD certificate patient_data into IPD patientDetails shape
 * so getPatientInformation / useResolvedPatientInfo work like discharge summary.
 */
export const mapOpdPatientDataToPatientDetails = (patient_data) => {
  if (!patient_data || typeof patient_data !== "object") {
    return null;
  }

  const patientId = firstNonEmpty(
    patient_data.pm_pid,
    patient_data.patient_unique_id,
    patient_data.pm_id
  );

  const mrnNo = firstNonEmpty(
    patient_data.tpml_refrence_id,
    patient_data.tpml_reference_id,
    patient_data.mrno,
    patient_data.uhid
  );

  const doctor =
    patient_data.doctor?.name
      ? patient_data.doctor
      : firstNonEmpty(patient_data.doctorName, patient_data.doctor_name)
      ? { name: firstNonEmpty(patient_data.doctorName, patient_data.doctor_name) }
      : undefined;

  const ward =
    patient_data.ward ||
    (patient_data.wardTitle || patient_data.ward_title
      ? { title: patient_data.wardTitle || patient_data.ward_title }
      : undefined);
  const room =
    patient_data.room ||
    (patient_data.roomTitle || patient_data.bedTitle || patient_data.bed_no
      ? {
          title:
            patient_data.roomTitle ||
            patient_data.bedTitle ||
            patient_data.bed_no,
        }
      : undefined);

  return {
    patient_unique_id: patient_data.patient_unique_id,
    admissionId: patient_data.admissionId || patient_data.admission_id || "",
    admissionNo: patient_data.admissionNo || patient_data.admission_no || "",
    admittedOn: patient_data.admissionDate || patient_data.admittedOn || "",
    dischargedAt: patient_data.dischargeDate || patient_data.dischargedAt || "",
    dischargeNo:
      patient_data.dischargeSummaryNo ||
      patient_data.dischargeNo ||
      patient_data.discharge_no ||
      "",
    mrno: mrnNo,
    doctor,
    ward,
    room,
    metadata: {
      payer: patient_data.payer || "",
      payerType: patient_data.payerType || "",
      abhaId: patient_data.abhaId || patient_data.abha_address || "",
      abhaRegistrationNumber:
        patient_data.abhaRegistrationNumber || patient_data.abha_number || "",
      pmjayId: patient_data.pmjayId || patient_data.pmjay_id || "",
    },
    details: {
      id: patientId,
      pm_pid: patient_data.pm_pid,
      name: firstNonEmpty(patient_data.pm_fullname, patient_data.patient_name),
      age: firstNonEmpty(patient_data.ageYears, patient_data.age),
      contact: firstNonEmpty(
        patient_data.pm_contact_no,
        patient_data.contactNumber,
        patient_data.patient_contact
      ),
      gender: firstNonEmpty(patient_data.pm_gender, patient_data.gender),
      address: firstNonEmpty(
        patient_data.patient_address,
        patient_data.pm_address,
        patient_data.address
      ),
      bloodGroup: firstNonEmpty(
        patient_data.pm_blood_group,
        patient_data.patient_blood_group,
        patient_data.bloodGroup
      ),
      mrno: mrnNo,
      uhid: patient_data.uhid,
      abha_address: patient_data.abha_address || patient_data.abhaId,
      abha_number:
        patient_data.abha_number || patient_data.abhaRegistrationNumber,
      pmjay_id: patient_data.pmjay_id || patient_data.pmjayId,
      dob: patient_data.DOB || patient_data.pm_dob,
    },
  };
};

/**
 * Prefer full IPD patientDetails (route / Redux) when it matches the certificate patient.
 */
export const resolveCertificatePatientDetails = ({
  patientDetails,
  patient_data,
  storePatientDetails,
} = {}) => {
  if (hasAdmissionContext(patientDetails)) {
    return patientDetails;
  }

  const fromStore =
    storePatientDetails || store.getState()?.ipd?.patientDetails;
  if (
    hasAdmissionContext(fromStore) &&
    samePatient(fromStore, patient_data || patientDetails)
  ) {
    return fromStore;
  }

  if (hasAdmissionContext(patient_data) && patient_data?.details) {
    return patient_data;
  }

  return mapOpdPatientDataToPatientDetails(patient_data);
};

export const resolveCertificatePatientInfo = async (
  patient_data,
  patientDetails
) => {
  const resolved = resolveCertificatePatientDetails({
    patientDetails,
    patient_data,
  });
  if (!resolved) return undefined;
  return resolvePatientInfoForPdf(resolved);
};
