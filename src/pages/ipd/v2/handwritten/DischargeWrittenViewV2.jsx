/**
 * DischargeWrittenViewV2: the Written Summary of the Discharge Summary tab (v2). Drop-in for the
 * legacy DischargeWrittenView: same props, same behaviour (useDischargeWrittenController: load +
 * live subscription, Written / Digitized view, editor and review navigation, print / download,
 * floating-toolbar model), same copy. The floating glass ToolbarActions renders with the same
 * props as legacy, led by the Written | Digitized switch.
 *
 * Owner 07-Dec-2026, like the Admission Assessment digital view:
 *   - one "Filled by" band (kit InfoStrip variant="card": name, role tag, Created at) across the
 *     top of the workspace card on BOTH the Written and Digitized views;
 *   - the digitized sections as violet section cards (kit SectionStack divider="cards"), label:
 *     value facts in clinical order, long text as a label above its paragraph, recorded allergies
 *     flagged (DigitizedContentV2's ValueV2), and repeating rows (medications, investigations,
 *     procedures) in the house writing format (kit RxRows + rowsFromItems), never a table.
 * Values are shown as entered.
 *
 * Props: patientDetails, patient_data, fromTab, readOnly.
 */
import React from "react";
import { Button, SegmentedControl, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import {
  EmptyState,
  InfoStrip,
  PreviewSection,
  RxRows,
  ScopeRoot,
  SectionStack,
  formatDateTime12,
  rowsFromItems,
  sectionIcon,
} from "../kit";
import {
  describeItem,
  formatPrimitive,
  isEmptyValue,
  sectionTitle,
  unwrap,
  visibleEntries,
} from "../../tabRx/components/digitizedContentHelpers";
import useDischargeWrittenController, { INNER } from "../../tabRx/components/useDischargeWrittenController";
import ToolbarActions from "../../components/ToolbarActions/ToolbarActions";
import WrittenViewV2 from "./WrittenViewV2";
import { NOTHING_READ_TEXT, ValueV2 } from "./DigitizedContentV2";
import { HW_ICONS } from "./handwrittenIcons";
import styles from "./DischargeWrittenViewV2.module.css";

export const DISCHARGE_WRITTEN_COPY = Object.freeze({
  noWrittenTitle: "No written summary yet",
  noWrittenText: "Write the summary by hand, then digitize it to get the digitized summary.",
  writeCta: "Write summary",
  notDigitizedTitle: "Not digitized yet",
  notDigitizedText: "Digitize the handwritten summary to see it here as a summary document.",
  digitizeCta: "Digitize",
  filledBy: "Filled by",
  createdAt: "Created at",
});

/**
 * Rows of a top-level list in the house writing format (kit RxRows): flat objects only. The name
 * key is the legacy one (describeItem: name, medicineName, ...), handed to rowsFromItems as name.
 */
function rxRows(value) {
  if (!Array.isArray(value)) return null;
  const items = value.filter((item) => !isEmptyValue(item));
  if (!items.length || items.some((item) => !item || typeof item !== "object" || Array.isArray(item))) return null;
  const described = items.map(describeItem);
  if (described.some((row) => (row.nested || []).length || isEmptyValue(row.name))) return null;
  return rowsFromItems(
    described.map((row) => ({ name: row.name, ...Object.fromEntries(row.rest.map(([k, v]) => [k, formatPrimitive(v, k)])) })),
  );
}

/** The digitized summary: section tags, content below; repeating rows as inline Rx lists. */
export function DigitizedSummaryV2({ data }) {
  const sections = visibleEntries(unwrap(data));
  if (!sections.length) return <EmptyState size="sm" icon={HW_ICONS.digitize} title={NOTHING_READ_TEXT} />;
  return (
    <div className={styles.summary} data-v2-digital="content">
      <SectionStack divider="cards">
        {sections.map(([key, value]) => {
          const title = sectionTitle(key, value);
          const rows = rxRows(value);
          return (
            <PreviewSection key={key} title={title} icon={sectionIcon(title, key)}>
              {rows ? (
                <RxRows rows={rows} label={title} />
              ) : (
                <ValueV2 value={value} depth={1} />
              )}
            </PreviewSection>
          );
        })}
      </SectionStack>
    </div>
  );
}

export default function DischargeWrittenViewV2({ patientDetails, patient_data, fromTab, readOnly = false }) {
  const { entry, inner, setInner, urls, hasPages, digitized, onDigitizedTab, openEditor, toolbarModel, digitizeOrWrite } =
    useDischargeWrittenController({ patientDetails, patient_data, fromTab, readOnly });

  const innerSwitch = (
    <SegmentedControl
      size="sm"
      theme="neutral"
      aria-label="Written summary view"
      value={inner}
      onValueChange={setInner}
      options={[
        { value: INNER.WRITTEN, label: "Written" },
        { value: INNER.DIGITIZED, label: "Digitized" },
      ]}
    />
  );
  const at = entry?.entryDate || entry?.createdAt;
  const author = entry?.createdBy;
  const model = toolbarModel();
  const toolbarProps = model ? { leading: innerSwitch, ...model } : null;

  const renderWritten = () =>
    hasPages ? (
      <WrittenViewV2 key={entry.id} pageCount={urls.length} urls={urls} />
    ) : (
      <EmptyState
        icon={HW_ICONS.pen}
        title={DISCHARGE_WRITTEN_COPY.noWrittenTitle}
        description={DISCHARGE_WRITTEN_COPY.noWrittenText}
        action={
          !readOnly ? (
            <Button
              variant="solid"
              theme="primary"
              size="md"
              leftIcon={<TPLibraryIcon name={HW_ICONS.pen} variant="linear" size={18} />}
              onClick={openEditor}
            >
              {DISCHARGE_WRITTEN_COPY.writeCta}
            </Button>
          ) : null
        }
      />
    );

  const renderDigitized = () =>
    digitized ? (
      <div className={styles.document} data-v2-discharge="digital">
        <DigitizedSummaryV2 data={entry.digitization.data.__values} />
      </div>
    ) : (
      <EmptyState
        icon={HW_ICONS.digitize}
        title={DISCHARGE_WRITTEN_COPY.notDigitizedTitle}
        description={DISCHARGE_WRITTEN_COPY.notDigitizedText}
        action={
          !readOnly ? (
            <Button
              variant="solid"
              theme="primary"
              size="md"
              leftIcon={<TPLibraryIcon name={HW_ICONS.digitize} variant="linear" size={18} />}
              onClick={digitizeOrWrite}
            >
              {DISCHARGE_WRITTEN_COPY.digitizeCta}
            </Button>
          ) : null
        }
      />
    );

  const showDigital = onDigitizedTab && (entry || hasPages);
  return (
    <ScopeRoot surface="handwritten-discharge" className={styles.root}>
      {hasPages || entry ? (
        <InfoStrip
          className={styles.filledBy}
          variant="card"
          label={DISCHARGE_WRITTEN_COPY.filledBy}
          name={author?.name || ""}
          role={author?.role || ""}
          items={at ? [{ label: DISCHARGE_WRITTEN_COPY.createdAt, value: formatDateTime12(at) }] : []}
        />
      ) : null}
      <div className={styles.content} data-view={onDigitizedTab && digitized ? "digital" : "written"}>
        {showDigital ? renderDigitized() : renderWritten()}
      </div>
      {toolbarProps ? (
        <div className={`ipd-toolbar-edit-custom-print-download ${styles.floatingToolbar}`}>
          <ToolbarActions {...toolbarProps} />
        </div>
      ) : null}
    </ScopeRoot>
  );
}
