# Legacy restore: crossref-preview

All files rebuilt from git HEAD 69d3d75dc. The pre-run restyle is kept on branch
`ipd-inplace-restyle-snapshot`; a copy of the working-tree versions taken before the restore was
kept in the session scratchpad only.

## src/pages/ipd/crossReferral/CrossReferralTimeline.jsx
Reverted (presentation):
- presentation imports IpdTimelines / IpdCrossReferral modules, IpdActiveFilterBar, IpdTimelineAction.
- root className with presentation module classes.
- IpdActiveFilterBar (date chip + clear all) under the date filter.
- download / print / edit / cancel `<img>` icons swapped to IpdTimelineAction (and the extra Cancel label).
- consultant notes `<ul>` swapped to a presentation `<div>`.
Kept: none (no behaviour hunks in the working tree).
Added (controller extraction, no behaviour change): lines 60-950 moved verbatim to
useCrossReferralTimelineController.js; the inline ReusableStepper groupBy / sortGroups moved
verbatim to crossReferralTimelineHelpers.js and referenced by name; imports that moved with the
code removed from the view.

## src/pages/ipd/crossReferral/ReferralInformationView.jsx
Reverted (presentation): IpdTimelineAction swap of the Edit / Cancel icons, removal of the inline
flex style and of the legacy icons import.
Kept: none.
Added (controller extraction): lines 18-52 moved verbatim to useReferralInformationViewController.js.

## src/pages/ipd/assessmentForm/PrintPreviewCrossReferral.jsx
Reverted (presentation): data-ipd-preview-* attributes, back div and settings div turned into
buttons with aria-label / title, "Configure Print Setting" markup changes, Preview label attribute.
Kept: none.

## src/pages/ipd/crossReferral/CancelCrossReferralConfirmationPopup.jsx
Already identical to HEAD; untouched.
