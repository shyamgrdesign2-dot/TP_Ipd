import dayjs from "dayjs";

/**
 * periodTitleHelpers: the period label of a Tab Form timeline card ("Morning", "Night") from a
 * saved period or the entry time. Shared by the legacy view (PeriodTitle.jsx) and the v2 view
 * (v2/handwritten/TabRxEntryCardV2.jsx). Moved VERBATIM from PeriodTitle.jsx lines 7-16 and
 * 21-28 (git HEAD 69d3d75dc), wrapped as `periodTitleOf`. Do not edit behaviour here.
 */

// Same period boundaries as the legacy / shared progress card
// (Night is 21:00 to 03:59).
export const periodForHour = (h) =>
  h >= 4 && h < 12
    ? "Morning"
    : h >= 12 && h < 17
      ? "Afternoon"
      : h >= 17 && h < 21
        ? "Evening"
        : "Night";

export const periodTitleOf = (period, at) => {
  const when = at ? dayjs(at) : null;
  const valid = !!when && when.isValid();
  const raw = String(period || (valid ? periodForHour(when.hour()) : "")).trim();
  const timeOfDay = raw
    ? raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase()
    : "";
  return { when, valid, timeOfDay };
};
