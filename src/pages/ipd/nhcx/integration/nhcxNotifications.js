/**
 * NHCX hospital notification helpers (TAT + payer decisions).
 * Display only — no deadline math.
 */

/** Ant Tag / Badge colour from server `severity` (null → neutral). */
export function notificationSeverityColor(severity) {
  const key = String(severity || "").toLowerCase();
  if (key === "success") return "green";
  if (key === "warning") return "gold";
  if (key === "error") return "red";
  if (key === "info") return "blue";
  return "default";
}

export function isInsurancePlanNotification(type) {
  const key = String(type || "").toUpperCase();
  return key === "INSURANCE_PLAN_RECEIVED" || key === "INSURANCE_PLAN_EMPTY";
}

/**
 * Short list-row hint only — not a forced wizard step.
 * @returns {string}
 */
export function notificationStepHint(type) {
  const key = String(type || "").toUpperCase();
  if (!key) return "";
  if (key.startsWith("INSURANCE_PLAN")) return "Plan";
  if (key.startsWith("TAT_")) return "TAT";
  if (key.includes("QUERIED") || key.endsWith("_QUERY")) return "Query";
  if (key.startsWith("PAYMENT_")) return "Payment";
  if (key.startsWith("CLAIM_")) return "Claim";
  if (key.startsWith("ENHANCEMENT_") || key.startsWith("PREAUTH_")) return "Pre-auth";
  return "";
}

/** Whether clicking should open the episode (insurance-plan types stay on the list). */
export function notificationOpensCase(item) {
  if (!item || isInsurancePlanNotification(item.type)) return false;
  return Boolean(String(item.unique_id || "").trim());
}
