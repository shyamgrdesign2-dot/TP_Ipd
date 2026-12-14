/**
 * V2 icon registry. Every v2 icon name lives here, so one test (v2Icons.test.js) proves each one
 * exists in the INSTALLED Tesseract icon library (TP_LIBRARY_ICONS of tesseract-ui 1.0.6) or is
 * a library alias (chevron-down). The Tesseract MCP get_icons manifest is a different build and
 * misses some installed names (printer, note-2, info-circle): the installed list is what renders,
 * so it is the authority here. Add a name to V2_ICONS (or SECTION_ICON_RULES) before using it.
 *
 * Variant rule: linear by default; bulk for tonal icon-only action buttons (owner: "blue tonal",
 * two-tone look), section chips and selected / active states. Never hand-drawn SVG, never emoji.
 */

export const V2_ICONS = Object.freeze({
  edit: "edit",
  print: "printer",
  download: "download-arrow",
  // Owner, 09-Dec-2026: the customise icon is linear settings/setting.svg.
  settings: "setting",
  more: "3-dots-more",
  close: "close-square",
  chevronDown: "chevron-down",
  calendar: "calendar",
  clock: "clock",
  empty: "clipboard-text",
  info: "info-circle",
  error: "danger",
  document: "document-text",
  note: "note-2",
  progress: "note-text",
  user: "profile-circle", // the library "user" glyph is an org chart
  team: "profile-2user",
  view: "eye",
  refresh: "refresh-arrow",
  delete: "trash",
  add: "plus",
  search: "search-normal",
  success: "tick-circle",
  cancel: "close-circle",
  doctor: "stethoscope",
  bed: "hospital-bed",
  assessment: "clipboard-tick",
  upload: "document-upload",
  folder: "folder-2",
  activity: "activity",
  lock: "lock",
});

/**
 * Section icon rules, first match wins. Ported verbatim from presentation/ipdSectionIcons.js
 * (copied, not imported: v2 never imports the presentation layer).
 */
export const SECTION_ICON_RULES = Object.freeze([
  [/vital|fluid/i, "heart-rate"],
  [/medication|\bmeds\b|prescription/i, "tablets"], // owner, 09-Dec-2026 (medical/tablets.svg)
  [/lab|investigation/i, "test-tube"],
  [/consultant/i, "health-care"],
  [/post.?op/i, "bandage"],
  [/intra.?op/i, "cardiogram"],
  [/surgery.?team/i, "profile-2user"],
  [/\bot\b|otnotes|operative|surger(y|ies).?detail/i, "surgical-scissors-02"],
  [/diagnosis/i, "diagnosis"],
  [/referral|referring/i, "profile-2user"],
  [/discharge.?advice|follow/i, "calendar-tick"],
  [/discharge.?summary|discharge.?notes/i, "clipboard-export"],
  [/billing|\bbill/i, "receipt-text"],
  [/activity.?log/i, "clock"],
  [/medical.?record/i, "folder-2"],
  [/certificate/i, "document-favorite"],
  [/course/i, "hospital-bed"],
  [/physical|examination/i, "stethoscope"],
  [/functional/i, "wheelchair"],
  [/opd|visit.?history/i, "medical-record"],
  [/history/i, "medical-file"],
  [/treatment|plan/i, "task-square"],
  [/finding|impression/i, "medical-service"], // medical bag (owner, 09-Dec-2026)
  [/complaint/i, "medical:virus"], // symptoms icon, medical/virus.svg (owner, 09-Dec-2026)
  [/basic|patient.?info/i, "personalcard"],
  [/remark|additional/i, "note-2"],
  [/progress/i, "note-text"],
  [/assessment/i, "clipboard-tick"],
  [/prepared/i, "profile-circle"],
]);

/** Icon name for a section title (or several label parts). Falls back to document-text. */
export const sectionIcon = (...labels) => {
  const text = labels.filter(Boolean).join(" ");
  return SECTION_ICON_RULES.find(([pattern]) => pattern.test(text))?.[1] || V2_ICONS.document;
};

/** Every name the registry can hand out (for the validation test). */
export const ALL_V2_ICON_NAMES = Object.freeze(
  Array.from(new Set([...Object.values(V2_ICONS), ...SECTION_ICON_RULES.map(([, name]) => name)])),
);
