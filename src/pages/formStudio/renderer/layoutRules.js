// Layout rules for a generated form. The JSON says WHAT is on the form (data type,
// and when the paper shows it, how it is answered); these rules decide HOW it is
// drawn, so every generated form looks hand-designed and nothing looks scattered.
// The same rules are in the schema prompt (scripts/form-studio-proxy/prompts.mjs)
// and in docs/form-studio/CONTROL_CATALOG.md.
//
// 1. Sections are white Tesseract RxPadSection cards (radius 12, 12px padding, a
//    hairline divider under the header) on a light neutral page. A block that
//    needs no heading (the patient identity strip) is a plain card (hideTitle).
// 2. Inside a card, fields keep the paper's order but are grouped into blocks:
//    - short fields (inputs, dropdowns, pickers, short switches, short choice
//      groups, one or two tick boxes) share one grid with equal columns;
//    - long choice groups get one tinted tile across the card;
//    - consecutive on/off toggles merge into one list tile (two columns from 4);
//    - three or more consecutive single tick boxes share one tile;
//    - free text, lists and tables take the full width.
// 3. Choice controls follow the paper first: printed circles -> radio buttons,
//    printed boxes -> tick boxes (one or many answers). With nothing printed:
//    2 to 4 short options or a numeric scale -> segmented switch, 5 to 7 ->
//    dropdown, 8 or more -> searchable dropdown; many answers -> dropdown with
//    tick boxes and chips, searchable when long.
// 4. Space first, rows end flush: each short field takes the cells its content
//    needs (a choice group or switch is measured by its options), a later short
//    field moves up into a gap in an earlier row, and spare cells widen the
//    inputs in the row. No holes, no ragged rows, edges line up row to row.
//    12px between fields and blocks, 8px inside tiles; 12px medium labels above
//    every control; one 36px input height.
import { FIELD_TYPES } from "../engine/schema";

const SHORT_OPTION = 14; // characters; longer options do not fit a switch segment
const isNumeric = (o) => /^-?\d+(\.\d+)?$/.test(String(o).trim());

// Single choice (select, or the legacy "radio" type).
export const selectControl = (field) => {
  if (field.control && field.control !== "auto") return field.control;
  if (field.type === FIELD_TYPES.RADIO) return "radio"; // printed circles
  const options = field.options || [];
  if (field.allowOther) return options.length >= 8 ? "search" : "dropdown";
  if (options.length >= 2 && options.length <= 11 && options.every(isNumeric)) return "segmented"; // scale
  if (options.length >= 2 && options.length <= 4 && options.every((o) => String(o).length <= SHORT_OPTION)) {
    return "segmented";
  }
  return options.length >= 8 ? "search" : "dropdown";
};

export const multiControl = (field) => {
  if (field.control && field.control !== "auto") return field.control;
  return (field.options || []).length > 12 ? "search" : "checkboxes";
};

export const isLargeText = (field) =>
  field.control === "large" || (field.control !== "normal" && Number(field.minRows) >= 5);

const isSingle = (f) => f.type === FIELD_TYPES.SELECT || f.type === FIELD_TYPES.RADIO;

// Choice drawn as a group of radio buttons or tick boxes (vs a dropdown / switch).
export const isChoiceGroup = (f) =>
  (isSingle(f) && ["radio", "checkboxes"].includes(selectControl(f))) ||
  (f.type === FIELD_TYPES.MULTISELECT && multiControl(f) === "checkboxes");

// A choice group that fits on one line in two grid cells.
export const isCompactChoice = (f) => {
  if (!isChoiceGroup(f) || f.span === "full") return false;
  const options = f.options || [];
  const chars = options.reduce((n, o) => n + String(o).length, 0);
  return options.length <= 4 && chars <= 36;
};

// A segmented switch with many segments (a 0 to 10 scale) needs the full row.
export const isWideSwitch = (f) => isSingle(f) && selectControl(f) === "segmented" && (f.options || []).length > 4;

const isWide = (f) => {
  if (f.span === "full") return true;
  if ([FIELD_TYPES.TEXTAREA, FIELD_TYPES.TABLE, FIELD_TYPES.LIST].includes(f.type)) return true;
  if (isWideSwitch(f)) return true;
  if (isChoiceGroup(f)) return !isCompactChoice(f);
  return false;
};

const isFlag = (f) => f.type === FIELD_TYPES.TOGGLE || f.type === FIELD_TYPES.CHECKBOX;

