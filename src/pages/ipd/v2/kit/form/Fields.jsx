/**
 * Typed form fields. Each one is a kit Field (label, one message line, grid span) around ONE
 * Tesseract control. No native date / time / checkbox / radio inputs anywhere in v2.
 *
 * Shared props on every field:
 *   label, required, helper, error (string; replaces helper, sets the error state),
 *   disabled, full (whole grid row), span (2), name, id, className
 *
 * <TextField value onChange(value, event) placeholder type maxLength unit leftIcon readOnly>
 * <TextAreaField value onChange(value, event) placeholder maxLength rows(min lines) maxHeight>
 *     InputBox autoGrow (a real <textarea>). Enter inserts a newline (fieldFlow skips it).
 * <SelectField options=[{value,label,disabled?}] value onChange(value) placeholder searchable clearable>
 * <MultiSelectField options value=[...] onChange(values) placeholder searchable chips>
 * <DateField value onChange(date|null, meta) minDate maxDate placeholder>
 *     DS DatePicker mode "single". value: Date | ISO string | epoch | moment / dayjs.
 *     onChange hands back a JS Date (or null on Clear): convert to the legacy format in the
 *     controller glue exactly as the legacy onChange did (payload stays byte-identical).
 * <TimeField value onChange("HH:mm"|null, meta) minuteStep use12Hour(default true)>
 *     DS DatePicker mode "time"; value "HH:mm" | Date. Shows 12-hour with AM/PM.
 * <CheckboxBox checked onChange(checked) label description>
 *     An on/off flag: DS Checkbox inside an input-shaped outlined box, box LEFT, label after.
 * <SegmentedField options value onChange(value)>   2 to 4 exclusive options (DS SegmentedControl).
 * <YesNoField value onChange(value) yesValue noValue yesLabel noLabel>
 *     A question answered on purpose: starts UNANSWERED when value is null / undefined.
 */
import React, { useId, useMemo, useRef } from "react";
import { Checkbox, DatePicker, Dropdown, InputBox, SegmentedControl } from "@dhspl-tatvacare/tesseract-ui";
import { Field } from "./Field";
import { toDate } from "../format";
import styles from "./form.module.css";

const statusOf = (error) => (error ? "error" : undefined);

/* The DS DatePicker re-parses its value whenever the value IDENTITY changes, so a Date built on
   every render (from an ISO string or a moment) would reset it in a loop. Keep one Date per
   instant. */
const stampOf = (value) => {
  const d = toDate(value);
  return d ? d.getTime() : null;
};
function useStableDate(value) {
  const stamp = stampOf(value);
  return useMemo(() => (stamp == null ? null : new Date(stamp)), [stamp]);
}

export function TextField({
  label,
  required,
  helper,
  error,
  disabled,
  full,
  span,
  value,
  onChange,
  placeholder,
  type = "text",
  maxLength,
  unit,
  leftIcon,
  readOnly,
  name,
  id,
  className,
  inputProps,
}) {
  const autoId = useId();
  const inputId = id || `${autoId}-input`;
  return (
    <Field kind="text-field" helper={helper} error={error} full={full} span={span} className={className}>
      <InputBox
        id={inputId}
        name={name}
        label={label}
        required={required}
        type={type}
        value={value ?? ""}
        onChange={(event) => onChange?.(event.target.value, event)}
        placeholder={placeholder}
        maxLength={maxLength}
        unit={unit}
        leftIcon={leftIcon}
        readOnly={readOnly}
        disabled={disabled}
        status={error ? "error" : "default"}
        fullWidth
        aria-invalid={error ? true : undefined}
        {...inputProps}
      />
    </Field>
  );
}

export function TextAreaField({
  label,
  required,
  helper,
  error,
  disabled,
  full = true,
  span,
  value,
  onChange,
  placeholder,
  maxLength,
  maxHeight = 240,
  readOnly,
  name,
  id,
  className,
  inputProps,
}) {
  const autoId = useId();
  const inputId = id || `${autoId}-input`;
  return (
    <Field kind="textarea-field" helper={helper} error={error} full={full} span={span} className={className}>
      <InputBox
        id={inputId}
        name={name}
        label={label}
        required={required}
        autoGrow
        maxHeight={maxHeight}
        value={value ?? ""}
        onChange={(event) => onChange?.(event.target.value, event)}
        placeholder={placeholder}
        maxLength={maxLength}
        showCount={Boolean(maxLength)}
        readOnly={readOnly}
        disabled={disabled}
        status={error ? "error" : "default"}
        fullWidth
        aria-invalid={error ? true : undefined}
        {...inputProps}
      />
    </Field>
  );
}

export function SelectField({
  label,
  required,
  helper,
  error,
  disabled,
  full,
  span,
  options = [],
  value,
  onChange,
  placeholder = "Select",
  searchable,
  clearable,
  loading,
  className,
  dropdownProps,
}) {
  return (
    <Field kind="select-field" helper={helper} error={error} full={full} span={span} className={className}>
      <Dropdown
        label={label}
        ariaLabel={typeof label === "string" ? label : undefined}
        options={options}
        value={value ?? ""}
        onChange={(next) => onChange?.(next)}
        placeholder={placeholder}
        searchable={searchable ?? options.length > 7}
        clearable={clearable}
        loading={loading}
        disabled={disabled}
        status={statusOf(error)}
        aria-required={required || undefined}
        {...dropdownProps}
      />
    </Field>
  );
}

