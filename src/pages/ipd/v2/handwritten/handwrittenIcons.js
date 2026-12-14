/**
 * Icon names used by the handwritten v2 surfaces. Every name is in the INSTALLED Tesseract
 * library (tesseract-ui 1.0.6, checked by v2/__tests__/v2KitRules.test.js and by this area's
 * own icon test). Several (e-pen, magicpen, expand-full, sun-fog) are missing from the MCP
 * get_icons manifest, which is a different build; the legacy Stylus screens already render
 * them in production. Linear by default; bulk on tonal icon-only actions and active states.
 */
export const HW_ICONS = Object.freeze({
  pen: "e-pen",
  type: "type-text-square",
  digitize: "magicpen",
  digital: "ai-document",
  expand: "expand-full",
  close: "close-square",
  back: "chevron-left",
  letterhead: "note-2",
  save: "check-mark---tick",
  edit: "edit",
  print: "printer",
  download: "download-arrow",
  repeat: "repeat", // "repeat-arrow" has no bulk glyph on the CDN (blank tonal button)
  delete: "trash",
  add: "plus",
  chevronDown: "chevron-down",
  calendar: "calendar",
  clock: "clock",
  user: "user",
  danger: "danger",
  info: "info-circle",
  refresh: "refresh-arrow",
  morning: "sun-fog",
  afternoon: "sun",
  evening: "sunset",
  night: "moon",
});

export const ALL_HW_ICON_NAMES = Object.freeze(Object.values(HW_ICONS));
