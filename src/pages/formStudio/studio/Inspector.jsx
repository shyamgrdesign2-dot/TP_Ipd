import React from "react";
import { SegmentedControl } from "@dhspl-tatvacare/tesseract-ui";
import FieldPanel from "./FieldPanel";
import JsonPanel from "./JsonPanel";
import TemplatesPanel from "./TemplatesPanel";

// Right rail with three tabs: Field (edit structure), JSON, Templates.
const Inspector = ({ tab, onTabChange, schema, values, selection, templates, fieldActions, jsonProps, templateProps }) => (
  <aside className="fs-inspector" aria-label="Inspector">
    <div className="fs-inspector__tabs">
      <SegmentedControl
        size="sm"
        theme="neutral"
        fullWidth
        aria-label="Inspector view"
        value={tab}
        onValueChange={onTabChange}
        options={[
          { value: "field", label: "Field" },
          { value: "json", label: "JSON" },
          { value: "templates", label: templates.length ? `Templates (${templates.length})` : "Templates" },
        ]}
      />
    </div>
    <div className="fs-inspector__body">
      {tab === "field" ? <FieldPanel schema={schema} selection={selection} actions={fieldActions} /> : null}
      {tab === "json" ? <JsonPanel schema={schema} values={values} {...jsonProps} /> : null}
      {tab === "templates" ? (
        <TemplatesPanel schema={schema} values={values} templates={templates} {...templateProps} />
      ) : null}
    </div>
  </aside>
);

export default Inspector;
