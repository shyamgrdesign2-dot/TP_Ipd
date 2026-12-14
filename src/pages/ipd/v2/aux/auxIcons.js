/**
 * Icon names the lab-records-activity area uses. Kit names come from V2_ICONS / sectionIcon();
 * the rest were checked with the Tesseract MCP get_icons (arrow-up, arrow-down, 3d-cube-scan,
 * document-text) and against the installed 1.0.6 list (test-tube, eye, info-circle, which the MCP
 * manifest misses but the library ships). The area test re-checks every name against the
 * installed library. Candidates to promote into kit/icons.js: lab, scan, flagUp, flagDown.
 */
import { V2_ICONS, sectionIcon } from "../kit";

export const AUX_ICONS = Object.freeze({
  lab: sectionIcon("lab"), // "test-tube"
  scan: "3d-cube-scan",
  report: V2_ICONS.document,
  open: V2_ICONS.view,
  download: V2_ICONS.download,
  search: V2_ICONS.search,
  info: V2_ICONS.info,
  error: V2_ICONS.error,
  activity: V2_ICONS.clock,
  records: V2_ICONS.folder,
  expand: V2_ICONS.chevronDown,
  flagUp: "arrow-up",
  flagDown: "arrow-down",
});

export default AUX_ICONS;
