# Parity: Discharge Summary editor (discharge-editor)

Surface: Discharge Summary editable form
Legacy files (git HEAD 69d3d75dc): `src/pages/ipd/dischargeSummary/DischargeSummary.jsx`,
`components/{PatientInformation,DiagnosisAndSurgery,FinalDiagnosis,ProvisionalDiagnosis,SurgeriesPerformed,PatientHistory,CourseInHospital,DischargeNotes,DischargeAdvice,FollowUp}.jsx`
V2 files: `src/pages/ipd/v2/discharge/editor/**`
Shared behaviour: `dischargeSummary/useDischargeSummaryController.js`, `components/use*Controller.js`,
`utils/dischargeEditorHelpers.js`
Tests: `src/pages/ipd/v2/discharge/editor/__tests__/DischargeSummaryEditorV2.test.jsx` (30)

Entry points: route `/ipd/patient-details/discharge-summary` (App.js IpdUiSwitch); router state
`patient_data, patientDetails, isEditable (default true), fromTab, isNew`.
Data: redux `ipd.customization.dischargeSummary`, `dischargeSummary`, `assessment`, `prescription`,
`obstetric`, `otNotes`, `inPatients.filters.doctor`; effects: getMrdLegalHold (MAHE + GenX token),
getDischargeSummaryData (+ pickActiveDischargeDocument), getLastPrescriptionDate / lastPrescriptionData,
setDischargeSummaryDataViaPatch (patient info from admission), getOtNotesData, getCustomization,
setSurgeriesPerformed from OT notes, hydrateFromSavedModules. All in the controller, unchanged.

Sections (order = modelData; LayoutWithMenu rule: enabled, at least one enabled child):
- [x] Patient Information (collapsible, open)  - [x] Diagnosis & Surgery  - [x] Patient History
- [x] Physical Examination at the Time of Admission (hidden when the bridged part renders nothing)
- [x] Functional Assessment at the Time of Admission (same)  - [x] Course in Hospital  - [x] OT Notes
  (collapsible only while editable)  - [x] Discharge Notes  - [x] Discharge Advice  - [x] Follow Up
- [x] Custom modules (useIpdCustomModules render) and the custom module footer
- [x] Section menu rail -> section Tabs with scroll spy

Fields:
- [x] Patient Information: every enabled child with a value (label + value, same hiding rule); "patient info" fallback text before data
- [x] Date of Discharge (DateField, placeholder DD/MM/YYYY, clearable) -> setDischargeDate("D MMM YYYY" | null)
- [x] Final Diagnosis, Provisional Diagnosis (remote editor + ICD DiagnosisPickerTable, templates, erase, autofill pill)
- [x] Surgeries Performed "Procedure (date)" list, legacy empty hint
- [x] Presenting Complaints (bridge) + "Add/Edit Presenting Complaints" -> linked drawer; Past Medical / Gynec / Obstetric History (bridges)
- [x] Physical Examination read view + "Add/Edit Physical Examination" -> linked drawer
- [x] Functional Assessment read view + "Add/Edit Functional Assessment" -> linked drawer
- [x] Chronological Summary (remote, templates, Voice AI, erase both stores, "Last Updated on" pill), Treatments Given (picker)
- [x] OT Notes timeline (lite) + "Add New OT Notes" (reset OT form, navigate with fromDischargeSummary)
- [x] Discharge Vitals (bridge), Patient Condition During Discharge (remote, templates, Voice AI, erase), Discharge Medications (bridge)
- [x] Diet, Physical Activities (remote + pickers, templates, erase), Other Advice, Warning Signs, Preventive Measures, Emergency Contact (remote, templates, Voice AI, erase)
- [x] Follow-up rows: interval (numeric, clear), date (long date helper), quick options, doctors (multi, server search), add on row 1, remove from two rows
- [x] Additional Notes (remote, Voice AI, erase)

Header / actions:
- [x] Back -> "You may lose your data" dialog ("Yes Leave" / "No, Stay") -> navigate back with legacy state, resetDischargeSummaryForm
- [x] Customise -> "Customise Your Form" drawer ("Default Settings", "Save"; closing also saves, as legacy)
- [x] FilledByCard -> MetaLine ("Being Filled By:" until createdAt, then "Filled By:")
- [x] Save / "Saving..." (disabled while saving; main CTA lock)
- [x] Voice AI / Snap Rx launcher, voice panel, Snap Rx panel (schemaKey DISCHARGED_SUMMARY, onSuccess digitisation)
- [x] Linked drawers: "Add <title>", Save, disclaimer text verbatim

Gates:
- [x] MRD legal hold / router isEditable false: read-only, no Back / Customise / Save / Voice (legacy rendered the sections without the LayoutWithMenu chrome)
- [x] Loading: skeleton until the summary loads, and while editable until patientDetails exists
- [x] Follow-up actions only while editable; remove only with more than one row

Save payloads (identity tests: "v2 Save sends exactly what the legacy Save sends", "request fixture", "draft revision"):
- [x] updateDischargeSummaryData({ data: reqData, patientId, admissionId, _id })
- [x] MAHE draft revision: updateDraftRevision({ patientId, admissionId, dischargedSummary: reqData })
- [x] GenX medication order sync after save (unchanged, controller)

Toasts (exact): "New version draft saved", "Unable to save the new version draft",
"Please fill all the fields before saving", "Something went wrong, Please try again.", errorMessage(...)

Responsive: container-sized FieldGrid / ValueGrid, header actions fold below 560px, follow-up row
stacks below 480px, tables / pickers scroll inside their frame. Not checked in a browser (no
server per run rules): 1024x768 [ ] 768x1024 [ ] 1366x900 [ ] 1842x1345 [ ] 480 [ ]
Copy: no em dash [x]  12-hour time (MetaLine) [x]  "-" empties [x]  Name (F, 18Y) [x]
