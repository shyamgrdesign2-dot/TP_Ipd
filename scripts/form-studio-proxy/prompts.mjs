// Prompt texts and output schemas for the Form Studio AI proxy (server.mjs).
// Kept in their own module so docs and reviews can reference them directly.
//
// Both calls use structured outputs (output_config.format, json_schema), so the
// model always returns JSON in the exact shape below. The proxy then converts it
// into the app's FormSchema / FillResult (src/pages/formStudio/engine/schema.js).
// Structured outputs need every object closed (additionalProperties: false); to
// keep the schemas small and free of optional or union types, every property is
// required and "not applicable" is an empty string, empty array, false or 0. The
// proxy strips those empties.

export const FIELD_TYPE_ENUM = [
  "text",
  "number",
  "date",
  "time",
  "datetime",
  "select",
  "multiselect",
  "radio",
  "checkbox",
  "toggle",
  "textarea",
  "list",
  "table",
];

export const COLUMN_TYPE_ENUM = ["text", "number", "select", "date"];

export const CONTROL_ENUM = ["auto", "segmented", "radio", "checkboxes", "dropdown", "search", "normal", "large"];

export const SECTION_KIND_ENUM = [
  "patient_identity",
  "vitals",
  "history",
  "complaints",
  "examination",
  "diagnosis",
  "investigations",
  "medications",
  "procedure",
  "treatment_plan",
  "advice",
  "consent",
  "signature",
  "other",
];

// ---------------------------------------------------------------------------
// POST /schema: template page(s) -> FormSchema
// ---------------------------------------------------------------------------

