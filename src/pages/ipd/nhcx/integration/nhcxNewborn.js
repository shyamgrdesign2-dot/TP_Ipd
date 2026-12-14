import dayjs from "dayjs";

export const NEWBORN_GENDERS = ["male", "female", "other", "unknown"];

export function wirePatientDob(source = {}) {
  const raw = source.dob || source.dateOfBirth || source.date_of_birth || source.pm_dob || "";
  if (!raw) return "";
  const parsed = dayjs(raw);
  return parsed.isValid() ? parsed.format("YYYY-MM-DD") : "";
}

export const NEWBORN_PARENT_RELATIONS = ["mother", "father"];

/** Child-linked newborn: the baby is its own patient; parents come from tbl_patient_relation. */
export function isLinkedNewborn(input = {}) {
  return Boolean(input?.is_newborn && input?.parent_patient_unique_id);
}

export function newbornAdmissionError(input = {}, now = dayjs()) {
  if (!input?.is_newborn) return "";
  if (isLinkedNewborn(input)) {
    return NEWBORN_PARENT_RELATIONS.includes(input.parent_relation) ? "" : "Select the beneficiary parent";
  }
  if (!String(input.child_name || "").trim()) return "Enter the child's name";
  const gender = String(input.child_gender || "").toLowerCase();
  if (!NEWBORN_GENDERS.includes(gender)) return "Select the child's gender";
  const dob = String(input.child_dob || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return "Enter the child's date of birth";
  if (dob > now.format("YYYY-MM-DD")) return "Child date of birth cannot be in the future";
  const index = Number(input.child_index);
  if (!Number.isInteger(index) || index < 1) return "Child index must be 1 or more";
  return "";
}

export function admissionNewbornBody(input = {}) {
  if (!input?.is_newborn) return null;
  /* Linked: the backend fills the child's details from the patient master. */
  if (isLinkedNewborn(input)) {
    return {
      is_newborn: true,
      parent_patient_unique_id: String(input.parent_patient_unique_id),
      parent_relation: input.parent_relation,
    };
  }
  return {
    is_newborn: true,
    child_name: String(input.child_name || "").trim(),
    child_gender: String(input.child_gender || "").toLowerCase(),
    child_dob: String(input.child_dob),
    child_index: Number(input.child_index) || 1,
  };
}

export function isNewbornCase(source = {}) {
  const bag = source?.newborn || source?.meta?.newborn;
  return bag?.is_newborn === true || source?.is_newborn === true;
}

export function birthProofError(proof) {
  const code = String(proof?.code || "");
  if (code !== "BCF" && code !== "DCB") return "Upload a birth certificate (BCF) or discharge card of birth (DCB)";
  if (!proof?.url) return "Upload a birth certificate (BCF) or discharge card of birth (DCB)";
  return "";
}

export function wireBirthProof(proof) {
  if (birthProofError(proof)) return null;
  return {
    code: proof.code,
    url: proof.url,
    ...(proof.contentType ? { contentType: proof.contentType } : {}),
    ...(proof.name ? { name: proof.name } : {}),
    ...(proof.fileName ? { fileName: proof.fileName } : {}),
  };
}

/** Warn only: this baby (its own patient id) already has an open NHCX case. Twins are separate babies. */
export function twinEpisodeWarning({ childId, episodes = [] } = {}) {
  if (!childId) return "";
  const hit = (episodes || []).find((row) => {
    const sameChild = String(row.patientId || row.patient_unique_id || row.patientUniqueId || "") === String(childId);
    const status = String(row.overall_status || "").toLowerCase();
    const closed = status === "completed" || status === "closed";
    const deleted = row.is_delete === 1 || row.is_delete === true;
    return sameChild && row.newborn && !closed && !deleted;
  });
  return hit ? "This baby already has an open NHCX case" : "";
}

/** Default beneficiary: the last case's parent (if still linked), else the mother, else the first parent. */
export function defaultBeneficiary(np = {}) {
  const parents = Array.isArray(np?.parents) ? np.parents : [];
  const lastId = np?.last_beneficiary?.parent_patient_unique_id;
  return (
    parents.find((p) => lastId && String(p.patient_unique_id) === String(lastId))
    || parents.find((p) => p.relation === "mother")
    || parents[0]
    || null
  );
}

export function relationLabel(relation) {
  const value = String(relation || "");
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
}

/** "Beneficiary: Pooja Devi (Mother)"; legacy cases have no relation. */
export function beneficiaryLabel(newborn, patientName) {
  const name = String(patientName || "").trim();
  if (!name) return "";
  const relation = relationLabel(newborn?.parent_relation);
  return relation ? `Beneficiary: ${name} (${relation})` : `Beneficiary: ${name}`;
}

/** Whole years from a YYYY-MM-DD dob (undefined when unknown). */
export function ageFromDob(dob, now = dayjs()) {
  const parsed = dob ? dayjs(dob) : null;
  if (!parsed || !parsed.isValid()) return undefined;
  const years = now.diff(parsed, "year");
  return years >= 0 ? years : undefined;
}

/** Admission identity of the beneficiary parent for a linked newborn case. */
export function beneficiaryAdmissionFields(parent = {}) {
  const age = ageFromDob(parent.dob);
  return {
    patientName: parent.name || "",
    mobile: parent.mobile || "",
    gender: parent.gender || "",
    ...(age != null ? { age } : {}),
    ...(parent.dob ? { dob: parent.dob } : {}),
  };
}
