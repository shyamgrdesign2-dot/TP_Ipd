/**
 * "Being filled by" strip of the v2 Admission Assessment form, rendered in the EditorShell
 * `strip` slot. Legacy: the remote FilledByCard via LayoutWithMenu renderTopSection, with
 *   filledBy = profile.um_name, role "Doctor", editable date (DD MMM YYYY) and time (hh:mm A),
 *   showTimePeriod: a READ-ONLY chip whose text is derived from the selected time
 *   (FilledByCard computes it with getTimePeriod; the four options are never picked by hand).
 * v2: the kit FilledByStrip (one thin row), with the same adapters as before:
 *   Being filled by   name + "Doctor"
 *   Date              DateField -> setFilledDate(dayjs) (the picked day on the current time of
 *                     day, the antd DatePicker shape)
 *   Time              TimeField -> setFilledAtTime(dayjs) (hour and minute on the current value)
 *                     and handleTimePeriodChange(period of the new time), as FilledByCard did
 *   Time Period       derived from the selected time (same rule), shown as the period dropdown
 *                     with its icon, disabled (owner, 07-Dec-2026): no hand picker, as legacy.
 */
import React from "react";
import { EMPTY_VALUE, FilledByStrip } from "../../../kit";
import { asDate, dateOnBase, timeOnBase, timePeriodOf } from "../assessmentEditorHelpers";

export const FILLED_BY_SECTION_ID = "filledBy";
export const FILLED_BY_ROLE = "Doctor";
export const TIME_PERIOD_LABEL = "Time Period";

export default function FilledBySectionV2({
  filledBy,
  filledDate,
  setFilledDate,
  filledAtTime,
  setFilledAtTime,
  handleTimePeriodChange,
}) {
  const period = timePeriodOf(filledAtTime == null ? undefined : asDate(filledAtTime));
  return (
    <FilledByStrip
      name={filledBy || EMPTY_VALUE}
      role={FILLED_BY_ROLE}
      date={asDate(filledDate)}
      onDateChange={(date) => setFilledDate(dateOnBase(date, filledDate))}
      time={asDate(filledAtTime)}
      onTimeChange={(hhmm) => {
        const next = timeOnBase(hhmm, filledAtTime);
        if (!next) return; // legacy TimePicker had allowClear={false}
        setFilledAtTime(next);
        handleTimePeriodChange(timePeriodOf(next));
      }}
      period={period}
      periodLocked
    />
  );
}
