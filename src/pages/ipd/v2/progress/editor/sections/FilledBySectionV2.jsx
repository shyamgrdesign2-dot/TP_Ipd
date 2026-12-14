/**
 * "Filled By" block at the top of the v2 Progress Notes form (legacy: the remote FilledByCard
 * rendered through LayoutWithMenu renderTopSection). Rebuilt with kit fields:
 *   Filled By   profile.um_name, role "Doctor" (read-only, as legacy)
 *   Date        DateField   -> handleFilledDateChange(Date | null)   (legacy got a dayjs; the
 *               controller wraps the value in dayjs() either way, so the merged Date is the same)
 *   Time        TimeField   -> handleFilledTimeChange(Date | null): the "HH:mm" pick is placed on
 *               the current filledAtTime (seconds kept), then the controller merges it as before
 *   Time period SegmentedField Morning / Afternoon / Evening / Night -> handleTimePeriodChange
 * Values and handlers come from useProgressNotesController; nothing here feeds the payload
 * except through those handlers.
 */
import React from "react";
import { DateField, Field, FieldGrid, SegmentedField, TimeField, EMPTY_VALUE } from "../../../kit";
import EditorSection from "./EditorSection";
import { EDITOR_ICONS } from "../editorIcons";
import styles from "./FilledBySectionV2.module.css";

export const TIME_PERIOD_OPTIONS = [
  { label: "Morning", value: "Morning" },
  { label: "Afternoon", value: "Afternoon" },
  { label: "Evening", value: "Evening" },
  { label: "Night", value: "Night" },
];

export const FILLED_BY_SECTION_ID = "filledBy";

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

export default function FilledBySectionV2({
  filledBy,
  filledDate,
  filledAtTime,
  onDateChange,
  onTimeChange,
  selectedTimePeriod,
  onTimePeriodChange,
}) {
  return (
    <EditorSection id={FILLED_BY_SECTION_ID} title="Filled By" icon={EDITOR_ICONS.filledBy}>
      <FieldGrid columns={4}>
        <Field label="Filled By" kind="read-only-field">
          <p className={styles.person}>
            <span className={styles.name}>{filledBy || EMPTY_VALUE}</span>
            <span className={styles.role}>Doctor</span>
          </p>
        </Field>
        <DateField label="Date" value={filledDate || null} onChange={(date) => onDateChange(date)} />
        <TimeField label="Time" value={filledAtTime || null} onChange={(hhmm) => onTimeChange(timeOnBase(hhmm, filledAtTime))} />
        {/* Four options need two columns: one column of a 4-col grid (1366) or 3-col grid (1024) is too narrow. */}
        <SegmentedField label="Time Period" span={2} options={TIME_PERIOD_OPTIONS} value={selectedTimePeriod} onChange={onTimePeriodChange} />
      </FieldGrid>
    </EditorSection>
  );
}
