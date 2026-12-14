# Progress Notes (progress-preview) legacy bridges

Imports from `src/pages/ipd/v2/progress/preview/**` that resolve outside v2 (SPEC.md 1, rule 5).
Same table format as `src/pages/ipd/v2/kit/legacyBridges.md`.

| Path | Category | Used by | Reason |
|---|---|---|---|
| `src/pages/ipd/progressNotes/progressNotesView/useProgressNotesViewController` | a | progress/preview/ProgressNotesPreviewV2.jsx | shared behaviour of the timeline (date filter + API call, row mapping, Tab Rx navigation, print / download), moved verbatim from progressNotesView.jsx |
| `src/pages/ipd/progressNotes/progressNotesView/progressNotesViewHelpers` | a | progress/preview/ProgressNotesPreviewV2.jsx | shared pure rules: stepper grouping, 24 hour edit windows and card gates |
| `src/pages/ipd/tabRx/components/TabRxEntryCard` | c | progress/preview/ProgressNotesPreviewV2.jsx | handwritten page viewer + Written / Digital switch + digitize / edit / repeat actions of a written entry; rebuilding it risks the canvas and digitize flows (owner: handwritten) |
| `src/pages/ipd/tabRx/components/tabRxToast` | b | progress/preview/TypedProgressCard.jsx | the toast channel TypedEntryCard used for its Print / Download fallback messages |
| `src/utils/locale` | b | progress/preview/TypedProgressCard.jsx | IPD.DEFAULT_PROGRESS_NOTES_FORM_STRUCTURE[3]: the General Examination item list legacy passed to PNExaminationSection |
| `src/utils/utils` | b | progress/preview/progressDisplay.js | groupIpdCustomModulesById, isEmptyRichText (same emptiness and custom module rules as legacy) |
