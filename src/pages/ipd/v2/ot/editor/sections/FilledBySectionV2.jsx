/**
 * "Filled By" block at the top of the v2 OT Notes form (legacy: the remote FilledByCard rendered
 * through LayoutWithMenu renderTopSection). Rebuilt with kit fields:
 *   Filled By    profile.um_name, role "Doctor" (read-only, as legacy)
 *   Date         DateField -> setFilledDate(dayjs): the picked day on the current time of day
 *   Time         TimeField -> setFilledAtTime(dayjs): "HH:mm" on the current filledAtTime
 *   Time Period  Morning / Afternoon / Evening / Night -> handleTimePeriodChange
 * The setters and handler come from useOtNotesController unchanged; the request data hook turns
 * filledDate / filledAtTime into the payload's date / time exactly as before.
 */
import React from "react";
import { DateField, EMPTY_VALUE, Field, FieldGrid, SegmentedField, TimeField } from "../../../kit";
import { OT_EDITOR_ICONS } from "../otEditorIcons";
import { pickedDayOnBase, pickedTimeOnBase } from "../otEditorFormat";
import EditorSection from "./EditorSection";
import styles from "./FilledBySectionV2.module.css";

/** Legacy FilledByCard timePeriodOptions, verbatim. */
export const TIME_PERIOD_OPTIONS = [
  { label: "Morning", value: "Morning" },
  { label: "Afternoon", value: "Afternoon" },
  { label: "Evening", value: "Evening" },
  { label: "Night", value: "Night" },
];

export const FILLED_BY_SECTION_ID = "filledBy";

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
    <EditorSection id={FILLED_BY_SECTION_ID} title="Filled By" icon={OT_EDITOR_ICONS.filledBy}>
      <FieldGrid columns={4}>
        <Field label="Filled By" kind="read-only-field">
          <p className={styles.person}>
            <span className={styles.name}>{filledBy || EMPTY_VALUE}</span>
            <span className={styles.role}>Doctor</span>
          </p>
        </Field>
        <DateField label="Date" value={filledDate || null} onChange={(date) => setFilledDate(pickedDayOnBase(date, filledDate))} />
        <TimeField label="Time" value={filledAtTime || null} onChange={(hhmm) => setFilledAtTime(pickedTimeOnBase(hhmm, filledAtTime))} />
        <SegmentedField label="Time Period" options={TIME_PERIOD_OPTIONS} value={selectedTimePeriod} onChange={onTimePeriodChange} />
      </FieldGrid>
    </EditorSection>
  );
}
