/**
 * MetaLine: who and when, one wrapping line under a record title. Thin vertical separators
 * between parts (never dots, bullets or em dashes). 12/16 slate-600; the author name is 500
 * slate-800. Empty parts are skipped (no dangling separator).
 *
 * Props
 *   author   node   "Dr. Asha Rao" (already prefixed by the caller; v2 never adds "Dr." twice)
 *   role     node   "Consultant, Cardiology"
 *   time     node   preformatted ("04-Dec-2026, 2:05 PM") or a Date-like (formatted 12-hour)
 *   items    [node] extra parts appended in order (e.g. "Edited", "Version 2")
 *   label    string optional leading label ("Filled by:")
 */
import React from "react";
import { formatDateTime12, isEmptyValue } from "./format";
import styles from "./MetaLine.module.css";

const isDateLike = (v) => v instanceof Date || typeof v?.toDate === "function";

export default function MetaLine({ author, role, time, items = [], label, className }) {
  const timeText = isDateLike(time) ? formatDateTime12(time) : time;
  const parts = [
    !isEmptyValue(author) ? { key: "author", node: <span className={styles.author}>{author}</span> } : null,
    !isEmptyValue(role) ? { key: "role", node: role } : null,
    !isEmptyValue(timeText) ? { key: "time", node: <span className={styles.time}>{timeText}</span> } : null,
    ...items.filter((item) => !isEmptyValue(item)).map((node, i) => ({ key: `x${i}`, node })),
  ].filter(Boolean);
  if (!parts.length) return null;
  return (
    <div className={[styles.line, className].filter(Boolean).join(" ")} data-kit="meta-line">
      {label ? <span className={styles.label}>{label}</span> : null}
      {parts.map((part) => (
        <span className={styles.part} key={part.key}>
          {part.node}
        </span>
      ))}
    </div>
  );
}
