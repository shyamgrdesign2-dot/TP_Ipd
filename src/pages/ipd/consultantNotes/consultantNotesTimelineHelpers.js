/**
 * consultantNotesTimelineHelpers: pure helpers of the Consultant Notes timeline, shared by the
 * legacy view (ConsultantNotesTimeline.jsx, through useConsultantNotesTimelineController) and the
 * v2 view (v2/consultant/preview/ConsultantNotesPreviewV2.jsx).
 * formatNoteTime and the dayjs plugin setup moved VERBATIM from ConsultantNotesTimeline.jsx
 * lines 23-24, 49-61 (git HEAD 69d3d75dc).
 * Do not edit behaviour here. Presentation lives in the views.
 */
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
dayjs.extend(customParseFormat);

// Typed notes store "HH:mm:ss". Written notes store a full timestamp.
// Forcing HH:mm:ss on a timestamp makes every 2026-11-26T… value read as 08:06 PM.
export const formatNoteTime = (time) => {
  if (time == null || time === "") return "";
  const text = String(time).trim();
  const clockOnly = /^\d{1,2}:\d{2}(:\d{2})?(\s*[AaPp][Mm])?$/.test(text);
  const parsed = clockOnly
    ? dayjs(text, ["HH:mm:ss", "HH:mm", "hh:mm A", "h:mm A"], true)
    : dayjs(text);
  return parsed.isValid() ? parsed.format("hh:mm A") : "";
};
