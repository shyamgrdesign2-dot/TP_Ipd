/**
 * Icon names this area needs beyond the kit registry (V2_ICONS / sectionIcon). Each one is in
 * the INSTALLED tesseract-ui 1.0.6 library (the area test re-checks them); arrow-left was also
 * confirmed with the Tesseract MCP get_icons. Candidates to promote into kit/icons.js.
 */
import { V2_ICONS, sectionIcon } from "../../kit";

export const DISCHARGE_ICONS = Object.freeze({
  back: "arrow-left",
  tracker: V2_ICONS.assessment,
  diagnosis: sectionIcon("diagnosis"),
  summary: sectionIcon("discharge summary"),
  settings: V2_ICONS.settings,
  print: V2_ICONS.print,
  download: V2_ICONS.download,
});

/** Tracker section icon from the legacy section id and title (same rules as every v2 section). */
export const trackerSectionIcon = (section) =>
  sectionIcon(section?.id, section?.heading, section?.title);

export default DISCHARGE_ICONS;
