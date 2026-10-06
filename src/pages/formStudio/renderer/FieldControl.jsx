import React, { useRef } from "react";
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
import { FIELD_TYPES } from "../engine/schema";
import { isLargeText, multiControl, selectControl } from "./layoutRules";
import TableField from "./TableField";

// One field's input, chosen by type and control (docs/form-studio/CONTROL_CATALOG.md).
// Controlled: value in, onChange(next) out.
// The label is drawn by FormSheet (FieldShell) so every type lines up the same;
// checkbox is the exception and carries its own label.

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const HH_MM = /^([01]?\d|2[0-3]):[0-5]\d$/;
const pad = (n) => String(n).padStart(2, "0");

export const isoToDate = (s) => {
  if (!ISO_DATE.test(String(s || ""))) return null;
  const [y, m, d] = s.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const dateToIso = (d) =>
  d instanceof Date && !Number.isNaN(d.getTime()) ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : "";

const eventValue = (e) => (e && e.target ? e.target.value : e ?? "");

// Options plus any value that came from handwriting and is not in the list.
const withExtra = (options = [], extra = []) => {
  const list = [...options];
  extra.forEach((v) => {
    if (v && !list.some((o) => o.toLowerCase() === String(v).toLowerCase())) list.push(String(v));
  });
  return list;
};


// "500 mg" <-> { amount: "500", unit: "mg" } for an input with a unit dropdown.
const splitUnit = (value, units) => {
  const v = String(value ?? "").trim();
  const hit = units.find((u) => v.toLowerCase().endsWith(` ${String(u).toLowerCase()}`));
  return hit ? { amount: v.slice(0, v.length - String(hit).length).trim(), unit: hit } : { amount: v, unit: units[0] || "" };
};

// A list of items (one per row) on the table control, e.g. complaints, allergies.
// Keeps the rows TableField emitted, so typing does not re-seed the rows.
const ListField = ({ field, value, onChange, readOnly }) => {
  const last = useRef({ list: null, rows: null });
  const list = Array.isArray(value) ? value : [];
  const rows = last.current.list === value ? last.current.rows : list.map((item) => ({ item }));
  const listField = { ...field, columns: [{ id: "item", label: field.label, type: "text" }] };
  return (
    <TableField
      field={listField}
      value={rows}
      readOnly={readOnly}
      onChange={(nextRows) => {
        const next = nextRows.map((r) => String(r.item || "").trim()).filter(Boolean);
        last.current = { list: next, rows: nextRows };
        onChange(next);
      }}
    />
  );
};

const FieldControl = ({ field, value, onChange, readOnly = false, inputId }) => {
  const label = field.label;
  switch (field.type) {
    case FIELD_TYPES.TEXTAREA:
      return (
        <InputBox
          id={inputId}
          className={`fs-textarea ${isLargeText(field) ? "fs-textarea--large" : ""}`}
          style={{ "--fs-rows": field.minRows || (isLargeText(field) ? 6 : 3) }}
          fullWidth
          autoGrow
          maxHeight={420}
          aria-label={label}
          placeholder={readOnly ? "" : field.placeholder || `Type ${String(label).toLowerCase()}`}
          readOnly={readOnly}
          value={value || ""}
          onChange={(e) => onChange(eventValue(e))}
        />
      );

    case FIELD_TYPES.NUMBER:
      if ((field.unitOptions || []).length) return renderUnitInput(field, value, onChange, readOnly, inputId, "decimal");
      return (
        <InputBox
          id={inputId}
          size="sm"
          fullWidth
          inputMode="decimal"
          aria-label={label}
          unit={field.unit || undefined}
          placeholder={readOnly ? "" : field.placeholder || "Enter"}
          readOnly={readOnly}
          value={value ?? ""}
          onChange={(e) => onChange(eventValue(e))}
        />
      );

    case FIELD_TYPES.DATE: {
      // Handwriting that is not a full date stays editable as text.
      if (value && !ISO_DATE.test(value)) {
        return (
          <InputBox
            id={inputId}
            size="sm"
            fullWidth
            aria-label={label}
            status="warning"
            helperText="Not a full date. Fix it or clear it to pick from the calendar."
            readOnly={readOnly}
            value={value}
            onChange={(e) => onChange(eventValue(e))}
          />
        );
      }
      return (
        <DatePicker
          id={inputId}
          mode="single"
          size="sm"
          aria-label={label}
          placeholder="Select date"
          disabled={readOnly}
          value={isoToDate(value)}
          onChange={(p) => onChange(dateToIso(p?.date))}
        />
      );
    }

    case FIELD_TYPES.TIME: {
      if (value && !HH_MM.test(value)) {
        return (
          <InputBox
            id={inputId}
            size="sm"
            fullWidth
            aria-label={label}
            status="warning"
            helperText="Not a clear time. Use HH:mm."
            readOnly={readOnly}
            value={value}
            onChange={(e) => onChange(eventValue(e))}
          />
        );
      }
      return (
        <DatePicker
          id={inputId}
          mode="time"
          size="sm"
          aria-label={label}
          placeholder="Select time"
          disabled={readOnly}
          value={value || undefined}
          onChange={(p) => onChange(p?.time || "")}
        />
      );
    }

    case FIELD_TYPES.DATETIME: {
      // Date and time side by side; value "YYYY-MM-DD HH:mm".
      const [d = "", t = ""] = String(value || "").split(" ");
      const join = (nd, nt) => [nd, nt].filter(Boolean).join(" ");
      return (
        <div className="fs-datetime">
          <FieldControl
            field={{ ...field, type: FIELD_TYPES.DATE, label: `${label} date` }}
            value={d}
            readOnly={readOnly}
            inputId={inputId}
            onChange={(nd) => onChange(join(nd, t))}
          />
          <FieldControl
            field={{ ...field, type: FIELD_TYPES.TIME, label: `${label} time` }}
            value={t}
            readOnly={readOnly}
            inputId={`${inputId}-time`}
            onChange={(nt) => onChange(join(d, nt))}
          />
        </div>
      );
    }

    case FIELD_TYPES.LIST:
      return <ListField field={field} value={value} onChange={onChange} readOnly={readOnly} />;

    case FIELD_TYPES.RADIO:
    case FIELD_TYPES.SELECT: {
      const options = withExtra(field.options, value ? [value] : []);
      const control = selectControl(field);
      if (control === "radio") {
        // Printed circles on the paper: radio buttons, one answer.
        return (
          <div className="fs-choice-grid" id={inputId}>
            <RadioGroup
              aria-label={label}
              name={inputId}
              orientation="horizontal"
              size="sm"
              value={value || ""}
              onChange={(v) => !readOnly && onChange(v)}
            >
              {options.map((o) => (
                <Radio key={o} value={o} label={o} disabled={readOnly} />
              ))}
            </RadioGroup>
          </div>
        );
      }
      if (control === "checkboxes") {
        // Printed boxes, one answer: tick boxes; ticking one unticks the others,
        // ticking it again clears it.
        const isOn = (o) => String(value || "").toLowerCase() === o.toLowerCase();
        return (
          <div className="fs-choice-grid" role="radiogroup" aria-label={label} id={inputId}>
            {options.map((o) => (
              <Checkbox
                key={o}
                size="sm"
                label={o}
                disabled={readOnly}
                checked={isOn(o)}
                onCheckedChange={(next) => onChange(next ? o : "")}
              />
            ))}
          </div>
        );
      }
      if (control === "segmented" && !(value && !(field.options || []).includes(value))) {
        // 2 to 4 short options: one tap, every choice visible. Tapping the chosen
        // one again clears it.
        return (
          <SegmentedControl
            id={inputId}
            size="sm"
            theme="primary"
            radius={10}
            className="fs-segmented"
            aria-label={label}
            disabled={readOnly}
            value={value || ""}
            onValueChange={(v) => !readOnly && onChange(v === value ? "" : v)}
            options={options.map((o) => ({ value: o, label: o }))}
          />
        );
      }
      return (
        <Dropdown
          id={inputId}
          ariaLabel={label}
          placeholder={readOnly ? "" : field.placeholder || (control === "search" ? "Search" : "Select")}
          searchable={control === "search"}
          editable={!!field.allowOther && !readOnly}
          allowCustom={!!field.allowOther}
          disabled={readOnly}
          options={options.map((o) => ({ value: o, label: o }))}
          value={value || undefined}
          onChange={(v) => onChange(v || "")}
        />
      );
    }

    case FIELD_TYPES.MULTISELECT: {
      const selected = Array.isArray(value) ? value : [];
      const options = withExtra(field.options, selected);
      if (multiControl(field) === "checkboxes") {
        // Every choice visible, on an aligned grid inside the choice tile.
        const isOn = (o) => selected.some((s) => s.toLowerCase() === o.toLowerCase());
        return (
          <div className="fs-choice-grid" role="group" aria-label={label} id={inputId}>
            {options.map((o) => (
              <Checkbox
                key={o}
                size="sm"
                label={o}
                disabled={readOnly}
                checked={isOn(o)}
                onCheckedChange={(next) =>
                  onChange(next ? [...selected, o] : selected.filter((s) => s.toLowerCase() !== o.toLowerCase()))
                }
              />
            ))}
          </div>
        );
      }
      return (
        <Dropdown
          id={inputId}
          ariaLabel={label}
          mode="multi"
          chips
          searchable={multiControl(field) === "search"}
          optionControl="checkbox"
          placeholder={readOnly ? "" : multiControl(field) === "search" ? "Search" : "Select"}
          disabled={readOnly}
          options={options.map((o) => ({ value: o, label: o }))}
          value={selected}
          onChange={(v) => onChange(Array.isArray(v) ? v : [])}
        />
      );
    }

    case FIELD_TYPES.CHECKBOX:
      return (
        <Checkbox
          id={inputId}
          size="sm"
          label={label}
          disabled={readOnly}
          checked={value === true}
          onCheckedChange={(next) => onChange(next === true)}
        />
      );

    case FIELD_TYPES.TOGGLE:
      return (
        <Toggle
          id={inputId}
          size="sm"
          aria-label={label}
          disabled={readOnly}
          checked={value === true}
          onCheckedChange={(next) => onChange(next === true)}
        />
      );

    case FIELD_TYPES.TABLE:
      return <TableField field={field} value={value} onChange={onChange} readOnly={readOnly} />;

    case FIELD_TYPES.TEXT:
    default:
      if ((field.unitOptions || []).length) return renderUnitInput(field, value, onChange, readOnly, inputId);
      return (
        <InputBox
          id={inputId}
          size="sm"
          fullWidth
          aria-label={label}
          maxLength={field.maxLength || undefined}
          placeholder={readOnly ? "" : field.placeholder || "Enter"}
          readOnly={readOnly}
          value={value ?? ""}
          onChange={(e) => onChange(eventValue(e))}
        />
      );
  }
};

// Input with a unit dropdown inside it (Tesseract InputBox right addon), e.g. a
// dose with mg / g / ml. Value "500 mg".
function renderUnitInput(field, value, onChange, readOnly, inputId, inputMode) {
  const units = field.unitOptions || [];
  const { amount, unit } = splitUnit(value, units);
  const join = (a, u) => (String(a).trim() ? `${String(a).trim()} ${u}` : "");
  return (
    <InputBox
      id={inputId}
      size="sm"
      fullWidth
      inputMode={inputMode}
      aria-label={field.label}
      placeholder={readOnly ? "" : field.placeholder || "Enter"}
      readOnly={readOnly}
      value={amount}
      onChange={(e) => onChange(join(eventValue(e), unit))}
      rightAddon={{
        type: "select",
        ariaLabel: `${field.label} unit`,
        options: units,
        value: unit,
        onChange: (e) => onChange(join(amount, e?.target?.value ?? unit)),
      }}
    />
  );
}

export default FieldControl;
