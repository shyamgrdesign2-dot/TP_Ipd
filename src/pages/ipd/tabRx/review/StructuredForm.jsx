import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Button,
  ClinicalTable,
  Dropdown,
  InputBox,
  RxPadSection,
  TesseractThemeProvider,
  TPLibraryIcon,
  Tooltip,
} from "@dhspl-tatvacare/tesseract-ui";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "../components/TpMenu";
import "@dhspl-tatvacare/tesseract-ui/styles.css";
import { VITAL_FIELDS, isNamelessMed } from "./reviewSchemas";
import HoldToDictate, { useHasKeyboard } from "../dictation/HoldToDictate";
import { useTabRxConfirm } from "../components/useTabRxConfirm";
import toast from "../components/tabRxToast";

// Editable structured form for reviewing a digitized Tab Form entry (right side of
// the review split), built on the Tesseract Rx pad: every section is an
// RxPadSection with templates / save as template / clear in its header; lists and
// medicines are ClinicalTables, everything else Tesseract inputs.
// Controlled: `values` in, `onChange(nextValues)` out.

const SECTION_ICONS = {
  vitals: "heart-tick",
  list: "clipboard-text",
  meds: "capsule-3",
  exam: "clipboard-activity",
  group: "task-square",
  textarea: "note-text",
};

// ---- Section templates (per doctor, form and section; local for the prototype) --
const templatesKey = (scope, sectionKey) => `ipdTabFormSectionTemplates_${scope}_${sectionKey}`;
const readTemplates = (scope, sectionKey) => {
  try {
    return JSON.parse(localStorage.getItem(templatesKey(scope, sectionKey)) || "[]");
  } catch (e) {
    return [];
  }
};
const writeTemplates = (scope, sectionKey, list) => {
  try {
    localStorage.setItem(templatesKey(scope, sectionKey), JSON.stringify(list));
  } catch (e) {
    // Templates are a convenience; ignore storage failures.
  }
};

const isEmptyValue = (v) => {
  if (v == null) return true;
  if (typeof v === "string") return !v.trim();
  if (Array.isArray(v)) return v.every(isEmptyValue);
  if (typeof v === "object") return Object.values(v).every(isEmptyValue);
  return false;
};

const emptyFor = (section) => {
  switch (section.type) {
    case "list":
    case "meds":
      return [];
    case "vitals":
    case "exam":
    case "group":
      return {};
    default:
      return "";
  }
};

// Applying a template adds to what is already there for free text, lists and
// medicines; fixed-field sections (vitals, examination, groups) are replaced.
const APPENDABLE = ["textarea", "text", "list", "meds"];

const mergeTemplate = (section, current, template) => {
  switch (section.type) {
    case "list": {
      const have = (current || []).map((s) => String(s).trim());
      return [...(current || []), ...(template || []).filter((s) => !have.includes(String(s).trim()))];
    }
    case "meds": {
      const have = (current || []).map((m) => String(m?.name || "").trim().toLowerCase());
      return [
        ...(current || []),
        ...(template || []).filter((m) => !have.includes(String(m?.name || "").trim().toLowerCase())),
      ];
    }
    case "textarea":
    case "text": {
      const now = String(current || "").trim();
      const add = String(template || "").trim();
      if (!now) return add;
      if (!add || now.includes(add)) return now;
      return `${now}${section.type === "text" ? ", " : "\n"}${add}`;
    }
    default:
      return template;
  }
};

const templateLabel = (section, value) => {
  const text = Array.isArray(value)
    ? value.map((v) => (typeof v === "string" ? v : v?.name)).filter(Boolean).join(", ")
    : typeof value === "string"
    ? value
    : Object.values(value || {}).filter(Boolean).join(", ");
  const short = text.length > 40 ? `${text.slice(0, 40)}...` : text;
  return short || section.title;
};

// ---- Tables ---------------------------------------------------------------------
// Soft edge shadows while a table can scroll sideways: finds the horizontally
// scrolling element inside and flags which edges have hidden content.
const ScrollShadow = ({ children }) => {
  const ref = useRef(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    let scroller = null;
    const update = () => {
      if (!scroller) return;
      const max = scroller.scrollWidth - scroller.clientWidth;
      const next = { left: scroller.scrollLeft > 1, right: max - scroller.scrollLeft > 1 };
      setEdges((prev) => (prev.left === next.left && prev.right === next.right ? prev : next));
    };
    const find = () => {
      const candidates = [root, ...root.querySelectorAll("div")];
      const found = candidates.find((el) => {
        const ox = getComputedStyle(el).overflowX;
        return (ox === "auto" || ox === "scroll") && el.scrollWidth > el.clientWidth + 1;
      });
      if (found !== scroller) {
        scroller?.removeEventListener("scroll", update);
        scroller = found || null;
        scroller?.addEventListener("scroll", update, { passive: true });
      }
      if (!scroller) setEdges({ left: false, right: false });
      update();
    };
    find();
    const ro = new ResizeObserver(find);
    ro.observe(root);
    return () => {
      ro.disconnect();
      scroller?.removeEventListener("scroll", update);
    };
  }, []);
  return (
    <div
      ref={ref}
      className={`sf-scroll ${edges.left ? "has-left" : ""} ${edges.right ? "has-right" : ""}`}
    >
      {children}
    </div>
  );
};

