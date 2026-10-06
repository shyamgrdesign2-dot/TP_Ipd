import React, { useEffect, useState } from "react";
import { Button, Dropdown, InputBox, SegmentedControl, TPLibraryIcon, Toggle } from "@dhspl-tatvacare/tesseract-ui";
import { COLUMN_TYPES, FIELD_TYPES } from "../engine/schema";
import { TYPE_LABELS, TYPE_OPTIONS, canMoveField, findField, findSection, uniqueId } from "../engine/schemaEdit";
import IconButton from "../renderer/IconButton";

// Inspector "Field" tab: edit the selected field, or the selected section, or the
// form itself when nothing is selected. Pure UI: every change goes to the parent.

const ev = (e) => (e && e.target ? e.target.value : e ?? "");
const WITH_OPTIONS = [FIELD_TYPES.SELECT, FIELD_TYPES.MULTISELECT, FIELD_TYPES.RADIO];
const COLUMN_TYPE_LABELS = { text: "Text", number: "Number", select: "Dropdown", date: "Date" };

const Row = ({ label, children, hint }) => (
  <div className="fs-prop">
    {label ? <div className="fs-prop__label">{label}</div> : null}
    {children}
    {hint ? <p className="fs-prop__hint">{hint}</p> : null}
  </div>
);

