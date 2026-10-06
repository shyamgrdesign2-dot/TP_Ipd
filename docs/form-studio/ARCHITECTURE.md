# Form Studio: template to JSON to dynamic form to digitized values

Status: POC (prototype in this repo, no production backend yet)
Owner: TatvaPractice design
Last updated: 5 Oct 2026

## 1. Problem

Hospitals keep their own paper forms: discharge summaries, consent forms, lab request slips, nursing charts. Today each one needs a hand-built screen, and handwritten forms cannot become structured data. We want any form template to become:

1. a structured description of the form (JSON), generated once by an LLM,
2. a dynamic screen generated from that JSON with the Tesseract design system,
3. a digitization target: when a doctor handwrites on the template, the LLM fills the JSON with only what was written, and the screen shows every field with the written ones filled.

The doctor can always type or write the rest by hand. Nothing is invented.

## 2. Principles

- **One schema per template, generated once.** The LLM reads the template when it is uploaded. Its JSON is reviewed by an admin, versioned, and stored. Digitization never redesigns the form.
- **The UI is a pure function of the schema.** No per-form screen code. Field type decides the control.
- **All fields, always.** If the form has 10 fields and the doctor wrote 2, the result shows 10 with 2 filled.
- **Read, do not guess.** The fill step returns only legible written values. Anything it read but could not place goes to `unmapped`, shown to the doctor.
- **The doctor has the last word.** Every value stays editable (type, dictate, apply a template).
- **Templates belong to a form.** Each schema has its own saved value templates (whole form or one section).

## 3. Architecture

```mermaid
flowchart LR
  subgraph Admin["Admin: set up a form (once per template)"]
    T["Template file<br/>image or PDF"] --> S1["Schema service<br/>POST /schema"]
    S1 -->|Claude reads layout,<br/>labels, choices, grids| J["FormSchema JSON<br/>draft"]
    J --> R1["Studio review<br/>fix types, options, columns"]
    R1 --> DB[("Form registry<br/>schema + version<br/>+ template file")]
  end

  subgraph Doctor["Doctor: fill a form (every patient)"]
    DB --> UI["Dynamic form<br/>Tesseract renderer"]
    W["Handwritten pages<br/>canvas or photo"] --> S2["Fill service<br/>POST /fill"]
    DB --> S2
    S2 -->|Claude reads only<br/>what was written| V["FormValues<br/>+ confidence + unmapped"]
    V --> UI
    VT[("Value templates<br/>per schema")] --> UI
    UI -->|type, dictate,<br/>apply template| UI
    UI --> SAVE["Save<br/>values + pages + schema version"]
  end
```

### System architecture (ASCII)

