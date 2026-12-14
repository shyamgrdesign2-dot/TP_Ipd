import {
  Checkbox,
  DatePicker,
  Dropdown,
  InputBox,
  Radio,
  RadioGroup,
  SegmentedControl,
  Toggle,
} from "@dhspl-tatvacare/tesseract-ui";
import { formatDate, formatDateTime, parseDate, resolveControl, toOptions } from "./layout.js";
import { ListField, TableField } from "./RepeatingFields.jsx";
import { SignaturePad } from "./SignaturePad.jsx";
import { DiagramField } from "./DiagramField.jsx";

// One field of the schema rendered as Tesseract controls. Pure: value in, onChange out.

function TickBoxes({ options, selected, onToggle, readOnly }) {
  return (
    <div className="fs-choice-tile">
      {options.map((o) => (
        <Checkbox key={o} size="sm" label={o} checked={selected.includes(o)} disabled={readOnly} onCheckedChange={(on) => onToggle(o, on)} />
      ))}
    </div>
  );
}

/** Keep OCR values visible even when they are not in the published option list. */
const withCurrentOptions = (options, current) => {
  const base = Array.isArray(options) ? [...options] : [];
  const extras = Array.isArray(current) ? current : current ? [current] : [];
  extras.forEach((item) => {
    if (item == null || item === "") return;
    const text = String(item);
    if (!base.some((opt) => String(opt) === text)) base.push(text);
  });
  return base;
};

function SingleChoice({ field, value, onChange, readOnly }) {
  const control = resolveControl(field);
  const options = withCurrentOptions(field.options || [], value);
  // "Other" with a blank to write in: an editable dropdown that accepts free text.
  if (field.allowOther && (control === "dropdown" || control === "search")) {
    return (
      <Dropdown editable allowCustom options={toOptions(options)} value={value || ""} onChange={onChange} placeholder={field.placeholder || "Select or type"} disabled={readOnly} />
    );
  }
  switch (control) {
    case "segmented":
      return (
        <div>
          <SegmentedControl size="sm" options={toOptions(options)} value={value || ""} disabled={readOnly} onValueChange={(v) => onChange(v)} />
        </div>
      );
    case "radio":
      return (
        <div className="fs-choice-tile">
          <RadioGroup value={value || ""} onChange={(v) => !readOnly && onChange(v)} orientation="horizontal" name={field.id} size="sm">
            {options.map((o) => (
              <Radio key={o} value={o} label={o} disabled={readOnly} />
            ))}
          </RadioGroup>
        </div>
      );
    case "checkboxes":
      // Printed boxes, one answer: ticking one clears the others.
      return <TickBoxes options={options} selected={value ? [value] : []} readOnly={readOnly} onToggle={(o, on) => onChange(on ? o : "")} />;
    case "search":
      return <Dropdown searchable options={toOptions(options)} value={value || ""} onChange={onChange} placeholder={field.placeholder || "Search"} clearable disabled={readOnly} />;
    default:
      return <Dropdown options={toOptions(options)} value={value || ""} onChange={onChange} placeholder={field.placeholder || "Select"} clearable disabled={readOnly} />;
  }
}

function MultiChoice({ field, value, onChange, readOnly }) {
  const control = resolveControl(field);
  const selected = Array.isArray(value) ? value : value ? [value] : [];
  const options = withCurrentOptions(field.options || [], selected);
  if (control === "checkboxes") {
    return (
      <TickBoxes
        options={options}
        selected={selected}
        readOnly={readOnly}
        onToggle={(o, on) => onChange(on ? [...selected, o] : selected.filter((x) => x !== o))}
      />
    );
  }
  return (
    <Dropdown
      mode="multi"
      chips={control === "search"}
      searchable={control === "search"}
      optionControl="checkbox"
      options={toOptions(options)}
      value={selected}
      onChange={onChange}
      placeholder={field.placeholder || (control === "search" ? "Search" : "Select")}
      disabled={readOnly}
    />
  );
}

