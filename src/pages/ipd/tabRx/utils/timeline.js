import dayjs from "dayjs";

/** Local calendar day of a progress note, matching the date on the card. */
export const progressNoteCalendarDay = (row) => {
  const bag = row?.progressNotes || {};
  const raw = bag.date || bag.time || row?.createdAt || row?.entryDate;
  if (!raw) return null;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return null;
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

/** Keep notes whose card date falls in { startDate, endDate } (YYYY-MM-DD). */
export const filterProgressNoteRowsByRange = (rows, dateRange) => {
  const list = Array.isArray(rows) ? rows : [];
  if (!dateRange?.startDate || !dateRange?.endDate) return list;
  return list.filter((row) => {
    const day = progressNoteCalendarDay(row);
    return !!day && day >= dateRange.startDate && day <= dateRange.endDate;
  });
};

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
      // Same raw Progress Notes row typed cards use (date-group Print/Download).
      raw: entry.raw || null,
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