```
 ┌──────────────────────────────── A. SET UP A FORM  (admin, once per template) ────────────────────────────────┐
 │                                                                                                              │
 │  ┌─────────────────┐   POST /schema    ┌──────────────────────────────────────────────┐                      │
 │  │ Template file   │  pages (base64)   │ Schema service (proxy now, IPD API later)    │                      │
 │  │ PDF / image     │──────────────────▶│                                              │                      │
 │  │ + admin hint    │                   │  ┌────────────────────────────────────────┐  │    ┌──────────────┐  │
 │  └─────────────────┘                   │  │ Claude (one pass, structured output)   │  │    │ Prompt rules │  │
 │                                        │  │  1. Section analysis                   │◀─┼────│ prompts.mjs  │  │
 │                                        │  │     purpose, mapsTo, hideTitle         │  │    │ = control    │  │
 │                                        │  │  2. Line items                         │  │    │   catalog    │  │
 │                                        │  │     label, data type, unit             │  │    └──────────────┘  │
 │                                        │  │  3. Control per line item              │  │                      │
 │                                        │  │     paper first, then catalog rules    │  │                      │
 │                                        │  └───────────────────┬────────────────────┘  │                      │
 │                                        │                      ▼                       │                      │
 │                                        │   toFormSchema: strip empties, keep allowed  │                      │
 │                                        │   controls, clamp columns                    │                      │
 │                                        └──────────────────────┬───────────────────────┘                      │
 │                                                               │ FormSchema JSON (structure + UI decisions)   │
 │                                                               ▼                                              │
 │  ┌─────────────────────────────────┐        ┌──────────────────────────────────────┐                         │
 │  │ Form Studio (admin review)      │◀───────│ normalizeSchema (schema.js)          │                         │
 │  │  sheet preview  │  inspector    │        │ unique ids, valid types/controls,    │                         │
 │  │  "Shown as", type, units,       │        │ options present, table columns       │                         │
 │  │  show heading, JSON tab         │        └──────────────────────────────────────┘                         │
 │  └───────────────┬─────────────────┘                                                                         │
 │                  │ publish (versioned, immutable)                                                            │
 └──────────────────┼───────────────────────────────────────────────────────────────────────────────────────────┘
                    ▼
        ╔══════════════════════════════════════════════════════════════════════════╗
        ║ FORM REGISTRY                                                            ║
        ║  form_template ─▶ form_schema (vN) ─▶ form_value_template (per schema)   ║
        ║  file, hospital   JSON, published     whole form or one section          ║
        ╚══════════════════════════════════╤═══════════════════════════════════════╝
                                           │ schema id + version
 ┌──────────────────────────── B. FILL A FORM  (doctor, every patient) ─┼───────────────────────────────────────┐
 │                                                                      ▼                                       │
 │  ┌─────────────────┐   POST /fill        ┌──────────────────────────────────────────────┐                    │
 │  │ Handwritten     │  schema + pages     │ Fill service                                 │                    │
 │  │ pages (canvas   │────────────────────▶│  Claude reads ONLY what was written          │                    │
 │  │ or photo)       │                     │  -> entries per field id                     │                    │
 │  └─────────────────┘                     │  toFillResult + sanitizeValues:              │                    │
 │                                          │  coerce to field type, match options,        │                    │
 │                                          │  drop unknown ids, unmapped text aside       │                    │
 │                                          └──────────────────────┬───────────────────────┘                    │
 │                                                                 │ { values, confidence, unmapped }           │
 │                                                                 ▼                                            │
 │  ┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐    │
 │  │ RENDERER  FormSheet + FieldControl (Tesseract)                                                       │    │
 │  │                                                                                                      │    │
 │  │  buildFullValues: every field shown, written ones filled (10 fields, 2 written -> 10 shown, 2 filled)│    │
 │  │                                                                                                      │    │
 │  │  layoutRules.js                                                                                      │    │
 │  │   section ─▶ card (RxPadSection: icon from mapsTo, title, template actions, divider)                 │    │
 │  │   fields  ─▶ blocks:  grid │ choices tile │ toggle list │ tick tile │ full-width (text/list/table)   │    │
 │  │   grid    ─▶ row packing: min cells per field ─▶ first-fit into gaps ─▶ spare cells widen inputs     │    │
 │  │   control ─▶ input │ unit │ unit dropdown │ text │ big text │ switch │ radio │ tick boxes │          │    │
 │  │              dropdown │ search │ multi │ toggle │ date │ time │ date+time │ list │ table             │    │
 │  └──────────────────────────────────────┬───────────────────────────────────────────────────────────────┘    │
 │                                         │ doctor reviews: type, dictate, apply value template                │
 │                                         ▼                                                                    │
 │                         ┌──────────────────────────────────┐                                                 │
 │                         │ form_entry                       │                                                 │
 │                         │ patient, admission, schema vN,   │                                                 │
 │                         │ values, pages, model, confidence,│                                                 │
 │                         │ reviewed by / at                 │                                                 │
 │                         └──────────────────────────────────┘                                                 │
 └──────────────────────────────────────────────────────────────────────────────────────────────────────────────┘

 Where it runs today (POC)                      Where it goes (production)
 ─────────────────────────                      ──────────────────────────
 browser ──▶ localhost:4310 proxy ──▶ Claude    browser ──▶ IPD API (auth, audit, PHI) ──▶ Claude
 registry + entries in localStorage / IDB       registry + entries in the backend DB
 key in .env.form-studio.local (git-ignored)    key in the server's secret store
```

