/**
 * stylusCopy: v2 UI copy rename (docs/ipd-v2/SPEC.md 18.7). The handwriting path is named
 * "Stylus" in labels, buttons, empty states, menus and tooltips ("Write Progress Note" becomes
 * "Stylus Progress Note", "Choose Write or Type" becomes "Choose Stylus or Type"); the typed
 * path keeps "Type". Display text only: mode keys, flags, routes and API fields are untouched,
 * and the legacy views keep their HEAD copy.
 */
export const stylusCopy = (text) =>
  typeof text === "string"
    ? text.replace(/^Write\b/, "Stylus").replace(/\bChoose Write\b/, "Choose Stylus").replace(/\bWrite notes\b/gi, "Stylus notes")
    : text;

export default stylusCopy;
