# Parity checklist: Consultant Notes preview (consultant-preview)

```
Surface: Consultant Notes workspace tab
Legacy files (git HEAD 69d3d75dc): src/pages/ipd/consultantNotes/ConsultantNotesTimeline.jsx,
  ConsultantNotesPreview.jsx, components/ConsultantNotesPreviewHeader.jsx,
  components/LabInvestigationTable.jsx (+ CustomTable), ../components/MedicationReadonlyTable.jsx
  (variant consultant), ../assessmentForm/CNExaminationSection.jsx (read only),
  ../otNotes/components/FilledByCards.jsx, ../tabRx/components/TabRxEntryCard.jsx (written rows)
Shared behaviour: consultantNotes/useConsultantNotesTimelineController.js,
  consultantNotesTimelineHelpers.js, consultantNotesPreviewHelpers.js,
  components/labInvestigationHelpers.js
V2 files: src/pages/ipd/v2/consultant/preview/** (ConsultantNotesPreviewV2, ConsultantNoteBodyV2,
  RecordActions, ChoiceMenu, DateRangeFilterV2, medicationRows, noteDisplayRules)
Entry points: patientDetails renderContentV2 case "consultantNotes"; router state
  { patient_data, patientDetails, fromTab } read by the controller (useLocation)
Data: redux consultantNotes.consultantNotes / filteredConsultantNotes (+ loading / error for v2
  states), printSettings.printSettings, doctors.frequencyList / timingList,
  dischargeSummary.workflow (useOnlyViewMode); getConsultantNotes({ patientId, admissionId,
  filterStartDate, filterEndDate }) when a date range is set
```

Record order (reviewer note): records keep the controller's mappedData order inside a day; the
DayGroup buckets are ordered newest day first ("Unknown" last), because the controller's
sortTime is 0 for typed "HH:mm:ss" times and would otherwise put an older day above a newer one.

Sections of a typed note (order, visibility rule unchanged):
- [x] Clinical Assessment & Plan: shown when !isEmptyRichText; read-only rich text (RichTextView bridge)
- [x] Vitals: shown when any vital non-empty; "Label:" + value + unit, empty vitals skipped, legacy label/unit maps (InlineFacts, thin separators as legacy " | ")
- [x] Meds (Rx): shown when medication array non-empty; columns S.No, Medicine (+ generic), Dose, Frequency (+ timing line), Duration, Notes; same-medicine rows grouped with rowSpan (rules ported verbatim, parity test against the legacy table)
- [x] Fluid Balance: shown when any value truthy; camelToTitle(key) + ":" + value
- [x] General Examination: shown when useCheckExaminationData; enabled + answered items only, "Label:" value, "Notes:" + rich text when notes exist (structure IPD.DEFAULT_CONSULTANT_NOTES_FORM_STRUCTURE[3])
- [x] Lab Investigation: shown when array non-empty; Name (name / investigation / testName), Recurring ("Recurring" badge, "Every n unit", "Till duration"), Notes (notes / instructions / remarks)
- [x] Additional Remarks: shown when !isEmptyRichText
- [x] Custom modules: grouped by moduleId, empty content skipped, title = moduleName
- [x] Whole note hidden content rule (hasAnyContent) unchanged; v2 shows "-" in the card body instead of an empty body
- [x] Filled by: "Last Filled By:" (last update only) then "Created By:", role, Zydus "Nurse" rule; moved from the card footer into the record header meta (relocated)

Record / row actions (per stepper group, legacy header):
- [x] Download (VersionChoiceMenu heading "Download PDF", Written | Digital when Write Notes on, Digital disabled with the legacy hint) -> downloadModule("consultationNotes", printSettings, patientDetails, originalEntry, frequencyList, timingList, modeOptions(choice))
- [x] Print (heading "Print", same choices) -> printModule(same arguments)
- [x] Edit: hidden in view-only mode, for isGeneratedConsultantNoteId and for written notes; fills the editor slices then navigates to /ipd/patient-details/consultant-notes with { patient_data, patientDetails, isEditable: true, fromTab }
- [x] Order changed to Edit > Print > Download (SPEC 5); narrow header (< 560px): primary inline, rest in the kebab with the choice headings
- [x] Toasts: "Could not print consultant notes." / "Could not download consultant notes." / "No written pages to digitize" (controller, unchanged)

Written (Write Notes) entries:
- [x] Only when GrowthBook ipd-enable-presco is on; rendered by the controller's TabRxEntryCard element unchanged (canEdit / canDelete=false / onEditDigital / onDigitize / lockReason "Consultant notes can be edited within 24 hours" / periodHeader / actionsInFooter / fillViewport)

Header / toolbar:
- [x] `toolbar` node (ToolbarActions: preview, print, settings, download, printChoices) rendered once, unchanged, after the content

Filters:
- [x] "Filter by Date" range; presets Today, Yesterday, Last 7 Days, Last Month, Custom range; future days disabled; "Clear Filter" -> onDateCancel (clears filtered notes); "Apply Filter"; same (dates, ["DD-MM-YYYY","DD-MM-YYYY"]) pair into onDateRangeChange
- [x] Summary "All dates" / "Filtered: DD-MM-YYYY - DD-MM-YYYY" shown only when there are notes (legacy stepper toolbar label)

Gates:
- [x] view-only (discharged / GenX billing cleared): Edit hidden, written canEdit false (controller)
- [x] record locked notice: lockState -> "Patient discharged: consultant notes is view & print only" / "Hospital billing is cleared: consultant notes is locked (print only)"
- [x] Write Notes flag: written rows and Written | Digital choices only when on

Empty / loading / error:
- [x] Empty: "No Consultant Notes available for the selected date range"
- [x] Loading (v2 only, no rows yet): skeleton with the real section titles
- [x] Error (v2 only, no rows): "Could not load consultant notes." above the empty state

Responsive: 1024x768 [~] 768x1024 [~] 1366x900 [~] 1842x1345 [~] 480 [~]
  (container queries and wrapping verified in code; no browser run in this task, integrator to check)
Copy: no em dash [x]  12-hour time [x] (record time "2:05 PM", meta "04-Dec-2026, 2:05 PM")  "-" empties [x]
