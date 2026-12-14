/**
 * Handwritten / Stylus v2 surfaces (owner: handwritten). STABLE PUBLIC API for the other v2
 * areas; every export keeps its legacy twin's props, so swapping is a one-line import change.
 *
 * Route elements (App.js, inside WriteNotesGate, which stays OUTSIDE the switch):
 *   TabRxEditorV2   /ipd/patient-details/tab-rx          (legacy IpdTabRxEditor)
 *   TabRxReviewV2   /ipd/patient-details/tab-rx/review   (legacy IpdTabRxReview)
 *
 * Building blocks for previews (same props as the legacy component named in brackets):
 *   TabRxEntryCardV2        a written entry card, Written | Digital   [tabRx/components/TabRxEntryCard]
 *   WrittenViewV2           handwritten page viewer                    [TabRxEntryCard WrittenView]
 *   DigitizedContentV2      digitized values renderer                  [DigitizedContent]
 *   DigitalPreviewV2        Digital tab of a digitized entry           [LegacyDigitalPreview]
 *   DischargeWrittenViewV2  Discharge Summary written summary          [DischargeSummaryActions DischargeWrittenView]
 *   EntryModeButtonV2       "+ Stylus ..." Stylus | Type split button  [EntryModeButton]
 *   WriteNotesEmptyStateV2  Write Notes empty state with the button    [WriteNotesEmptyState]
 *   useV2TabRxConfirm       promise confirm dialog                     [useTabRxConfirm]
 *
 * The canvas engine (tabRx/canvas/**) and the floating ToolbarActions are never changed or
 * re-implemented here; v2 mounts them with the legacy props.
 */
export { default as TabRxEditorV2 } from "./TabRxEditorV2";
export { default as TabRxReviewV2 } from "./TabRxReviewV2";
export { default as TabRxEntryCardV2 } from "./TabRxEntryCardV2";
export { default as WrittenViewV2 } from "./WrittenViewV2";
export { default as DigitizedContentV2 } from "./DigitizedContentV2";
export { default as DigitalPreviewV2 } from "./DigitalPreviewV2";
export { default as DischargeWrittenViewV2 } from "./DischargeWrittenViewV2";
export { default as EntryModeButtonV2 } from "./EntryModeButtonV2";
export { default as WriteNotesEmptyStateV2 } from "./WriteNotesEmptyStateV2";
export { default as useV2TabRxConfirm } from "./useV2TabRxConfirm";
export { HW_ICONS } from "./handwrittenIcons";
export { stylusCopy } from "./stylusCopy";
