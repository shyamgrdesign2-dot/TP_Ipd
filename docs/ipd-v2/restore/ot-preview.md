# Legacy restore: OT Notes preview (ot-preview)

## src/pages/ipd/otNotes/OtNotesTimeline.jsx
Reverted (presentation, from the in-place restyle):
- presentation imports (IpdTimelines.module.scss, IpdOtNotes.module.scss, IpdEmptyState,
  IpdActiveFilterBar, IpdTimelineAction) and their class names on the two containers
- header rewrite: procedureTitle / surgerySchedule join, conditional date and time rows, empty alts
  (back to HEAD markup: procedureName.map with ", ", both rows always rendered)
- IpdTimelineAction swaps of the Download / Print / Edit img icons
- IpdActiveFilterBar chip row under the date filter
- IpdEmptyState in place of the antd Empty
Kept: none (no behaviour hunks).
Extraction: behaviour moved verbatim to useOtNotesTimelineController.js (HEAD lines 61-314 and
490-810) and otNotesTimelineHelpers.js (HEAD lines 317-371). The view keeps the HEAD JSX byte for
byte; `git diff HEAD` shows only the removed hook bodies, the controller call and the helper call.
Kept, needs owner review: the restyle's procedureName guard (string procedureName would crash
HEAD's `.map`) was reverted with the header markup; v2 handles both shapes.

## src/pages/ipd/assessmentForm/PrintPreviewOTNotes.jsx
Reverted (presentation): data-ipd-preview-* attributes, the Back div -> button and the
"Configure Print Setting" div -> button swaps (with their aria-label / title). File equals HEAD.
Kept: none.

## src/pages/ipd/otNotes/components/**
No working-tree changes; equal to HEAD.
