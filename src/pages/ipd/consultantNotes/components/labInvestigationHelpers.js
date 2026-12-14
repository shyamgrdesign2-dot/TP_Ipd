/**
 * labInvestigationHelpers: pure row rules of the consultant notes Lab Investigation table, shared
 * by the legacy view (components/LabInvestigationTable.jsx) and the v2 view
 * (v2/consultant/preview/ConsultantNoteBodyV2.jsx).
 * Moved VERBATIM from LabInvestigationTable.jsx lines 4-24 (getRecurringDetails) and 83-91 (the
 * row mapping, minus the JSX RecurringSummary cell, which each view renders) at git HEAD
 * 69d3d75dc.
 * Do not edit behaviour here. Presentation lives in the views.
 */
export const getRecurringDetails = (item = {}) => {
  const recurring = item.recurring || {};
  const enabled = item.isRecurringService ?? recurring.enabled;
  if (!enabled) return null;

  const intervalValue =
    item.recurringIntervalValue ?? recurring.intervalValue ?? "";
  const intervalUnit =
    item.recurringIntervalUnitName ??
    item.recurringIntervalUnitLabel ??
    recurring.intervalUnitName ??
    recurring.intervalUnitLabel ??
    "";
  const duration = item.recurringDuration ?? recurring.duration ?? "";

  return {
    intervalValue,
    intervalUnit,
    duration,
  };
};

/** One table row: { key, investigation, recurringDetails, notes }. */
export const toLabInvestigationRow = (item, index) => {
  const recurringDetails = getRecurringDetails(item);

  return {
    key: item.key || item.id || index,
    investigation: item.name || item.investigation || item.testName || "",
    recurringDetails,
    notes: item.notes || item.instructions || item.remarks || "",
  };
};

/** "Every" text of a recurring row (RecurringSummary in the legacy view). */
export const recurringFrequency = (details) =>
  [details.intervalValue, details.intervalUnit].filter(Boolean).join(" ");
