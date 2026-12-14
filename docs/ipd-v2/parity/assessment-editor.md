# Parity: Admission Assessment editor (assessment-editor)

Surface: Admission Assessment editable form
Legacy files (HEAD 69d3d75dc): `src/pages/ipd/assessmentForm/AssessmentsForm.jsx`, `BasicInfo.jsx`, `PhysicalExamination.jsx`, `ExaminationSection.jsx`, `Vitals.jsx`, `FunctionalAssessment.jsx`, `provisinalDiagnosisWrapper.jsx`, `TreatmentPlan.jsx`, `NoteSection.jsx` (+ bridged children: `ChiefComplaint.jsx`, `HistoryOfPresentIllness.jsx`, `CurrentMedications.jsx`, `LabResults.jsx`, `PastMedicalHistory.jsx`, `GynecHistory.jsx`, `ObstetricHistory.jsx`, discharge `ProvisionalDiagnosis.jsx`)
V2 files: `src/pages/ipd/v2/assessment/editor/**`

Entry points: route `/ipd/patient-details/assessment-form` (App.js IpdUiSwitch); opened by patientDetails `handleAddAssessmentClick` with router state `{ patient_data, patientDetails, fromTab, isEditable: true }`.
Data: redux `assessment`, `prescription`, `obstetric`, `dischargeSummary`, `ipd.customization.assessments`, `doctors.profile`, `inPatients.filters`, `medicalhistory`; thunks getAssessmentsData, getCustomization, getLastPrescriptionDate + lastPrescriptionData, template lists (medication, doses, examination, diagnosis, symptoms, investigation, advice), listSectionwithTag, fetchFilters (doctor), General Examination templates.

Sections (order = customization.assessments filtered like LayoutWithMenu; collapsible while editable, open by default):
  [x] Basic Info  [x] Physical Examination  [x] Functional Assessment  [x] Provisional Diagnosis  [x] Treatment Plan  [x] Additional Notes  [x] custom modules (shared hook renderer)  [x] sections / children hidden in Customise stay hidden
Fields:
  [x] Being Filled By (profile.um_name, "Doctor"), Date, Time, derived Time Period (read-only, FilledByCard rule)
  [x] Informant (free text -> setTopInformant)  [x] Presenting Complaints, HPI, Current Medications, Lab Results, Past Medical History, Gynaec History, Obstetric History (bridged sub-editors, unchanged: templates, OPD autofill, Voice AI, drawers, erase)
  [x] Vitals: every enabled vital, label (config title), unit, placeholder, typed string -> handleVitalsValue
  [x] General Examination: every enabled finding, its options (SegmentedField), per-finding notes editor (Voice AI, erase), outer Clear + templates (list / apply / save / update / delete, same toasts in the controller)
  [x] Physical Examination Others (templates, Voice AI when patient and admission ids exist, erase)
  [x] Functional items (Bed Activity, Sitting, Standing, Ambulation, Stair Climbing, Bed Sore on Admission) stored as option label; Others (templates, Voice AI); Referred To Physiotherapy for Review (free text; hidden when the stored value is an object with a name); Add/Edit Functional Assessment card when showAddEditButton
  [x] Provisional Diagnosis (ICD picker bridge)  [x] Immediate Management, Desired Outcome, Preventive Actions (Monitoring Plan renders nothing, as legacy)  [x] Special Instructions, Discharge Criteria
Header / actions:
  [x] Back -> "You may lose your data" / "Are you sure you want to leave? You will lose your unsaved data." / "Yes Leave" / "No, Stay" -> handleBackConfirmation
  [x] Customise -> "Customise Your Form" drawer: "Default Settings" (handleDefaultClick), "Save" (handleSaveCustomization), close = handleCustomisationDrawerClose (saves, then closes); body = remote Customization (reorder, show / hide, rename / delete custom modules)
  [x] Save / "Saving..." -> handleMainCtaClick (lock ref + isLoading guard), disabled while saving
  [x] Voice AI launcher -> voice panel (handleAIRecordingComplete) / Snap Rx panel (previousOutput = reqData), scrim; custom module footer
Gates:
  [x] isEditable from router state (default true); read-only state renders the legacy AssessmentsForm unchanged
  [x] Voice AI on Others / findings only with patient and admission ids (same props)
Empty / loading / error states:
  [x] Suspense fallback: LoadingSkeleton with the real section titles  [x] missing route state: controller navigates back (-1), as legacy
Save payloads: [x] `useAssessmentRequestData` via the shared controller; identity test "Save sends the same payload, navigation and toast from both views"
Toasts (controller, unchanged): "Admission Assessment Form Saved Successfully", "Please fill the fields before saving", "Something went wrong, Please try again.", errorMessage(...), template toasts ("Template saved successfully." etc.)
Responsive: container-sized FieldGrid (4/3/2/1), header kebab below 560px, nav tabs scroll sideways, findings grid auto-fill 320px min; not checked in a browser (no dev server in this run).
Copy: no em dash [x]  12-hour time (DS DatePicker time mode, use12Hour) [x]  "-" empty author [x]  Name (F, 18Y) [x]
