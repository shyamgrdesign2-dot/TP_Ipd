/**
 * Icon names used by the v2 Discharge Summary editor (discharge-editor). Section chips come from
 * the kit sectionIcon() registry (validated against the installed library). The literal names
 * here were checked with the Tesseract MCP get_icons and are re-checked against the INSTALLED
 * list by __tests__/DischargeSummaryEditorV2.test.jsx.
 * Candidate for the kit registry (promote_to_kit): back ("arrow-left").
 */
import { V2_ICONS, sectionIcon } from "../../kit";

export const EDITOR_ICONS = Object.freeze({
  back: "arrow-left",
  customise: V2_ICONS.settings,
  edit: V2_ICONS.edit,
  add: V2_ICONS.add,
  remove: V2_ICONS.delete,
  clear: V2_ICONS.cancel,
  customModule: V2_ICONS.document,
  info: V2_ICONS.info,
});

/** Section chip icon by legacy section id first, then by title. */
export const editorSectionIcon = (section) => {
  switch (section?.id) {
    case "patientInformation":
      return sectionIcon("patient info");
    case "diagnosisAndSurgery":
      return sectionIcon("diagnosis");
    case "patientHistory":
      return sectionIcon("history");
    case "physicalExamination":
      return sectionIcon("physical");
    case "functionalAssessment":
      return sectionIcon("functional");
    case "courseInHospital":
      return sectionIcon("course");
    case "otNotes":
      return sectionIcon("ot");
    case "dischargeNotes":
      return sectionIcon("discharge notes");
    case "dischargeAdvice":
      return sectionIcon("discharge advice");
    case "followUp":
      return sectionIcon("follow");
    default:
      return sectionIcon(section?.title) || EDITOR_ICONS.customModule;
  }
};

/** Literal names above (not from V2_ICONS), for the installed-library test. */
export const ALL_EDITOR_ICON_NAMES = Object.freeze(["arrow-left"]);
