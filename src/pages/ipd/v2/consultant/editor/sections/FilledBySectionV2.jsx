/**
 * "Filled By" block at the top of the v2 Consultant Notes form (legacy: the remote FilledByCard
 * rendered through LayoutWithMenu renderTopSection, editable, showTimePeriod={false}). Rebuilt
 * with kit fields:
 *   Filled By   profile.um_name, role "Doctor" (read-only, as legacy)
 *   Date        DateField -> setFilledDate(dayjs(date))   (legacy stored the dayjs the remote
 *               picker returned; the payload formats it with dayjs(filledDate).format("YYYY-MM-DD"))
 *   Time        TimeField -> setFilledAtTime(dayjs): the "HH:mm" pick placed on the current
 *               filledAtTime (date and seconds kept); the payload formats "HH:mm:ss"
 * No Time Period control: legacy passed showTimePeriod={false}, so v2 does not show one.
 * State and setters come from useConsultantNotesController; nothing else feeds the payload.
 *
 * The editor now shows this as the kit FilledByStrip (EditorShell `strip`), fed through the same
 * two adapters below (dateToLegacy, timeOnBase) with the same setters and no period control.
 * The section component stays for reference; the adapters are the live code.
 */
import React from "react";
import dayjs from "dayjs";
import { DateField, Field, FieldGrid, TimeField, EMPTY_VALUE } from "../../../kit";
import EditorSection from "./EditorSection";
import { EDITOR_ICONS } from "../editorIcons";
import styles from "./FilledBySectionV2.module.css";

export const FILLED_BY_SECTION_ID = "filledBy";

/** Kit Date (or null) -> the legacy dayjs value (null stays null, as a cleared legacy picker). */
export const dateToLegacy = (date) => (date ? dayjs(date) : null);

/** "HH:mm" from the TimeField placed on `base` (keeps the base's date and seconds) as a dayjs. */
export function timeOnBase(hhmm, base) {
  if (hhmm == null || hhmm === "") return null;
  const [h, m] = String(hhmm).split(":").map((part) => Number(part));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  const source = base && dayjs(base).isValid() ? dayjs(base) : dayjs();
  return source.hour(h).minute(m);
}

export default function FilledBySectionV2({ filledBy, filledDate, filledAtTime, setFilledDate, setFilledAtTime }) {
  return (
    <EditorSection id={FILLED_BY_SECTION_ID} title="Filled By" icon={EDITOR_ICONS.filledBy}>
      <FieldGrid columns={3}>
        <Field label="Filled By" kind="read-only-field">
          <p className={styles.person}>
            <span className={styles.name}>{filledBy || EMPTY_VALUE}</span>
            <span className={styles.role}>Doctor</span>
          </p>
        </Field>
        <DateField label="Date" value={filledDate || null} onChange={(date) => setFilledDate(dateToLegacy(date))} />
        <TimeField label="Time" value={filledAtTime || null} onChange={(hhmm) => setFilledAtTime(timeOnBase(hhmm, filledAtTime))} />
      </FieldGrid>
    </EditorSection>
  );
}
