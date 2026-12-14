/**
 * "Filled By" strip at the top of the v2 Cross Referral forms (legacy: the remote FilledByCard
 * rendered through LayoutWithMenu renderHeaderSection), drawn as the kit FilledByStrip in the
 * EditorShell `strip` slot. Two shapes, same conditions as legacy:
 *
 * Saved referral (currentCrossReferralFilledByDetails.createdByName present), both forms:
 *   read-only: createdByName, createdByRole, and the filled-on date (createdAt) when present
 *   (legacy showFilledOnDate; with no createdAt legacy passed showBeing and no date).
 * New referral (request form only; the response form renders nothing here, as legacy):
 *   Being filled by  profile.um_name, role "Doctor" (read-only, as legacy)
 *   Date        DateField    -> setFilledDate(Date | null)
 *   Time        TimeField    -> setFilledAtTime(Date | null): the "HH:mm" pick placed on the
 *               current filledAtTime (date and seconds kept)
 *   Time Period SegmentedField Morning / Afternoon / Evening / Night -> handleTimePeriodChange
 * These four values are local controller state; the legacy save payload never read them, and
 * neither does v2.
 */
import React from "react";
import { FilledByStrip, formatDateTime12 } from "../../kit";

export const FILLED_BY_SECTION_ID = "filledBy";
export const FILLED_BY_TITLE = "Filled By";
export const FILLED_BY_LABEL = "Filled by";
export const BEING_FILLED_BY_LABEL = "Being filled by";

export const TIME_PERIOD_OPTIONS = [
  { label: "Morning", value: "Morning" },
  { label: "Afternoon", value: "Afternoon" },
  { label: "Evening", value: "Evening" },
  { label: "Night", value: "Night" },
];

/** "HH:mm" from the TimeField placed on `base` (keeps the base's date, seconds and ms). */
export function timeOnBase(hhmm, base) {
  if (hhmm == null || hhmm === "") return null;
  const [h, m] = String(hhmm).split(":").map((part) => Number(part));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  const source = base instanceof Date && !Number.isNaN(base.getTime()) ? base : new Date();
  const next = new Date(source.getTime());
  next.setHours(h, m);
  return next;
}

/** Saved referral author (read-only). */
export function FilledByReadOnlyV2({ details }) {
  const filledOn = details?.createdAt ? formatDateTime12(details.createdAt) : null;
  return (
    <FilledByStrip
      label={filledOn ? FILLED_BY_LABEL : BEING_FILLED_BY_LABEL}
      name={details?.createdByName || ""}
      role={details?.createdByRole || ""}
      items={filledOn ? [{ label: "Filled On", value: filledOn }] : []}
    />
  );
}

/** New referral author with the editable date, time and time period. */
export default function FilledBySectionV2({
  filledBy,
  filledDate,
  filledAtTime,
  setFilledDate,
  setFilledAtTime,
  selectedTimePeriod,
  onTimePeriodChange,
}) {
  return (
    <FilledByStrip
      label={BEING_FILLED_BY_LABEL}
      name={filledBy}
      role="Doctor"
      date={filledDate}
      onDateChange={(date) => setFilledDate(date)}
      time={filledAtTime}
      onTimeChange={(hhmm) => setFilledAtTime(timeOnBase(hhmm, filledAtTime))}
      period={selectedTimePeriod}
      onPeriodChange={onTimePeriodChange}
      periodOptions={TIME_PERIOD_OPTIONS}
    />
  );
}
