/**
 * Kit bridges: v2 parts that wrap a LEGACY content renderer (each one is listed in
 * legacyBridges.md with its reason). Import from here, not from ./index.js, so the plain kit
 * stays free of the redux store and the shared_ui remote modules.
 */
/** RichTextView: read-only clinical rich text via the remote shared_ui RichTextEditor. */
export { default as RichTextView } from "./RichTextView";
