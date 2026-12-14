# Parity: ot-editor

Surface: OT Notes editable form
Legacy files (git HEAD 69d3d75dc): `src/pages/ipd/otNotes/OtNotes.jsx`, `SurgeryDetails.jsx`,
`SurgeryTeam.jsx`, `OperativeNotes.jsx`, `IntraOperativeNotes.jsx`, `PostOperativeNotes.jsx`
Shared behaviour: `useOtNotesController.js`, `useSurgeryDetailsController.js`,
`useSurgeryTeamController.js`, `useOperativeNotesController.js`,
`useIntraOperativeNotesController.js`, `usePostOperativeNotesController.js`, `otNotesHelpers.js`
(all next to the legacy files)
V2 files: `src/pages/ipd/v2/ot/editor/**`

Entry points: route `/ipd/patient-details/ot-notes` (App.js IpdUiSwitch). Openers (unchanged):
patientDetails "Add OT Notes" (isNew), OT timeline Edit (activeOtNoteId), Discharge Summary add /
edit (fromDischargeSummary). Router state read: `patient_data`, `patientDetails`, `isEditable`
(default true), `isNew`, `fromDischargeSummary`, `activeOtNoteId`, `fromTab`.
Data: redux `otNotes`, `ipd.customization`, `doctors.profile`, `inPatients.filters` (doctor, ward).
Calls: `fetchFilters({field:"ward"})`, `fetchFilters({field:"doctor"})`,
`fetchFilters({field:"doctor", search})`, `getCustomization({doctorId})`,
`getOtNotesData({patientId, admissionId})` then `setCurrentOtNoteId` / `setSingleOtNotesData`,
`searchSurgeryProcedures(q)`, `createSurgery({name})`, GenX `getSurgeryClassificationOptions`,
`getSurgeryGradeOptions`, `getGenxSurgeonOptions`, `updateOtNotesData({data, patientId,
admissionId, _id})`, GenX `ApiIpdService.createGenxOtRequest(...)`, `updateCustomization`,
Voice AI `submitVoiceAiRecording` (OT_NOTES and OT_NOTES.<section>.<field>).

## Sections (order from modelData = customization or IPD.DEFAULT_OT_NOTES_FORM_STRUCTURE)
- [x] Filled By (legacy FilledByCard via renderTopSection): Filled By name, role "Doctor", Date, Time, Time Period (Morning / Afternoon / Evening / Night, default Morning).
- [x] Surgery Details: Surgery/Procedure Name* (multi; GenX hospitals single over the GenX service master, no custom), "Add Custom" entry for an unknown search (non-GenX) creating the surgery master, placeholder "Search and select Surgery/Procedure"; GenX-only Surgery Classification / Surgery Grade right after the procedure (placeholders "Select Surgery Classification" / "Select Surgery Grade", inactive entries hidden, displayOrder sort); Anaesthesia Type (General, Spinal, Epidural, Local, Sedation; "Select Anaesthesia Type"); Surgery Date* (stored "D MMM YYYY"); Surgery Start Time* / Surgery End Time* (stored "h:mm A"); Diagnosis rich text (templates otDiagnosis, Voice AI, erase, placeholder "Enter pre-operative diagnosis (primary condition, comorbidities if relevant)"). Enabled filter and row order as legacy.
- [x] Surgery Team: every enabled role in config order. Primary Surgeon* (GenX hospitals: single over GenX surgeons; others multi), Secondary Surgeon, Assistant, Scrub Nurse and Floor/ Circulating Nurse (multi; nurses list non-doctor staff, doctors list "Doctor"/"Dr." roles, de-duplicated by id), server search, Anaesthesiologist free text ("Select Anaesthesiologist").
- [x] Operative Notes: Operative Findings, Procedures, Additional Notes (rich text, templates operativeFindings / operativeProcedure / operativeAdditionalNotes, Voice AI, erase, config placeholders).
- [x] Intra Operative Notes: Complication & Severity, Specimens Sent, Implants / Prosthetics Used (Please provide Batch No if any) rich text; additionalUnits metrics Estimated Blood Loss (ml), Swab Count (Swabs), Fluid Count, Suture Type/Count with config placeholders.
- [x] Post Operative Notes: Post-op Destination (wards from In-Patients filters, "Select Post-op Destination"), Additional Instructions rich text (templates postOperativeAdditionalInstructions, Voice AI, erase).
- [x] Custom modules: `renderCustomModuleSection(data)` and `renderCustomModulesFooter()` unchanged.
- [x] Sections disabled in Customise Your Form stay hidden (same filter as LayoutWithMenu).
- [x] Section menu rail -> section Tabs (scroll spy, jump to section).
- [x] Read-only rules of the sections (used by the OT timeline) kept in v2 sections and in the legacy views.

