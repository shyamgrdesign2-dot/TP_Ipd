/**
 * crossReferralTimelineHelpers: pure timeline grouping rules of the Cross Referral timeline,
 * shared by the legacy view (CrossReferralTimeline.jsx, ReusableStepper groupBy / sortGroups) and
 * the v2 view (v2/crossref/preview/CrossReferralPreviewV2.jsx, DayGroup grouping).
 * Moved VERBATIM from the inline ReusableStepper props in CrossReferralTimeline.jsx lines 968-978
 * (git HEAD 69d3d75dc); `dateFormat` is the component's "YYYY-MM-DD" (line 60).
 * Do not edit behaviour here. Presentation lives in the views.
 */
import moment from "moment";

const dateFormat = "YYYY-MM-DD";

/** ReusableStepper groupBy: the calendar-day key of a mapped timeline item. */
export const crossReferralTimelineGroupBy = (item) => {
  if (item?.date && /^\d{4}-\d{2}-\d{2}$/.test(item.date)) {
    return item.date;
  }
  const raw = item?.date || item?.timestamp;
  const parsed = raw ? moment(raw) : null;
  return parsed?.isValid()
    ? parsed.format(dateFormat)
    : "Unknown";
};

/** ReusableStepper sortGroups: newest day first. */
export const crossReferralTimelineSortGroups = (a, b) => new Date(b) - new Date(a);
