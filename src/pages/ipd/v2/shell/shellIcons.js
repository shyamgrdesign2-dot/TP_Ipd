/**
 * Shell icon names (owner: shell). Every name here exists in the INSTALLED Tesseract library
 * (tesseract-ui 1.0.6); shell/__tests__/shellIcons.test.js proves it. The rail names reuse the
 * section-icon vocabulary of kit/icons.js so a tab and its section chips read the same.
 *
 * Variant rule: SecondarySidebar draws rail icons linear and the active one bulk; ActionIcon
 * draws bulk (tonal icon-only buttons).
 */

export const SHELL_ICONS = Object.freeze({
  back: "arrow-left3",
  add: "plus",
  fallback: "document-text",
});

/** One distinct icon per workspace tab (IPD.PATIENT_DETAILS_MENU ids). Never repeated. */
export const RAIL_ICON_BY_ID = Object.freeze({
  assessment: "clipboard-tick",
  progress: "note-text",
  consultantNotes: "health-care",
  otNotes: "surgical-scissors-02",
  crossReferral: "profile-2user",
  labResults: "test-tube",
  records: "folder-2",
  activityLogs: "activity",
  billing: "receipt-text",
  dischargeSummary: "clipboard-export",
  opd: "medical-record",
  certificate: "document-favorite",
});

export const railIconFor = (id) => RAIL_ICON_BY_ID[id] || SHELL_ICONS.fallback;

export const ALL_SHELL_ICON_NAMES = Object.freeze(
  Array.from(new Set([...Object.values(SHELL_ICONS), ...Object.values(RAIL_ICON_BY_ID)])),
);
