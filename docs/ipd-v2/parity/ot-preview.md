# Parity checklist: OT Notes preview (ot-preview)

```
Surface: OT Notes workspace tab (timeline preview)
Legacy files (git HEAD 69d3d75dc): src/pages/ipd/otNotes/OtNotesTimeline.jsx,
  otNotes/components/SurgeryDetails.jsx, components/SurgeryTeam.jsx, components/FilledByCards.jsx,
  read-only branches of otNotes/OperativeNotes.jsx, IntraOperativeNotes.jsx, PostOperativeNotes.jsx,
  components/IpdCustomModule.jsx (read-only), tabRx/components/VersionChoiceMenu.jsx
Shared behaviour: src/pages/ipd/otNotes/useOtNotesTimelineController.js (verbatim lines 61-314, 490-810)
                  src/pages/ipd/otNotes/otNotesTimelineHelpers.js (verbatim lines 317-371)
V2 files: src/pages/ipd/v2/ot/preview/OtNotesPreviewV2.jsx, OtNoteBodyV2.jsx, otNoteModel.js,
  RecordActions.jsx, ChoiceMenu.jsx, DateRangeFilterV2.jsx (+ .module.css), __tests__/
Entry points: patientDetails renderContentV2 case "otNotes" (workspace tab). Router state read:
  patient_data, patientDetails, fromTab (location.state), same as legacy.
Data: state.otNotes (otNotesData, currentFilterRange, loading), state.ipd.customization.otNotes,
  state.printSettings.printSettings, GrowthBook ipd-enable-presco (useWriteNotesEnabled).
  Effects (controller, unchanged): getCustomization({doctorId}) on mount; filter range sync
  (setOtNotesFilterRange + setFilteredOtNotesData / clearOtNotesFilter).
```

Sections (order = Object.keys(entry.otNotes), known keys only; hidden exactly when legacy hid them)
- [x] Surgery Details (hidden when the object is missing; shows "-" when every row is empty)
- [x] Surgery Team (hidden when no key holds data)
- [x] Operative Notes (title from customization; hidden without customization or with no data)
- [x] Intra-operative Notes (same rule; enabled children only)
- [x] Post-operative Notes (same rule; enabled children only)
- [x] Custom modules (grouped by moduleId, empty ones hidden, title fallback "Custom Module")
- [x] Created By / Last Filled By (moved from the bottom of the body to the card footer; one set per typed note when a stepper group holds several, like legacy)

Fields per section
- [x] Surgery Details: "Surgery/Procedure Name", "Anaesthesia Type", "Diagnosis"; empty string,
      null / undefined and empty rich text skipped; lists joined ", "; rich text via RichTextView
- [x] Surgery Team chips: "Primary Surgeon", "Secondary Surgeon", "Assistant", "Anaesthesiologist",
      "Scrub Nurse", "Floor/ Circulating Nurse"; names joined ", "; object `.name`; empty roles hidden
- [x] Operative: every customization child (legacy does not filter `enabled`); key map
      procedures -> operativeProcedure, additionalNotes -> operativeAdditionalNotes; empty hidden
- [x] Intra-operative: enabled children; a child group with any truthy value renders "Metrics"
      (Title: value for truthy children); otherwise rich text (array or `.value`), empty hidden
- [x] Post-operative: "postOpDestination" always shown (Title: value, "-" when empty);
      "additionalInstructions" rich text, hidden when empty; other ids ignored
- [x] Record heading: procedureName list joined ", " (legacy header title); fallback "OT Note"
- [x] Surgery date (calendar icon) and "start - end (duration)" (clock icon), typed first then the
      reviewed handwritten data, overnight duration, "1hr 30min" text (shared helper)

Record actions (per stepper group; order now Edit > Print > Download)
- [x] Edit: visible when !isOnlyViewMode && !isWrittenOtNote(groupData[0].originalEntry);
      handleEditOtNotes(id): setCurrentOtNoteId, setSingleOtNotesData, navigate
      /ipd/patient-details/ot-notes with { patient_data, patientDetails, isEditable, activeOtNoteId, fromTab }
- [x] Print: Written | Digital menu (heading "Print") when Write Notes is on, else immediate;
      handleGroupHeaderAction("Print", groupKey, groupData, choice)
- [x] Download: same, heading "Download PDF"
- [x] Tooltips / aria-labels: "Edit this date's OT notes", "Print this date's OT notes",
      "Download this date's OT notes" (legacy titles)
- [x] Narrow header (< 560px): primary inline, rest in "More actions" kebab with the choices headed

Header / toolbar
- [x] `toolbar` node (ToolbarActions) rendered once, unchanged, after the ScopeRoot

Filters
- [x] "Filter by date" range (Today, Yesterday, Last 7 Days, Last Month, Custom range; future
      days disabled; Apply Filter / Clear Filter) feeding the controller's onRangeChange /
      handleDateCancel with the legacy ("DD-MM-YYYY") strings
- [x] Summary "All dates" / "Filtered: DD-MM-YYYY - DD-MM-YYYY" (legacy stepper toolbar label),
      shown only when there are rows

Gates
- [x] View-only (discharged / GenX billing cleared): Edit hidden (useOnlyViewMode)
- [x] Write Notes flag: written rows mapped only when on; choices only when on
- [x] Written entry card gates (24h window, lock reason, digitize) unchanged inside TabRxEntryCard
- [x] Record locked notice: the host's lockedBanner node

States
- [x] Empty: "No OT notes found for the selected date range"
- [x] Loading with no rows: skeleton (Surgery Details, Surgery Team, Operative Notes)
- [x] Failed read (slice sets otNotesData = {}): empty state
- [x] Collapsed body + "View more" / "View less" (legacy default collapsed; the toggle hides only while the measured content fits and comes back when late remote rich text grows past the clamp)

Print / download
- [x] printModule / downloadModule("otNotes", printSettings, patientDetails, entries, [], [], options)
      identical (test: "Print and Download call the legacy print / download modules ...")
- [x] Toasts unchanged: "No OT notes found for the selected group.", "Could not <action> OT notes.",
      "No written pages to digitize" (controller)

Save payloads: none on this surface.

Responsive: 1024x768 [ ]  768x1024 [ ]  1366x900 [ ]  1842x1345 [ ]  480 [ ]  (not checked in a
browser: no dev server per run rules; container queries per SPEC 7)
Copy: no em dash [x]  12-hour time [x]  "-" empties [x]  Name (F, 18Y) [n/a]
