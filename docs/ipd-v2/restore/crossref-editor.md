# Legacy restore: crossref-editor

Legacy files now equal git HEAD (69d3d75dc) in rendered output, plus the controller extraction
and the one kept hunk below. `git diff HEAD` on each file shows only: removed behaviour (moved to
the controller), the controller call, handler names in place of inline closures, and the kept hunk.

## src/pages/ipd/crossReferral/CrossReferral.jsx
Reverted (presentation):
- `data-ipd-editor={isEditable ? "" : undefined}` on the root div (restyle hook).

Moved (no behaviour change): lines 44-156, 178-303, 371-373 to `useCrossReferralController.js`;
BackConfirmationModal onConfirm body -> `handleBackConfirm` (same statements, same order).

## src/pages/ipd/crossReferral/ReferralInformation.jsx
Reverted (presentation):
- `import { ipdPickerAlignment } from "../presentation/ipdPickerAlignment"` and the two
  `popupAlign={ipdPickerAlignment}` props (TimePicker, DatePicker).
- Five `aria-label={...}` props added to the antd Selects / pickers (not at HEAD).

Kept (behaviour, harmless):
- `renderDynamicFields`: the relatives row fragment is `<React.Fragment key={field.id}>` instead of
  `<>` (fixes React's missing-key warning in a mapped list; DOM output identical).

Moved: lines 23-95 and every inline field handler to `useReferralInformationController.js`; the
option lists and date normaliser to `crossReferralFormHelpers.js` (the legacy view wraps the label
text in the same `<div key>` markup).

## src/pages/ipd/crossReferral/CrossReferralConsultantNotes.jsx
Reverted (presentation):
- `import { ipdPickerAlignment } ...`, `popupAlign={ipdPickerAlignment}` and
  `aria-label={grandChildItem?.title || "Follow-up date"}` on the follow-up DatePicker.
- `data-ipd-editor={isEditable ? "" : undefined}` on the root div.

Moved: lines 59-223, 445-557, 634-636 to `useCrossReferralConsultantNotesController.js`; follow-up
onChange -> `handleFollowUpChange(id, date)`; back onConfirm -> `handleBackConfirm`; the follow-up
date normaliser to `crossReferralFormHelpers.js`.

Note: the controller file carries `/* eslint-disable react-hooks/exhaustive-deps */` because the
legacy dependency arrays (moved verbatim) were incomplete at HEAD; nothing about them changed.