### Sequence: digitizing a handwritten form

```mermaid
sequenceDiagram
  actor Dr as Doctor
  participant App as Doctor portal
  participant Reg as Form registry
  participant Fill as Fill service
  participant LLM as Claude
  Dr->>App: Writes on the template, taps Digitize
  App->>Reg: Get schema (form id, version)
  App->>Fill: pages + schema
  Fill->>LLM: system prompt + schema + page images
  LLM-->>Fill: values for written fields only
  Fill->>Fill: coerce to field types, drop unknown ids
  Fill-->>App: values, confidence, unmapped
  App->>App: Render ALL fields, written ones filled
  Dr->>App: Reviews, types the rest, saves
```

## 4. The schema (contract)

Source of truth: `src/pages/formStudio/engine/schema.js`.

```json
{
  "schemaVersion": 1,
  "id": "frm_discharge_summary_x1y2z",
  "title": "Discharge Summary",
  "sections": [
    {
      "id": "diagnosis",
      "title": "Diagnosis",
      "columns": 2,
      "fields": [
        { "id": "provisional_diagnosis", "label": "Provisional Diagnosis", "type": "textarea" },
        { "id": "condition_at_discharge", "label": "Condition at Discharge", "type": "select",
          "options": ["Stable", "Improved", "Referred", "LAMA"] },
        { "id": "discharge_medication", "label": "Medication", "type": "table",
          "columns": [
            { "id": "drug", "label": "Drug", "type": "text" },
            { "id": "dose", "label": "Dose", "type": "text" },
            { "id": "frequency", "label": "Frequency", "type": "select", "options": ["OD", "BD", "TDS", "QID", "SOS"] },
            { "id": "days", "label": "Days", "type": "number" }
          ] }
      ]
    }
  ]
}
```

### Choosing a control

| On paper | Field type | Control |
| --- | --- | --- |
| Short line or box | `text` (`number`, `date`, `time` when the label says so) | Input |
| Several lines or a large blank area | `textarea` | Free text box |
| Printed choices, pick one | `select`, or `radio` for 2 to 4 short options | Dropdown or radio |
| Printed choices, pick many | `multiselect` | Multi select |
| Single tick box | `checkbox` | Checkbox |
| Yes / no item (Smoking, Alcohol) | `toggle` | On/off switch, grouped into a list |
| Ruled grid with column headers | `table` with typed columns | Editable table |

The model proposes the type; the admin can change it in the Studio inspector before publishing.

### UI rules (how the JSON is drawn)

The full list of controls, when each is chosen, and how the model analyses each section before choosing: [CONTROL_CATALOG.md](CONTROL_CATALOG.md).

The JSON says what is on the form; one set of rules decides how it looks, so every generated form looks hand-designed. They live in `src/pages/formStudio/renderer/layoutRules.js` and are also written into the schema prompt, so the model picks types and hints that fit them.

- **Not a page.** The form is the Write Form review UI: white Tesseract `RxPadSection` cards (icon, title, template actions, divider) on a light neutral background, with the form title as a header row. A block that needs no heading, such as the patient strip, is a plain card (`hideTitle`).
- **Space first.** Short fields share one grid per card with equal columns, so edges line up. A short control never gets a row of its own: a field alone on its row takes half the row, one or two tick boxes sit in the grid on the input line.
- **Grouped, not scattered.** Long choice lists sit in one tinted tile (label on top, options side by side, wrapping). Consecutive yes/no items become one on/off toggle list (two columns from four items). Three or more tick boxes share one tile.
- **The right control for the choice** (unless `control` is set): single choice with 2 to 4 short options is a segmented switch, 5 to 7 a dropdown, 8 or more a searchable dropdown; multi select up to 12 options is tick boxes, more a searchable dropdown with chips; printed tick boxes for one answer stay tick boxes.
- **One rhythm.** 12px between fields and blocks, 8px inside tiles, 12px medium labels above every control, one 36px input height, card radius 12, tile radius 10.