let rowSeq = 0;
const newRowId = () => `sf-${Date.now()}-${++rowSeq}`;

// ClinicalTable's own trailing row only becomes a row when its first cell
// "commits", which plain text cells never do (typing there showed no new row, no
// drag handle or delete, and kept the other cells locked). So we keep our own
// blank row at the end: typing in it makes it a real row at once and a fresh blank
// row appears below. Hold rows locally and emit the filled ones. `resetKey`
// re-seeds the rows after clear / template apply.
const rowHasContent = (r) => Object.entries(r || {}).some(([k, v]) => k !== "id" && String(v ?? "").trim() !== "");
const withBlankRow = (rows) =>
  rows.length && !rowHasContent(rows[rows.length - 1]) ? rows : [...rows, { id: newRowId() }];

const useTableRows = (value, toRowsRaw, fromRows, onChange, resetKey) => {
  const toRows = (v) => withBlankRow(toRowsRaw(v));
  const [rows, setRows] = useState(() => toRows(value));
  const seeded = useRef(resetKey);
  useEffect(() => {
    if (seeded.current === resetKey) return;
    seeded.current = resetKey;
    setRows(toRows(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);
  const handle = (raw) => {
    const next = withBlankRow(raw);
    setRows(next);
    onChange(fromRows(next));
  };
  return [rows, handle];
};

const ListTable = ({ section, value = [], onChange, resetKey }) => {
  const [rows, setRows] = useTableRows(
    value,
    (v) => (v || []).map((name) => ({ id: newRowId(), name })),
    (r) => r.map((x) => (x.name || "").trim()).filter(Boolean),
    onChange,
    resetKey
  );
  return (
    <ClinicalTable
      columns={[]}
      name={{ header: section.title, placeholder: `Add ${section.title.toLowerCase()}`, type: "text", expand: true, maxWidth: undefined }}
      notes={false}
      rows={rows}
      onChange={setRows}
      autoRow={false}
      showRowMenu={false}
      density="compact"
    />
  );
};

const MED_COLUMNS = [
  { id: "dose", header: "Dose", type: "text", placeholder: "Dose", minWidth: 90 },
  { id: "frequency", header: "Frequency", type: "text", placeholder: "1-0-1", minWidth: 100 },
  { id: "duration", header: "Duration", type: "text", placeholder: "5 days", minWidth: 100 },
];

const MedsTable = ({ value = [], onChange, resetKey }) => {
  const [rows, setRows] = useTableRows(
    value,
    (v) => (v || []).map((m) => ({ id: newRowId(), ...m })),
    (r) =>
      r
        .map(({ id, ...m }) => ({
          name: m.name || "",
          dose: m.dose || "",
          frequency: m.frequency || "",
          duration: m.duration || "",
          notes: m.notes || "",
        }))
        .filter((m) => !isEmptyValue(m)),
    onChange,
    resetKey
  );
  return (
    <ClinicalTable
      columns={MED_COLUMNS}
      name={{ header: "Medicine", placeholder: "Add medicine", type: "text", minWidth: 180 }}
      notes={{ header: "Notes", placeholder: "After food" }}
      rows={rows}
      onChange={setRows}
      autoRow={false}
      showRowMenu={false}
      density="compact"
    />
  );
};

// ---- Field bodies ---------------------------------------------------------------
const MedsBody = ({ value, onChange, resetKey }) => (
  <>
    <ScrollShadow>
      <MedsTable value={value} onChange={onChange} resetKey={resetKey} />
    </ScrollShadow>
    {(value || []).some(isNamelessMed) && (
      // Rows without a name cannot be saved; Save stays off until this is fixed.
      <p className="sf-field-error" role="alert">
        Add the medicine name in each row, or clear the row.
      </p>
    )}
  </>
);

const FieldGrid = ({ cols = 4, children }) => (
  <div className={`sf-grid sf-grid--${cols}`}>{children}</div>
);

const renderBody = (section, value, set, resetKey, { hasKeyboard = true } = {}) => {
  switch (section.type) {
    case "vitals":
      return (
        <FieldGrid cols={4}>
          {VITAL_FIELDS.map((f) => (
            <InputBox
              key={f.key}
              size="sm"
              fullWidth
              label={f.label}
              unit={f.unit}
              placeholder="Enter"
              value={value?.[f.key] || ""}
              onChange={(e) => set({ ...value, [f.key]: e?.target?.value ?? e })}
            />
          ))}
        </FieldGrid>
      );
    case "list":
      return (
        <ScrollShadow>
          <ListTable section={section} value={value} onChange={set} resetKey={resetKey} />
        </ScrollShadow>
      );
    case "meds":
      return <MedsBody value={value} onChange={set} resetKey={resetKey} />;
    case "exam":
      return (
        <FieldGrid cols={3}>
          {section.items.map((label) => (
            <InputBox
              key={label}
              size="sm"
              fullWidth
              label={label}
              placeholder="Finding"
              value={value?.[label] || ""}
              onChange={(e) => set({ ...value, [label]: e?.target?.value ?? e })}
            />
          ))}
        </FieldGrid>
      );
    case "group":
      return (
        <FieldGrid cols={3}>
          {section.fields.map((f) =>
            f.options ? (
              <Dropdown
                key={f.key}
                label={f.label}
                placeholder="Select"
                clearable
                options={f.options.map((o) => ({ label: o, value: o }))}
                value={value?.[f.key] || undefined}
                onChange={(v) => set({ ...value, [f.key]: v || "" })}
              />
            ) : (
              <InputBox
                key={f.key}
                size="sm"
                fullWidth
                label={f.label}
                placeholder="Enter"
                value={value?.[f.key] || ""}
                onChange={(e) => set({ ...value, [f.key]: e?.target?.value ?? e })}
              />
            )
          )}
        </FieldGrid>
      );
    case "textarea":
    default:
      return (
        <InputBox
          fullWidth
          autoGrow
          aria-label={section.title}
          maxHeight={220}
          placeholder={
            hasKeyboard
              ? `Type ${section.title.toLowerCase()}, or hold Ctrl to dictate`
              : `Type ${section.title.toLowerCase()}`
          }
          value={value || ""}
          onChange={(e) => set(e?.target?.value ?? e)}
        />
      );
  }
};

// ---- Header actions: templates, save as template, clear -------------------------
const SectionActions = ({ section, value, templateScope, onApply, onClear, onUndo, canUndo, extra = null }) => {
  const [templates, setTemplates] = useState(() => readTemplates(templateScope, section.key));
  const hasValue = !isEmptyValue(value);

  const deleteTemplate = (id) => {
    const next = templates.filter((t) => t.id !== id);
    setTemplates(next);
    writeTemplates(templateScope, section.key, next);
  };

  const saveTemplate = () => {
    const next = [
      { id: newRowId(), label: templateLabel(section, value), value },
      ...templates.filter((t) => JSON.stringify(t.value) !== JSON.stringify(value)),
    ].slice(0, 10);
    setTemplates(next);
    writeTemplates(templateScope, section.key, next);
    toast.success(`${section.title} saved as a template`);
  };

  return (
    <div className="sf-actions">
      {extra}
      {canUndo && (
        <Button variant="ghost" theme="primary" size="sm" onClick={onUndo}>
          Undo clear
        </Button>
      )}
      <Menu>
        <Tooltip content="Use a saved template" side="bottom">
          <MenuTrigger asChild>
            <Button
              variant="tonal"
              theme="neutral"
              size="sm"
              aria-label={`Use a saved ${section.title} template`}
              icon={<TPLibraryIcon name="grid:grid-7" variant="linear" size={16} />}
            />
          </MenuTrigger>
        </Tooltip>
        <MenuContent align="end" className="sf-template-menu">
          {templates.length ? (
            templates.map((t) => (
              <div key={t.id} className="sf-template-row">
                <MenuItem className="sf-template-item" onSelect={() => onApply(t.value)}>
                  {t.label}
                </MenuItem>
                <Tooltip content="Delete template" side="right">
                  <Button
                    variant="ghost"
                    theme="neutral"
                    size="sm"
                    // A menu item too, so the arrow keys reach it.
                    role="menuitem"
                    aria-label={`Delete template ${t.label}`}
                    icon={<TPLibraryIcon name="close" variant="linear" size={14} />}
                    onClick={() => deleteTemplate(t.id)}
                  />
                </Tooltip>
              </div>
            ))
          ) : (
            <MenuItem disabled>No saved templates yet</MenuItem>
          )}
        </MenuContent>
      </Menu>
      <Tooltip content="Save as template" side="bottom">
        <Button
          variant="tonal"
          theme="neutral"
          size="sm"
          aria-label={`Save ${section.title} as template`}
          disabled={!hasValue}
          icon={<TPLibraryIcon name="ram" variant="linear" size={16} />}
          onClick={saveTemplate}
        />
      </Tooltip>
      <Tooltip content="Clear section" side="bottom">
        <Button
          variant="tonal"
          theme="neutral"
          size="sm"
          aria-label={`Clear ${section.title}`}
          disabled={!hasValue}
          icon={<TPLibraryIcon name="design-tools:eraser" variant="linear" size={16} />}
          onClick={onClear}
        />
      </Tooltip>
    </div>
  );
};

const UNDO_MS = 8000;

// `sectionActions(section, value)`: optional extra header action per section.
// Sections with a `group` get a heading
// where the group starts (the summary's own section names).
const StructuredForm = ({ schema, values, onChange, templateScope = "default", sectionActions = null }) => {
  // Bumped per section on clear / template apply so tables re-seed their rows.
  const [resetKeys, setResetKeys] = useState({});
  const bump = (key) => setResetKeys((r) => ({ ...r, [key]: (r[key] || 0) + 1 }));
  const setSection = (key, next) => onChange({ ...values, [key]: next });
  const hasKeyboard = useHasKeyboard();
  const [confirm, confirmDialog] = useTabRxConfirm();

  // Clear is one tap, so it can be undone for a few seconds.
  const [cleared, setCleared] = useState({}); // sectionKey -> value before clear
  const undoTimers = useRef({});
  useEffect(
    () => () => Object.values(undoTimers.current).forEach(clearTimeout),
    []
  );
  const dropUndo = (key) => {
    clearTimeout(undoTimers.current[key]);
    delete undoTimers.current[key];
    setCleared((c) => {
      if (!(key in c)) return c;
      const { [key]: _drop, ...rest } = c;
      return rest;
    });
  };

  const applyTemplate = async (section, current, template) => {
    const hasValue = !isEmptyValue(current);
    if (hasValue && !APPENDABLE.includes(section.type)) {
      const ok = await confirm({
        title: `Replace ${section.title}?`,
        callout: `The template will replace what is in ${section.title} now.`,
        calloutTone: "warning",
        cancelLabel: "Keep current",
        confirmLabel: "Replace",
        tone: "warning",
      });
      if (!ok) return;
    }
    dropUndo(section.key);
    setSection(section.key, hasValue ? mergeTemplate(section, current, template) : template);
    bump(section.key);
  };

  const sections = useMemo(() => schema, [schema]);
  const formRef = useRef(null);

  return (
    <TesseractThemeProvider colorScheme="light">
      <HoldToDictate scopeRef={formRef} />
      {confirmDialog}
      <div className="sf" ref={formRef}>
        {sections.map((section, index) => {
          const value = values[section.key];
          const resetKey = resetKeys[section.key] || 0;
          const groupStarts = !!section.group && section.group !== sections[index - 1]?.group;
          return (
            <React.Fragment key={section.key}>
            {groupStarts && (
              <h3 className="sf-group">
                {section.group}
              </h3>
            )}
            <RxPadSection
              className="sf-rx"
              title={section.title}
              icon={SECTION_ICONS[section.type] || "note-text"}
              iconColor="var(--tesseract-violet-500)"
              headerActions={
                <SectionActions
                  section={section}
                  value={value}
                  extra={sectionActions ? sectionActions(section, value) : null}
                  templateScope={templateScope}
                  onApply={(v) => applyTemplate(section, value, v)}
                  canUndo={section.key in cleared && isEmptyValue(value)}
                  onUndo={() => {
                    const prev = cleared[section.key];
                    dropUndo(section.key);
                    setSection(section.key, prev);
                    bump(section.key);
                  }}
                  onClear={() => {
                    dropUndo(section.key);
                    setCleared((c) => ({ ...c, [section.key]: value }));
                    undoTimers.current[section.key] = setTimeout(() => dropUndo(section.key), UNDO_MS);
                    setSection(section.key, emptyFor(section));
                    bump(section.key);
                  }}
                />
              }
            >
              {renderBody(section, value, (next) => setSection(section.key, next), resetKey, { hasKeyboard })}
            </RxPadSection>
            </React.Fragment>
          );
        })}
      </div>
    </TesseractThemeProvider>
  );
};

export default StructuredForm;
