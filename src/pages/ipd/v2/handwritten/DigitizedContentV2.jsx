/**
 * DigitizedContentV2: read-only render of digitized (reviewed) values on the Digital tab (v2).
 * The value rules (hidden keys, labels, empties, Slate / option-coded / checklist values, units,
 * list naming, section titles, form-level unwrap) are the shared digitizedContentHelpers; only
 * the markup is new (SPEC 18.10: no "Label: value | Label: value" run-on lines):
 *   section            PreviewSection (violet chip + 14/20 title), sections split by a hairline
 *   flat facts         ValueGrid: label 12/16 above value 14/20 (consecutive simple values)
 *   long text          label 12/16 over clinical text 14/22 (full row)
 *   repeating rows     ClinicalTableFrame: name column, then one column per field (nested
 *                      values render inside their cell); plain lists stay a bulleted list
 *   nested groups      SubGroup labels split by dashed dividers (never a third box)
 *
 * Props (same as legacy DigitizedContent): data, meta.
 */
import React from "react";
import {
  RxRows,
  ClinicalTableFrame,
  EmptyState,
  PreviewSection,
  PreviewValue,
  SectionStack,
  SubGroup,
  ValueGrid,
  ValueItem,
  isRecordedAllergy,
  orderClinicalLines,
  cleanCopy,
  sectionIcon,
} from "../kit";
import {
  NAME_KEYS,
  describeItem,
  fieldLabel,
  formatField,
  formatPrimitive,
  isDataImage,
  isEmptyValue,
  isOptionCoded,
  isPrimitive,
  optionCodedText,
  sectionTitle,
  slateToText,
  unwrap,
  visibleEntries,
} from "../../tabRx/components/digitizedContentHelpers";
import { imageSrcOf } from "../../tabRx/utils/digitizedDisplay";
import { HW_ICONS } from "./handwrittenIcons";
import styles from "./DigitizedContentV2.module.css";

export const NOTHING_READ_TEXT = "The AI could not find any clinical fields in this handwriting.";

const text = (value) => cleanCopy(String(value ?? ""));

function SignatureImage({ src, alt = "Signature" }) {
  return <img className={styles.sign} src={src} alt={alt} />;
}

function Labelled({ label, children }) {
  return (
    <div className={styles.field} data-v2-digital="field">
      {label ? <h6 className={styles.label}>{label}</h6> : null}
      {children}
    </div>
  );
}

/** A value that reads as one fact in a grid: a primitive, an option-coded pick or a data image. */
const isFact = (value) =>
  isPrimitive(value) || isOptionCoded(value) || (typeof value === "string" && !!imageSrcOf(value));

/** Display node for one fact (units on plain values, as legacy InlineRow / option-coded rows). */
function factValue(key, value, obj, meta) {
  const image = imageSrcOf(value);
  if (image) return <SignatureImage src={image} alt={fieldLabel(key, meta)} />;
  if (isOptionCoded(value)) return text(optionCodedText(value));
  return text(formatField(key, value, obj, meta));
}

/** Long values (several lines or long sentences) take the full grid row. */
const isLong = (node) => typeof node === "string" && (node.includes("\n") || node.length > 80);

function FactsGrid({ entries, obj, meta }) {
  // Clinical display order (kit clinicalFormat): vitals first in Temp, Pulse, Resp, BP, SpO2 order.
  const ordered = orderClinicalLines(entries, ([k]) => fieldLabel(k, meta));
  return (
    <ValueGrid columns={4}>
      {ordered.map(([k, v]) => {
        const node = factValue(k, v, obj, meta);
        const label = fieldLabel(k, meta);
        return (
          <ValueItem
            key={k}
            label={label}
            value={node}
            full={isLong(node)}
            tone={isRecordedAllergy(label, node) ? "alert" : undefined}
          />
        );
      })}
    </ValueGrid>
  );
}

/** Column label of the name column: the schema label of the first item's name key. */
function nameColumnTitle(items, meta) {
  for (const item of items) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const key = NAME_KEYS.find((k) => item[k] !== undefined && isPrimitive(item[k]) && !isEmptyValue(item[k]));
    if (key) return fieldLabel(key, meta);
  }
  return fieldLabel("name", meta);
}