### Values

`{ [fieldId]: value }`. Strings for text types, `string[]` for multiselect, `boolean` for checkbox, `Array<{ [columnId]: string }>` for tables. Fields that were not written are absent. `buildFullValues(schema, values)` expands to every field for rendering.

## 5. Services

| Endpoint | In | Out | Model work |
| --- | --- | --- | --- |
| `POST /schema` | template pages (image or PDF), optional hint | `FormSchema`, notes | Layout and label extraction, control choice |
| `POST /fill` | `FormSchema`, written pages, optional previous values | `values`, `confidence`, `unmapped` | Handwriting reading, field matching |
| `GET /health` | | model, key present | |

Both calls force JSON output (tool use with an input schema), then the server validates and coerces (`normalizeSchema`, `sanitizeValues`). Unknown field ids are dropped; option text is matched to the schema's options.

**Prototype:** `scripts/form-studio-proxy/server.mjs`, a local Node server on port 4310 that holds the Anthropic API key (from the git-ignored `.env.form-studio.local`). The browser never sees the key.

**Production:** the same two endpoints move behind the IPD API (`ipd_api_url`), next to the existing Snap Rx pipeline (`/ai/smart-rx`), with auth, rate limits, audit logging, and PHI handling (no page images retained beyond the hospital's retention policy).

## 6. Storage (production)

| Entity | Key fields |
| --- | --- |
| `form_template` | id, hospital id, title, template file, status (draft, published), created by |
| `form_schema` | template id, version, JSON, published at. Immutable once published |
| `form_value_template` | schema id, scope (form or section id), name, values, owner (doctor or hospital) |
| `form_entry` | patient, admission, schema id + version, values, page images, digitization (model, confidence, unmapped, reviewed by, reviewed at) |

Entries store the schema version they were filled against, so an edited template never breaks old records.

## 7. Templates

- **Form library:** every generated schema is saved and reusable (the "templates" an admin uploads).
- **Value templates per schema:** a doctor saves the current values of the whole form or one section ("Post appendectomy advice") and applies them later. Applying fills empty fields only by default; replacing all asks first.

## 8. Where it plugs in

- **Write Form in IPD** (Assessment, Progress, Consultant, OT, Cross Referral) uses fixed backend schemas today. Moving those schemas to the Form Studio format lets the review page render from JSON instead of hand-written field lists.
- **Discharge Summary, Write mode:** the doctor writes the clinical judgement; digitize fills the discharge schema; facts (dates, procedures, investigations, medications on discharge) can be filled per section from the stay. One hybrid review before saving.

## 9. Risks and open questions

- Handwriting accuracy varies. Mitigation: confidence per field, highlight low confidence, never auto-save.
- Multi-page and multi-entry tables (continuation pages): the fill step merges rows across pages.
- Schema drift when a hospital edits its paper form: new version, old entries keep their version.
- PHI: page images go to the model provider. Needs the hospital's consent and a data processing agreement before production.
- Cost and latency per digitize (images are the bulk of tokens). Batch pages per call, cache schemas in the prompt.

## 10. Running the prototype

```bash
cp scripts/form-studio-proxy/env.example .env.form-studio.local   # then add ANTHROPIC_API_KEY
npm run form-studio:proxy
```

Open `/form-studio-x` in the running portal. Without a key the built-in sample forms and pasted JSON still work.
