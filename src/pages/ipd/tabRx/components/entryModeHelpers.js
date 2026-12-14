import { ENTRY_MODES } from "../constants";

/**
 * entryModeHelpers: the Stylus / Type entry choices (titles, hints, icons) of the entry-mode
 * button. Shared by the legacy view (EntryModeButton.jsx) and the v2 view
 * (v2/handwritten/EntryModeButtonV2.jsx). Moved VERBATIM from EntryModeButton.jsx lines 14-26
 * (git HEAD 69d3d75dc); only `export` was added. Do not edit behaviour here.
 */
export const modeMeta = (noun, typeMeta) => ({
  [ENTRY_MODES.TAB_RX]: {
    title: `Write ${noun}`,
    hint: "Write on the canvas with a stylus",
    icon: "essential:e-pen",
  },
  [ENTRY_MODES.TYPE_RX]: {
    title: `Type ${noun}`,
    hint: "Fill the structured form",
    icon: "essential:type-text-square",
    ...(typeMeta || {}),
  },
});
