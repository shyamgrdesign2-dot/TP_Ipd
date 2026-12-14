/**
 * DayGroup: a date group in a timeline (Progress Notes, Consultant Notes, OT, Cross Referral).
 * Unboxed: a 36px header row (16/24 semibold heading-font date, a neutral count, actions on the
 * right aligned to the 36px row) and the day's record cards below it. The header is a size
 * container, so its ActionGroup folds into a kebab when narrow.
 *
 * Props
 *   title     node    e.g. "04 Dec'26" or "Today, 04 Dec'26" (use formatDateShort)
 *   count     number  records in the day; rendered "3 notes" when `noun` is given, else "3"
 *   noun      [singular, plural]  e.g. ["note", "notes"]
 *   actions   ActionGroup actions for the whole day (print the day, download the day)
 *   headerEnd node    custom right side instead of actions
 *   icon      string  optional lead icon for the date (e.g. "calendar"), bulk, in a tonal chip
 *   countIcon string  optional icon inside the count tag (e.g. "note-2")
 *   timeline  boolean draw the day timeline (a dot by the date, a line to the next day) in the
 *             parent's left gutter; it adds no padding
 *   endInline boolean the day actions sit right after the date and the count tag moves to the
 *             far right of the header (owner, 07-Dec-2026)
 *   children  the day's PreviewCards
 *   as        "section" (default) | "li"
 */
import React, { useId } from "react";
import { TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import ActionGroup from "./ActionGroup";
import styles from "./DayGroup.module.css";

export default function DayGroup({ title, count, noun, icon, countIcon, endInline = false, timeline = false, actions, headerEnd, children, as: Tag = "section", className }) {
  const headingId = useId();
  const countText =
    count == null ? null : noun ? `${count} ${count === 1 ? noun[0] : noun[1]}` : String(count);
  return (
    <Tag className={[styles.group, className].filter(Boolean).join(" ")} aria-labelledby={headingId} data-kit="day-group" data-timeline={timeline || undefined}>
      <div className={styles.head}>
        <div className={styles.headRow}>
          {icon ? (
            <span className={styles.icon} aria-hidden="true">
              <TPLibraryIcon name={icon} variant="bulk" size={18} />
            </span>
          ) : null}
          <h3 className={styles.title} id={headingId}>
            {title}
          </h3>
          {endInline ? <span className={styles.end} data-inline={endInline || undefined}>{headerEnd ?? (actions?.length ? <ActionGroup actions={actions} /> : null)}</span> : null}
          {countText ? (
            <span className={styles.count} data-end={endInline || undefined}>
              {countIcon ? <TPLibraryIcon name={countIcon} variant="bulk" size={14} /> : null}
              {countText}
            </span>
          ) : null}
          {!endInline ? <span className={styles.end} data-inline={endInline || undefined}>{headerEnd ?? (actions?.length ? <ActionGroup actions={actions} /> : null)}</span> : null}
        </div>
      </div>
      <div className={styles.body}>{children}</div>
    </Tag>
  );
}
