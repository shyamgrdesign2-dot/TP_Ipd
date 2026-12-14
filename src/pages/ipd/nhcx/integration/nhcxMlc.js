/**
 * Medico Legal Case (Admission Details 100020, link 100076).
 * NHCX allows Yes only on a package whose plan asks for an MLC/FIR document;
 * the document is then mandatory, on the pre-auth only. Each package has its own
 * code (from the API, never hardcoded). With No the backend doesn't send it.
 */
import { ADMISSION_DETAILS_QUESTIONNAIRE_ID } from "./nhcxEmergency";

export const MEDICO_LEGAL_LINK_ID = "100076";
export const MEDICO_LEGAL_YES = "Yes";
export const MEDICO_LEGAL_NO = "No";
export const MLC_NOT_ALLOWED_MESSAGE =
  "Medico Legal Case can be Yes only for a package whose plan requires an MLC/FIR document";

/** The answer from an answers bag: { [questionnaire_id]: { [link_id]: value } }. */
export function medicoLegalAnswer(bag = {}) {
  const groups = bag && typeof bag === "object" ? bag : {};
  return groups[ADMISSION_DETAILS_QUESTIONNAIRE_ID]?.[MEDICO_LEGAL_LINK_ID]
    ?? Object.values(groups).map((group) => group?.[MEDICO_LEGAL_LINK_ID]).find((v) => v != null && v !== "");
}

export function isMedicoLegalCase(bag) {
  return String(medicoLegalAnswer(bag) ?? "").trim().toLowerCase() === "yes";
}

/** Every package of a get-patient-insurance-plan response. */
export function planPackagesOf(plan) {
  return (plan?.insurance_plans || []).flatMap((ip) => (ip.categories || []).flatMap((c) => c.packages || []));
}

/**
 * The backend's `mlc` object, from any package rows that carry mlc_applicable
 * (select-patient-package-plan or the plan). `known` = false while a selected
 * package has no such row yet: nothing is locked then.
 */
export function mlcForPackages(packageCodes, packageRows) {
  const codes = (Array.isArray(packageCodes) ? packageCodes : []).filter(Boolean);
  const rows = Array.isArray(packageRows) ? packageRows : [];
  const found = codes.map((code) => rows.find(
    (row) => row?.package_code === code && typeof row?.mlc_applicable === "boolean",
  ));
  const mlcRows = found.filter((row) => row?.mlc_applicable);
  return {
    known: codes.length > 0 && found.every(Boolean),
    allowed: mlcRows.length > 0,
    packages: mlcRows.map((row) => row.package_code),
    documents: mlcRows.flatMap((row) => (row.mlc_documents || []).map((doc) => ({
      package_code: row.package_code,
      code: doc.code,
      name: doc.name,
    }))),
  };
}

/** Uploads are kept under `${package_code}:${code}`, as package documents are. */
export function mlcUploadOf(doc, uploads) {
  return uploads?.[`${doc.package_code}:${doc.code}`] || null;
}

/** A package's pre-auth documents plus its uploaded MLC document(s), on a Yes. */
export function withMlcDocuments(documents, packageCode, { isMlcCase, mlc, uploads }) {
  if (!isMlcCase) return documents;
  const extra = (mlc?.documents || [])
    .filter((doc) => doc.package_code === packageCode)
    .map((doc) => mlcUploadOf(doc, uploads))
    .filter((file) => file?.url && !/^https?:/i.test(String(file.url)))
    .map(({ code, name, contentType, fileName, url }) => ({ code, name, contentType, fileName, url }));
  const extraCodes = extra.map((doc) => doc.code);
  return [...(documents || []).filter((doc) => !extraCodes.includes(doc.code)), ...extra];
}

/** Why a pre-auth can't go with this answer; "" when it can. */
export function mlcPreAuthError({ isMlcCase, mlc, uploads }) {
  if (!isMlcCase || !mlc?.known) return "";
  if (!mlc.allowed) return MLC_NOT_ALLOWED_MESSAGE;
  const missing = mlc.documents.filter((doc) => !mlcUploadOf(doc, uploads)?.url);
  return missing.length ? `Upload: ${missing.map((doc) => doc.name).join(", ")}` : "";
}
