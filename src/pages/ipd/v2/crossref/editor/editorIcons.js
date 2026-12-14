/**
 * Icon names used only by the v2 Cross Referral editors (crossref-editor). Kit names come from
 * V2_ICONS / sectionIcon(); the one literal name ("arrow-left") was checked with the Tesseract MCP
 * get_icons and against the installed library by __tests__/CrossReferralEditorsV2.test.jsx.
 * Candidate for the kit registry (promote_to_kit): back.
 */
import { V2_ICONS, sectionIcon } from "../../kit";

export const EDITOR_ICONS = Object.freeze({
  back: "arrow-left",
  customise: V2_ICONS.settings,
  filledBy: V2_ICONS.user,
  customModule: V2_ICONS.document,
});

/** Section chip icon for a form section (by id first, then title). */
export const editorSectionIcon = (section) => {
  switch (section?.id) {
    case "referralInformation":
      return sectionIcon("referral");
    case "clinicalAssessment":
      return sectionIcon("assessment");
    case "impression":
      return sectionIcon("impression");
    case "additionalRemarksAndFollowUp":
      return sectionIcon("remarks");
    default:
      return sectionIcon(section?.title) || EDITOR_ICONS.customModule;
  }
};

/** Every literal name above, for the installed-library test. */
export const ALL_EDITOR_ICON_NAMES = Object.freeze(["arrow-left"]);