export function MultiSelectField({
  label,
  required,
  helper,
  error,
  disabled,
  full,
  span,
  options = [],
  value,
  onChange,
  placeholder = "Select",
  searchable = true,
  chips = true,
  className,
  dropdownProps,
}) {
  return (
    <Field kind="select-field" helper={helper} error={error} full={full} span={span} className={className}>
      <Dropdown
        mode="multi"
        optionControl="checkbox"
        chips={chips}
        label={label}
        ariaLabel={typeof label === "string" ? label : undefined}
        options={options}
        value={Array.isArray(value) ? value : []}
        onChange={(next) => onChange?.(Array.isArray(next) ? next : [])}
        placeholder={placeholder}
        searchable={searchable}
        disabled={disabled}
        status={statusOf(error)}
        aria-required={required || undefined}
        {...dropdownProps}
      />
    </Field>
  );
}

export function DateField({
  label,
  required,
  helper,
  error,
  disabled,
  full,
  span,
  value,
  onChange,
  minDate,
  maxDate,
  isDateDisabled,
  placeholder,
  className,
  pickerProps,
}) {
  const dateValue = useStableDate(value);
  const min = useStableDate(minDate);
  const max = useStableDate(maxDate);
  return (
    <Field kind="date-field" helper={helper} error={error} full={full} span={span} className={className}>
      <DatePicker
        mode="single"
        label={label}
        required={required}
        value={dateValue}
        onChange={(payload) => onChange?.(payload?.date ?? null, payload)}
        minDate={min || undefined}
        maxDate={max || undefined}
        isDateDisabled={isDateDisabled}
        placeholder={placeholder}
        disabled={disabled}
        status={statusOf(error)}
        fullWidth
        {...pickerProps}
      />
    </Field>
  );
}

/* "HH:mm" for the picker; a string keeps its identity, a Date-like becomes a string. */
const toTimeValue = (value) => {
  if (value == null || value === "") return null;
  if (typeof value === "string") return value;
  const d = toDate(value);
  return d ? `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` : null;
};

export function TimeField({
  label,
  required,
  helper,
  error,
  disabled,
  full,
  span,
  value,
  onChange,
  minuteStep = 1,
  use12Hour = true,
  placeholder,
  className,
  pickerProps,
}) {
  // DS DatePicker (1.0.6) listens to every document mousedown, even while closed, and in time mode
  // commits its staged time on any outside click. Until the picker has been opened that staged
  // time is its default 09:00, so the first click anywhere on a form reset the time to 09:00 AM
  // (owner, 14-Dec-2026). Only a pick made after the user opened this picker is passed on.
  const openedRef = useRef(false);
  const markOpened = () => {
    if (!disabled) openedRef.current = true;
  };
  return (
    <Field kind="time-field" helper={helper} error={error} full={full} span={span} className={className}>
      <div className={styles.timeGuard} onPointerDownCapture={markOpened} onKeyDownCapture={markOpened}>
      <DatePicker
        mode="time"
        label={label}
        required={required}
        value={toTimeValue(value)}
        onChange={(payload) => {
          if (!openedRef.current) return;
          openedRef.current = false;
          onChange?.(payload?.time ?? null, payload);
        }}
        minuteStep={minuteStep}
        use12Hour={use12Hour}
        placeholder={placeholder}
        disabled={disabled}
        status={statusOf(error)}
        fullWidth
        {...pickerProps}
      />
      </div>
    </Field>
  );
}

export function CheckboxBox({ label, description, checked, onChange, disabled, error, helper, full, span, name, className }) {
  return (
    <Field kind="checkbox-field" helper={helper} error={error} full={full} span={span} className={className}>
      <div className={styles.checkboxBox} data-checked={checked || undefined} data-disabled={disabled || undefined}>
        <Checkbox
          checked={Boolean(checked)}
          onCheckedChange={(next) => onChange?.(Boolean(next))}
          label={label}
          description={description}
          disabled={disabled}
          error={Boolean(error)}
          name={name}
        />
      </div>
    </Field>
  );
}

export function SegmentedField({ label, required, helper, error, disabled, full, span, options = [], value, onChange, className }) {
  const labelId = useId();
  return (
    <Field kind="segmented-field" label={label} required={required} labelId={labelId} helper={helper} error={error} full={full} span={span} className={className}>
      <div className={styles.segmented} data-unanswered={value == null || value === "" ? true : undefined}>
        <SegmentedControl
          options={options}
          value={value ?? null}
          onValueChange={(next) => onChange?.(next)}
          size="sm"
          variant="pill"
          disabled={disabled}
          aria-labelledby={labelId}
        />
      </div>
    </Field>
  );
}

export function YesNoField({
  label,
  required,
  helper,
  error,
  disabled,
  full,
  span,
  value,
  onChange,
  yesValue = true,
  noValue = false,
  yesLabel = "Yes",
  noLabel = "No",
  className,
}) {
  const options = [
    { value: "__no", label: noLabel },
    { value: "__yes", label: yesLabel },
  ];
  const current = value === yesValue ? "__yes" : value === noValue ? "__no" : null;
  return (
    <SegmentedField
      label={label}
      required={required}
      helper={helper}
      error={error}
      disabled={disabled}
      full={full}
      span={span}
      className={className}
      options={options}
      value={current}
      onChange={(next) => onChange?.(next === "__yes" ? yesValue : noValue)}
    />
  );
}