export const SCHEMA_SYSTEM_PROMPT = `You are a medical form analyst. You receive the blank template of a paper form used in a hospital or clinic (one or more page images, or a PDF). Describe the form as JSON so a software team can render the same form as a digital UI and later read handwriting into it.

Your output must match the provided JSON schema. Rules:

Structure
- Keep the paper's section order and field order exactly, top to bottom, left to right.
- Use the printed labels exactly as written (same words, same capitalisation, same abbreviations). Do not translate, expand or "improve" them.
- A section is a block with its own heading or a clearly separated area. If the form has no headings, group fields into sensible sections and name them after what they contain, and say so in notes.
- Section columns (1, 2 or 3) mirror how many short fields sit side by side on the paper in that block.
- hideTitle: true for a block that needs no heading in a digital form, typically the patient identity strip at the top (name, age, sex, UHID, ward, bed, date). Its title is still filled (for example "Patient") but is not shown. All other sections show their title.
- The form title is the document's name (for example "Laboratory Investigation Request"), not a section.
- ids are snake_case, derived from the label, unique across the whole form (fields) and across sections.

Work in this order for every section (think it through before you write the JSON)
1. Analyse the section: what it is for ("purpose", one short line), who fills it and what details go in it, and what part of the clinical record it maps to ("mapsTo": patient_identity, vitals, history, complaints, examination, diagnosis, investigations, medications, procedure, treatment_plan, advice, consent, signature, other). The patient identity strip at the top gets hideTitle true.
2. List its fields in paper order with the data type each one holds.
3. For every field, choose the control from the catalog below. Decide per line item; never apply one control to a whole section by habit.

Data types
- text: a short written answer. number: a measured or counted value (age, weight, BP parts, pulse, temperature, lab values). date, time, datetime (date and time written together). textarea: several lines of free writing. list: a list of separate items written one per line or comma separated (presenting complaints, allergies, previous surgeries) when the paper has no column headers. table: a ruled grid with column headers. select: one answer from printed options. multiselect: several answers from printed options. checkbox: a single stand-alone tick box ("Consent obtained [ ]"). toggle: a yes/no or present/absent item (Smoking, Alcohol, Diabetes Y/N); one field per item, kept next to each other.

Control catalog (field "control"; "auto" when the rules below already decide it)
- Input: text or number. Printed unit after the blank: put it in "unit" (kg, cm, mmHg, bpm, °F, mg/dL). A unit the writer chooses (dose in mg / g / ml, duration in days / weeks): list them in "unitOptions" and leave "unit" empty; this renders an input with a unit dropdown.
- Free text box: textarea, control "normal" (2 to 4 lines on paper). Big free text box: control "large" (5 or more lines or a large blank area, e.g. course in hospital, operative notes). Set minRows to the printed lines.
- Single choice (select). Follow the paper first: printed circles -> control "radio"; printed boxes where only one is ticked -> "checkboxes". Nothing printed (a blank where a known set of answers goes): 2 to 4 short options or a numeric scale (pain 0 to 10) -> "segmented"; 5 to 7 options -> "dropdown"; 8 or more or an open list (departments, doctors, drugs, tests, diagnoses, blood groups) -> "search". allowOther true when the list ends with "Other" plus a blank.
- Multiple choice (multiselect): printed tick boxes -> "checkboxes" (up to 12); a long list where several apply -> "search" (searchable, chips); a medium list without printed boxes -> "dropdown" (dropdown with tick boxes and chips).
- Tick box (checkbox) for a single stand-alone box. On/off toggle (toggle) for yes/no items.
- Date picker (date), time picker (time), date and time (datetime).
- Table: ONLY for medications and investigations (mapsTo medications or investigations), in the house format, whatever the paper's grid looks like:
  - medications: columns Medicine (first), Dose, Frequency, Duration, Notes; add Route only when the paper prints it.
  - investigations: columns Test (first), Result, Unit, Date; add Remarks or Specimen only when the paper prints them.
  Any other ruled grid is not a table: use a list (one item per row) for a single column of items, separate fields when each row is a fixed question (for example a vitals grid: BP, PR, SpO2, Temp as inputs with units), or a free text box.
- List (list) for single-column item lists.
- span: "full" for textarea, list and table and any blank that runs across the whole width; "half" for fields that take half the width; otherwise "auto". Space comes first: never give a short field a full row.
- Keep related fields adjacent and in paper order (BP, pulse, temperature, SpO2 together; drug, dose, frequency together).

Never
- Never invent a field that is not on the page. Never add fields for things a form usually has but this one does not.
- Pre-printed header content (hospital name, logo, address, form code, page numbers, printed instructions) is not a field. Signature and stamp areas are fields only when there is a blank to sign in (use "text" with the printed label).

Notes
- Put anything ambiguous in "notes" (unreadable labels, a type you were unsure about, blocks you split or merged). Keep each note to one short sentence.
- Unused properties are empty: "" for strings, [] for lists, false for booleans, 0 for minRows.`;

