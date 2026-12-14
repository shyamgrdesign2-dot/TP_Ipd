/**
 * DayWiseDiagnosisComparisonV2: v2 view of dischargeSummary/components/DayWiseDiagnosisComparison.jsx.
 * Rows come from the shared getRows (moved verbatim to dayWiseDiagnosisHelpers.js); the table is
 * hidden when there are no rows, exactly as legacy. One record card (PreviewCard) with the table
 * inside it: one outer stroke, horizontal scroll inside the card, values wrap.
 *
 * Collapsible (owner, 09-Dec-2026): open by default; the header chevron folds the table away.
 *
 * Props: data (the active discharge summary document, as legacy)
 */
import React from "react";
import { ClinicalTableFrame, PreviewCard, cleanCopy } from "../../kit";
import { getRows } from "../../../dischargeSummary/components/dayWiseDiagnosisHelpers";
import { DISCHARGE_ICONS } from "./dischargeIcons";
import styles from "./DayWiseDiagnosisComparisonV2.module.css";

export const DAY_WISE_TITLE = "Day-wise Diagnosis Comparison";

/** Legacy column titles and keys, in legacy order. Date keeps the legacy 150px column width. */
export const DAY_WISE_COLUMNS = Object.freeze([
  { key: "date", title: "Date", minWidth: 150 },
  { key: "dayWiseDiagnosis", title: "Day-wise Diagnosis", minWidth: 220 },
  { key: "dischargeDiagnosis", title: "Discharge Report Diagnosis", minWidth: 220 },
]);

const cell = (key) => (row) => cleanCopy(row?.[key]);

export default function DayWiseDiagnosisComparisonV2({ data }) {
  const rows = getRows(data);
  if (!rows.length) return null;

  return (
    <PreviewCard
      className={styles.card}
      icon={DISCHARGE_ICONS.diagnosis}
      title={DAY_WISE_TITLE}
      collapsible
      defaultCollapsed={false}
      data-discharge="day-wise-diagnosis"
    >
      <ClinicalTableFrame
        caption={DAY_WISE_TITLE}
        rowKey="key"
        rows={rows}
        columns={DAY_WISE_COLUMNS.map((col) => ({ ...col, render: cell(col.key) }))}
        className={styles.table}
      />
    </PreviewCard>
  );
}