// Options as one per line; keeps the raw text while typing.
const OptionsEditor = ({ fieldId, options, onChange }) => {
  const [text, setText] = useState((options || []).join("\n"));
  useEffect(() => {
    setText((options || []).join("\n"));
    // Only re-seed when another field is selected.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fieldId]);
  return (
    <InputBox
      fullWidth
      autoGrow
      maxHeight={220}
      aria-label="Options, one per line"
      placeholder="One option per line"
      value={text}
      onChange={(e) => {
        const next = ev(e);
        setText(next);
        const list = next
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean);
        onChange([...new Set(list)]);
      }}
    />
  );
};

// Comma separated unit list, applied when the box loses focus (so commas can be typed).
const UnitChoicesInput = ({ units, onCommit }) => {
  const [text, setText] = React.useState(units.join(", "));
  return (
    <InputBox
      size="sm"
      fullWidth
      aria-label="Unit choices"
      placeholder="mg, g, ml"
      value={text}
      onChange={(e) => setText(ev(e))}
      onBlur={() =>
        onCommit(
          text
            .split(",")
            .map((u) => u.trim())
            .filter(Boolean)
        )
      }
    />
  );
};

// Control choices per type (docs/form-studio/CONTROL_CATALOG.md).
const SINGLE_CHOICE = [
  { value: "auto", label: "Auto" },
  { value: "segmented", label: "Switch" },
  { value: "radio", label: "Radio buttons" },
  { value: "checkboxes", label: "Tick boxes, one answer" },
  { value: "dropdown", label: "Dropdown" },
  { value: "search", label: "Searchable dropdown" },
];
const SHOWN_AS = {
  select: SINGLE_CHOICE,
  radio: SINGLE_CHOICE,
  multiselect: [
    { value: "auto", label: "Auto" },
    { value: "checkboxes", label: "Tick boxes" },
    { value: "dropdown", label: "Dropdown with tick boxes" },
    { value: "search", label: "Searchable, multi select" },
  ],
  textarea: [
    { value: "auto", label: "Auto" },
    { value: "normal", label: "Free text box" },
    { value: "large", label: "Big free text box" },
  ],
};

const ColumnsEditor = ({ columns = [], onChange }) => {
  const update = (i, patch) => onChange(columns.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const move = (i, dir) => {
    const next = [...columns];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const add = () => {
    const taken = new Set(columns.map((c) => c.id));
    onChange([...columns, { id: uniqueId("column", taken), label: `Column ${columns.length + 1}`, type: "text" }]);
  };
  return (
    <div className="fs-cols">
      {columns.map((c, i) => (
        <div key={c.id} className="fs-col">
          <div className="fs-col__row">
            <InputBox
              size="sm"
              fullWidth
              aria-label={`Column ${i + 1} label`}
              value={c.label}
              onChange={(e) => update(i, { label: ev(e) })}
            />
            <Dropdown
              ariaLabel={`Column ${i + 1} type`}
              className="fs-col__type"
              options={COLUMN_TYPES.map((t) => ({ value: t, label: COLUMN_TYPE_LABELS[t] }))}
              value={c.type}
              onChange={(t) => {
                const patch = { type: t || "text" };
                if (t === "select" && !(c.options || []).length) patch.options = ["Option 1", "Option 2"];
                update(i, patch);
              }}
            />
          </div>
          {c.type === "select" ? (
            <InputBox
              size="sm"
              fullWidth
              aria-label={`Column ${i + 1} options`}
              placeholder="Options, comma separated"
              value={(c.options || []).join(", ")}
              onChange={(e) =>
                update(i, {
                  options: ev(e)
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
            />
          ) : null}
          {c.type === "number" ? (
            <InputBox
              size="sm"
              fullWidth
              aria-label={`Column ${i + 1} unit`}
              placeholder="Unit (optional)"
              value={c.unit || ""}
              onChange={(e) => update(i, { unit: ev(e) || undefined })}
            />
          ) : null}
          <div className="fs-col__actions">
            <span className="fs-col__id">{c.id}</span>
            <IconButton icon="arrow-up" label="Move column left" disabled={i === 0} onClick={() => move(i, -1)} iconSize={14} />
            <IconButton
              icon="arrow-down"
              label="Move column right"
              disabled={i === columns.length - 1}
              onClick={() => move(i, 1)}
              iconSize={14}
            />
            <IconButton
              icon="trash"
              label="Remove column"
              disabled={columns.length <= 1}
              onClick={() => onChange(columns.filter((_, j) => j !== i))}
              iconSize={14}
            />
          </div>
        </div>
      ))}
      <Button
        variant="ghost"
        theme="primary"
        size="sm"
        leftIcon={<TPLibraryIcon name="essential:add" variant="linear" size={16} />}
        onClick={add}
      >
        Add column
      </Button>
    </div>
  );
};

const FieldEditor = ({ schema, field, section, actions }) => {
  const set = (patch) => actions.updateField(field.id, patch);
  const isOptions = WITH_OPTIONS.includes(field.type);
  const span = field.span === "full" || field.span === "half" ? field.span : "auto";
  return (
    <div className="fs-panel-body">
      <div className="fs-panel-head">
        <div>
          <div className="fs-panel-kicker">Field in {section.title}</div>
          <div className="fs-panel-id">{field.id}</div>
        </div>
        <div className="fs-panel-tools">
          <IconButton
            icon="arrow-up"
            label="Move up"
            disabled={!canMoveField(schema, field.id, -1)}
            onClick={() => actions.moveField(field.id, -1)}
          />
          <IconButton
            icon="arrow-down"
            label="Move down"
            disabled={!canMoveField(schema, field.id, 1)}
            onClick={() => actions.moveField(field.id, 1)}
          />
          <IconButton icon="copy" label="Duplicate field" onClick={() => actions.duplicateField(field.id)} />
          <IconButton icon="trash" label="Delete field" theme="error" onClick={() => actions.removeField(field.id)} />
        </div>
      </div>

      <Row label="Label">
        <InputBox size="sm" fullWidth aria-label="Label" value={field.label} onChange={(e) => set({ label: ev(e) })} />
      </Row>
      <Row label="Type">
        <Dropdown
          ariaLabel="Field type"
          options={TYPE_OPTIONS}
          value={field.type}
          onChange={(t) => t && t !== field.type && actions.changeType(field.id, t)}
        />
      </Row>
      {SHOWN_AS[field.type] ? (
        <Row label="Shown as" hint="Auto follows the paper and the number of options.">
          <Dropdown
            ariaLabel="Shown as"
            options={SHOWN_AS[field.type]}
            value={field.control || "auto"}
            onChange={(v) => set({ control: !v || v === "auto" ? undefined : v })}
          />
        </Row>
      ) : null}
      <Row label="Width">
        <SegmentedControl
          size="sm"
          theme="neutral"
          fullWidth
          aria-label="Field width"
          value={span}
          onValueChange={(v) => set({ span: v === "auto" ? undefined : v })}
          options={[
            { value: "auto", label: "Auto" },
            { value: "half", label: "Half" },
            { value: "full", label: "Full" },
          ]}
        />
      </Row>
      <Row>
        <Toggle size="sm" label="Required" checked={!!field.required} onCheckedChange={(v) => set({ required: v || undefined })} />
      </Row>

      {isOptions ? (
        <Row label="Options" hint="One per line, as printed on the form.">
          <OptionsEditor fieldId={field.id} options={field.options} onChange={(options) => set({ options })} />
        </Row>
      ) : null}
      {field.type === FIELD_TYPES.SELECT ? (
        <Row>
          <Toggle
            size="sm"
            label="Allow other values"
            checked={!!field.allowOther}
            onCheckedChange={(v) => set({ allowOther: v || undefined })}
          />
        </Row>
      ) : null}
      {field.type === FIELD_TYPES.TABLE ? (
        <Row label="Columns">
          <ColumnsEditor columns={field.columns} onChange={(columns) => set({ columns })} />
        </Row>
      ) : null}
      {field.type === FIELD_TYPES.NUMBER ? (
        <Row label="Unit">
          <InputBox
            size="sm"
            fullWidth
            aria-label="Unit"
            placeholder="kg, mmHg, bpm"
            value={field.unit || ""}
            onChange={(e) => set({ unit: ev(e) || undefined })}
          />
        </Row>
      ) : null}
      {[FIELD_TYPES.TEXT, FIELD_TYPES.NUMBER].includes(field.type) ? (
        <Row label="Unit choices" hint="Comma separated. Shows a unit dropdown inside the input.">
          <UnitChoicesInput
            key={field.id}
            units={field.unitOptions || []}
            onCommit={(list) => set({ unitOptions: list.length ? list : undefined })}
          />
        </Row>
      ) : null}
      {[FIELD_TYPES.TEXT, FIELD_TYPES.NUMBER, FIELD_TYPES.TEXTAREA, FIELD_TYPES.SELECT].includes(field.type) ? (
        <Row label="Placeholder">
          <InputBox
            size="sm"
            fullWidth
            aria-label="Placeholder"
            value={field.placeholder || ""}
            onChange={(e) => set({ placeholder: ev(e) || undefined })}
          />
        </Row>
      ) : null}
      {field.type === FIELD_TYPES.TEXTAREA ? (
        <Row label="Lines">
          <InputBox
            size="sm"
            fullWidth
            allow="numeric"
            aria-label="Lines"
            value={field.minRows ? String(field.minRows) : ""}
            placeholder="3"
            onChange={(e) => {
              const n = Math.min(20, Number(ev(e)) || 0);
              set({ minRows: n || undefined });
            }}
          />
        </Row>
      ) : null}
      <Row label="Help text">
        <InputBox
          size="sm"
          fullWidth
          aria-label="Help text"
          placeholder="Shown under the field"
          value={field.hint || ""}
          onChange={(e) => set({ hint: ev(e) || undefined })}
        />
      </Row>
      <div className="fs-panel-foot">
        <Button
          variant="ghost"
          theme="primary"
          size="sm"
          leftIcon={<TPLibraryIcon name="essential:add" variant="linear" size={16} />}
          onClick={() => actions.addField(section.id, field.id)}
        >
          Add field below
        </Button>
      </div>
    </div>
  );
};

const SectionEditor = ({ schema, section, index, actions }) => (
  <div className="fs-panel-body">
    <div className="fs-panel-head">
      <div>
        <div className="fs-panel-kicker">Section {index + 1} of {schema.sections.length}</div>
        <div className="fs-panel-id">{section.id}</div>
      </div>
      <div className="fs-panel-tools">
        <IconButton icon="arrow-up" label="Move section up" disabled={index === 0} onClick={() => actions.moveSection(section.id, -1)} />
        <IconButton
          icon="arrow-down"
          label="Move section down"
          disabled={index === schema.sections.length - 1}
          onClick={() => actions.moveSection(section.id, 1)}
        />
        <IconButton
          icon="trash"
          label="Delete section"
          theme="error"
          disabled={schema.sections.length <= 1}
          onClick={() => actions.removeSection(section.id)}
        />
      </div>
    </div>
    <Row label="Title">
      <InputBox
        size="sm"
        fullWidth
        aria-label="Section title"
        value={section.title}
        onChange={(e) => actions.updateSection(section.id, { title: ev(e) })}
      />
    </Row>
    <Row hint="Off for a block that needs no heading, like the patient strip at the top.">
      <Toggle
        size="sm"
        label="Show heading"
        checked={!section.hideTitle}
        onCheckedChange={(v) => actions.updateSection(section.id, { hideTitle: v ? undefined : true })}
      />
    </Row>
    <Row label="Columns" hint="How many short fields sit side by side.">
      <SegmentedControl
        size="sm"
        theme="neutral"
        fullWidth
        aria-label="Section columns"
        value={String(section.columns || 2)}
        onValueChange={(v) => actions.updateSection(section.id, { columns: Number(v) })}
        options={[
          { value: "1", label: "1" },
          { value: "2", label: "2" },
          { value: "3", label: "3" },
        ]}
      />
    </Row>
    <Row label="Description">
      <InputBox
        size="sm"
        fullWidth
        aria-label="Section description"
        placeholder="Optional"
        value={section.description || ""}
        onChange={(e) => actions.updateSection(section.id, { description: ev(e) || undefined })}
      />
    </Row>
    <Row label={`Fields (${section.fields.length})`}>
      <ul className="fs-field-list">
        {section.fields.map((f) => (
          <li key={f.id}>
            <button type="button" className="fs-field-list__item" onClick={() => actions.select({ fieldId: f.id, sectionId: section.id })}>
              <span className="fs-field-list__label">{f.label}</span>
              <span className="fs-field-list__type">{TYPE_LABELS[f.type] || f.type}</span>
            </button>
          </li>
        ))}
      </ul>
    </Row>
    <div className="fs-panel-foot">
      <Button
        variant="ghost"
        theme="primary"
        size="sm"
        leftIcon={<TPLibraryIcon name="essential:add" variant="linear" size={16} />}
        onClick={() => actions.addField(section.id, null)}
      >
        Add field
      </Button>
      <Button
        variant="ghost"
        theme="primary"
        size="sm"
        leftIcon={<TPLibraryIcon name="essential:add" variant="linear" size={16} />}
        onClick={() => actions.addSection(section.id)}
      >
        Add section below
      </Button>
    </div>
  </div>
);

const FormEditor = ({ schema, actions }) => (
  <div className="fs-panel-body">
    <div className="fs-panel-head">
      <div>
        <div className="fs-panel-kicker">Form</div>
        <div className="fs-panel-id">{schema.id}</div>
      </div>
    </div>
    <p className="fs-panel-note">Select a field or a section heading on the sheet to edit it.</p>
    <Row label="Title">
      <InputBox
        size="sm"
        fullWidth
        aria-label="Form title"
        value={schema.title}
        onChange={(e) => actions.updateForm({ title: ev(e) })}
      />
    </Row>
    <Row label="Description">
      <InputBox
        size="sm"
        fullWidth
        aria-label="Form description"
        placeholder="Optional"
        value={schema.description || ""}
        onChange={(e) => actions.updateForm({ description: ev(e) || undefined })}
      />
    </Row>
    <Row label={`Sections (${schema.sections.length})`}>
      <ul className="fs-field-list">
        {schema.sections.map((s) => (
          <li key={s.id}>
            <button type="button" className="fs-field-list__item" onClick={() => actions.select({ sectionId: s.id })}>
              <span className="fs-field-list__label">{s.title}</span>
              <span className="fs-field-list__type">
                {s.fields.length} {s.fields.length === 1 ? "field" : "fields"}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Row>
    <div className="fs-panel-foot">
      <Button
        variant="ghost"
        theme="primary"
        size="sm"
        leftIcon={<TPLibraryIcon name="essential:add" variant="linear" size={16} />}
        onClick={() => actions.addSection(null)}
      >
        Add section
      </Button>
    </div>
  </div>
);

const FieldPanel = ({ schema, selection, actions }) => {
  const hit = selection.fieldId ? findField(schema, selection.fieldId) : null;
  if (hit) return <FieldEditor schema={schema} field={hit.field} section={hit.section} actions={actions} />;
  const sec = selection.sectionId ? findSection(schema, selection.sectionId) : null;
  if (sec) return <SectionEditor schema={schema} section={sec.section} index={sec.index} actions={actions} />;
  return <FormEditor schema={schema} actions={actions} />;
};

export default FieldPanel;
