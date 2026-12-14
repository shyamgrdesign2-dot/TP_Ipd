import { FieldControl, SELF_LABELLED } from "./FieldControl.jsx";
import { gridStyle, sectionIcon } from "./layout.js";

// Renders a whole FormSchema as a fillable form (ported from Form Studio).
// Studio selection/inspector props are optional and unused on digitize review.

function Field({
  form,
  field,
  sectionId,
  values,
  setValue,
  selection,
  onSelect,
  readOnly,
}) {
  const selected =
    selection?.kind === "field" && selection.fieldId === field.id;
  const showLabel =
    !SELF_LABELLED.has(field.type) && !(field.type === "info" && !field.label);
  return (
    <div
      className={`fs-field${selected ? " is-selected" : ""}`}
      style={gridStyle(field)}
      data-field-id={field.id}
      onClickCapture={
        onSelect
          ? () => onSelect({ kind: "field", sectionId, fieldId: field.id })
          : undefined
      }
    >
      {showLabel && (
        <span className="fs-field__label">
          {field.label}
          {field.required && <span className="fs-field__required">*</span>}
        </span>
      )}
      <FieldControl
        form={form}
        field={field}
        values={values}
        setValue={setValue}
        readOnly={readOnly}
      />
      {field.helpText && (
        <span className="fs-field__help">{field.helpText}</span>
      )}
    </div>
  );
}

function SectionBody({ section, ...rest }) {
  return (
    <div className="fs-grid">
      {section.fields.map((field) => (
        <Field
          key={field.id}
          field={field}
          sectionId={section.id}
          {...rest}
        />
      ))}
      {!section.fields.length && (
        <span className="fs-field__help" style={{ gridColumn: "1 / -1" }}>
          No fields in this section.
        </span>
      )}
    </div>
  );
}

function SectionCard({ title, mapsTo, selected, onClick, children }) {
  return (
    <div
      className={`fs-card${selected ? " is-selected" : ""}`}
      onClick={onClick}
      data-maps-to={mapsTo || undefined}
    >
      {title ? (
        <div className="fs-card__head">
          <span className="fs-card__icon" aria-hidden="true">
            {/* Icon name kept for CSS hooks; Tesseract RxPadSection not in portal. */}
            {sectionIcon(mapsTo)}
          </span>
          <h2 className="fs-card__title">{title}</h2>
        </div>
      ) : null}
      {title ? <div className="fs-card__divider" /> : null}
      {children}
    </div>
  );
}

export function FormSheet({
  form,
  values,
  setValue,
  selection,
  onSelect,
  readOnly = false,
}) {
  if (!form) return null;
  const selectSection = (sectionId) => (e) => {
    if (!onSelect || e.target.closest("[data-field-id]")) return;
    onSelect({ kind: "section", sectionId });
  };
  const fieldProps = { form, values, setValue, selection, onSelect, readOnly };

  return (
    <div className={`fs-form${onSelect ? " fs-studio" : ""}`}>
      <header
        className={`fs-form__header${
          form.titleAlign === "center" ? " is-center" : ""
        }`}
        onClick={onSelect ? () => onSelect({ kind: "form" }) : undefined}
        style={onSelect ? { cursor: "pointer" } : undefined}
      >
        <h1 className="fs-form__title">{form.title}</h1>
        {form.subtitle && (
          <span className="fs-form__subtitle">{form.subtitle}</span>
        )}
      </header>

      {(form.sections || []).map((section) => {
        const selected =
          selection?.kind === "section" && selection.sectionId === section.id;
        return (
          <SectionCard
            key={section.id}
            title={section.hideTitle ? null : section.title}
            mapsTo={section.mapsTo}
            selected={selected}
            onClick={selectSection(section.id)}
          >
            <SectionBody section={section} {...fieldProps} />
          </SectionCard>
        );
      })}
    </div>
  );
}

export default FormSheet;
