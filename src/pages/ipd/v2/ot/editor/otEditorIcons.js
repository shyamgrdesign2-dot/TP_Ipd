/**
 * Icon names used by the v2 OT Notes editor (ot-editor). Section chips come from the kit
 * registry (sectionIcon); the literal names below were checked with the Tesseract MCP get_icons
 * and against the INSTALLED library by __tests__/OtNotesEditorV2.test.jsx.
 * Candidates for the kit registry (promote_to_kit): back, autofill.
 */
import { V2_ICONS, sectionIcon } from "../../kit";

export const OT_EDITOR_ICONS = Object.freeze({
  back: "arrow-left",
  autofill: "copy",
  customise: V2_ICONS.settings,
  filledBy: V2_ICONS.user,
  customModule: V2_ICONS.document,
  addCustom: V2_ICONS.add,
});

/** Section chip icon for an OT form section (by id first, then title). */
export const otSectionIcon = (section) => {
  switch (section?.id) {
    case "surgeryDetails":
      return sectionIcon("surgery details");
    case "surgeryTeam":
      return sectionIcon("surgery team");
    case "operativeNotes":
      return sectionIcon("operative");
    case "intraOperativeNotes":
      return sectionIcon("intra operative");
    case "postOperativeNotes":
      return sectionIcon("post operative");
    default:
      return sectionIcon(section?.title) || OT_EDITOR_ICONS.customModule;
  }
};

/** Every literal name above, for the installed-library test. */
export const ALL_OT_EDITOR_ICON_NAMES = Object.freeze(["arrow-left", "copy"]);
