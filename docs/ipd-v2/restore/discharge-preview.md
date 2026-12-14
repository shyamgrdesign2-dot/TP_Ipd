# Restore: Discharge Summary preview and drawers (discharge-preview)

Owned legacy files and what `git diff HEAD` shows after this run. Flag off renders HEAD markup.

## src/pages/ipd/dischargeSummary/DischargeSummaryReadonly.jsx
- Reverted: `presentation/IpdDischargeForm.module.scss` import and `documentShell` class on the
  shell div (restyle).
- Kept: behaviour lines 35-196 moved verbatim into `useDischargeSummaryReadonlyController.js`.
  JSX byte-identical to HEAD; unused HEAD imports (antd Button / Col / Row,
  DischargeSummaryLoading) kept as at HEAD.

## src/pages/ipd/dischargeSummary/PreviewDischargeSummary.jsx
- Reverted: `data-ipd-preview-*` attributes, div -> button swaps for Back and Configure Print
  Setting, em dash -> "(vN)" title change (all restyle).
- Kept: module helpers 41-50 and body 53-526 moved verbatim into
  `usePreviewDischargeSummaryController.js`; JSX byte-identical to HEAD, renamed
  `PreviewDischargeSummaryLegacy`; default export is `React.memo` of an `IpdUiSwitch` (legacy
  page, or lazy `v2/discharge/preview/PreviewDischargeSummaryV2`). App.js untouched.

## src/pages/ipd/dischargeSummary/components/DischargeConfirmationModal.jsx
- Reverted: `ipdPickerAlignment` import + `popupAlign`, added `aria-label` / `aria-required`
  attributes (restyle).
- Kept: constants 16-47 and body 71-390 moved verbatim into
  `useDischargeConfirmationController.js` (takes props + ref; useImperativeHandle clearFormData
  moved with it). JSX byte-identical, renamed `DischargeConfirmationModalLegacy`. Default export
  is a forwardRef switch: v2 drawer only when the flag is on AND the path is
  /ipd/patient-details (PatientsTable on the InPatients list keeps legacy).

## src/pages/ipd/dischargeSummary/components/DischargeConfirmationPopup.jsx
- No presentation hunks at HEAD to revert.
- Kept: copy ternaries 25-56 moved verbatim into `dischargeConfirmationPopupHelpers.js`;
  markup byte-identical (`DischargeConfirmationPopupLegacy`); default export switches like the
  drawer (workspace only).

## src/pages/ipd/dischargeSummary/components/DischargeVersionPdfModal.jsx
- No presentation hunks to revert.
- Kept: worker setup 7-8 and state / effects 20-61 moved verbatim into
  `useDischargeVersionPdfController.js`; markup byte-identical; default export switches on the
  flag (rendered only by the patient workspace).

## src/pages/ipd/dischargeSummary/components/DayWiseDiagnosisComparison.jsx
- Kept: getRows 4-29 moved verbatim into `dayWiseDiagnosisHelpers.js`. Markup unchanged.

## src/pages/ipd/dischargeSummary/components/CollapsibleSummaryTracker/*
- Kept: DischargeSummaryTracker 9-15 and CollapsibleSummaryTracker 29-40 moved verbatim into
  `useSummaryTrackerController.js`. Markup unchanged.

## Unchanged
- ConfigurePrintSettings.jsx, DischargeSummaryLoading/**, PrintPreviewShimmer/** (no diff).

Behaviour hunks kept from the working tree: none (every working-tree hunk in these files was
presentation).