function TextInput({ field, value, onChange, readOnly, unitValue, onUnitChange }) {
  const inputType = { number: "number", email: "email", phone: "tel" }[field.type] || "text";
  const unitAddon = field.unitOptions?.length
    ? {
        type: "select",
        options: field.unitOptions,
        value: unitValue || field.unitOptions[0],
        onChange: (e) => onUnitChange(e.target.value),
        ariaLabel: `${field.label} unit`,
      }
    : undefined;
  return (
    <InputBox
      size="sm"
      fullWidth
      type={inputType}
      allow={field.type === "phone" ? "numeric" : undefined}
      unit={unitAddon ? undefined : field.unit || undefined}
      rightAddon={unitAddon}
      value={value ?? ""}
      readOnly={readOnly}
      placeholder={field.placeholder || "Enter"}
      required={field.required}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

/**
 * values is the whole form's value map; unit choices are stored next to the
 * field as `<id>__unit` so the field value itself stays a plain string.
 */
export function FieldControl({ form, field, values, setValue, readOnly = false }) {
  const value = values[field.id];
  const onChange = (v) => setValue(field.id, v);

  switch (field.type) {
    case "textarea":
      return (
        <InputBox
          autoGrow
          fullWidth
          rows={field.minRows || 3}
          maxHeight={field.control === "large" ? 480 : 240}
          value={value ?? ""}
          readOnly={readOnly}
          placeholder={field.placeholder || "Type here"}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case "select":
      return <SingleChoice field={field} value={value} onChange={onChange} readOnly={readOnly} />;
    case "multiselect":
      return <MultiChoice field={field} value={value} onChange={onChange} readOnly={readOnly} />;
    case "checkbox":
      return <Checkbox label={field.label} checked={Boolean(value)} disabled={readOnly} onCheckedChange={(on) => onChange(on)} />;
    case "toggle":
      return <Toggle size="sm" label={field.label} checked={Boolean(value)} disabled={readOnly} onCheckedChange={(on) => onChange(on)} />;
    case "date":
      return (
        <DatePicker
          size="sm"
          value={parseDate(value)}
          commitMode="apply"
          disabled={readOnly}
          placeholder={field.placeholder || "Select date"}
          onChange={({ date }) => onChange(formatDate(date))}
        />
      );
    case "datetime":
      return (
        <DatePicker
          mode="datetime"
          size="sm"
          value={parseDate(value)}
          commitMode="apply"
          disabled={readOnly}
          placeholder="Select date & time"
          onChange={({ date }) => onChange(formatDateTime(date))}
        />
      );
    case "time":
      return (
        <DatePicker
          mode="time"
          size="sm"
          value={value || undefined}
          commitMode="apply"
          disabled={readOnly}
          onChange={({ time }) => onChange(time || "")}
        />
      );
    case "list":
      return <ListField field={field} value={value} onChange={onChange} readOnly={readOnly} />;
    case "table":
      return <TableField field={field} value={value} onChange={onChange} readOnly={readOnly} />;
    case "signature": {
      // OCR may return "signed"; only a data-URL is drawable on the pad.
      const imageValue =
        typeof value === "string" && value.startsWith("data:image/") ? value : "";
      return (
        <SignaturePad
          key={imageValue ? imageValue.length : 0}
          value={imageValue}
          onChange={onChange}
          disabled={readOnly}
        />
      );
    }
    case "info":
      return <div className="fs-info">{field.text}</div>;
    case "diagram":
      return <DiagramField form={form} field={field} value={value} onChange={onChange} readOnly={readOnly} />;
    default:
      return (
        <TextInput
          field={field}
          value={value}
          onChange={onChange}
          readOnly={readOnly}
          unitValue={values[`${field.id}__unit`]}
          onUnitChange={(u) => setValue(`${field.id}__unit`, u)}
        />
      );
  }
}

/** Fields that print their own label inside the control. */
export const SELF_LABELLED = new Set(["checkbox", "toggle"]);
