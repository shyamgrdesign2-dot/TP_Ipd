/**
 * FormSheetV2: the digitize-review form (a Form Studio schema rendered as a fillable form), v2
 * chrome. Field controls are the legacy FieldControl (pure Tesseract controls, value in /
 * onChange out: dropdowns, dates, tables, signature pad, body diagram), so the values written
 * back to the controller are identical; this file rebuilds the form title, the section cards
 * (kit FormSection: header separated by a divider, violet chip + 14/20 title) and the field
 * frame (label, required mark, help text) on the 12-column grid the schema widths assume.
 *
 * Props (same as legacy FormSheet, review use): form, values, setValue, readOnly.
 */
import React from "react";
import { FormSection, RequiredMark, SectionCardForm, sectionIcon } from "../kit";
import { FieldControl, SELF_LABELLED } from "../../tabRx/review/formSheet/FieldControl";
import { gridStyle } from "../../tabRx/review/formSheet/layout";
import styles from "./FormSheetV2.module.css";

export const NO_FIELDS_TEXT = "No fields in this section.";

function SheetField({ form, field, values, setValue, readOnly }) {
  const showLabel = !SELF_LABELLED.has(field.type) && !(field.type === "info" && !field.label);
  return (
    <div className={styles.field} style={gridStyle(field)} data-field-id={field.id} data-kit="sheet-field">
      {showLabel ? (
        <span className={styles.label}>
          {field.label}
          {field.required ? <RequiredMark /> : null}
        </span>
      ) : null}
      <FieldControl form={form} field={field} values={values} setValue={setValue} readOnly={readOnly} />
      {field.helpText ? <span className={styles.help}>{field.helpText}</span> : null}
    </div>
  );
}

export default function FormSheetV2({ form, values, setValue, readOnly = false }) {
  if (!form) return null;
  const fieldProps = { form, values, setValue, readOnly };
  return (
    <div className={styles.sheet} data-v2-form-sheet="">
      {form.title || form.subtitle ? (
        <header className={styles.head} data-align={form.titleAlign === "center" ? "center" : undefined}>
          {form.title ? <h2 className={styles.title}>{form.title}</h2> : null}
          {form.subtitle ? <p className={styles.subtitle}>{form.subtitle}</p> : null}
        </header>
      ) : null}
      <SectionCardForm>
        {(form.sections || []).map((section) => {
          const grid = (
            <div className={styles.grid}>
              {section.fields.map((field) => (
                <SheetField key={field.id} field={field} {...fieldProps} />
              ))}
              {!section.fields.length ? <span className={styles.help}>{NO_FIELDS_TEXT}</span> : null}
            </div>
          );
          if (section.hideTitle || !section.title) {
            return (
              <div key={section.id} className={styles.untitled} data-maps-to={section.mapsTo || undefined}>
                {grid}
              </div>
            );
          }
          return (
            <FormSection
              key={section.id}
              title={section.title}
              icon={sectionIcon(section.title, section.mapsTo)}
              data-maps-to={section.mapsTo || undefined}
            >
              {grid}
            </FormSection>
          );
        })}
      </SectionCardForm>
    </div>
  );
}