// Section fields -> ordered blocks:
// { kind: "grid" | "choices" | "toggles" | "ticks" | "wide", fields }.
export const toBlocks = (fields = []) => {
  const blocks = [];
  const last = () => blocks[blocks.length - 1];
  fields.forEach((f) => {
    if (isFlag(f)) {
      const kind = f.type === FIELD_TYPES.TOGGLE ? "toggles" : "ticks";
      if (last()?.kind === kind) last().fields.push(f);
      else blocks.push({ kind, fields: [f] });
    } else if (isChoiceGroup(f) && isWide(f)) {
      blocks.push({ kind: "choices", fields: [f] });
    } else if (isWide(f)) {
      blocks.push({ kind: "wide", fields: [f] });
    } else if (last()?.kind === "grid") {
      last().fields.push(f);
    } else {
      blocks.push({ kind: "grid", fields: [f] });
    }
  });
  // One or two tick boxes do not earn a tile: fold them into the neighbouring grid.
  const merged = [];
  blocks.forEach((b) => {
    const prev = merged[merged.length - 1];
    if (b.kind === "ticks" && b.fields.length < 3) {
      if (prev?.kind === "grid") prev.fields.push(...b.fields);
      else merged.push({ kind: "grid", fields: [...b.fields] });
    } else if (b.kind === "grid" && prev?.kind === "grid") {
      prev.fields.push(...b.fields);
    } else {
      merged.push(b);
    }
  });
  return merged;
};

// Grid columns for short fields. The same count for every grid in a section, so
// inputs keep one width and their edges line up from block to block.
export const gridColumns = (section) => (section.columns === 1 ? 1 : section.columns === 2 ? 3 : 4);

// ---- Row packing (no holes, no ragged rows) ------------------------------------
// Short fields are packed into full rows instead of being dropped in one after the
// other: each field takes the cells it needs, a later short field moves up into a
// gap in an earlier row, and whatever cells are still free in a row go to the
// inputs in it (they get wider), so every row ends flush with the card.

const CELL_PX = 240; // approximate width of one grid cell in a 4 column card
const CHAR_PX = 7;
const CHOICE_PX = 42; // box or ring + gap per option

const cellsFor = (px, columns) => Math.max(1, Math.min(columns, Math.ceil(px / CELL_PX)));

// The cells a short field needs to show everything without crowding.
export const minSpan = (field, columns) => {
  if (columns === 1 || field.span === "full") return columns;
  if (field.span === "half") return Math.max(1, Math.round(columns / 2));
  if (field.type === FIELD_TYPES.DATETIME) return Math.min(2, columns);
  const options = field.options || [];
  const chars = options.reduce((n, o) => n + String(o).length, 0);
  if (isChoiceGroup(field)) return cellsFor(chars * CHAR_PX + options.length * CHOICE_PX, columns);
  if (isSingle(field) && selectControl(field) === "segmented") {
    return cellsFor(chars * CHAR_PX + options.length * 36 + 8, columns);
  }
  return 1;
};

// Fields that read better wider (inputs, dropdowns, pickers) take the spare cells.
const canGrow = (f) =>
  !isChoiceGroup(f) && !(isSingle(f) && selectControl(f) === "segmented") && f.type !== FIELD_TYPES.CHECKBOX;

// Short fields -> rows of { field, span } that each add up to `columns`.
export const packGrid = (fields, columns) => {
  const rows = [];
  fields.forEach((field) => {
    const span = minSpan(field, columns);
    // First fit: the earliest row with room (keeps the paper order where it can,
    // fills holes where it cannot).
    const row = rows.find((r) => r.free >= span);
    if (row) {
      row.items.push({ field, span });
      row.free -= span;
    } else {
      rows.push({ items: [{ field, span }], free: columns - span });
    }
  });
  rows.forEach((row) => {
    // Spare cells go round-robin to the growable fields, else to the last field.
    const growable = row.items.filter((it) => canGrow(it.field));
    const pool = growable.length ? growable : row.items.slice(-1);
    let i = 0;
    while (row.free > 0) {
      pool[i % pool.length].span += 1;
      row.free -= 1;
      i += 1;
    }
  });
  return rows.map((r) => r.items);
};

// Section icon from what the section maps to (the review page's icon set).
const KIND_ICON = {
  vitals: "heart-tick",
  medications: "capsule-3",
  examination: "clipboard-activity",
  complaints: "clipboard-text",
  diagnosis: "clipboard-text",
  investigations: "clipboard-text",
  history: "note-text",
  advice: "note-text",
  treatment_plan: "note-text",
};

export const sectionIcon = (section) => {
  if (KIND_ICON[section.mapsTo]) return KIND_ICON[section.mapsTo];
  const t = String(section.title || "").toLowerCase();
  const fields = section.fields || [];
  if (/vital/.test(t)) return "heart-tick";
  if (/medic|drug|prescri/.test(t)) return "capsule-3";
  if (/exam/.test(t)) return "clipboard-activity";
  if (fields.length === 1 && fields[0].type === FIELD_TYPES.TEXTAREA) return "note-text";
  if (fields.some((f) => [FIELD_TYPES.TABLE, FIELD_TYPES.LIST].includes(f.type))) return "clipboard-text";
  return "task-square";
};
