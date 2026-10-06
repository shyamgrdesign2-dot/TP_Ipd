import React, { useEffect, useMemo, useRef, useState } from "react";
import { readView, writeView } from "../../ipd/tabRx/utils/viewMemory";
import { Button, SegmentedControl } from "@dhspl-tatvacare/tesseract-ui";
import { normalizeSchema, sanitizeValues } from "../engine/schema";
import IconButton from "../renderer/IconButton";

// Inspector "JSON" tab: live JSON of the schema or the values, editable with
// Validate and Apply. Edits are a local draft until applied; while the draft is
// untouched it follows the live form.

const pretty = (v) => JSON.stringify(v, null, 2);

const JsonPanel = ({ schema, values, onApplySchema, onApplyValues, onCreateForm, onDownload, toast }) => {
  // Schema / Values view is remembered per form for the session.
  const viewKey = schema?.id ? `fs:${schema.id}:json` : null;
  const [view, setViewState] = useState(() => readView(viewKey, ["schema", "values"]) || "schema");
  const setView = (v) => {
    setViewState(v);
    writeView(viewKey, v);
  };
  useEffect(() => {
    setViewState(readView(viewKey, ["schema", "values"]) || "schema");
  }, [viewKey]);
  const live = useMemo(() => pretty(view === "schema" ? schema : values), [view, schema, values]);
  const [text, setText] = useState(live);
  const [touched, setTouched] = useState(false);
  const [result, setResult] = useState(null); // { ok, messages }
  const areaRef = useRef(null);

  useEffect(() => {
    if (!touched) setText(live);
  }, [live, touched]);

  useEffect(() => {
    setTouched(false);
    setResult(null);
  }, [view, schema.id]);

  const parseValues = () => {
    let raw;
    try {
      raw = JSON.parse(text);
    } catch (e) {
      return { values: null, errors: [`Not valid JSON: ${e.message}`] };
    }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { values: null, errors: ["Values must be a JSON object."] };
    const clean = sanitizeValues(schema, raw);
    const unknown = Object.keys(raw).filter((k) => !(k in clean));
    return { values: clean, errors: unknown.length ? [`Not in this form, ignored: ${unknown.join(", ")}`] : [] };
  };

  const validate = () => {
    if (view === "schema") {
      const { schema: next, errors } = normalizeSchema(text);
      setResult({ ok: !!next, messages: errors.length ? errors : ["Looks good."] });
      return next;
    }
    const { values: next, errors } = parseValues();
    setResult({ ok: !!next, messages: errors.length ? errors : ["Looks good."] });
    return next;
  };

  const apply = () => {
    if (view === "schema") {
      const { schema: next, errors } = normalizeSchema(text);
      if (!next) {
        setResult({ ok: false, messages: errors });
        return;
      }
      onApplySchema({ ...next, id: schema.id });
      setResult({ ok: true, messages: errors.length ? errors : ["Applied to this form."] });
    } else {
      const { values: next, errors } = parseValues();
      if (!next) {
        setResult({ ok: false, messages: errors });
        return;
      }
      onApplyValues(next);
      setResult({ ok: true, messages: errors.length ? errors : ["Values applied."] });
    }
    setTouched(false);
  };

  const createForm = () => {
    const { schema: next, errors } = normalizeSchema(text);
    if (!next) {
      setResult({ ok: false, messages: errors });
      return;
    }
    onCreateForm(next);
    setTouched(false);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("JSON copied");
    } catch (e) {
      areaRef.current?.select();
      toast.info("Select all and copy");
    }
  };

  return (
    <div className="fs-panel-body fs-json">
      <div className="fs-json__bar">
        <SegmentedControl
          size="sm"
          theme="neutral"
          aria-label="JSON view"
          value={view}
          onValueChange={setView}
          options={[
            { value: "schema", label: "Form schema" },
            { value: "values", label: "Values" },
          ]}
        />
        <div className="fs-panel-tools">
          <IconButton icon="copy" label="Copy JSON" onClick={copy} />
          <IconButton icon="document-download" label="Download JSON" onClick={() => onDownload(view)} />
        </div>
      </div>
      <textarea
        ref={areaRef}
        className="fs-json__area"
        spellCheck={false}
        aria-label={view === "schema" ? "Form schema JSON" : "Values JSON"}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setTouched(true);
          setResult(null);
        }}
      />
      {result ? (
        <ul className={`fs-json__result ${result.ok ? "is-ok" : "is-error"}`} role="status">
          {result.messages.slice(0, 8).map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      ) : null}
      <div className="fs-json__actions">
        <Button variant="outline" theme="neutral" size="sm" onClick={validate}>
          Validate
        </Button>
        <Button variant="solid" theme="primary" size="sm" disabled={!touched} onClick={apply}>
          Apply
        </Button>
        {touched ? (
          <Button
            variant="ghost"
            theme="neutral"
            size="sm"
            onClick={() => {
              setTouched(false);
              setText(live);
              setResult(null);
            }}
          >
            Reset
          </Button>
        ) : null}
        {view === "schema" ? (
          <Button variant="ghost" theme="primary" size="sm" onClick={createForm} className="fs-json__new">
            Save as new form
          </Button>
        ) : null}
      </div>
    </div>
  );
};

export default JsonPanel;
