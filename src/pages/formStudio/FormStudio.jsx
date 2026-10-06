import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { readView, writeView } from "../ipd/tabRx/utils/viewMemory";
import { Alert, Button, TPLibraryIcon, TesseractThemeProvider, Toggle, Tooltip } from "@dhspl-tatvacare/tesseract-ui";
import "@dhspl-tatvacare/tesseract-ui/styles.css";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "../ipd/tabRx/components/TpMenu";
import toast from "../ipd/tabRx/components/tabRxToast";
import { useTabRxConfirm } from "../ipd/tabRx/components/useTabRxConfirm";
import { countFilled, fieldIds, isEmptyValue } from "./engine/schema";
import * as edit from "./engine/schemaEdit";
import * as store from "./engine/storage";
import { applyTemplate, conflictsWith, countFilledIn, createTemplate, pickFilled, scopeFields } from "./engine/templates";
import { downloadJson, fileToThumb, revokePreviews, toPreviews } from "./engine/image";
import { checkHealth, fillFromPages, generateSchema } from "./services/formAiClient";
import { SAMPLE_FORMS, SAMPLE_TEMPLATES } from "./samples";
import FormSheet from "./renderer/FormSheet";
import SectionActions from "./studio/SectionActions";
import IconButton from "./renderer/IconButton";
import Library from "./studio/Library";
import Inspector from "./studio/Inspector";
import RxTemplateUploadDrawer from "../smartSync/components/RxTemplateUploadDrawer";
import PasteJsonDrawer from "./studio/PasteJsonDrawer";
import ComparePane from "./studio/ComparePane";
import "./FormStudio.scss";

// Form Studio playground (/form-studio-x):
//   template (image / PDF) --Claude--> FormSchema --> dynamic form on a paper sheet
//   handwritten pages + schema --Claude--> values for what was written; every field
//   stays visible and editable. Per-form value templates, local library, JSON editor.
// Works fully offline with the sample forms and pasted JSON; the AI steps need the
// local proxy (npm run form-studio:proxy).

const nowIso = () => new Date().toISOString();
const slug = (s) => String(s || "form").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "form";
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
// Bump when the built-in samples change: stored copies are refreshed on load.
const SAMPLES_VERSION = 4;
const sampleEntry = (schema) => ({
  schema,
  meta: { builtIn: true, samplesVersion: SAMPLES_VERSION, createdAt: nowIso(), updatedAt: nowIso() },
});

const seedSamples = () => {
  SAMPLE_FORMS.forEach((s) => {
    if (!store.loadTemplates(s.id).length && SAMPLE_TEMPLATES[s.id]) store.saveTemplates(s.id, SAMPLE_TEMPLATES[s.id]);
  });
  return SAMPLE_FORMS.map(sampleEntry);
};

const initForms = () => {
  const saved = store.loadForms();
  if (saved) {
    // Refresh stored built-in samples from an older version (values are kept).
    let changed = false;
    const next = saved.map((entry) => {
      const fresh = SAMPLE_FORMS.find((f) => f.id === entry?.schema?.id);
      if (!fresh || !entry?.meta?.builtIn || (entry.meta.samplesVersion || 1) >= SAMPLES_VERSION) return entry;
      changed = true;
      return sampleEntry(fresh);
    });
    if (changed) store.saveForms(next);
    return next;
  }
  const list = store.isSeeded() ? [] : seedSamples();
  store.saveForms(list);
  store.markSeeded();
  return list;
};

const HEALTH_COPY = {
  checking: { text: "Checking AI", tone: "neutral", tip: "Looking for the local AI service" },
  ready: { text: "AI ready", tone: "ok", tip: "Click to check again" },
  nokey: { text: "Add API key", tone: "warn", tip: "Add ANTHROPIC_API_KEY to .env.form-studio.local, then restart the proxy" },
  offline: { text: "AI offline: start npm run form-studio:proxy", tone: "off", tip: "Click to check again" },
};

// Per-form view memory keys (session).
const memKey = (id, part) => (id ? `fs:${id}:${part}` : null);
const recallSelection = (id) => {
  try {
    return JSON.parse(readView(memKey(id, "selection")) || "{}") || {};
  } catch (e) {
    return {};
  }
};

