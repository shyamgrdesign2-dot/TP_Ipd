import React, { useEffect, useState } from "react";
import { Button, Drawer, DrawerContent } from "@dhspl-tatvacare/tesseract-ui";
import { normalizeSchema } from "../engine/schema";

// Paste a FormSchema JSON (from the backend, a teammate or an export) to add it
// as a new form. Shows normalizeSchema problems before creating it.
const PasteJsonDrawer = ({ open, onOpenChange, onCreate }) => {
  const [text, setText] = useState("");
  const [errors, setErrors] = useState([]);

  useEffect(() => {
    if (!open) {
      setText("");
      setErrors([]);
    }
  }, [open]);

  const create = () => {
    let input = text;
    // Accept an export that wraps the schema: { schema, values }.
    try {
      const parsed = JSON.parse(text);
      if (parsed && parsed.schema && Array.isArray(parsed.schema.sections)) input = parsed.schema;
    } catch (e) {
      // normalizeSchema reports the parse error
    }
    const { schema, errors: errs } = normalizeSchema(input);
    if (!schema) {
      setErrors(errs);
      return;
    }
    onCreate(schema, errs);
  };

  const footer = (
    <div className="fs-drawer-foot">
      <Button variant="ghost" theme="neutral" onClick={() => onOpenChange(false)}>
        Cancel
      </Button>
      <Button variant="solid" theme="primary" disabled={!text.trim()} onClick={create}>
        Create form
      </Button>
    </div>
  );

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent width={560} title="Paste form JSON" footer={footer} className="fs-drawer">
        <div className="fs-root fs-drawer-body">
          <p className="fs-drawer-lead">Paste a form schema. It is checked and added to your library as a new form.</p>
          <textarea
            className="fs-json__area fs-json__area--tall"
            spellCheck={false}
            aria-label="Form schema JSON"
            placeholder='{ "title": "...", "sections": [ { "title": "...", "fields": [ ... ] } ] }'
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setErrors([]);
            }}
          />
          {errors.length ? (
            <ul className="fs-json__result is-error" role="alert">
              {errors.slice(0, 8).map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          ) : null}
        </div>
      </DrawerContent>
    </Drawer>
  );
};

export default PasteJsonDrawer;