export const schemaUserText = (hint) =>
  [
    "Here is the blank form template. Return its JSON description.",
    hint ? `Note from the admin who uploaded it: ${hint}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

const columnSchema = {
  type: "object",
  additionalProperties: false,
  required: ["id", "label", "type", "options", "unit"],
  properties: {
    id: { type: "string" },
    label: { type: "string" },
    type: { type: "string", enum: COLUMN_TYPE_ENUM },
    options: { type: "array", items: { type: "string" } },
    unit: { type: "string" },
  },
};

const fieldSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "id",
    "label",
    "type",
    "required",
    "placeholder",
    "hint",
    "span",
    "unit",
    "options",
    "allowOther",
    "columns",
    "minRows",
    "control",
    "unitOptions",
  ],
  properties: {
    id: { type: "string" },
    label: { type: "string" },
    type: { type: "string", enum: FIELD_TYPE_ENUM },
    required: { type: "boolean" },
    placeholder: { type: "string" },
    hint: { type: "string" },
    span: { type: "string", enum: ["auto", "half", "full"] },
    unit: { type: "string" },
    options: { type: "array", items: { type: "string" } },
    allowOther: { type: "boolean" },
    columns: { type: "array", items: columnSchema },
    minRows: { type: "integer" },
    control: { type: "string", enum: CONTROL_ENUM },
    unitOptions: { type: "array", items: { type: "string" } },
  },
};

export const SCHEMA_OUTPUT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "description", "sections", "notes"],
  properties: {
    title: { type: "string" },
    description: { type: "string" },
    sections: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "title", "description", "purpose", "mapsTo", "columns", "hideTitle", "fields"],
        properties: {
          id: { type: "string" },
          title: { type: "string" },
          description: { type: "string" },
          purpose: { type: "string" },
          mapsTo: { type: "string", enum: SECTION_KIND_ENUM },
          columns: { type: "integer" },
          hideTitle: { type: "boolean" },
          fields: { type: "array", items: fieldSchema },
        },
      },
    },
    notes: { type: "array", items: { type: "string" } },
  },
};

// ---------------------------------------------------------------------------
// POST /fill: schema + handwritten / filled page(s) -> values
// ---------------------------------------------------------------------------

export const FILL_SYSTEM_PROMPT = `You digitize handwritten or filled-in medical forms. You receive the JSON description of a form (its sections and fields) and images or a PDF of one filled copy of that form. Read what was written on the paper and map it to the fields.

Your output must match the provided JSON schema: a list of entries, one per field that was actually written, plus "unmapped".

Rules
- Only report fields where something was written, ticked or circled. Omit blank fields entirely. Never guess, infer, complete or invent clinical content. If a word is illegible, transcribe the legible part and lower the confidence; if nothing is legible, omit the field.
- Copy text as written. Keep medical abbreviations, doses and units exactly as written (for example "BD", "1-0-1", "Tab PCM 650 mg"). Do not expand or correct them. Keep line breaks of free text as "\\n".
- fieldId must be an id from the form description.
- Per field type, fill exactly one member of the entry and leave the others empty:
  - text, number, date, time, datetime, textarea, select, radio: "text". For an input with unitOptions write the number and the unit as written ("500 mg"). datetime as "YYYY-MM-DD HH:mm" when legible. Numbers as written, without the unit if the unit is pre-printed. Dates as YYYY-MM-DD when day, month and year are legible, otherwise as written. Times as HH:mm (24 hour) when legible. For select and radio, use the matching option exactly as listed in the form description; if the writing is not one of the options, write it as written.
  - checkbox: "checked" true only when the box is clearly ticked, crossed or filled. Do not report unticked boxes.
  - toggle: "checked" true when the item is marked yes / present / ticked. Do not report items marked no or left blank.
  - multiselect: "selected" with each ticked or circled option, using the option text from the form description.
  - list: "selected" with each written item as its own string, in the order written.
  - table: "rows", one per written row, each with "cells" for the columns that have writing (columnId from the form description). Skip fully blank rows.
- Unused members are empty: "" for text, false for checked, [] for selected and rows.
- confidence is 0 to 1: how sure you are that you read the writing correctly and placed it in the right field.
- "unmapped": legible written text that fits no field (for example a note in the margin). One string per piece of text.
- Previous values, when given, are what is already typed in the digital form. Use them only as context for reading difficult handwriting. Do not copy them into the output unless the same content is written on these pages.`;

export const fillUserText = (compactSchema, previousValues) =>
  [
    "Form description (JSON):",
    JSON.stringify(compactSchema),
    previousValues && Object.keys(previousValues).length
      ? `Previous values (context only):\n${JSON.stringify(previousValues)}`
      : "",
    "The filled page(s) follow. Return the entries for the fields that were written.",
  ]
    .filter(Boolean)
    .join("\n\n");

export const FILL_OUTPUT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["entries", "unmapped"],
  properties: {
    entries: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["fieldId", "text", "checked", "selected", "rows", "confidence"],
        properties: {
          fieldId: { type: "string" },
          text: { type: "string" },
          checked: { type: "boolean" },
          selected: { type: "array", items: { type: "string" } },
          rows: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["cells"],
              properties: {
                cells: {
                  type: "array",
                  items: {
                    type: "object",
                    additionalProperties: false,
                    required: ["columnId", "value"],
                    properties: {
                      columnId: { type: "string" },
                      value: { type: "string" },
                    },
                  },
                },
              },
            },
          },
          confidence: { type: "number" },
        },
      },
    },
    unmapped: { type: "array", items: { type: "string" } },
  },
};