function ListValue({ items, depth, meta, label }) {
  const rows = items.filter((item) => !isEmptyValue(item)).map((item) => ({ item, ...describeItem(item) }));
  if (!rows.length) return null;
  const isPlain = rows.every((row) => !row.rest.length && !(row.nested || []).length);
  if (isPlain) {
    return (
      <ul className={styles.list}>
        {rows.map((row, idx) => (
          <li key={idx} className={styles.listItem}>
            {text(row.name)}
          </li>
        ))}
      </ul>
    );
  }
  // Inline Rx format (owner, 07-Dec-2026: medications / investigations read like the Rx pad, not a
  // table): the name, then its details on one quiet line, "1 tablet | Twice daily | 5 days".
  // A table is kept only for rows with nested values or images.
  const inlineable = rows.every(
    (row) => !(row.nested || []).length && row.rest.every(([, v]) => !isDataImage(v) && typeof v !== "object"),
  );
  if (inlineable) {
    return (
      <RxRows
        label={label || undefined}
        rows={rows.map((row) => ({
          name: isEmptyValue(row.name) ? "" : String(row.name),
          parts: row.rest.filter(([, v]) => !isEmptyValue(v)).map(([k, v]) => ({ key: k, label: fieldLabel(k, meta), value: formatPrimitive(v, k) })),
        }))}
      />
    );
  }
  // Repeating rows: one column per field, in first-seen order.
  const columns = [];
  const seen = new Set();
  const addColumn = (key, kind) => {
    if (seen.has(key)) return;
    seen.add(key);
    columns.push({ key, kind });
  };
  rows.forEach((row) => {
    row.rest.forEach(([k]) => addColumn(k, "fact"));
    (row.nested || []).forEach(([k]) => addColumn(k, "nested"));
  });
  const hasName = rows.some((row) => !isEmptyValue(row.name));
  const tableColumns = [
    ...(hasName
      ? [{ key: "__name", title: nameColumnTitle(items, meta), minWidth: 160, render: (row) => (isEmptyValue(row.name) ? null : text(row.name)) }]
      : []),
    ...columns.map(({ key, kind }) => ({
      key,
      title: fieldLabel(key, meta),
      minWidth: 120,
      render: (row) => {
        if (kind === "nested") {
          const hit = (row.nested || []).find(([k]) => k === key);
          return hit && !isEmptyValue(hit[1]) ? <ValueV2 value={hit[1]} depth={depth + 1} meta={meta} /> : null;
        }
        const hit = row.rest.find(([k]) => k === key);
        if (!hit) return null;
        if (isDataImage(hit[1])) return <SignatureImage src={imageSrcOf(hit[1])} alt={fieldLabel(key, meta)} />;
        return text(formatPrimitive(hit[1], key));
      },
    })),
  ];
  return <ClinicalTableFrame columns={tableColumns} rows={rows} caption={label || undefined} />;
}

export function ValueV2({ label, value, depth = 0, meta, fieldKey }) {
  if (isEmptyValue(value)) return null;

  const slate = slateToText(value);
  const image = imageSrcOf(value);
  if (image && typeof value === "string") {
    return (
      <Labelled label={label}>
        <SignatureImage src={image} alt={label || "Signature"} />
      </Labelled>
    );
  }
  if (slate !== null || isPrimitive(value) || isOptionCoded(value)) {
    const body =
      slate !== null ? slate : isOptionCoded(value) ? optionCodedText(value) : formatPrimitive(value, fieldKey);
    return (
      <Labelled label={label}>
        <PreviewValue>{text(body)}</PreviewValue>
      </Labelled>
    );
  }

  if (Array.isArray(value)) {
    return (
      <Labelled label={label}>
        <ListValue items={value} depth={depth} meta={meta} label={label} />
      </Labelled>
    );
  }

  const entries = visibleEntries(value);
  // Consecutive simple values share one grid; long text, lists and groups keep their own block,
  // in the legacy order.
  const blocks = [];
  entries.forEach(([k, v]) => {
    const last = blocks[blocks.length - 1];
    if (isFact(v) && slateToText(v) === null) {
      if (last && last.kind === "facts") last.entries.push([k, v]);
      else blocks.push({ kind: "facts", key: k, entries: [[k, v]] });
    } else {
      blocks.push({ kind: "value", key: k, entry: [k, v] });
    }
  });
  const body = (
    <SectionStack divider="dashed">
      {blocks.map((block) =>
        block.kind === "facts" ? (
          <FactsGrid key={block.key} entries={block.entries} obj={value} meta={meta} />
        ) : (
          <ValueV2
            key={block.key}
            fieldKey={block.entry[0]}
            label={fieldLabel(block.entry[0], meta)}
            value={block.entry[1]}
            depth={depth + 1}
            meta={meta}
          />
        ),
      )}
    </SectionStack>
  );
  return label ? <SubGroup label={label}>{body}</SubGroup> : body;
}

export default function DigitizedContentV2({ data, meta = null }) {
  const root = unwrap(data);
  const sections = visibleEntries(root);
  if (!sections.length) {
    return <EmptyState size="sm" icon={HW_ICONS.digitize} title={NOTHING_READ_TEXT} />;
  }
  return (
    <div className={styles.root} data-v2-digital="content">
      <SectionStack divider="tags">
        {sections.map(([key, value]) => {
          const title = sectionTitle(key, value, meta);
          return (
            <PreviewSection key={key} title={title} icon={sectionIcon(title, key)}>
              <ValueV2 value={value} depth={1} meta={meta} />
            </PreviewSection>
          );
        })}
      </SectionStack>
    </div>
  );
}
