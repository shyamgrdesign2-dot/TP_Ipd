# Restore: Progress Notes preview (progress-preview)

## src/pages/ipd/progressNotes/progressNotesView/progressNotesView.jsx
- Working tree had no presentation hunks against HEAD (no restyle leftovers). Markup, class names, props and copy match HEAD; the only JSX-level differences are inline expressions replaced by calls to the moved code (`getGroupPrintChoices(groupData)`, `tabRxEntryGate(...)` / `typedEntryGate(...)` results, `typedPrintHandler(item)` / `typedDownloadHandler(item)`, `groupBy={progressTimelineGroupKey}`, `sortGroups={sortProgressTimelineGroups}`), each evaluating to the same value as HEAD.
- Only change: controller extraction. Hook state, handlers, row mapping, Tab Rx navigation, card props, group print/download, typed card print/download closures and the event log moved verbatim to `useProgressNotesViewController.js`; inline gate expressions and stepper groupBy / sortGroups moved to `progressNotesViewHelpers.js` (pure, same expressions).
- Kept behaviour hunks: none (nothing beyond the extraction).

## src/pages/ipd/progressNotes/progressNotesView/progressNotesView.scss
- Unchanged from HEAD.

## src/pages/ipd/progressNotes/previewProgressNotes.jsx
- Unchanged from HEAD (print preview route page; not switched by the flag, see open questions in the report).
