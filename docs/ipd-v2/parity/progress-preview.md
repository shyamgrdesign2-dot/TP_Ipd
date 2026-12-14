# Parity: Progress Notes preview (progress-preview)

Surface: Progress Notes workspace tab
Legacy files (HEAD 69d3d75dc): `src/pages/ipd/progressNotes/progressNotesView/progressNotesView.jsx`
Shared behaviour: `progressNotesView/useProgressNotesViewController.js`, `progressNotesView/progressNotesViewHelpers.js`
V2 files: `src/pages/ipd/v2/progress/preview/{ProgressNotesPreviewV2.jsx, TypedProgressCard.jsx, ChoiceMenuAction.jsx, progressDisplay.js, *.module.css}`
Tests: `src/pages/ipd/v2/progress/preview/__tests__/ProgressNotesPreviewV2.test.jsx` (27 tests)

Entry points: patientDetails.jsx `renderContentV2` case "progress" (flag on); legacy `renderContent` case "progress" (flag off).
Data: props progressNotes / filteredProgressNotes (redux progressNotes slice), printSettings (redux), location.state.patientDetails (useOnlyViewMode), GrowthBook `ipd-enable-presco` (useWriteNotesEnabled), token (currentUserId).

## Timeline
- [x] Rows: typed rows (no smartIpdFiles) mapped exactly as legacy (controller `mappedData`).
- [x] Written rows only when Write Notes is on; never on the summary embed (v2 is never the embed).
- [x] Group key = calendar day (`progressTimelineGroupKey`), groups newest first (`sortProgressTimelineGroups`), items keep controller order (`sortTimelineItemsDesc`).
- [x] Day header date. Legacy "4 Dec, 2026" -> v2 "04 Dec'26" (SPEC formatDateShort). "Unknown" group kept.
- [~] Day header count ("2 notes"): display only, from the kit DayGroup (SPEC 3.6).

## Day actions (legacy order Download, Print; v2 order Print, Download per SPEC 5)
- [x] Print this date's progress notes / Download this date's progress notes (same tooltip text, now aria-label + Tooltip).
- [x] Written | Digital chooser when Write Notes is on (`getGroupPrintChoices` = versionChoicesFor(items, "progress")): heading "Print" / "Download PDF", rows Written / Digital with the legacy hints, Digital disabled with "No digitized or typed notes to print"; select runs on the next tick (setTimeout 0).
- [x] No chooser: acts immediately with `choice` undefined (mode auto, options `{}`).
- [x] `handleGroupHeaderAction(action, groupKey, items, choice)` unchanged: printModule / downloadModule("progressNotes", printSettings, patientDetails, entries, [], [], options).
- [x] Then emits "groupHeaderAction" to handleReusableItemEvent (event log only), as the stepper emit did.
- [x] Toasts: "No progress notes found for the selected date." (info), error message or "Could not print these notes." / "Could not download these notes." (controller).

## Typed card (legacy TypedEntryCard + ReusableProgressCard)
- [x] Header period from the timestamp (Morning / Afternoon / Evening / Night, PeriodTitle boundaries).
- [x] "Typed" tag (TypedTag, type-text-square icon) -> Badge.
- [x] Author name, role (footer strip) and time -> MetaLine under the title, 12-hour time.
- [x] Sections in legacy order: Chief Complaint, Findings, Vitals, General Examination (hidden when nothing recorded, as PNExaminationSection), Additional Remarks, custom modules with content (groupIpdCustomModulesById, empty rich text skipped).
- [x] Empty section shows "-" (legacy "--").
- [x] Vitals labels / units exactly as legacy (BP mmHg, HR bpm, Pulse bpm, Temp °F, SpO2 %, RR /min, Weight kg, Height cm, RBS mg/dL), "" and "--" skipped; now "BP: 120/80 mmHg" inline facts.
- [x] Edit "Edit progress note": shown when !isOnlyViewMode and within 24 hours (`typedEntryGate`), navigates to /ipd/patient-details/progress-notes with { progressNotesData, patientDetails, isEditable: true, fromTab }.
- [x] Outside 24 hours (not view-only): disabled Edit with "Progress notes can be edited within 24 hours".
- [x] View-only: no Edit.
- [x] Print (printModule with [item.raw]) and Download PDF (downloadModule with [item.raw]); legacy had Download under a More menu, v2 shows it as an icon (folds into the kebab on narrow headers). Busy guard and fallback toasts "Could not open the print view. Try again." / "Could not create the PDF. Try again." kept.

## Written / Digital entries
- [x] Legacy TabRxEntryCard (bridge) with the exact gate props (`tabRxEntryGate`): canEdit, canDelete, onEditDigital, onDigitize, lockReason, showTitle false, periodHeader, actionsInFooter, fillViewport; Edit / Edit digital / Digitize / Repeat navigation in the controller unchanged ("No written pages to digitize" toast).

## Filter
- [x] One date range control, placeholder "Filter by date", presets Today / Yesterday / Last 7 Days / Last Month / Custom range (same ranges), future days disabled (`disabledDate`), "Clear Filter" clears (handleDateCancel -> clearDateFilter), "Apply Filter" commits.
- [x] Request identical: filterProgressNotesByDateRange({ patientId, admissionId, filterStartDate, filterEndDate }) via handleDateRangeChange(dates, ["DD-MM-YYYY", "DD-MM-YYYY"]).
- [~] Legacy "Custom range" click immediately cleared the filter; in the DS picker it only resets the draft until Apply / Clear.

## Gates
- [x] View-only (discharged or GenX billing cleared): notice via lockState (V2Alert, re-punctuated "Patient discharged: progress notes is view & print only" / "Hospital billing is cleared: progress notes is locked (print only)"), no Edit, written card canEdit false.
- [x] Write Notes flag: written rows and chooser only when on.

## States
- [x] Empty: "No progress notes found for the selected date range".
- [+] Loading (slice `loading` with no rows): skeleton with the real section titles.
- [+] Failed read (slice `error` with no rows): "Could not load progress notes." above the empty state.

## Toolbar
- [x] `toolbar` node (ToolbarActions block) rendered once, after the content, unchanged.

Responsive (CSS reasoning, not browser-verified): 1024x768 [x] 768x1024 [x] 1366x900 [x] 1842x1345 [x] 480 [x]
Copy: no em dash [x]  12-hour time [x]  "-" empties [x]  Name (F, 18Y) n/a
