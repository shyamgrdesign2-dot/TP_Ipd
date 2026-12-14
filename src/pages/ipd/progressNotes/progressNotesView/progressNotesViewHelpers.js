/**
 * progressNotesViewHelpers: pure rules of the Progress Notes timeline, shared by the legacy view
 * (progressNotesView.jsx) and the v2 view (v2/progress/preview/ProgressNotesPreviewV2.jsx).
 * Each function is the expression that used to sit inline in progressNotesView.jsx (git HEAD
 * 69d3d75dc); the source line range is named on each one.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { isSameDay, isWithinEditableWindow } from "../utils/helper";

/** Lock reason shown on Edit outside the 24 hour window (HEAD lines 556, 657). */
export const PROGRESS_EDIT_WINDOW_REASON =
  "Progress notes can be edited within 24 hours";

/**
 * ReusableStepper groupBy for the progress timeline (HEAD lines 742-748): the item's calendar
 * day ("YYYY-MM-DD") or "Unknown".
 */
export const progressTimelineGroupKey = (item) =>
  item?.groupDate ||
  (typeof item?.date === "string"
    ? item.date.split("T")[0] || item.date.split(" ")[0]
    : undefined) ||
  "Unknown";

/** ReusableStepper sortGroups for the progress timeline (HEAD line 749): newest day first. */
export const sortProgressTimelineGroups = (a, b) => new Date(b) - new Date(a);

/**
 * The grouping ReusableStepper (shared_ui) applies to `data` with the two functions above:
 * items keep their order inside a group, groups are sorted with sortProgressTimelineGroups.
 * Returns [{ groupKey, items }].
 */
export const groupProgressTimeline = (data = []) => {
  const grouped = (data || []).reduce((acc, item) => {
    const key = progressTimelineGroupKey(item);
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});
  return Object.keys(grouped)
    .sort(sortProgressTimelineGroups)
    .map((groupKey) => ({ groupKey, items: grouped[groupKey] }));
};

/**
 * Written / Digital (Tab Rx) card gating (HEAD lines 533-559): the edit window and every
 * permission prop TabRxEntryCard receives on the progress timeline.
 * `cardProps` is the controller's resolvedTabRxCardProps.
 */
export const tabRxEntryGate = (item, cardProps, isProgressNotesSummary) => {
  const createdAt = item.tabRxEntry?.createdAt || item.timestamp;
  const canEditTabRx =
    isWithinEditableWindow(createdAt, 24) || isSameDay(createdAt);
  const withinWindow = !isProgressNotesSummary && canEditTabRx;
  return {
    canEdit: !!cardProps.canEdit && withinWindow,
    canDelete: !!cardProps.canDelete && withinWindow,
    onEditDigital: withinWindow ? cardProps.onEditDigital : null,
    onDigitize:
      !isProgressNotesSummary && cardProps.canEdit ? cardProps.onDigitize : null,
    lockReason:
      !isProgressNotesSummary && !canEditTabRx && cardProps.canEdit
        ? PROGRESS_EDIT_WINDOW_REASON
        : null,
  };
};

/**
 * Typed (Type Notes) card gating (HEAD lines 574-578, 647, 655-659): the edit window, whether
 * Edit is offered, and the lock reason on a disabled Edit.
 */
export const typedEntryGate = (item, isOnlyViewMode) => {
  const timestampSource = item?.timestamp || item?.date;
  const canEditWithinWindow = timestampSource
    ? isWithinEditableWindow(timestampSource, 24) ||
      isSameDay(timestampSource)
    : false;
  const canEditTyped = !isOnlyViewMode && canEditWithinWindow;
  return {
    timestampSource,
    canEditWithinWindow,
    canEditTyped,
    lockReason:
      !isOnlyViewMode && !canEditWithinWindow
        ? PROGRESS_EDIT_WINDOW_REASON
        : null,
  };
};
