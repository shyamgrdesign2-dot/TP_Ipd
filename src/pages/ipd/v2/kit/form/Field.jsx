/**
 * Field / FieldGrid / FieldMessage: the form-field frame (ported from HMS tesseract-kit/form/Field).
 *
 * <Field label required helper error full span htmlFor labelId messageId kind>
 *   A label (red asterisk when required) above any control and ONE helper-or-error line below.
 *   The typed fields (TextField, SelectField, DateField ...) already wrap themselves in a Field;
 *   use Field directly only for custom content (a read-only value, a domain picker bridge, a
 *   group of checkboxes). `kind` sets data-kit="<kind>" (default "field") for fieldFlow and
 *   focusFirstError. Validation stays in the controller, exactly as legacy.
 * <FieldGrid columns>   1 | 2 | 3 | 4 columns sized by its CONTAINER (the section / drawer body):
 *     1000px+ 4, 760-999 3, 480-759 2, under 480 1; never more than `columns`.
 *     Children may carry data-full (whole row) or data-span="2" (or use Field full / span).
 * <FieldMessage error helper id live>   the message line alone.
 */
import React, { Children, cloneElement, isValidElement, useId } from "react";
import styles from "./form.module.css";

export const hasMessage = (error, helper) =>
  (error != null && error !== false && error !== "") || (helper != null && helper !== false && helper !== "");

export function FieldMessage({ error, helper, id, live }) {
  if (!hasMessage(error, helper)) return null;
  return (
    <p id={id} className={styles.message} data-tone={error ? "error" : undefined} role={error && live === "alert" ? "alert" : undefined}>
      {error || helper}
    </p>
  );
}

export function RequiredMark() {
  return (
    <span className={styles.required} aria-hidden="true">
      *
    </span>
  );
}

function describe(children, messageId, error, showMessage) {
  const items = Children.toArray(children);
  if (items.length !== 1 || !isValidElement(items[0]) || typeof items[0].type !== "string") return children;
  const child = items[0];
  const extra = {};
  if (showMessage && child.props["aria-describedby"] == null) extra["aria-describedby"] = messageId;
  if (error && child.props["aria-invalid"] == null) extra["aria-invalid"] = true;
  return Object.keys(extra).length ? cloneElement(child, extra) : children;
}

export function Field({
  label,
  required = false,
  helper,
  error,
  full = false,
  span,
  htmlFor,
  labelId,
  messageId,
  kind = "field",
  children,
  className,
}) {
  const autoId = useId();
  const msgId = messageId || `${autoId}-msg`;
  const showMessage = hasMessage(error, helper);
  return (
    <div
      className={[styles.field, className].filter(Boolean).join(" ")}
      data-full={full || undefined}
      data-span={Number(span) === 2 ? "2" : undefined}
      data-invalid={error ? true : undefined}
      data-kit={kind}
    >
      {label != null && label !== "" ? (
        <label id={labelId} htmlFor={htmlFor} className={styles.label}>
          {label}
          {required ? <RequiredMark /> : null}
        </label>
      ) : null}
      {describe(children, msgId, error, showMessage)}
      <FieldMessage error={error} helper={helper} id={msgId} />
    </div>
  );
}

export function FieldGrid({ columns = 2, children, className }) {
  const cols = Math.min(Math.max(Number(columns) || 1, 1), 4);
  return (
    <div className={styles.gridBox} data-kit="field-grid-box">
      <div className={[styles.grid, className].filter(Boolean).join(" ")} data-cols={cols} data-kit="field-grid">
        {children}
      </div>
    </div>
  );
}

export default Field;
