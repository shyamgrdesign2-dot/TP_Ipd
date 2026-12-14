/**
 * DateRangeFilter (kit; promoted by the integrator from the consultant / ot / crossref / aux
 * DateRangeFilterV2 copies): the timeline "Filter by date" control on the Tesseract DatePicker
 * (range mode). Replaces, for v2 only, the antd RangePicker of
 * src/pages/ipd/components/DateRangeFilter.js and feeds the SAME controller handlers, so the filter
 * request is unchanged:
 *   - a picked range calls onRangeChange(dates, ["DD-MM-YYYY", "DD-MM-YYYY"]), exactly the
 *     (dates, dateStrings) pair the antd picker passed;
 *   - "Clear Filter" calls onCancel; "Apply Filter" commits;
 *   - quick ranges keep the legacy labels and ranges: Today, Yesterday (yesterday to today),
 *     Last 7 Days, Last Month (both ending today) and Custom range;
 *   - disableFuture (default true) disables days after today, the timelines' legacy disabledDate;
 *     the lab results callers passed no disabledDate, so they pass disableFuture={false}.
 *
 * Props
 *   dateRange     { startDate, endDate } ("YYYY-MM-DD") | null
 *   dateStatus    1 | 2 | 3 | 4 | other   preset the controller derived
 *   onRangeChange(dates, dateStrings), onCancel()
 *   placeholder   default "Filter by date" (each area passes its legacy placeholder)
 *   disableFuture default true
 */
import React, { useMemo } from "react";
import { DatePicker } from "@dhspl-tatvacare/tesseract-ui";
import styles from "./DateRangeFilter.module.css";

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const addDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
/** Calendar-month step clamped to the month end (dayjs / moment `add(-1, "M")` semantics). */
const addMonths = (date, months) => {
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(date.getDate(), lastDay));
};
const pad = (n) => String(n).padStart(2, "0");

/** "DD-MM-YYYY", the legacy picker display format the controllers parse. */
export const toDisplayDate = (date) => `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`;

/** "YYYY-MM-DD" to a local Date. */
export const fromIsoDay = (text) => {
  const [y, m, d] = String(text || "").split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Short form of a picked range for the hero chip (owner, 09-Dec-2026): "5 Dec", "1-7 Dec",
 * "28 Nov-5 Dec"; the year is added only when a date is outside the current year
 * ("28 Dec 2025-3 Jan 2026"). Plain hyphen, no dashes.
 */
export function shortRangeLabel(start, end, now = new Date()) {
  if (!start) return "";
  const last = end || start;
  const thisYear = now.getFullYear();
  const showYear = start.getFullYear() !== thisYear || last.getFullYear() !== thisYear;
  const day = (d) => `${d.getDate()} ${MONTHS[d.getMonth()]}${showYear ? ` ${d.getFullYear()}` : ""}`;
  const sameDay =
    start.getFullYear() === last.getFullYear() && start.getMonth() === last.getMonth() && start.getDate() === last.getDate();
  if (sameDay) return day(start);
  if (!showYear && start.getMonth() === last.getMonth()) return `${start.getDate()}-${day(last)}`;
  return `${day(start)}-${day(last)}`;
}

/**
 * Wrapper props that show `shortRangeLabel` on the closed DS DatePicker trigger. The DS has no
 * prop for its trigger text (formatDate only shapes the onChange label), so the hero CSS
 * (HeroTools.module.css, [data-short-label]) swaps the visible text for this custom property.
 * A preset (Today, Last 7 Days, ...) or no range keeps the DS text.
 */
export function shortLabelProps(value) {
  if (!value || typeof value !== "object" || !value.start) return {};
  const label = shortRangeLabel(value.start, value.end);
  return { "data-short-label": label, style: { "--v2-short-label": JSON.stringify(label) } };
}

export const RANGE_PRESETS = [
  { id: "today", status: 1, label: "Today", getRange: () => ({ start: startOfDay(new Date()), end: startOfDay(new Date()) }) },
  { id: "yesterday", status: 2, label: "Yesterday", getRange: () => ({ start: addDays(new Date(), -1), end: startOfDay(new Date()) }) },
  { id: "last-7", status: 3, label: "Last 7 Days", getRange: () => ({ start: addDays(new Date(), -7), end: startOfDay(new Date()) }) },
  { id: "last-month", status: 4, label: "Last Month", getRange: () => ({ start: addMonths(new Date(), -1), end: startOfDay(new Date()) }) },
  { id: "custom", status: null, label: "Custom range", getRange: () => ({ start: null, end: null }) },
];

export default function DateRangeFilter({
  dateRange,
  dateStatus,
  onRangeChange,
  onCancel,
  placeholder = "Filter by date",
  disableFuture = true,
}) {
  // Memoised on the date STRINGS, not the object: callers may pass a fresh object each render
  // (Pathology converts its array range), and the DatePicker re-parses on value identity
  // (SPEC.md 17.6).
  const hasRange = Boolean(dateRange);
  const startText = dateRange?.startDate;
  const endText = dateRange?.endDate;
  const value = useMemo(() => {
    if (!hasRange) return null;
    const preset = RANGE_PRESETS.find((p) => p.status && p.status === dateStatus);
    if (preset) return preset.id;
    const start = fromIsoDay(startText);
    const end = fromIsoDay(endText);
    return start ? { start, end: end || start } : null;
  }, [hasRange, startText, endText, dateStatus]);

  const today = useMemo(() => startOfDay(new Date()), []);

  const onChange = (event) => {
    if (!event?.start) {
      onCancel?.();
      return;
    }
    const end = event.end || event.start;
    onRangeChange?.([event.start, end], [toDisplayDate(event.start), toDisplayDate(end)]);
  };

  return (
    <div className={styles.filter} data-active={dateRange ? "" : undefined} {...shortLabelProps(value)}>
      <DatePicker
        mode="range"
        months={1}
        presets={RANGE_PRESETS}
        value={value}
        onChange={onChange}
        maxDate={disableFuture ? today : undefined}
        placeholder={placeholder}
        size="md"
        fullWidth={false}
        commitMode="apply"
        applyLabel="Apply Filter"
        clearLabel="Clear Filter"
        aria-label={placeholder}
      />
    </div>
  );
}
