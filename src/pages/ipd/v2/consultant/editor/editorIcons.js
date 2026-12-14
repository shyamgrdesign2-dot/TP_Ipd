/**
 * Icon names used only by the v2 Consultant Notes editor (consultant-editor). Literal names are
 * checked against the INSTALLED Tesseract library by __tests__/ConsultantNotesEditorV2.test.jsx
 * (same rule as the kit registry) and were validated with the Tesseract MCP get_icons:
 * arrow-left, copy, ai-assist, arrow-down, arrow-up2 (arrow-up2 is installed; the MCP lists the
 * arrow-up family). Names already in the kit come from V2_ICONS / sectionIcon().
 * Candidates for the kit registry (promote_to_kit): back, autofill, ai.
 */
import { V2_ICONS, sectionIcon } from "../../kit";

export const EDITOR_ICONS = Object.freeze({
  back: "arrow-left",
  autofill: "copy",
  customise: V2_ICONS.settings,
  filledBy: V2_ICONS.user,
  customModule: V2_ICONS.document,
  close: V2_ICONS.close,
  ai: "ai-assist",
  expand: "arrow-down",
  collapse: "arrow-up2",
});

/** Section chip icon for a form section (by id first, then title). */
export const editorSectionIcon = (section) => {
  switch (section?.id) {
    case "clinicalAssessmentPlan":
      return sectionIcon("plan");
    case "vitals":
      return sectionIcon("vitals");
    case "fluidBalance":
      return sectionIcon("fluid");
    case "examinations":
      return sectionIcon("examination");
    case "medication":
      return sectionIcon("medication");
    case "labInvestigation":
      return sectionIcon("lab investigation");
    case "additionalRemarks":
      return sectionIcon("remarks");
    default:
      return sectionIcon(section?.title) || EDITOR_ICONS.customModule;
  }
};

/** Every literal name above, for the installed-library test. */
export const ALL_EDITOR_ICON_NAMES = Object.freeze(["arrow-left", "copy", "ai-assist", "arrow-down", "arrow-up2"]);