## Header / page actions
- [x] Back -> "You may lose your data" / "Are you sure you want to leave? You will lose your unsaved data." / "Yes Leave" / "No, Stay" -> handleBackConfirm (navigate to otNotes tab with the route state, resetOtNotesForm, close).
- [x] Title "OT Notes" (+ patient line, display only).
- [x] Autofill: shown only for a NEW note when a previous typed (non-written) OT note exists; label "Autofill From Prev. OT Notes (<date>, <time>)" (getOtAutoFillTitle, verbatim); loads that note (setSingleOtNotesData) with the 100 ms loading flash.
- [x] Customise -> "Customise Your Form": remote Customization body, "Default Settings" (handleDefaultClick), "Save" (handleSaveCustomization), close.
- [x] Save: label "Save"; disabled while submitting or while a required field is missing (getMissingRequiredFields: Surgery/Procedure Name, Surgery Date, Surgery Start Time, Surgery End Time, Primary Surgeon). v2 names the missing fields beside Save ("Required to save: ...").
- [x] Voice AI launcher (GlobalVoiceAI) -> AgentAlexVoicePanel / AgentAlexSnapRxPanel (schemaKey OT_NOTES), scrim while open.
- [x] Narrow header (< 560px): Autofill and Customise fold into "More actions".

## Gates
- [x] Route `isEditable` false -> sections only from the saved customisation (legacy renderAllSections), no header / Save.
- [x] `hideLayoutWithMenu` -> sections only (legacy branch; not used by any caller today).
- [x] GenX hospitals (isGenxIntegratedIpdHospital): single procedure, Classification / Grade, GenX Primary Surgeon, OT request after save.
- [x] Voice AI on rich text only when editable and patient id + admission id exist (remote prop kept).
- [x] Section components receive only the route props, as legacy (so they default to editable).

## Toasts (exact text, antd message from the controller)
- [x] "Please fill the required fields: <labels>"
- [x] "Please fill all the fields before saving" / "Something went wrong, Please try again."
- [x] "OT Notes saved, but the OT request could not be raised. Please try again."
- [x] Failed save: errorMessage(response.error).

## Save payload
- [x] `useOtNotesRequestData` output unchanged; identity test "payload identity: v2 Save sends exactly what the legacy Save sends" (date / time compared apart: both are `new Date()` at mount).
- [x] After save: getOtNotesData refresh; navigate back (fromDischargeSummary) or to the otNotes tab, same state.

## Empty / loading / error
- [x] isLoading (autofill) -> LoadingSkeleton with the real section titles (legacy FullPageLoader).
- [x] Legacy "Loading patient details..." early return kept (unreachable: patientDetails defaults to {}).

Responsive: header wraps title and actions, actions fold under 560px, tabs scroll sideways,
FieldGrid 4/3/2/1 (container sized), body bottom padding >= 96px for the Voice AI dock.
Not checked in a browser in this run (no dev server allowed): 1024x768 [ ]  768x1024 [ ]
1366x900 [ ]  1842x1345 [ ]  480 [ ]
Copy: no em dash [x]  12-hour time [x] (TimeField 12-hour; legacy storage "h:mm A")  "-" empties [x]  Name (F, 18Y) [x]

## Reviewer fix (picker option objects)

The legacy antd Selects (rc-select 14) handed `onChange` the option from their option cache:
for a value that stays selected after a server search replaces the list (Surgery Team
`fetchFilters({ field: "doctor", search })`, procedure `searchSurgeryProcedures(q)`), the option
it had when last listed; for duplicate values, the last option. v2 first looked options up only in
the current list (first match), so a doctor picked from an earlier search was saved as `{ name }`
instead of the full doctor object. `SearchPickers.createLegacyOptionCache` now emulates
rc-select's `useOptions` + `useCache`, used by SurgeryTeamSectionV2 (per role) and
SurgeryDetailsSectionV2 (procedure). Covered by the "legacy option cache" tests.
