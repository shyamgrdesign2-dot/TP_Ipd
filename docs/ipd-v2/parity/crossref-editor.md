# Parity: crossref-editor

Surface: Cross Referral request form + consultant response form
Legacy files (HEAD 69d3d75dc): src/pages/ipd/crossReferral/CrossReferral.jsx, ReferralInformation.jsx, CrossReferralConsultantNotes.jsx
Shared behaviour: useCrossReferralController.js, useReferralInformationController.js, useCrossReferralConsultantNotesController.js, crossReferralFormHelpers.js (next to the legacy files)
V2 files: src/pages/ipd/v2/crossref/editor/** (CrossReferralEditorV2, CrossReferralResponseEditorV2, CrossrefEditorPage, sections)
Entry points: routes /ipd/patient-details/cross-referral and /ipd/patient-details/cross-referral/consultant-notes (App.js IpdUiSwitch). Router state read: patient_data, patientDetails, isEditable (default true), fromTab; response also fullData { referralInformationData, id }.
Data: redux crossReferral (crossReferralFormDetails, currentCrossReferralId, currentCrossReferralFilledByDetails, selectedConsultantNoteId), ipd (customization.crossReferral, doctorDepartmentRoles), inPatients.filters.doctor, doctors.profile. Calls: getCustomization, getCrossReferralData (+ setSingleCrossReferralData), updateCrossReferralData, updateCustomization, fetchFilters({field:"doctor"[, search]}), doctorDepartmentRoles(), setCurrentCrossReferralId (response), Voice AI submit.

Sections (order = modelData, visible rule = LayoutWithMenu: enabled and at least one enabled child):
  [x] Referral Information (request: form; response: read-only summary)
  [x] Referral Information collapse toggle (legacy CollapsibleWrapper collapsible={isEditable} defaultOpen): FormSection collapsible under the same condition, open by default (added by the crossref-editor review)
  [x] Clinical Assessment (response: rich text; request: empty block, as legacy)
  [x] Impression & Advise (response: rich text; request: empty block)
  [x] Additional Remarks & Follow Up (response: remarks rich text + Follow up date; request: empty block)
  [x] custom modules (response: renderCustomModuleSection; request: nothing, as legacy)
  [x] section rail -> section tabs, same titles and order; onMenuItemClick called on tab change

Fields, request form (label from config; control; placeholder; source):
  [x] Referring Department: searchable select, clearable; data.placeholder; doctorDepartmentRoles; clear -> department "" and referringTo ""
  [x] Referring To: searchable select, clearable, disabled until a department is picked this session; placeholder role.placeholder or "Select Department"; department doctors minus the admitting doctor
  [x] Referral Date: date picker, clearable; stored "D MMM YYYY"; value normalised from 5 legacy formats
  [x] Reason for Referral: remote RichTextEditWrapper (Voice AI with patient + admission, erase, placeholder); hidden when !isEditable && !diagnosis (legacy rule)
  [x] Relatives Informed Regarding Cross Reference (group title)
  [x] Informed By (Doctor Name): searchable select, clearable, server search (fetchFilters with search); placeholder or "Select Doctor"; prefilled with the admitting doctor when empty
  [x] Informed To (Parents/Relatives): Father, Mother, Son, Daughter, Husband, Wife, Relative; placeholder or "Select Informed to"
  [x] Informed On Date: date picker, stored "D MMM YYYY"
  [x] Informed On Time: time picker, 12-hour, stored "h:mm A"
  [x] Filled By (new): profile name, role Doctor, Date, Time, Time Period (Morning, Afternoon, Evening, Night)
  [x] Filled By (saved): createdByName, createdByRole, createdAt

Fields, response form:
  [x] Referral summary: Referred By (name, speciality), Referred To (name, speciality), Referring Department, Reason for Referral, informed sentence (legacy wording, "visitors" fallback, on/at parts); hidden when all empty
  [x] Clinical Assessment, Impression & Advise: remote editor, Voice AI per field (schema CROSS_REFERRAL.consultantNotes.<id>), erase, hidden when !isEditable and no value
  [x] Additional Remarks: remote editor toolbar-only variant (microphone only with patient + admission)
  [x] Follow up: date picker, placeholder "dd/mm/yyyy", stored "D MMM YYYY", value normalised from 9 legacy formats
  [x] Filled By: only when createdByName (read-only)
  [x] custom modules footer (renderCustomModulesFooter)

Header / footer actions:
  [x] Back -> "You may lose your data" / "Are you sure you want to leave? You will lose your unsaved data." / Yes Leave / No, Stay; Yes Leave navigates back to the crossReferral tab (replace) and resets the form
  [x] Customise -> "Customise Your Form" drawer: Default Settings, Save; remote Customization; request customModel [modelData[0]], response customModel modelData
  [x] Add Referral (request: "Saving..." while submitting) disabled while submitting; one-flight lock
  [x] Voice AI / Snap Rx launcher, voice panel, Snap Rx panel (schemaKey CROSS_REFERRAL)

Gates:
  [x] isEditable false -> read-only branch (saved customisation sections, no chrome)
  [x] no patientDetails while editable -> loader
  [x] Voice AI only with patient id and admission id

Empty / loading / error states:
  [x] request loader (legacy FullPageLoader) -> LoadingSkeleton "Loading Cross Referral" with section titles
  [x] response loader text "Loading patient details..." (status label)
  [x] Suspense fallbacks (legacy FullPageLoader / "Loading ...") -> not needed: remote stubs suspend inside their own frames; drawer keeps "Loading ..."

Save payloads: updateCrossReferralData({ data: reqData, patientId, admissionId, _id: currentCrossReferralId || null }); identity tests "payload identity: ..." (request and response)
Toasts (exact): "Cross Referral Added Successfully"; "Please fill all the fields before saving"; "Something went wrong, Please try again."; "Cross Referral Consultant Notes Added Successfully"; `${error} - ${message.split("must")[0]} missing`; errorMessage(response.error) on rejection.
Print / export: none on these forms.

Responsive (container based): header actions fold < 560px; FieldGrid 3/4 -> 2 -> 1; tabs scroll sideways; bottom padding >= 96px above the CTA bar. Not checked in a browser (no dev server per run rules).
Copy: no em dash [x]  12-hour time [x]  "-" empties [x]  Name (F, 18Y) [x]
