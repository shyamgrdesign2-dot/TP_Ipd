import React, { useMemo } from "react";
import { RxPadSection, TesseractThemeProvider, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import "@dhspl-tatvacare/tesseract-ui/styles.css";
import { FIELD_TYPES, emptyValueFor, isEmptyValue } from "../engine/schema";
import FieldControl from "./FieldControl";
import { gridColumns, packGrid, sectionIcon, toBlocks } from "./layoutRules";
import "./FormSheet.scss";

// Renders a FormSchema in the same UI as the Write Form review page: one white
// Tesseract RxPadSection card per section (icon, title, template actions, divider)
// on a subtle neutral background, with Tesseract inputs. Reusable:
//
// <FormSheet
//   schema={FormSchema}
//   values={FormValues}                       // partial is fine; every field is shown
//   onChange={(nextValues, fieldId) => {}}
//   readOnly={false}
//   filledIds={["patient_name"]}              // read from handwriting: subtle highlight
//   confidence={{ patient_name: 0.92 }}       // below 0.6 gets a "Check" tag
//   selectedFieldId / onSelectField(fieldId)  // studio selection (optional)
//   selectedSectionId / onSelectSection(id)
//   sectionActions={(section) => node}        // header actions per section (optional)
// />

const LOW_CONFIDENCE = 0.6;

const spanStyle = (span, columns) =>
  span >= columns ? { gridColumn: "1 / -1" } : span > 1 ? { gridColumn: `span ${span}` } : undefined;

// layout: "stack" (label above the control), "row" (label left, control right:
// toggles), "bare" (the control carries its own label: tick boxes), "solo" (no
// label: the only free text box or table of a section).
const FieldShell = ({
  field,
  value,
  onChange,
  readOnly,
  filled,
  lowConfidence,
  selected,
  onSelect,
  columns = 1,
  formKey,
  layout = "stack",
  span = 1,
}) => {
  const inputId = `fs-${formKey}-${field.id}`;
  const hasValue = !isEmptyValue(field, value);
  const cls = [
    "fs-field",
    `fs-field--${field.type}`,
    `fs-field--${layout}`,
    filled && hasValue ? "is-filled" : "",
    selected ? "is-selected" : "",
    onSelect ? "is-selectable" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const label =
    layout === "stack" || layout === "row" ? (
      <div className="fs-field__label">
        <label htmlFor={inputId}>
          {field.label}
          {field.required ? <span className="fs-req" aria-label="required"> *</span> : null}
        </label>
        {filled && hasValue && lowConfidence ? <span className="fs-tag fs-tag--warn">Check</span> : null}
      </div>
    ) : null;
  return (
    <div
      className={cls}
      style={layout === "stack" || layout === "bare" ? spanStyle(span, columns) : undefined}
      data-field-id={field.id}
      onMouseDownCapture={onSelect ? () => onSelect(field.id) : undefined}
      onFocusCapture={onSelect ? () => onSelect(field.id) : undefined}
    >
      {label}
      <div className="fs-field__control">
        <FieldControl field={field} value={value} onChange={onChange} readOnly={readOnly} inputId={inputId} />
      </div>
      {field.hint && layout !== "row" ? <p className="fs-field__hint">{field.hint}</p> : null}
    </div>
  );
};


const FormSheet = ({
  schema,
  values = {},
  onChange,
  readOnly = false,
  filledIds,
  confidence = {},
  selectedFieldId,
  onSelectField,
  selectedSectionId,
  onSelectSection,
  sectionActions,
  className = "",
  children,
}) => {
  const filledSet = useMemo(() => new Set(filledIds || []), [filledIds]);
  if (!schema) return null;
  const setValue = (field, next) => {
    if (!onChange) return;
    onChange({ ...values, [field.id]: next }, field.id);
  };
  const formKey = String(schema.id || "form").replace(/[^a-z0-9_-]/gi, "");

  return (
    <TesseractThemeProvider colorScheme="light">
      <article className={`fs-sheet ${className}`} aria-label={schema.title}>
        <header className="fs-sheet__head">
          <TPLibraryIcon name="document-text" variant="bulk" size={20} color="#581C87" />
          <h1 className="fs-sheet__title">{schema.title}</h1>
          {schema.description ? <p className="fs-sheet__desc">{schema.description}</p> : null}
        </header>
        {children}
        <div className="sf fs-cards">
          {(schema.sections || []).map((section) => {
            const fields = section.fields || [];
            const columns = gridColumns(section);
            const blocks = toBlocks(fields);
            // A section that is one free text box or one table shows it without a
            // repeated label, as on the review page.
            const solo =
              fields.length === 1 && [FIELD_TYPES.TEXTAREA, FIELD_TYPES.TABLE].includes(fields[0].type);
            const selected = selectedSectionId === section.id && !selectedFieldId;
            const shell = (field, layout, cols, span = 1) => {
              const value = values[field.id] === undefined ? emptyValueFor(field) : values[field.id];
              const conf = confidence?.[field.id];
              return (
                <FieldShell
                  key={field.id}
                  field={field}
                  value={value}
                  onChange={(next) => setValue(field, next)}
                  readOnly={readOnly}
                  filled={filledSet.has(field.id)}
                  lowConfidence={typeof conf === "number" && conf < LOW_CONFIDENCE}
                  selected={selectedFieldId === field.id}
                  onSelect={onSelectField}
                  columns={cols}
                  formKey={formKey}
                  layout={layout}
                  span={span}
                />
              );
            };
            const body = fields.length ? (
              <div className="fs-blocks">
                {blocks.map((block, i) => {
                  const key = `${block.kind}-${i}`;
                  switch (block.kind) {
                    case "grid":
                      return (
                        <div
                          key={key}
                          className="fs-grid"
                          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
                        >
                          {packGrid(block.fields, columns)
                            .flat()
                            .map(({ field: f, span }) =>
                              shell(f, f.type === FIELD_TYPES.CHECKBOX ? "bare" : "stack", columns, span)
                            )}
                        </div>
                      );
                    case "choices":
                      return (
                        <div key={key} className="fs-tile">
                          {block.fields.map((f) => shell(f, "stack", 1))}
                        </div>
                      );
                    case "toggles":
                      return (
                        <div
                          key={key}
                          className={`fs-tile fs-tile--list ${block.fields.length >= 4 ? "fs-tile--two" : ""}`}
                        >
                          {block.fields.map((f) => shell(f, "row", 1))}
                        </div>
                      );
                    case "ticks":
                      return (
                        <div key={key} className="fs-tile fs-tile--ticks">
                          {block.fields.map((f) => shell(f, "bare", 1))}
                        </div>
                      );
                    default:
                      return (
                        <div key={key} className="fs-wide">
                          {block.fields.map((f) => shell(f, solo ? "solo" : "stack", 1))}
                        </div>
                      );
                  }
                })}
              </div>
            ) : (
              <p className="fs-muted">No fields in this section.</p>
            );
            return (
              <div
                key={section.id}
                className={`fs-card ${selected ? "is-selected" : ""}`}
                onMouseDownCapture={
                  onSelectSection
                    ? (e) => {
                        if (e.target.closest?.("header") && !e.target.closest?.("button")) onSelectSection(section.id);
                      }
                    : undefined
                }
              >
                {section.hideTitle ? (
                  // A block that needs no heading (e.g. the patient strip): a plain card.
                  <section className="fs-plain-card" aria-label={section.title}>
                    {body}
                  </section>
                ) : (
                  <RxPadSection
                    className="sf-rx"
                    title={section.title}
                    icon={sectionIcon(section)}
                    iconColor="var(--tesseract-violet-500)"
                    headerActions={
                      sectionActions ? <div className="sf-actions">{sectionActions(section)}</div> : null
                    }
                  >
                    {section.description ? <p className="fs-section__desc">{section.description}</p> : null}
                    {body}
                  </RxPadSection>
                )}
              </div>
            );
          })}
        </div>
      </article>
    </TesseractThemeProvider>
  );
};

export default FormSheet;
