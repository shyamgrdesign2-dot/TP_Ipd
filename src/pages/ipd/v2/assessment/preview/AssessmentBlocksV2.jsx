/**
 * Read-only content blocks of the v2 Admission Assessment preview (owner: assessment-preview).
 * Each block takes data the legacy section read from redux and renders it on the v2 kit:
 *   MedicationTableV2   legacy MedicationReadonlyTable "Meds (Rx)", as inline Rx lines (RxRows)
 *   LabResultsTableV2   legacy IPDViewLabParams (IPD, read-only): "Test: value" lines per report, dated, up / down marks
 *   MedicalHistoryV2    legacy IPDMedicalHistoryList (+ its gated Menstrual Details block)
 *   GynecFactsV2        legacy IPDGynecHistoryList (bracketed details become labelled facts)
 *   ObstetricHistoryV2  legacy ObstetricSummary / SectionedTable (one-row summaries as facts)
 * Tables scroll horizontally INSIDE their frame (never the page), values wrap, never truncate.
 * Display only: nothing here feeds a save, print or export payload.
 */
import React from "react";
import {
  EMPTY_VALUE,
  InlineFacts,
  RxRows,
  SectionStack,
  ValueGrid,
  ValueItem,
  formatDate,
} from "../../kit";
import {
  gynecHistoryFacts,
  hasGynecHistory,
  isObstetricFactSection,
  labResultsGrid,
  medicalHistoryGroups,
  medicationTableRows,
  obstetricSections,
} from "./assessmentPreviewModel";
import styles from "./AssessmentPreview.module.css";

/* ---- Medications ------------------------------------------------------------------------- */
// One line per medicine in the house Rx format (owner, 07-Dec-2026: medicines inline, never a
// table): "Glycomet 1gm Tablet SR (Metformin 1000mg) | 1 Tablet | 1 - 0 - 1 After Food | ...".
const filledText = (value) => value && value !== EMPTY_VALUE;

export function MedicationTableV2({ medications, caption = "Meds (Rx)" }) {
  const rows = medicationTableRows(medications).map((row) => ({
    name: row.generic ? `${row.name} (${row.generic})` : row.name,
    parts: [
      { key: "dose", value: row.dose },
      { key: "frequency", value: (row.frequency || []).filter(Boolean).join(" ") },
      { key: "duration", value: row.duration },
      { key: "notes", value: row.notes },
    ].filter((part) => filledText(part.value)),
  }));
  if (!rows.length) return null;
  // One drug per row (owner, 09-Dec-2026): the name, then dose / timing / notes as muted facts
  // on the line below; rows split by a hairline (styles.meds).
  return (
    <div className={styles.meds} data-part="meds">
      <RxRows rows={rows} label={caption} />
    </div>
  );
}

/* ---- Lab results ------------------------------------------------------------------------- */
// "Test: value" per report group (owner, 07-Dec-2026: labs inline, never a table). With more
// than one report date each value carries its date: "Hb: 10.4 g/dL ↓ (30-Nov-2026), 10.1 g/dL ↓ (01-Dec-2026)".
const FLAG_MARK = { up: " \u2191", down: " \u2193" };

export function LabResultsTableV2({ labResults, caption = "Lab Results" }) {
  const { columns, groups } = labResultsGrid(labResults);
  if (!groups.length) return null;
  const dated = columns.length > 1;
  return (
    <div className={styles.labGroups} aria-label={caption}>
      {groups.map((group) => {
        const rows = group.tests
          .map((test) => {
            const values = test.cells
              .map((cell, index) =>
                filledText(cell.text)
                  ? `${cell.text}${cell.flag ? FLAG_MARK[cell.flag] : ""}${
                      dated ? ` (${formatDate(columns[index].date)})` : ""
                    }`
                  : null
              )
              .filter(Boolean);
            return values.length ? { name: test.testName, parts: [{ key: "value", value: values.join(", ") }] } : null;
          })
          .filter(Boolean);
        if (!rows.length) return null;
        return (
          <div key={group.reportName} className={styles.labGroup}>
            {group.reportName ? <p className={styles.labGroupName}>{`${group.reportName}:`}</p> : null}
            <RxRows rows={rows} label={group.reportName || caption} />
          </div>
        );
      })}
    </div>
  );
}

/* ---- Gynaec (menstrual) facts ------------------------------------------------------------ */
export function GynecFactsV2({ gynecHistory }) {
  const facts = gynecHistoryFacts(gynecHistory, formatDate);
  if (!facts.length) return null;
  return (
    <ValueGrid columns={4}>
      {facts.map((fact) => (
        <ValueItem
          key={fact.label}
          label={fact.label}
          value={fact.value}
          full={/notes?$/i.test(fact.label) && fact.value.length > 48}
        />
      ))}
    </ValueGrid>
  );
}