const FormStudio = () => {
  const [confirm, confirmDialog] = useTabRxConfirm();

  // ---- Library ------------------------------------------------------------------
  const [forms, setForms] = useState(initForms);
  const formsRef = useRef(forms);
  const commitForms = useCallback((fn) => {
    const next = fn(formsRef.current);
    formsRef.current = next;
    setForms(next);
    if (!store.saveForms(next)) toast.error("Browser storage is full. Delete a form or export it.");
    return next;
  }, []);

  const [activeId, setActiveId] = useState(() => {
    const last = store.loadLastFormId();
    return forms.some((f) => f.schema.id === last) ? last : forms[0]?.schema.id || null;
  });
  const [working, setWorking] = useState({}); // formId -> edited schema (unsaved)
  const [records, setRecords] = useState(() => (activeId ? { [activeId]: store.loadValues(activeId) } : {}));
  const [templates, setTemplates] = useState(() => (activeId ? store.loadTemplates(activeId) : []));
  const [thumbs, setThumbs] = useState(() => {
    const out = {};
    forms.forEach((f) => {
      if (f.meta?.hasThumb) {
        const t = store.loadThumb(f.schema.id);
        if (t) out[f.schema.id] = t;
      }
    });
    return out;
  });
  const [session, setSession] = useState({}); // formId -> { template: [], filled: [] } object URLs
  const sessionRef = useRef(session);
  sessionRef.current = session;
  useEffect(() => () => Object.values(sessionRef.current).forEach((s) => revokePreviews([...(s.template || []), ...(s.filled || [])])), []);

  // Per-form view memory for the session: inspector tab, Show original, selected
  // field / section and the sheet's scroll position come back when the doctor
  // returns to a form (or to the page).
  const [selection, setSelection] = useState(() => recallSelection(activeId));
  const [tab, setTab] = useState(
    () => readView(memKey(activeId, "tab"), ["field", "json", "templates"]) || "field"
  );
  const [compare, setCompare] = useState(() => readView(memKey(activeId, "compare")) === "1");
  useEffect(() => writeView(memKey(activeId, "tab"), tab), [activeId, tab]);
  useEffect(() => writeView(memKey(activeId, "compare"), compare ? "1" : "0"), [activeId, compare]);
  useEffect(() => writeView(memKey(activeId, "selection"), JSON.stringify(selection || {})), [activeId, selection]);
  const stageRef = useRef(null);
  const onStageScroll = (e) => writeView(memKey(activeId, "scroll"), String(Math.round(e.currentTarget.scrollTop)));
  useEffect(() => {
    // Restore the sheet's scroll once the form is on screen.
    const y = Number(readView(memKey(activeId, "scroll")) || 0);
    const id = requestAnimationFrame(() => {
      if (stageRef.current) stageRef.current.scrollTop = y;
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);
  const [drawer, setDrawer] = useState(null); // "schema" | "fill" | "paste"
  const [busy, setBusy] = useState(null); // { kind, text }
  const abortRef = useRef(null);
  const [health, setHealth] = useState({ status: "checking" });

  const saved = forms.find((f) => f.schema.id === activeId) || null;
  const schema = (activeId && working[activeId]) || saved?.schema || null;
  const record = (activeId && records[activeId]) || store.EMPTY_RECORD;
  const values = record.values;

  const dirtyIds = useMemo(() => {
    const ids = new Set();
    Object.entries(working).forEach(([id, s]) => {
      const f = forms.find((x) => x.schema.id === id);
      if (f && JSON.stringify(f.schema) !== JSON.stringify(s)) ids.add(id);
    });
    return ids;
  }, [working, forms]);
  const dirty = activeId ? dirtyIds.has(activeId) : false;

  useEffect(() => {
    if (activeId) store.saveLastFormId(activeId);
  }, [activeId]);

  // Values draft per form, saved shortly after each change.
  useEffect(() => {
    if (!activeId || !records[activeId]) return undefined;
    const id = activeId;
    const rec = records[activeId];
    const t = setTimeout(() => store.saveValues(id, rec), 350);
    return () => clearTimeout(t);
  }, [activeId, records]);

  // ---- AI health ----------------------------------------------------------------
  const refreshHealth = useCallback(async () => {
    setHealth((h) => (h.status === "ready" ? h : { status: "checking" }));
    const res = await checkHealth();
    if (!res?.ok) setHealth({ status: "offline" });
    else setHealth({ status: res.hasKey ? "ready" : "nokey", model: res.model });
  }, []);
  useEffect(() => {
    refreshHealth();
    const t = setInterval(refreshHealth, 30000);
    return () => clearInterval(t);
  }, [refreshHealth]);
  const aiReady = health.status === "ready";

  // ---- Helpers --------------------------------------------------------------------
  const openForm = useCallback((id) => {
    setActiveId(id);
    // Back where the doctor left this form (or the defaults the first time).
    setSelection(recallSelection(id));
    setCompare(readView(memKey(id, "compare")) === "1");
    setTab(readView(memKey(id, "tab"), ["field", "json", "templates"]) || "field");
    setRecords((r) => (r[id] ? r : { ...r, [id]: store.loadValues(id) }));
    setTemplates(store.loadTemplates(id));
  }, []);

  const setRecord = useCallback((id, fn) => {
    setRecords((r) => ({ ...r, [id]: fn(r[id] || store.loadValues(id)) }));
  }, []);

  const editSchema = (fn) => {
    if (!activeId || !schema) return;
    setWorking((w) => ({ ...w, [activeId]: fn(w[activeId] || saved.schema) }));
  };

  const commitTemplates = (list) => {
    setTemplates(list);
    if (!store.saveTemplates(activeId, list)) toast.error("Could not save templates. Browser storage is full.");
  };

  const addForm = (schemaIn, meta = {}) => {
    let next = schemaIn;
    if (formsRef.current.some((f) => f.schema.id === next.id)) next = { ...next, id: edit.newFormId(next.title) };
    commitForms((list) => [{ schema: next, meta: { createdAt: nowIso(), updatedAt: nowIso(), ...meta } }, ...list]);
    openForm(next.id);
    return next;
  };

  // ---- Values -----------------------------------------------------------------------
  const onValuesChange = (next, fieldId) => {
    setRecord(activeId, (r) => {
      const hit = fieldId ? edit.findField(schema, fieldId) : null;
      const cleared = hit && isEmptyValue(hit.field, next[fieldId]);
      return {
        ...r,
        values: next,
        filledIds: cleared ? r.filledIds.filter((id) => id !== fieldId) : r.filledIds,
      };
    });
  };

  const setValues = (next, { keepFilled = true } = {}) =>
    setRecord(activeId, (r) => ({
      ...r,
      values: next,
      filledIds: keepFilled ? r.filledIds.filter((id) => {
        const hit = edit.findField(schema, id);
        return hit && !isEmptyValue(hit.field, next[id]);
      }) : [],
    }));

  const clearAll = async () => {
    const ok = await confirm({
      title: "Clear all values?",
      description: `Every field in ${schema.title} will be emptied. The form itself stays.`,
      confirmLabel: "Clear values",
      cancelLabel: "Keep values",
      tone: "error",
    });
    if (!ok) return;
    setRecord(activeId, () => ({ ...store.EMPTY_RECORD }));
    toast.success("Values cleared");
  };

  // ---- Section actions (sheet) --------------------------------------------------------
  const sectionTemplates = (sectionId) => templates.filter((t) => t.scope === "section" && t.sectionId === sectionId);

  const applySectionTemplate = (t) => {
    const { values: next, changed } = applyTemplate(schema, values, t, "fill");
    if (!changed.length) {
      toast.info("No empty fields to fill. Use Replace all in Templates.");
      return;
    }
    setValues(next);
    toast.success(`Filled ${plural(changed.length, "field")} from ${t.name}`);
  };

  const saveTemplate = ({ sectionId, name } = {}) => {
    const t = createTemplate({ schema, values, name, sectionId });
    if (!Object.keys(t.values).length) {
      toast.info("Fill some fields first");
      return;
    }
    commitTemplates([t, ...templates]);
    toast.success(`Saved as template "${t.name}"`);
  };

  const clearSection = async (section) => {
    const ok = await confirm({
      title: `Clear ${section.title}?`,
      description: "Every field in this section will be emptied.",
      confirmLabel: "Clear section",
      cancelLabel: "Keep",
      tone: "error",
    });
    if (!ok) return;
    const next = { ...values };
    scopeFields(schema, section.id).forEach((f) => delete next[f.id]);
    setValues(next);
  };


  const renderSectionActions = (section) => (
    <SectionActions
      section={section}
      templates={sectionTemplates(section.id)}
      hasValues={countFilledIn(schema, values, section.id) > 0}
      onApply={applySectionTemplate}
      onSave={() => saveTemplate({ sectionId: section.id })}
      onClear={() => clearSection(section)}
    />
  );

  // ---- Templates panel ------------------------------------------------------------------
  const templateProps = {
    onSave: saveTemplate,
    onApply: async (t, mode) => {
      if (mode === "replace") {
        const n = conflictsWith(schema, values, t);
        if (n) {
          const ok = await confirm({
            title: "Replace filled fields?",
            description: `${plural(n, "field")} already ${n === 1 ? "has" : "have"} a value. Replace all puts the template in their place.`,
            confirmLabel: "Replace all",
            cancelLabel: "Keep current",
            tone: "warning",
          });
          if (!ok) return;
        }
      }
      const { values: next, changed } = applyTemplate(schema, values, t, mode);
      if (!changed.length) {
        toast.info(mode === "fill" ? "No empty fields to fill" : "Nothing to change");
        return;
      }
      setValues(next);
      toast.success(`${mode === "fill" ? "Filled" : "Updated"} ${plural(changed.length, "field")} from ${t.name}`);
    },
    onRename: (id, name) => commitTemplates(templates.map((t) => (t.id === id ? { ...t, name } : t))),
    onDelete: async (t) => {
      const ok = await confirm({
        title: "Delete template?",
        description: `"${t.name}" will be removed from this form.`,
        confirmLabel: "Delete",
        cancelLabel: "Keep",
        tone: "error",
      });
      if (!ok) return;
      commitTemplates(templates.filter((x) => x.id !== t.id));
      toast.success("Template deleted");
    },
  };

  // ---- Structure edits (inspector) ---------------------------------------------------
  const fieldActions = {
    select: (sel) => {
      setSelection(sel);
      setTab("field");
    },
    updateForm: (patch) => editSchema((s) => ({ ...s, ...patch })),
    updateField: (id, patch) => editSchema((s) => edit.updateField(s, id, patch)),
    changeType: (id, type) => {
      const res = edit.changeFieldType(schema, values, id, type);
      setWorking((w) => ({ ...w, [activeId]: res.schema }));
      setValues(res.values);
    },
    moveField: (id, dir) => editSchema((s) => edit.moveField(s, id, dir)),
    duplicateField: (id) => {
      const res = edit.duplicateField(schema, id);
      setWorking((w) => ({ ...w, [activeId]: res.schema }));
      if (res.field) setSelection({ fieldId: res.field.id });
    },
    removeField: async (id) => {
      const hit = edit.findField(schema, id);
      if (!hit) return;
      const ok = await confirm({
        title: `Delete "${hit.field.label}"?`,
        description: "The field is removed from this form. Save the form to keep the change.",
        confirmLabel: "Delete field",
        cancelLabel: "Keep",
        tone: "error",
      });
      if (!ok) return;
      editSchema((s) => edit.removeField(s, id));
      setSelection({ sectionId: hit.section.id });
    },
    addField: (sectionId, afterId) => {
      const res = edit.addField(schema, sectionId, afterId);
      setWorking((w) => ({ ...w, [activeId]: res.schema }));
      setSelection({ fieldId: res.field.id, sectionId });
    },
    updateSection: (id, patch) => editSchema((s) => edit.updateSection(s, id, patch)),
    moveSection: (id, dir) => editSchema((s) => edit.moveSection(s, id, dir)),
    addSection: (afterId) => {
      const res = edit.addSection(schema, afterId);
      setWorking((w) => ({ ...w, [activeId]: res.schema }));
      setSelection({ sectionId: res.section.id });
    },
    removeSection: async (id) => {
      const hit = edit.findSection(schema, id);
      if (!hit) return;
      const ok = await confirm({
        title: `Delete "${hit.section.title}"?`,
        description: `The section and its ${plural(hit.section.fields.length, "field")} are removed. Save the form to keep the change.`,
        confirmLabel: "Delete section",
        cancelLabel: "Keep",
        tone: "error",
      });
      if (!ok) return;
      editSchema((s) => edit.removeSection(s, id));
      setSelection({});
    },
  };

  // ---- Save / export / library actions ----------------------------------------------
  const saveForm = () => {
    if (!dirty) return;
    commitForms((list) =>
      list.map((f) => (f.schema.id === activeId ? { ...f, schema, meta: { ...f.meta, updatedAt: nowIso() } } : f))
    );
    setWorking((w) => {
      const { [activeId]: _drop, ...rest } = w;
      return rest;
    });
    toast.success("Form saved");
  };

  const discardChanges = async () => {
    const ok = await confirm({
      title: "Discard unsaved changes?",
      description: "The form goes back to its last saved version.",
      confirmLabel: "Discard",
      cancelLabel: "Keep editing",
      tone: "warning",
    });
    if (!ok) return;
    setWorking((w) => {
      const { [activeId]: _drop, ...rest } = w;
      return rest;
    });
    setSelection({});
  };

  const schemaFor = (id) => working[id] || forms.find((f) => f.schema.id === id)?.schema;

  const exportJson = (kind, id = activeId) => {
    const s = schemaFor(id);
    if (!s) return;
    const vals = id === activeId ? values : store.loadValues(id).values;
    const filled = pickFilled(s, vals);
    if (kind === "values") downloadJson(`${slug(s.title)}.values.json`, filled);
    else if (kind === "both") downloadJson(`${slug(s.title)}.form-and-values.json`, { schema: s, values: filled });
    else downloadJson(`${slug(s.title)}.form.json`, s);
  };

  const renameForm = (id, title) => {
    commitForms((list) =>
      list.map((f) => (f.schema.id === id ? { ...f, schema: { ...f.schema, title }, meta: { ...f.meta, updatedAt: nowIso() } } : f))
    );
    setWorking((w) => (w[id] ? { ...w, [id]: { ...w[id], title } } : w));
  };

  const duplicateForm = (id) => {
    const s = schemaFor(id);
    if (!s) return;
    const copy = { ...JSON.parse(JSON.stringify(s)), id: edit.newFormId(s.title), title: `${s.title} (copy)` };
    store.copyFormData(id, copy.id, { values: false });
    if (thumbs[id]) setThumbs((t) => ({ ...t, [copy.id]: thumbs[id] }));
    const meta = forms.find((f) => f.schema.id === id)?.meta || {};
    addForm(copy, { hasThumb: !!meta.hasThumb });
    toast.success("Form duplicated");
  };

  const deleteForm = async (id) => {
    const s = schemaFor(id);
    const ok = await confirm({
      title: `Delete "${s?.title || "form"}"?`,
      description: "The form, its saved values and its templates are removed from this browser.",
      confirmLabel: "Delete form",
      cancelLabel: "Keep",
      tone: "error",
    });
    if (!ok) return;
    const next = commitForms((list) => list.filter((f) => f.schema.id !== id));
    store.deleteFormData(id);
    setWorking(({ [id]: _w, ...rest }) => rest);
    setRecords(({ [id]: _r, ...rest }) => rest);
    setThumbs(({ [id]: _t, ...rest }) => rest);
    if (session[id]) {
      revokePreviews([...(session[id].template || []), ...(session[id].filled || [])]);
      setSession(({ [id]: _s, ...rest }) => rest);
    }
    if (id === activeId) {
      if (next[0]) openForm(next[0].schema.id);
      else setActiveId(null);
    }
    toast.success("Form deleted");
  };

  const missingSamples = SAMPLE_FORMS.some((s) => !forms.some((f) => f.schema.id === s.id));
  const restoreSamples = () => {
    const missing = SAMPLE_FORMS.filter((s) => !formsRef.current.some((f) => f.schema.id === s.id));
    missing.forEach((s) => {
      if (!store.loadTemplates(s.id).length && SAMPLE_TEMPLATES[s.id]) store.saveTemplates(s.id, SAMPLE_TEMPLATES[s.id]);
    });
    commitForms((list) => [...list, ...missing.map(sampleEntry)]);
    if (!activeId && missing[0]) openForm(missing[0].id);
    toast.success(`${plural(missing.length, "sample form")} restored`);
  };

  // ---- AI steps ---------------------------------------------------------------------
  const cancelBusy = () => abortRef.current?.abort();

  const setSessionPages = (formId, key, files) => {
    setSession((s) => {
      const prev = s[formId] || {};
      revokePreviews(prev[key] || []);
      return { ...s, [formId]: { ...prev, [key]: toPreviews(files) } };
    });
  };

  const runGenerate = async ({ files, hint }) => {
    setDrawer(null);
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy({ kind: "schema", text: `Claude is reading ${plural(files.length, "page")} and building the form` });
    try {
      const { schema: generated, notes } = await generateSchema({ files, hint, signal: controller.signal });
      const firstImage = files.find((f) => /^image\//.test(f.type));
      const thumb = firstImage ? await fileToThumb(firstImage, 600) : null;
      const created = addForm(generated, { hasThumb: false, notes: notes || [] });
      if (thumb && store.saveThumb(created.id, thumb)) {
        setThumbs((t) => ({ ...t, [created.id]: thumb }));
        commitForms((list) => list.map((f) => (f.schema.id === created.id ? { ...f, meta: { ...f.meta, hasThumb: true } } : f)));
      }
      setSessionPages(created.id, "template", files);
      setCompare(true);
      toast.success(`${created.title} is ready with ${plural(fieldIds(created).length, "field")}`);
    } catch (e) {
      if (e?.name !== "AbortError") toast.error(e?.message || "Could not build the form");
      else toast.info("Cancelled");
      refreshHealth();
    } finally {
      setBusy(null);
      abortRef.current = null;
    }
  };

  const runFill = async ({ files }) => {
    setDrawer(null);
    const formId = activeId;
    const formSchema = schema;
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy({ kind: "fill", text: `Claude is reading the handwriting on ${plural(files.length, "page")}` });
    try {
      const res = await fillFromPages({
        schema: formSchema,
        files,
        previousValues: pickFilled(formSchema, values),
        signal: controller.signal,
      });
      const ids = Object.keys(res.values).filter((id) => {
        const hit = edit.findField(formSchema, id);
        return hit && !isEmptyValue(hit.field, res.values[id]);
      });
      setRecord(formId, (r) => ({
        values: { ...r.values, ...res.values },
        filledIds: ids,
        confidence: res.confidence || {},
        unmapped: res.unmapped || [],
        digitizedAt: nowIso(),
      }));
      setSessionPages(formId, "filled", files);
      setCompare(true);
      const total = fieldIds(formSchema).length;
      if (ids.length) toast.success(`Filled ${ids.length} of ${plural(total, "field")} from the pages`);
      else toast.info("Nothing written was found for these fields");
    } catch (e) {
      if (e?.name !== "AbortError") toast.error(e?.message || "Could not read the pages");
      else toast.info("Cancelled");
      refreshHealth();
    } finally {
      setBusy(null);
      abortRef.current = null;
    }
  };

  // ---- Render -------------------------------------------------------------------------
  const progress = schema ? countFilled(schema, values) : { filled: 0, total: 0 };
  const pct = progress.total ? Math.round((progress.filled / progress.total) * 100) : 0;
  const pages = activeId ? session[activeId] || {} : {};
  const templatePages = pages.template?.length
    ? pages.template
    : thumbs[activeId]
    ? [{ name: "Template", type: "image/jpeg", url: thumbs[activeId] }]
    : [];
  const filledPages = pages.filled || [];
  const notes = saved?.meta?.notes || [];
  const hc = HEALTH_COPY[health.status] || HEALTH_COPY.checking;
  const aiTip = health.status === "nokey" ? hc.tip : "Start the AI service: npm run form-studio:proxy";

  const dismissNotes = () =>
    commitForms((list) => list.map((f) => (f.schema.id === activeId ? { ...f, meta: { ...f.meta, notes: [] } } : f)));
  const dismissUnmapped = () => setRecord(activeId, (r) => ({ ...r, unmapped: [] }));

  const aiButton = (label, onClick, extra = {}) => {
    const btn = (
      <Button
        variant={extra.solid ? "solid" : "tonal"}
        theme="primary"
        size="md"
        className={`fs-ai-btn ${extra.solid ? "fs-ai-btn--solid" : ""}`}
        // The upload step (size, rotation) opens without the AI; only its final
        // Generate / Digitize step needs the AI service.
        disabled={!!busy || extra.disabled}
        leftIcon={<TPLibraryIcon name={extra.icon || "magicpen"} variant="linear" size={18} />}
        onClick={onClick}
      >
        {label}
      </Button>
    );
    if (!extra.disabled) return btn;
    return (
      <Tooltip content={extra.disabledTip} side="bottom">
        <span className="fs-tip-wrap">{btn}</span>
      </Tooltip>
    );
  };

  return (
    <TesseractThemeProvider colorScheme="light">
      <div className="fs-root fs-studio">
        {confirmDialog}
        <header className="fs-header">
          <div className="fs-header__title">
            <h1>Form Studio</h1>
            <Tooltip content={hc.tip} side="bottom">
              <button
                type="button"
                className={`fs-status fs-status--${hc.tone}`}
                onClick={refreshHealth}
                aria-label={`${hc.text}. Check again`}
              >
                <span className="fs-status__dot" aria-hidden="true" />
                <span>{hc.text}</span>
              </button>
            </Tooltip>
          </div>
          <div className="fs-header__actions">
            {aiButton("New from template", () => setDrawer("schema"), { icon: "document-upload" })}
            {aiButton("Digitize filled form", () => setDrawer("fill"), {
              solid: true,
              disabled: !schema,
              disabledTip: "Open a form first",
            })}
            <span className="fs-header__sep" aria-hidden="true" />
            {dirty ? (
              <Button variant="ghost" theme="neutral" size="md" onClick={discardChanges}>
                Discard
              </Button>
            ) : null}
            <Button variant="solid" theme="primary" size="md" disabled={!dirty} onClick={saveForm}>
              {dirty ? "Save form" : "Saved"}
            </Button>
            <Menu>
              <MenuTrigger asChild>
                <Button
                  variant="outline"
                  theme="neutral"
                  size="md"
                  disabled={!schema}
                  leftIcon={<TPLibraryIcon name="document-download" variant="linear" size={18} />}
                  rightIcon={<TPLibraryIcon name="chevron-down" variant="linear" size={16} />}
                >
                  Export JSON
                </Button>
              </MenuTrigger>
              <MenuContent align="end" className="fs-menu">
                <MenuItem onSelect={() => exportJson("schema")}>
                  <span className="fs-menu__text">Form schema</span>
                </MenuItem>
                <MenuItem onSelect={() => exportJson("values")}>
                  <span className="fs-menu__text">Filled values</span>
                </MenuItem>
                <MenuItem onSelect={() => exportJson("both")}>
                  <span className="fs-menu__text">Form and values</span>
                </MenuItem>
              </MenuContent>
            </Menu>
          </div>
        </header>

        <div className="fs-body">
          <Library
            forms={forms.map((f) => (working[f.schema.id] ? { ...f, schema: { ...f.schema, title: working[f.schema.id].title } } : f))}
            activeId={activeId}
            dirtyIds={dirtyIds}
            thumbs={thumbs}
            onOpen={openForm}
            onRename={renameForm}
            onDuplicate={duplicateForm}
            onExport={(id) => exportJson("schema", id)}
            onDelete={deleteForm}
            onNewFromTemplate={() => setDrawer("schema")}
            onNewBlank={() => {
              const s = addForm(edit.blankSchema());
              setSelection({ sectionId: s.sections[0].id });
              setTab("field");
            }}
            onPasteJson={() => setDrawer("paste")}
            missingSamples={missingSamples}
            onRestoreSamples={restoreSamples}
          />

          <main className="fs-canvas" aria-busy={!!busy}>
            {schema ? (
              <>
                <div className="fs-toolbar">
                  <div className="fs-progress" aria-live="polite">
                    <span className="fs-progress__text">
                      {progress.filled} of {plural(progress.total, "field")} filled
                    </span>
                    <span className="fs-progress__bar" aria-hidden="true">
                      <span style={{ transform: `scaleX(${pct / 100})` }} />
                    </span>
                  </div>
                  {record.filledIds.length ? (
                    <span className="fs-legend">
                      <span className="fs-legend__swatch" aria-hidden="true" />
                      Read from handwriting
                    </span>
                  ) : null}
                  <div className="fs-toolbar__end">
                    <Toggle
                      size="sm"
                      label="Show original"
                      checked={compare}
                      onCheckedChange={(v) => setCompare(!!v)}
                    />
                    <IconButton
                      icon="design-tools:eraser"
                      label="Clear all values"
                      disabled={!progress.filled}
                      onClick={clearAll}
                    />
                  </div>
                </div>

                <div
                  ref={stageRef}
                  onScroll={onStageScroll}
                  className={`fs-stage ${compare ? "has-compare" : ""}`}
                >
                  {compare ? (
                    <ComparePane
                      key={`${activeId}-${filledPages.length}-${templatePages.length}`}
                      templatePages={templatePages}
                      filledPages={filledPages}
                      initial={filledPages.length ? "filled" : "template"}
                    />
                  ) : null}
                  <div className="fs-paper-wrap">
                    {busy?.kind === "fill" ? (
                      <div className="fs-busy fs-busy--over" role="status">
                        <span className="fs-busy__spark" aria-hidden="true" />
                        <span className="fs-busy__text">{busy.text}</span>
                        <Button variant="ghost" theme="neutral" size="sm" onClick={cancelBusy}>
                          Cancel
                        </Button>
                      </div>
                    ) : null}
                    {busy?.kind === "schema" ? (
                      <SkeletonSheet text={busy.text} onCancel={cancelBusy} />
                    ) : (
                      <FormSheet
                        className={busy?.kind === "fill" ? "is-busy" : ""}
                        schema={schema}
                        values={values}
                        onChange={onValuesChange}
                        filledIds={record.filledIds}
                        confidence={record.confidence}
                        selectedFieldId={selection.fieldId}
                        selectedSectionId={selection.sectionId}
                        sectionActions={renderSectionActions}
                        onSelectField={(fieldId) => {
                          if (selection.fieldId !== fieldId) setSelection({ fieldId });
                        }}
                        onSelectSection={(sectionId) => {
                          setSelection({ sectionId });
                          setTab("field");
                        }}
                      >
                        {notes.length ? (
                          <Alert status="info" title="Notes from the AI" onDismiss={dismissNotes} className="fs-callout">
                            <ul className="fs-callout__list">
                              {notes.map((n) => (
                                <li key={n}>{n}</li>
                              ))}
                            </ul>
                          </Alert>
                        ) : null}
                        {record.unmapped?.length ? (
                          <Alert
                            status="info"
                            variant="outline"
                            title="Written text that did not fit a field"
                            onDismiss={dismissUnmapped}
                            className="fs-callout"
                          >
                            <ul className="fs-callout__list">
                              {record.unmapped.map((n, i) => (
                                <li key={`${i}-${n}`}>{n}</li>
                              ))}
                            </ul>
                          </Alert>
                        ) : null}
                      </FormSheet>
                    )}
                  </div>
                </div>
              </>
            ) : busy?.kind === "schema" ? (
              <div className="fs-stage">
                <div className="fs-paper-wrap">
                  <SkeletonSheet text={busy.text} onCancel={cancelBusy} />
                </div>
              </div>
            ) : (
              <div className="fs-empty">
                <TPLibraryIcon name="document-text" variant="linear" size={32} />
                <h2>No form open</h2>
                <p>Upload a blank template, start from a blank form, or paste a form JSON.</p>
                <div className="fs-empty__actions">
                  {aiButton("New from template", () => setDrawer("schema"), { icon: "document-upload" })}
                  <Button variant="outline" theme="neutral" onClick={() => setDrawer("paste")}>
                    Paste JSON
                  </Button>
                  {missingSamples ? (
                    <Button variant="ghost" theme="primary" onClick={restoreSamples}>
                      Restore sample forms
                    </Button>
                  ) : null}
                </div>
              </div>
            )}
          </main>

          {schema ? (
            <Inspector
              tab={tab}
              onTabChange={setTab}
              schema={schema}
              values={values}
              selection={selection}
              templates={templates}
              fieldActions={fieldActions}
              templateProps={templateProps}
              jsonProps={{
                toast,
                onApplySchema: (next) => {
                  setWorking((w) => ({ ...w, [activeId]: next }));
                  setSelection({});
                },
                onApplyValues: (next) => setValues(next),
                onCreateForm: (next) => {
                  const created = addForm({ ...next, id: edit.newFormId(next.title) });
                  toast.success(`${created.title} added to your forms`);
                },
                onDownload: (view) => exportJson(view === "values" ? "values" : "schema"),
              }}
            />
          ) : null}
        </div>

        {/* The same upload sidebar as the Tab Rx template upload (preview, rotate,
            crop, paper size tags), in pages mode: no template API, the prepared
            pages go straight to the AI step. */}
        <RxTemplateUploadDrawer
          visible={drawer === "schema" || drawer === "fill"}
          onClose={() => setDrawer(null)}
          submitMode="pages"
          maxPages={10}
          title={drawer === "fill" ? "Digitize filled form" : "New form from template"}
          submitLabel={drawer === "fill" ? "Digitize" : "Generate form"}
          aiReady={aiReady}
          aiOfflineNote={aiTip}
          onSubmitPages={(files) => (drawer === "fill" ? runFill({ files }) : runGenerate({ files }))}
        />
        <PasteJsonDrawer
          open={drawer === "paste"}
          onOpenChange={(o) => !o && setDrawer(null)}
          onCreate={(next, warnings) => {
            setDrawer(null);
            const created = addForm(next);
            toast.success(`${created.title} added with ${plural(fieldIds(created).length, "field")}`);
            if (warnings?.length) toast.info(warnings[0]);
          }}
        />
      </div>
    </TesseractThemeProvider>
  );
};

// Placeholder sheet while Claude builds a form, with the brand AI gradient.
const SkeletonSheet = ({ text, onCancel }) => (
  <div className="fs-sheet fs-skeleton" role="status" aria-live="polite">
    <div className="fs-busy">
      <span className="fs-busy__spark" aria-hidden="true" />
      <span className="fs-busy__text">{text}</span>
      <Button variant="ghost" theme="neutral" size="sm" onClick={onCancel}>
        Cancel
      </Button>
    </div>
    <div className="fs-skel fs-skel--title" />
    {[3, 1, 2].map((cols, s) => (
      <div key={s} className="fs-skel-section">
        <div className="fs-skel fs-skel--heading" />
        <div className="fs-skel-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
          {Array.from({ length: cols === 1 ? 2 : cols * 2 }).map((_, i) => (
            <div key={i} className="fs-skel-field">
              <div className="fs-skel fs-skel--label" />
              <div className={`fs-skel ${cols === 1 ? "fs-skel--area" : "fs-skel--input"}`} />
            </div>
          ))}
        </div>
      </div>
    ))}
  </div>
);

export default FormStudio;
