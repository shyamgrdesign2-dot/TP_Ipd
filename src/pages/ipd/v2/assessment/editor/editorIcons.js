/**
 * Icon names used by the v2 Admission Assessment editor (assessment-editor). Section chips come
 * from the kit sectionIcon() registry (already validated against the installed library); the
 * only literal name here, "arrow-left", was checked with the Tesseract MCP get_icons and is
 * re-checked against the INSTALLED list by __tests__/AssessmentEditorV2.test.jsx.
 * Candidate for the kit registry (promote_to_kit): back ("arrow-left").
 */
import { V2_ICONS, sectionIcon } from "../../kit";

export const EDITOR_ICONS = Object.freeze({
  back: "arrow-left",
  customise: V2_ICONS.settings,
  filledBy: V2_ICONS.user,
  customModule: V2_ICONS.document,
});

/** Section chip icon by legacy section id first, then by title. */
export const editorSectionIcon = (section) => {
  switch (section?.id) {
    case "basicInfo":
      return sectionIcon("basic");
    case "physicalExamination":
      return sectionIcon("physical");
    case "functionalAssessment":
      return sectionIcon("functional");
    case "provisionalDiagnosis":
      return sectionIcon("diagnosis");
    case "treatmentPlan":
      return sectionIcon("treatment");
    case "additionalNotes":
      return sectionIcon("additional");
    default:
      return sectionIcon(section?.title) || EDITOR_ICONS.customModule;
  }
};

/** Literal names above, for the installed-library test. */
export const ALL_EDITOR_ICON_NAMES = Object.freeze(["arrow-left"]);
