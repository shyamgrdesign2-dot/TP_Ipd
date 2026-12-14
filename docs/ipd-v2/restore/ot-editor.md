# Restore: ot-editor

Each owned legacy file was rebuilt from git HEAD (69d3d75dc), then the behaviour was moved into
shared controllers. `git diff HEAD` on these files now shows only the controller extraction.

## Hunks reverted (presentation, from the earlier in-place restyle)
- `OtNotes.jsx`: `data-ipd-editor` attribute on the root container.
- `SurgeryDetails.jsx`: `ipdPickerAlignment` import from `../presentation/` and `popupAlign` on the
  date / time pickers; required asterisks wrapped in `<span className="ipdff-required">`;
  `aria-label` / `aria-required` on the Selects and pickers.
- `SurgeryTeam.jsx`: required asterisk spans; `aria-label` / `aria-required` on the Selects.
- `PostOperativeNotes.jsx`: `aria-label` on the destination Select.
- `OperativeNotes.jsx`, `IntraOperativeNotes.jsx`: no working-tree changes.

## Hunks kept (behaviour)
- None. No behaviour hunk existed in the working tree for these files.

## Controller extraction (no behaviour change)
- `useOtNotesController.js` <- OtNotes.jsx 79-632 (minus the renderSections JSX), plus the inline
  onAutoFill (763-771) as handleAutoFill, BackConfirmationModal onConfirm (841-854) as
  handleBackConfirm, onMenuItemClick (704-706).
- `otNotesHelpers.js` <- otNoteHasTypedData (63-76), the autoFillTitle expression, and the option
  builders of SurgeryDetails / SurgeryTeam / PostOperativeNotes (labels rendered by the caller).
- `useSurgeryDetailsController.js` <- SurgeryDetails.jsx 37-77 and 384-433 plus the inline
  onSearch / onChange / onErase bodies as named handlers.
- `useSurgeryTeamController.js` <- SurgeryTeam.jsx 18-35 plus the inline onChange / onSearch bodies.
- `useOperativeNotesController.js` <- OperativeNotes.jsx 21-337.
- `useIntraOperativeNotesController.js` <- IntraOperativeNotes.jsx 49-359.
- `usePostOperativeNotesController.js` <- PostOperativeNotes.jsx 23-48, 87-195 plus the destination
  onChange.
Hook order, dependency arrays and statement order are unchanged. Legacy smoke tests:
`src/pages/ipd/v2/ot/editor/__tests__/LegacyOtSections.test.jsx` (editable and timeline read-only
modes) and the legacy half of the payload identity test.

## To fully revert to HEAD
Restore the six files above from HEAD and delete the seven new files next to them; nothing else
imports the controllers except `src/pages/ipd/v2/ot/editor/**`.
