# Form Studio: control catalog and how a template becomes fields

Status: POC. Source of truth for the rules: `src/pages/formStudio/renderer/layoutRules.js` (renderer) and `scripts/form-studio-proxy/prompts.mjs` (model). This document explains both.

## 1. How the model reads a template

The model does not jump from a page to inputs. For every section it works in three steps, and the JSON records the result of each step, so a reviewer can see why a field looks the way it does.

| Step | Question | Written to the JSON as |
| --- | --- | --- |
| 1. Analyse the section | What is this block for? Who fills it? What goes in it? Which part of the clinical record does it map to? | `section.purpose`, `section.mapsTo`, `section.hideTitle` |
| 2. List the line items | Which fields are on the paper, in what order, holding what kind of data? | `field.id`, `field.label`, `field.type`, `field.unit` |
| 3. Choose a control per line item | How is this item answered on paper, and how should it be answered on screen? | `field.control`, `field.options`, `field.unitOptions`, `field.span`, `field.minRows` |

The decision is per line item, never per section by habit. One section can hold an input with a unit, a switch, a radio group and a free text box.

### Section kinds (`mapsTo`)

`patient_identity`, `vitals`, `history`, `complaints`, `examination`, `diagnosis`, `investigations`, `medications`, `procedure`, `treatment_plan`, `advice`, `consent`, `signature`, `other`.

The kind drives the section icon, and later maps the values to the matching EMR records (vitals to vitals, medications to the Rx, diagnosis to the diagnosis list). The patient identity strip gets no heading (`hideTitle`).

## 2. The catalog

Paper first: when the paper shows how an item is answered (circles, boxes, a ruled grid), the screen keeps that. When it does not, the rules pick the control that is fastest to use and takes the least space.

| # | Control | JSON | Use when | Example |
| --- | --- | --- | --- | --- |
| 1 | Normal input | `text` | A short written answer | Patient name, Ward, ICD-10 code |
| 2 | Input with unit | `number` + `unit` | A measured value with a printed unit | Weight `kg`, Pulse `bpm`, BP `mmHg` |
| 3 | Input without unit | `number` | A count or value with no unit | Bed no., Number of sutures |
| 4 | Input with unit dropdown | `text`/`number` + `unitOptions` | The writer picks the unit | Dose `mg / g / ml`, Duration `days / weeks / months` |
| 5 | Free text box | `textarea` + `control: "normal"` | 2 to 4 lines of free writing | Provisional diagnosis notes, Advice |
| 6 | Big free text box | `textarea` + `control: "large"` | 5 or more lines or a large blank area | Course in hospital, Operative notes |
| 7 | Segmented switch | `select` + `control: "segmented"` | One answer, 2 to 4 short options, nothing printed; or a numeric scale | Sex, Priority (Routine / Urgent / STAT), Anaesthesia (GA / SA / LA / None), Pain 0 to 10 |
| 8 | Radio buttons | `select` + `control: "radio"` | One answer, the paper prints circles | Pallor ○ Yes ○ No |
| 9 | Tick boxes, one answer | `select` + `control: "checkboxes"` | One answer, the paper prints boxes | Condition at discharge ☐ Stable ☐ Improved ☐ LAMA |
| 10 | Dropdown | `select` + `control: "dropdown"` | One answer, 5 to 7 options | Diet, Route |
| 11 | Searchable dropdown | `select` + `control: "search"` | One answer, 8 or more options or an open list | Department, Consultant, Blood group, Drug |
| 12 | Tick boxes, many answers | `multiselect` + `control: "checkboxes"` | Several answers, the paper prints boxes (up to 12) | Medical history ☐ DM ☐ HTN ☐ Asthma |
| 13 | Dropdown with tick boxes | `multiselect` + `control: "dropdown"` | Several answers, a medium list, nothing printed | Activity restrictions |
| 14 | Searchable multi select | `multiselect` + `control: "search"` | Several answers from a long list (chips) | Tests requested, Allergies from a master list |
| 15 | Tick box | `checkbox` | A single stand-alone box | Consent obtained ☐ |
| 16 | On/off toggle | `toggle` | A yes/no or present/absent item | Smoking, Alcohol, Fasting, On anticoagulants |
| 17 | Date picker | `date` | A date | Date of admission |
| 18 | Time picker | `time` | A time | Collection time |
| 19 | Date and time | `datetime` | Date and time written together | Time of surgery start |
| 20 | List of items | `list` | Separate items, one per line, no column headers | Presenting complaints, Previous surgeries |
| 21 | Table | `table` + typed `columns` | Medications and investigations only, in the house format (see below) | Medications, Investigations |

