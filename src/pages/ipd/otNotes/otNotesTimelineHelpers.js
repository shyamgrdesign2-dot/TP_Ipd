/**
 * otNotesTimelineHelpers: pure display computations of one OT Notes timeline group header,
 * shared by the legacy view (OtNotesTimeline.jsx renderCustomGroupHeader) and the v2 view
 * (v2/ot/preview/OtNotesPreviewV2.jsx).
 * Moved VERBATIM from OtNotesTimeline.jsx renderCustomGroupHeader lines 317-371 (git HEAD
 * 69d3d75dc): print choices, surgery start / end clock text (typed, then reviewed handwritten
 * data), duration in minutes and its "1hr 30min" text.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import moment from "moment";
import { versionChoicesFor } from "../tabRx/components/VersionChoiceMenu";

export const buildOtGroupHeaderModel = (groupData, writeNotesEnabled) => {
    const data = groupData?.[0]?.originalEntry;
    const printChoices = writeNotesEnabled
      ? versionChoicesFor(groupData, "otNotes")
      : null;
    const otNotesData = data?.otNotes;
    const calculateSurgeryDuration = (startTime, endTime) => {
      if (!startTime || !endTime) return 0;

      const startMoment = moment(startTime, "hh:mm A");
      let endMoment = moment(endTime, "hh:mm A");

      // If end < start → means next day
      if (endMoment.isBefore(startMoment)) {
        endMoment.add(1, "day");
      }

      return endMoment.diff(startMoment, "minutes");
    };

    const formatSurgeryTime = (totalMinutes) => {
      if (!totalMinutes || totalMinutes <= 0) return "";
    
      const hours = Math.floor(totalMinutes / 60);
      const mins = totalMinutes % 60;
    
      if (hours && mins) return `${hours}hr ${mins}min`;
      if (hours) return `${hours}hr`;
      return `${mins}min`;
    };

    const reviewed =
      groupData?.[0]?.tabRxEntry?.reviewedData ||
      data?.otNotes?.reviewedData ||
      data?.reviewedData ||
      null;
    const reviewedSurgery =
      reviewed?.surgeryDetails && typeof reviewed.surgeryDetails === "object"
        ? reviewed.surgeryDetails
        : {};
    const clockText = (value) => {
      if (value == null || value === "") return "";
      if (typeof value === "string" || typeof value === "number") return String(value).trim();
      if (typeof value === "object") {
        return String(value.title || value.name || value.value || "").trim();
      }
      return "";
    };
    const startTime =
      clockText(otNotesData?.surgeryDetails?.surgeryStartTime) ||
      clockText(reviewedSurgery.surgeryStartTime);
    const endTime =
      clockText(otNotesData?.surgeryDetails?.surgeryEndTime) ||
      clockText(reviewedSurgery.surgeryEndTime);
    const surgeryTimeDiff = calculateSurgeryDuration(startTime, endTime);
    const surgeryTime = formatSurgeryTime(surgeryTimeDiff);
    return {
      data,
      printChoices,
      otNotesData,
      reviewed,
      reviewedSurgery,
      startTime,
      endTime,
      surgeryTimeDiff,
      surgeryTime,
    };
};
