# Restore: Admission Assessment preview (assessment-preview)

Owned legacy files and what `git diff HEAD` shows after this run. No presentation hunks were
present in these files (the in-place restyle never touched them), so nothing was reverted; every
hunk is a controller / helper extraction or a flag switch point. Flag off renders HEAD markup.

## src/pages/ipd/assessmentForm/AssessmentWriteView.jsx
- Kept: behaviour lines 52-249 and the edit-window gate 269-274 moved verbatim into
  `useAssessmentWriteViewController.js` (same statement order, hook order, dependency arrays).
  The JSX is byte-identical to HEAD.

## src/pages/ipd/tabRx/components/AssessmentDigitalPreview.jsx
- Kept: data step (lines 46-48) moved verbatim into `AssessmentDigitalPreviewHelpers.js`
  (`buildAssessmentDigitalModel`). Legacy markup unchanged, renamed to
  `AssessmentDigitalPreviewLegacy`.
- Kept: default export is now `IpdUiSwitch` (legacy element when the flag is off, lazy
  `v2/assessment/preview/AssessmentDigitalPreviewV2` when on). Needed because the consumer
  (LegacyDigitalPreview, owner handwritten) is shared by both UIs.

## src/pages/ipd/assessmentForm/PreviewAdmissionAssessment.jsx
- Kept: behaviour lines 32-223 moved verbatim into `usePreviewAdmissionAssessmentController.js`.
  Unused imports of the old file dropped (getDischargeSummaryData, addDischargeDataToStore,
  getPrintSettings were imported but never used). The JSX is byte-identical to HEAD, renamed
  `PreviewAdmissionAssessmentLegacy`.
- Kept: default export is `React.memo` of an `IpdUiSwitch` (legacy page when off, lazy
  `v2/assessment/preview/print/PreviewAdmissionAssessmentV2` when on). App.js is not touched.

## src/pages/ipd/assessmentForm/assessmentFormViewDetails/**
- Unchanged (both files are empty at HEAD).
