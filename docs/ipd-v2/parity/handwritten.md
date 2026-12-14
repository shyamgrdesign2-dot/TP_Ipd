# Parity: Handwritten / Stylus (owner: handwritten)

Surface: Stylus editor, digitize review, written entry card (all timelines), written discharge
summary, Write Notes empty state and entry-mode button.

Legacy files (HEAD 69d3d75dc): `src/pages/ipd/tabRx/IpdTabRxEditor.jsx`, `IpdTabRxReview.jsx`,
`WriteNotesGate.jsx`, `tabRx/components/{TabRxEntryCard, DigitizedContent, LegacyDigitalPreview,
TabRxAuthorStrip, PeriodTitle, VersionChoiceMenu, TpMenu, EntryModeButton, WriteNotesEmptyState,
DismissOnClickTooltip, DischargeSummaryActions, tabRxToast, useTabRxConfirm}`, `tabRx/review/**`.

V2 files: `src/pages/ipd/v2/handwritten/**` (public API in `index.js`).

Shared behaviour (written once, used by both views):
`tabRx/useIpdTabRxEditorController.js`, `tabRx/useIpdTabRxReviewController.js`,
`tabRx/ipdTabRxReviewHelpers.js`, `tabRx/components/useTabRxEntryCardController.js`,
`useWrittenViewController.js`, `useLegacyDigitalPreviewController.js`,
`useDischargeWrittenController.js`, `digitizedContentHelpers.js`, `periodTitleHelpers.js`,
`entryModeHelpers.js`.

Entry points: routes `/ipd/patient-details/tab-rx` and `/tab-rx/review` (App.js IpdUiSwitch,
WriteNotesGate outside); router state `{patient_data, patientDetails, fromTab, formKey, entryId,
readOnly, editConfirmed, repeatFromId, redigitize, smartIpdFiles, ...}` read by the controllers
unchanged. Entry card / discharge view / empty state / entry button are consumed by other areas
(swap the import to `v2/handwritten`).

## Stylus editor (TabRxEditorV2)
- [x] Back (aria "Back", disabled while saving), leave guard dialog "Leave without saving?" copy
- [x] Title = form title; Letterhead toggle (pressed state, locked tooltip "Letterhead cannot be changed while editing a saved note")
- [x] "Save written" / "Save draft" (Discharge Summary), "Digitize & Save"; loading per action
- [x] OT missing fields: both CTAs disabled with the "<fields> is/are missing" tooltip
- [x] Filled by: author or profile name, "Doctor"
- [x] Date (future disabled), Time (12-hour), OT labels "Surgery date" / "Surgery start"
- [x] OT: Surgery end (required), Surgery/Procedure (server search, custom "Add ..."), Primary surgeon (doctor search or GenX master)
- [x] Time period Morning / Afternoon / Evening / Night (follows the time until picked)
- [x] Read-only notices: discharged / "Only <name> can edit this entry." / view only
- [x] Digitized notice copy
- [x] Loading, load error ("This entry could not be loaded. Go back and try again." + Back), read-only pages, "No handwritten pages to show."
- [x] TabRxCanvas mounted with identical props (bridge, never rebuilt)
- [x] Draft recovery dialog, Save over digitized dialog: same copy (controller)
- [x] Payload identity: `saveTabRxEntry` (test "Save written sends the same saveTabRxEntry payload as legacy")

## Digitize review (TabRxReviewV2)
- [x] Title "Digitize <entry>" while reading, "Review <form>" after; Save with "Wait until digitizing finishes" / "Nothing to save yet" tooltips
- [x] Written pane: page viewer (not expandable), "No handwritten pages", author line
- [x] Resizable split (pointer drag 30-70 percent, arrow keys 5 percent), aria values
- [x] Digitized pane head "Digitized <entry>"; digitizing steps (same 4 texts, same pacing)
- [x] States: load error + Try again; digitize failed + Retry digitize + Open handwriting editor; Nothing was read + Retry + Fill by hand; Template form unavailable + Retry
- [x] FormSheet (schema form) with the legacy FieldControl; Progress fallback form (Date, Time, Chief complaint, Findings, Additional remarks, Blood pressure, Temperature, Heart rate, Respiratory rate)
- [x] Payload identity: `saveReviewedProgressNote` (test "Save sends the same reviewed values as legacy")

## Entry card (TabRxEntryCardV2, same props as TabRxEntryCard)
- [x] Written | Digital switch, remembered per entry; digitized entries open on Digital
- [x] Edit written / Edit digital (author only), locked edit with the reason, Repeat, Print, Download handwritten PDF / Download PDF, Delete (confirm copy, "Entry deleted" toast), Digitize
- [x] outputOnDateRow hides Print / Download; actionsInFooter labels
- [x] Not digitized prompt copy and "Digitize <entry>"
- [x] Period header (Morning ... + 12-hour time), author line (By:, role, date when shown)
- [x] floatingToolbar: ToolbarActions with the legacy props (test compares them), Filled by / Created At
- [x] Print / download arguments identical (tests)

## Written discharge summary (DischargeWrittenViewV2)
- [x] Written | Digitized switch inside ToolbarActions; toolbar props identical (test)
- [x] "No written summary yet" + "Write summary" (hidden read-only); "Not digitized yet" + "Digitize"

## Empty state and entry button
- [x] "Add <title>" + host text + "Write <noun>" split button; menu: Write / Type titles, hints, Default chip, "Choose Write or Type"

Responsive: header actions and detail fields wrap (container query at 640px); review split
stacks under 720px; card actions fold into the kebab under 560px of header (kit).
1024x768 [x] by CSS review, 768x1024 [x], 1366x900 [x], 1842x1345 [x], 480 [x]
(not checked in a browser: the run forbids starting servers).
Copy: no em dash in v2 sources [x] (test); 12-hour time [x]; "-" empties [x] (kit).

## Reviewer pass (07-Dec-2026, SPEC 18 applied)
- Entry card author line: date shown whenever `showAuthorDate` outside footer mode (legacy
  TabRxAuthorStrip rule, also with a period header); footer mode shows the line only with a name.
- Digital tab (DigitizedContentV2, SPEC 18.10): flat facts are a ValueGrid (label above value);
  repeating rows are a ClinicalTableFrame (name column, one column per field, nested values in
  their cell); plain lists stay bulleted. Same values, labels, units and hidden-key rules
  (digitizedContentHelpers), no "Label: value | ..." lines.
- Copy (SPEC 18.7, v2 only, display text): "Write <noun>" reads "Stylus <noun>", "Choose Write or
  Type" reads "Choose Stylus or Type" (stylusCopy.js). Mode keys, flags and routes unchanged;
  legacy keeps HEAD copy.
- Editor / review header (SPEC 18.8): one 52px row, title 16/24; editor filled-by strip under it
  (36px, name 14/20); review pane title one step down (14/20).
- Page viewer: scroll container positioned (page tracking / restore measure from it), pages
  centred by auto margins so a zoomed page scrolls to its left edge (legacy rule), expanded
  viewer z-index 3000 (legacy). Undefined tokens (size-48, size-56, z-popover) replaced.
- Written discharge summary (SPEC 18.3): grows to fill the workspace region (min legacy height),
  no second toolbar clearance (the shell region carries it).
