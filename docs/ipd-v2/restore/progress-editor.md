# Restore notes: progress-editor

Legacy files (owned): `src/pages/ipd/progressNotes/progressNotes.jsx`, `ChiefComplaint.jsx`,
`Findings.jsx`, `Vitals.jsx`, `AdditionalRemarks.jsx`, `utils/**`. Reference: git HEAD 69d3d75dc
and branch `ipd-inplace-restyle-snapshot`.

## Hunks reverted (presentation)

- `progressNotes.jsx`: `data-ipd-editor={isEditable ? "" : undefined}` on the root div (restyle
  hook from the in-place restyle snapshot). Root div is back to the HEAD markup.
- No other presentation hunks were present in the owned files. `utils/dataMapper.js` and
  `utils/helper.js` are identical to HEAD.

## Hunks kept (behaviour)

None. The only difference from HEAD in each owned legacy file is the controller extraction:

| File | Change | Controller |
|---|---|---|
| `progressNotes.jsx` | HEAD lines 63-78 moved to `progressNotesHelpers.js`; lines 81-542, 634-637 and 684-734 moved to the controller; the JSX (renderSections, renderBottomSection, renderFilledBySection, LayoutWithMenu, antd Drawer, BackConfirmationModal) is byte-identical to HEAD | `useProgressNotesController.js` |
| `ChiefComplaint.jsx` | HEAD lines 18-23 and 27-147 moved; inline `onErase` / `onChange` bodies became `handleErase` / `handleChange` with the same statements | `useChiefComplaintController.js` |
| `Findings.jsx` | HEAD lines 14-19 and 22-122 moved; inline `onChange` / `onErase` became `handleChange` / `handleErase` | `useFindingsController.js` |
| `Vitals.jsx` | HEAD lines 10-27 moved | `useVitalsController.js` |
| `AdditionalRemarks.jsx` | HEAD lines 17-22 and 25-127 moved; inline `onChange` / `onErase` became `handleChange` / `handleErase` | `useAdditionalRemarksController.js` |

Statement order, hook order and dependency arrays are unchanged (the moved hooks keep the
same eslint exhaustive-deps warnings HEAD had). The save toasts keep their antd `message` JSX
inside the controller because they are part of the save behaviour.

## Verification

- `git diff HEAD -- src/pages/ipd/progressNotes/{progressNotes,ChiefComplaint,Findings,Vitals,AdditionalRemarks}.jsx`
  shows only the removed hook bodies and the added controller call.
- The payload identity test renders the legacy `ProgressNotes` and the v2 editor with the same
  route state and store and asserts identical `updateProgressNotes` arguments and navigation
  (`src/pages/ipd/v2/progress/editor/__tests__/ProgressNotesEditorV2.test.jsx`).