Tables follow the house format used in the Rx pad and the Write Form review, whatever the paper's grid looks like:

- **Medications:** Medicine (first column), Dose, Frequency, Duration, Notes. Route only when the paper prints it.
- **Investigations:** Test (first column), Result, Unit, Date. Remarks or Specimen only when printed.
- **Every other ruled grid is not a table:** a single column of items is a list, a grid of fixed questions (BP, PR, SpO2, Temp) becomes separate inputs with units, anything else is free text.
- **Behaviour:** a blank row always waits at the bottom; typing in it makes it a real row with a drag handle and delete, and a new blank row appears below.

Fallbacks the renderer applies when the JSON says `auto`:

- Single choice: a numeric scale up to 11 options or 2 to 4 short options gives a switch, 5 to 7 a dropdown, 8 or more a searchable dropdown. With "Other plus a blank" it is an editable dropdown.
- Multi select: up to 12 options gives tick boxes, more a searchable multi select.
- Free text: 5 or more printed lines gives the big box.

## 3. Placing the controls (so nothing looks scattered)

- **Cards, not pages.** Each section is a white Tesseract `RxPadSection` card (icon, title, template actions, divider) on a light neutral background. The patient strip is a plain card without a heading.
- **One grid per card.** Short controls share a grid with equal columns, so every edge lines up from row to row.
- **Rows end flush (row packing).** Short controls are packed into full rows, never dropped in one after the other:
  1. Each control takes the cells its content needs. Inputs, dropdowns and pickers need one cell; a choice group or switch is measured by its options (about 7px per character plus the box or ring per option, against about 240px per cell); date and time needs two.
  2. First fit: a control goes into the earliest row with room, so a later short field moves up into a gap instead of leaving a hole (paper order is kept wherever it fits).
  3. Spare cells in a row widen the inputs in that row (round robin), never the choice groups or switches, so every row ends flush and edges line up from row to row. A field left alone on its row takes the whole row.
- **No dead space between blocks.** Blocks inside a card are 12px apart; tiles hold their own padding, so there is no extra gap around them.
- **Grouped choices.** A long choice group gets one tinted tile across the card: label on top, options side by side, wrapping. Three or more stand-alone tick boxes share one tile. Consecutive toggles become one list (label left, switch right), two columns from four items.
- **Full width only when the content needs it:** free text, lists, tables, a 0 to 10 scale.
- **One rhythm:** 12px between fields and blocks, 8px inside tiles, 12px medium labels above every control, 36px inputs, card radius 12, tile radius 10. Placeholders: "Enter" for inputs, "Type ..." for free text, "Select" or "Search" for dropdowns.

## 4. One pass, two outputs

The schema call returns the form structure and the UI decisions together, in one JSON, so they cannot drift apart:

```mermaid
flowchart LR
  P["Template pages"] --> A["1. Section analysis<br/>purpose, mapsTo, hideTitle"]
  A --> F["2. Line items<br/>label, data type, unit"]
  F --> C["3. Control per line item<br/>catalog rules, paper first"]
  C --> J["FormSchema JSON<br/>structure + UI decisions"]
  J --> V["Validate and normalise<br/>normalizeSchema"]
  V --> R["Renderer<br/>layoutRules: blocks, spans, rhythm"]
  R --> UI["Dynamic form<br/>Tesseract"]
  J --> FILL["Fill call reads handwriting<br/>into the same field ids"]
```

- The model owns meaning: what each item is and how it is answered (`type`, `control`, options, units).
- The renderer owns layout: grouping, spans, spacing. It never changes a field's meaning, so the same JSON always renders the same way.
- The admin can override any decision in the Studio inspector ("Shown as", "Unit choices", "Show heading", type), and the override is saved in the JSON.
