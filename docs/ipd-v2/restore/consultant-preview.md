# Legacy restore: Consultant Notes preview (consultant-preview)

Base: git HEAD 69d3d75dc. Pre-run restyle reference: branch ipd-inplace-restyle-snapshot.

## ConsultantNotesTimeline.jsx
Reverted (presentation): IpdTimelines.module.scss class on the root, IpdActiveFilterBar under the
filter, EmptyState icon="health-care".
Kept: controller extraction only. Lines 66-488 (state, effects, handlers, mappedData, stepper
scroll fix) moved verbatim into useConsultantNotesTimelineController.js; formatNoteTime + dayjs
plugin into consultantNotesTimelineHelpers.js. JSX byte-identical to HEAD.

## components/ConsultantNotesPreviewHeader.jsx
Reverted: IpdTimelineAction swaps (Tesseract icon buttons) back to the HEAD <img> actions. File
equals HEAD.

## ConsultantNotesPreview.jsx
Reverted: restyle presentation. Kept: vitals emptiness, vitals formatter (label / unit maps),
hasAnyContent and camelToTitle moved verbatim into consultantNotesPreviewHelpers.js (closures
became functions of their inputs). JSX identical to HEAD.

## components/LabInvestigationTable.jsx
Kept: getRecurringDetails and the row mapping moved into labInvestigationHelpers.js; the
RecurringSummary JSX stays in the view. Rendered output identical (row object key order differs,
CustomTable reads by column dataIndex).

## PrintPreview.jsx, PrintSettings.jsx, components/CustomTable.jsx, FilledByCard.jsx, MedicationTable.jsx
Reverted to HEAD (PrintPreview had data-ipd-preview-* attributes and div -> button swaps). No
diff against HEAD.

## Behaviour hunks kept
None beyond the extractions above. Not owned and untouched: ConsultantNotes.jsx
(`data-ipd-editor` hunk, consultant-editor), ProgressSummary.jsx (consultant-editor).
