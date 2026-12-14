# Parity: progress-editor

Surface: Progress Notes editable form
Legacy files: `src/pages/ipd/progressNotes/progressNotes.jsx`, `ChiefComplaint.jsx`, `Findings.jsx`,
`Vitals.jsx`, `AdditionalRemarks.jsx`, `src/pages/ipd/assessmentForm/PNExaminationSection.jsx` (bridge)
V2 files: `src/pages/ipd/v2/progress/editor/**`

Entry points: route `/ipd/patient-details/progress-notes` (App.js IpdUiSwitch). Router state read:
`progressNotesData` (Edit from the timeline, `.raw` preloads the form), `patient_data`,
`patientDetails`, `isEditable` (default true), `fromTab`.
Data: redux `progressNotes` (progressNotes list, currentProgressNote, isUpdating, chiefComplaint,
findings, vitals, additionalRemarks, physicalExaminationBasicData), `ipd.customization`,
`doctors.profile`. Calls: `getCustomization({doctorId})`, `getProgressNotes({patientId, admissionId})`,
`updateProgressNotes({patientId, admissionId, _id, data})`, `updateCustomization({doctorId, customization})`,
Voice AI `submitVoiceAiRecording` (schema PROGRESS_NOTES and PROGRESS_NOTES.<section>).

## Sections (order from modelData = customization or IPD.DEFAULT_PROGRESS_NOTES_FORM_STRUCTURE)
- [x] Filled By (legacy renderTopSection FilledByCard): Filled By name, role "Doctor", Date, Time, Time Period (Morning / Afternoon / Evening / Night, default Morning). v2: kit DateField / TimeField / SegmentedField through the same controller handlers.
- [x] Chief Complaint (title from config): remote RichTextEditWrapper, placeholder "Enter chief complaint like patient's main symptoms or presenting problem", templates (progressChiefComplaint), autofill + undo, Voice AI, erase, opdDate. Hidden when read-only and empty (kept).
- [x] Findings, card title "Findings (Systemic Examination)": placeholder "Enter findings if any", templates (progressFindings), autofill, Voice AI, erase.
- [x] Vitals: every `enabled` vital in config order, label, unit, placeholder, value from redux, change -> `setVitals({...vitals, [id]: value})`. Read-only branch "Label: value unit" facts, hidden when no value (kept).
- [x] General Examination (`examinations`): PNExaminationSection bridge, unchanged.
- [x] Additional Remarks: placeholder "Enter additional remarks if any", templates (progressAdditionalRemarks), autofill, Voice AI, erase.
- [x] Custom modules: `renderCustomModuleSection(data)` and `renderCustomModulesFooter()` unchanged.
- [x] Disabled sections / disabled vitals from Customise Your Form stay hidden (same filter as LayoutWithMenu).
- [x] Section menu rail -> section Tabs (scroll spy, jump to section).

## Header / page actions
- [x] Back (legacy arrow, onRequestClose) -> "You may lose your data" / "Are you sure you want to leave? You will lose your unsaved data." / "Yes Leave" / "No, Stay" -> handleBackConfirmation (reset + navigate to progress tab).
- [x] Title "Progress Notes".
- [x] Autofill, shown only when a previous TYPED note exists; label "Autofill From Prev. Progress Notes (<formatDateWithTime>)"; handleAutofillAll.
- [x] Customise -> drawer "Customise Your Form": remote Customization body, "Default Settings" (handleDefaultClick), "Save" (handleSaveCustomization), close.
- [x] Save: label "Save" / "Saving..." while isUpdating; disabled when isUpdating, the main CTA lock is held, or no data (isDataPresent). Moved from the header to the sticky Save bar.
- [x] Voice AI launcher (GlobalVoiceAI) -> AgentAlexVoicePanel / AgentAlexSnapRxPanel, scrim while open.
- [x] Narrow header (< 560px): Autofill and Customise fold into "More actions".

## Gates
- [x] `isEditable` from route state goes to custom modules / voice apply exactly as legacy; section components receive only the route props, as legacy did (so they default to editable).
- [x] Voice AI on rich text only when editable and patient id + admission id exist (remote prop kept).
- [x] Autofill on Findings shown regardless of isEditable (legacy quirk kept); Chief Complaint and Additional Remarks need isEditable.

## Toasts (exact text, antd message from the controller)
- [x] "Please fill in at least one field before saving!"
- [x] "Progress Notes Saved Successfully!"
- [x] Legacy copy "No previous profress notes available" (typo) on the Chief Complaint / Additional Remarks remote autofill title kept verbatim.

## Save payload
- [x] `useProgressNotesRequestData` output unchanged; identity test "payload identity: v2 Save sends exactly what the legacy Save sends".

## Empty / loading / error
- [x] Suspense fallback: LoadingSkeleton with the real section titles (legacy FullPageLoader).
- [x] Failed save: console.error, no toast (legacy), still refreshes and navigates (legacy).

Responsive: header wraps title and actions, actions fold under 560px, tabs scroll sideways,
FieldGrid 4/3/2/1, body bottom padding 96px for the Voice AI dock. Not checked in a browser in
this run (no dev server allowed): 1024x768 [ ]  768x1024 [ ]  1366x900 [ ]  1842x1345 [ ]  480 [ ]
Copy: no em dash [x]  12-hour time [x]  "-" empties [x]  Name (F, 18Y) [x]
