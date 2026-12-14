# Legacy restore: Handwritten / Stylus (owner: handwritten)

Every owned file was rebuilt from git HEAD (69d3d75dc), then the controller extraction was
applied. All working-tree hunks were the pre-run in-place restyle (identical to branch
ipd-inplace-restyle-snapshot), so they were reverted, except the one kept below.

## Reverted (presentation)
- IpdTabRxEditor.jsx: `withDr` name prefixes, "Stylus" copy ("Save Stylus", "Save changes to the
  Stylus note?"), back button wrapper, calendar / clock suffix icons, antd Select to Tesseract
  Dropdown for the time period.
- IpdTabRxEditor.scss, IpdTabRxReview.scss, TabRxEntryCard.scss, TpMenu.scss,
  DischargeSummaryActions.scss, EntryModeButton.scss, WriteNotesEmptyState.scss: restyle rules.
- IpdTabRxReview.jsx: back button Tooltip wrapper, re-punctuated toasts and copy
  ("The digital form is not available...", "Open Stylus editor", "This template has no digital
  form yet...").
- DischargeSummaryActions.jsx: "digitized yet" toast, "Edit with Stylus" / "Continue with
  Stylus", bulk 48px icons, "Stylus" CTA.
- EntryModeButton.jsx: "Stylus" / "Type" titles, presentation popup class.
- TabRxEntryCard.jsx: viewer PAGE_PAD / PAGE_TOP_PAD changes, `authorName` prefixing.
- TypedEntryCard.jsx: `authorName` / `withDr`.
- WriteNotesEmptyState.jsx: IpdEmptyState swap.
- constants.js: the deleted `entryNounFor` export is back (HEAD). patientDetails.jsx (shell) keeps
  a local copy with a note to switch back to the import; that is the shell's call.

## Kept (behaviour, needs owner review)
- IpdTabRxReview.jsx split handle: ArrowLeft / ArrowRight move the split by 5 percent, with
  `aria-controls` / `aria-valuemin` / `aria-valuemax` / `aria-valuenow` and the written pane id.
  It is an accessibility fix with no visual change; the handler now lives in the controller
  (`onSplitKeyDown`) so v2 uses it too.

## Controller extraction (behaviour moved verbatim, legacy JSX references it by name)
- IpdTabRxEditor.jsx -> useIpdTabRxEditorController.js (body 80-887, constants 48-76). The inline
  JSX handlers / option builders (date, time, surgery end, procedure, surgeon, period) moved into
  the controller as named functions; option / value builders are functions so they are still
  evaluated only where the view renders them.
- IpdTabRxReview.jsx -> useIpdTabRxReviewController.js + ipdTabRxReviewHelpers.js; inline
  handlers `retryLoad`, `retryDigitize`, `fillByHand`.
- TabRxEntryCard.jsx -> useTabRxEntryCardController.js (props, body, floating-toolbar action
  model as `floatingToolbarModel()`) and useWrittenViewController.js (viewer; the two DOM
  selectors are a parameter defaulting to the legacy class names).
- DigitizedContent.jsx -> digitizedContentHelpers.js (pure rules; `humanize` / `isEmptyValue`
  still exported from DigitizedContent).
- LegacyDigitalPreview.jsx -> useLegacyDigitalPreviewController.js.
- DischargeSummaryActions.jsx -> useDischargeWrittenController.js (`toolbarModel()` without the
  `leading` node; the view prepends it, so the props object has the same keys in the same order).
- PeriodTitle.jsx -> periodTitleHelpers.js; EntryModeButton.jsx -> entryModeHelpers.js.

## Not touched
- tabRx/canvas/** (rule 3). Note: TabRxCanvas.js, TemplateSidebar.js/.scss, Toolbar.js/.scss
  still carry the pre-run restyle in the working tree; they are not mine to restore (canvas is
  frozen), the integrator decides.
- AssessmentDigitalPreview*.jsx: owned by assessment-preview (their working-tree edit stays).
- WriteNotesGate.jsx, TpMenu.jsx, VersionChoiceMenu.jsx, DismissOnClickTooltip.jsx,
  TabRxAuthorStrip.jsx, tabRxToast.jsx, useTabRxConfirm.jsx, review/formSheet/**: identical to
  HEAD.
