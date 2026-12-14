/**
 * Icon names used only by the v2 Progress Notes editor (progress-editor). Each one is checked
 * against the INSTALLED Tesseract library by __tests__/ProgressNotesEditorV2.test.jsx, the same
 * way the kit registry is. Names already in the kit come from V2_ICONS / sectionIcon().
 * Both literal names were checked with the Tesseract MCP get_icons and the installed list.
 * Candidates for the kit registry (promote_to_kit): back, autofill.
 */
import { V2_ICONS, sectionIcon } from "../../kit";

export const EDITOR_ICONS = Object.freeze({
  back: "arrow-left",
  autofill: "copy",
  customise: V2_ICONS.settings,
  filledBy: V2_ICONS.user,
  customModule: V2_ICONS.document,
});

/** Section chip icon for a form section (by id first, then title). */
export const editorSectionIcon = (section) => {
  switch (section?.id) {
    case "chiefComplaint":
      return sectionIcon("complaint");
    case "findings":
      return sectionIcon("findings");
    case "vitals":
      return sectionIcon("vitals");
    case "examinations":
      return sectionIcon("examination");
    case "additionalRemarks":
      return sectionIcon("remarks");
    default:
      return sectionIcon(section?.title) || EDITOR_ICONS.customModule;
  }
};

/** Every literal name above, for the installed-library test. */
export const ALL_EDITOR_ICON_NAMES = Object.freeze(["arrow-left", "copy"]);
