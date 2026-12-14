/**
 * Pure display helpers for the v2 workspace shell (owner: shell). Display only: nothing here
 * feeds a payload, a route or redux.
 */

const MISSING_PART = /^(undefined|null|)$/i;

/**
 * The host builds the ward / bed text as `${ward?.title} - ${room?.title}`, so a patient with no
 * ward reads "undefined - undefined" in legacy. v2 drops the missing parts and returns "" when
 * nothing is left (the fact is then not drawn, as legacy hid an empty pill).
 */
export function cleanWardBed(text) {
  if (text == null) return "";
  return String(text)
    .split(" - ")
    .map((part) => part.trim())
    .filter((part) => !MISSING_PART.test(part))
    .join(" - ");
}

const hasText = (value) => value != null && String(value).trim() !== "";

/**
 * Identity facts in reading order: ID, ward / bed, consultant, admitted on. Facts with no value
 * are not drawn (legacy pills rendered only when truthy).
 */
export function identityFacts({ identifier, identifierLabel = "Patient ID", wardBedNumber, consultant, admittedOn }) {
  const ward = cleanWardBed(wardBedNumber);
  return [
    hasText(identifier) ? { id: "identifier", label: identifierLabel, value: String(identifier) } : null,
    hasText(ward) ? { id: "ward", label: "Ward", value: ward } : null,
    hasText(consultant) ? { id: "consultant", label: "Consultant", value: consultant } : null,
    hasText(admittedOn) ? { id: "admittedOn", label: "Admitted on", value: admittedOn } : null,
  ].filter(Boolean);
}

/**
 * Record-locked notice copy. Same wording as the legacy banner in patientDetails.jsx
 * (renderRecordLockedBanner and the discharge summary lock notice), re-punctuated without the
 * em dash (SPEC 8).
 *
 *   recordLabel  "progress notes" | "the assessment form" | "summary" ...
 *   lockedLabel  label used in the billing-cleared sentence (defaults to recordLabel; the
 *                discharge summary uses "the summary" there, as legacy did)
 *   discharged   true when the patient is discharged (view & print), else billing cleared
 */
export function recordLockedCopy({ recordLabel, lockedLabel, discharged }) {
  return discharged
    ? `Patient discharged: ${recordLabel} is view & print only`
    : `Hospital billing is cleared: ${lockedLabel || recordLabel} is locked (print only)`;
}

/** Antd Tag colour used by legacy getDsStatusColor -> Tesseract Badge colour. */
export function badgeColorForLegacyTag(color) {
  if (color === "green") return "success";
  if (color === "blue") return "primary";
  if (color === "red") return "error";
  if (color === "orange" || color === "gold") return "warning";
  return "neutral";
}

/** Destructive discharge summary overflow keys (red, listed last). */
export const DS_DANGER_KEYS = Object.freeze(["revoke-ds", "cancel-ds"]);

/** Legacy overflow items ({ key, label, onClick }) -> OverflowMenu items, destructive last. */
export function toOverflowItems(actions = []) {
  const items = actions.filter(Boolean).map((action) => ({
    id: action.key,
    label: action.label,
    onClick: action.onClick,
    danger: DS_DANGER_KEYS.includes(action.key),
  }));
  return [...items.filter((item) => !item.danger), ...items.filter((item) => item.danger)];
}
