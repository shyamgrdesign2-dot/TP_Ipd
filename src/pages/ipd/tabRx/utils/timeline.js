import dayjs from "dayjs";

// Shape Tab Rx entries as ReusableStepper items so they sit in the same
// date-grouped timeline as typed entries. `dateRange` is the timeline's
// { startDate, endDate } (YYYY-MM-DD) filter, when one is active.
export const mapTabRxTimelineItems = (entries = [], dateRange = null) =>
  (entries || [])
    .filter((entry) => {
      if (!dateRange?.startDate || !dateRange?.endDate) return true;
      const day = dayjs(entry.entryDate).format("YYYY-MM-DD");
      return day >= dateRange.startDate && day <= dateRange.endDate;
    })
    .map((entry) => ({
      _id: entry.id,
      isTabRx: true,
      tabRxEntry: entry,
      date: dayjs(entry.entryDate).format("YYYY-MM-DD"),
      groupDate: dayjs(entry.entryDate).format("YYYY-MM-DD"),
      timestamp: entry.entryDate,
      period: entry.timePeriod,
    }));

// Newest first. Typed items provide `sortTime` (ms); Tab Rx items use entryDate.
// Items without a usable time keep their relative order (stable sort).
export const sortTimelineItemsDesc = (items = []) => {
  const timeOf = (item) =>
    item?.isTabRx ? dayjs(item.timestamp).valueOf() : item?.sortTime || 0;
  return [...items].sort((a, b) => timeOf(b) - timeOf(a));
};
