/**
 * ClinicalTableFrame: read-only clinical tables (medications, investigations, vitals series).
 * Horizontal scroll INSIDE the card (never the page), sticky header, one outer 1px stroke,
 * header 12/16 semibold slate-700 on slate-50, cells 14/20 slate-800, values never truncated
 * (they wrap; the column keeps a min width instead).
 *
 * Props
 *   columns   [{ key, title, minWidth?, align?: "start"|"end"|"center", render?(row, index) }]
 *   rows      array
 *   rowKey    string | fn(row, index)  default index
 *   caption   string   accessible caption (visually hidden)
 *   maxHeight number|string  makes the body scroll vertically under the sticky header
 *   empty     node     shown in one full-width cell when rows is empty (default "-")
 *   serial    boolean  prepend an "S.No" column
 *
 * Without `columns`, it frames `children` (your own <table>) with the same scroll + stroke.
 */
import React from "react";
import { EMPTY_VALUE, isEmptyValue } from "./format";
import styles from "./ClinicalTableFrame.module.css";

const keyOf = (rowKey, row, index) =>
  typeof rowKey === "function" ? rowKey(row, index) : rowKey ? row?.[rowKey] ?? index : index;

export default function ClinicalTableFrame({
  columns,
  rows = [],
  rowKey,
  caption,
  maxHeight,
  empty = EMPTY_VALUE,
  serial = false,
  className,
  children,
}) {
  const style = maxHeight != null ? { maxHeight: typeof maxHeight === "number" ? `${maxHeight}px` : maxHeight } : undefined;
  if (!columns) {
    return (
      <div className={[styles.frame, className].filter(Boolean).join(" ")} style={style} data-kit="clinical-table">
        {children}
      </div>
    );
  }
  const cols = serial ? [{ key: "__serial", title: "S.No", minWidth: 56, render: (_, i) => i + 1 }, ...columns] : columns;
  return (
    <div className={[styles.frame, className].filter(Boolean).join(" ")} style={style} data-kit="clinical-table">
      <table className={styles.table}>
        {caption ? <caption className={styles.caption}>{caption}</caption> : null}
        <thead>
          <tr className={styles.headRow}>
            {cols.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={styles.th}
                data-align={col.align || undefined}
                style={col.minWidth ? { minWidth: col.minWidth } : undefined}
              >
                {col.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((row, index) => (
              <tr key={keyOf(rowKey, row, index)} className={styles.row}>
                {cols.map((col) => {
                  const value = col.render ? col.render(row, index) : row?.[col.key];
                  const blank = isEmptyValue(value);
                  return (
                    <td key={col.key} className={styles.td} data-align={col.align || undefined} data-empty={blank || undefined}>
                      {blank ? EMPTY_VALUE : value}
                    </td>
                  );
                })}
              </tr>
            ))
          ) : (
            <tr className={styles.row}>
              <td className={styles.td} colSpan={cols.length} data-empty="">
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