/* ---- Past medical history ---------------------------------------------------------------- */
const HistoryItem = ({ item }) => (
  <li className={styles.listItem}>
    <span className={styles.itemTitle}>{item.title}</span>
    {item.parts.map((part) => (
      <React.Fragment key={part.label}>
        {", "}
        <span className={styles.partLabel}>{part.label}: </span>
        <span className={styles.partValue}>{part.value}</span>
      </React.Fragment>
    ))}
    {item.remarks ? (
      <>
        {", "}
        <span className={styles.partLabel}>Additional History: </span>
        <span className={styles.partValue}>{item.remarks}</span>
      </>
    ) : null}
  </li>
);

/**
 * medicalHistoryData (prescription slice) as legacy IPDMedicalHistoryList showed it; the
 * prescription gynec history block ("Menstrual Details") shows only when the doctor has gynaec
 * access (useAccess, same gate as legacy) and it has data.
 */
export function MedicalHistoryV2({ medicalHistoryData, prescriptionGynecHistory, isGynaecHistoryAccessable }) {
  const groups = medicalHistoryGroups(medicalHistoryData);
  const showGynec = isGynaecHistoryAccessable && hasGynecHistory(prescriptionGynecHistory);
  if (!groups.length && !showGynec) return null;
  return (
    <SectionStack divider="dashed">
      {showGynec ? (
        <div className={styles.history}>
          <h6 className={styles.historyTitle}>Menstrual Details</h6>
          <GynecFactsV2 gynecHistory={prescriptionGynecHistory} />
        </div>
      ) : null}
      {groups.map((group) => (
        <div className={styles.history} key={group.key}>
          {group.title ? <h6 className={styles.historyTitle}>{group.title}</h6> : null}
          {group.text ? (
            <ul className={styles.list}>
              <li className={styles.listItem}>{group.text}</li>
            </ul>
          ) : null}
          {group.noKnownHistory ? (
            <ul className={styles.list}>
              <li className={styles.listItem}>No known history</li>
            </ul>
          ) : null}
          {group.items.length ? (
            <ul className={styles.list}>
              {group.items.map((item) => (
                <HistoryItem key={item.key} item={item} />
              ))}
            </ul>
          ) : null}
          {group.absent.length ? (
            <ul className={styles.list}>
              {group.absent.map((label, index) => (
                <li className={styles.listItem} key={`${label}-${index}`}>
                  <span className={styles.itemTitle}>{label}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ))}
    </SectionStack>
  );
}

/* ---- Obstetric history ------------------------------------------------------------------- */
const TableNote = ({ label, text }) =>
  text ? (
    <p className={styles.tableNote}>
      <span className={styles.tableNoteLabel}>{label}: </span>
      {text}
    </p>
  ) : null;

/**
 * A history table (Pregnancy history) as one compact block per row (owner, 09-Dec-2026: the
 * 8-column table did not scale): the first column becomes the row tag ("Gravida 1"), the rest
 * flow as "Label: value" facts that wrap at any width. Same columns, values and order as the
 * legacy table; display only.
 */
function RecordRowsV2({ section }) {
  const [first, ...rest] = section.columns;
  const tagLabel = String(first || "").replace(/\s*no\.?$/i, "").trim();
  return (
    <ol className={styles.recordRows} aria-label={section.title}>
      {section.values.map((row, rowIndex) => (
        <li className={styles.recordRow} key={`${section.title}-${rowIndex}`}>
          <span className={styles.recordTag}>{`${tagLabel} ${row[0] ?? rowIndex + 1}`.trim()}</span>
          <InlineFacts items={rest.map((column, index) => ({ id: column, label: column, value: row[index + 1] }))} />
        </li>
      ))}
    </ol>
  );
}

export function ObstetricHistoryV2({ obstetricDetails, pregnancyHistory }) {
  const sections = obstetricSections(obstetricDetails, pregnancyHistory);
  if (!sections.length) return null;
  return (
    <SectionStack divider="dashed">
      {sections.map((section) => (
        <div className={styles.history} key={section.title} data-part="obstetric-section">
          <h6 className={styles.historyTitle}>{section.title}</h6>
          <div className={styles.obstetricGroup}>
            {isObstetricFactSection(section) ? (
              <ValueGrid columns={4}>
                {section.columns.map((column, index) => (
                  <ValueItem key={column} label={column} value={section.values[0][index]} />
                ))}
              </ValueGrid>
            ) : (
              <RecordRowsV2 section={section} />
            )}
            <TableNote label="Remarks" text={section.remarks} />
            <TableNote label="Diagnosis Notes" text={section.diagnosisNotes} />
          </div>
        </div>
      ))}
    </SectionStack>
  );
}
