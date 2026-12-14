# Parity: Admission Assessment preview (assessment-preview)

Surface: Admission Assessment workspace tab, its Digital (digitized) view and the print preview page.
Legacy files (git HEAD 69d3d75dc): `src/pages/ipd/assessmentForm/AssessmentWriteView.jsx`,
`AssessmentsForm.jsx` read-only mount (owned by assessment-editor) and its section files,
`src/pages/ipd/tabRx/components/AssessmentDigitalPreview.jsx`,
`src/pages/ipd/assessmentForm/PreviewAdmissionAssessment.jsx`.
V2 files: `src/pages/ipd/v2/assessment/preview/**`.

Entry points: workspace tab "assessment" (patientDetails renderContentV2), TabRxEntryCard Digital
tab (AssessmentDigitalPreview switch), route /ipd/admission-assessment/preview (switch inside
PreviewAdmissionAssessment.jsx). Router state read: patient_data, patientDetails, isEditable, fromTab.

Data / effects (identical, through the shared controllers):
  [x] AssessmentsForm mount: listSectionwithTag, navigate(-1) guard, getCustomization, template
      lists, custom-module hydration (useAssessmentsFormController)
  [x] FunctionalAssessment mount: fetchFilters({ field: "doctor" }) (useFunctionalAssessmentController)
  [x] DiagnosisPickerTable mount (diagnosis present): getDiagnosisTemplates, getFrequentlySearchedDiagnosis
  [x] Write Notes: listTabRxEntries / subscribeTabRx / redux fallback entry (useAssessmentWriteViewController)
  [x] Print preview: getAssessmentsData when empty, PDF build, print, download (usePreviewAdmissionAssessmentController)

Sections (configured order from customization, hidden by the legacy `!isEditable && empty` rules):
  [x] Basic Info: Informant, Presenting Complaints, History of Present Illness, Meds (Rx) table,
      Lab Results grid (test x date, up / down flags, "-" missing, Remarks), Past Medical History
      (titles, enabled tags with Since / Date of Surgery / Status / Medication / Relationship / Note,
      Additional History remarks, "No X" disabled tags, "No known history", section remarks,
      gated Menstrual Details), Obstetric History (Patient Information, GPLAE, Pregnancy history,
      Examination, ANC Scheduler, Immunisation Vaccine, Remarks, Diagnosis Notes), Gynaec History
  [x] Physical Examination: Vitals (enabled + valued, label/title/id, suffix/unit),
      General Examination (enabled items, skip rule, notes), Others
  [x] Functional Assessment: "Basic" facts (label map), Others, Referred to Physiotherapy (string only)
  [x] Provisional Diagnosis: name, ICD Code, Notes
  [x] Treatment Plan: Immediate Management, Desired Outcome, Preventive Actions
  [x] Additional Notes: Special Instructions, Discharge Criteria
  [x] Custom modules: title chain and content from the controller's renderer, hidden when empty
  [x] Filled by: "Filled By:" name, role, "Created At:" date + time (date / time fallback to now, as
      legacy); "Last Filled By:" (last update only), "Created By:" (Zydus nursing shows "Nurse",
      role hidden), "-" fallbacks

Actions / toolbar:
  [x] Host `toolbar` node rendered unchanged, once, after the content
  [x] Write Notes without a written entry: the legacy ToolbarActions block (showEditForm =
      !isOnlyViewMode, onEdit = onEditTyped, print preview, print, settings, download)
  [x] Written entry: TabRxEntryCard with canEdit (24 hour / same day window), canDelete false,
      onEditDigital only when canEdit, onDigitize only when not view-only, lock reason
      "Assessment can be edited within 24 hours", fillPage, floatingToolbar, fallbackActions
      (onEdit null), printChoices versionChoicesFor([entry], "assessment"), showAuthorDate false
  [x] Digitize toast "No written pages to digitize" (controller, unchanged)
  [x] Print preview page: Back, Configure Print Setting, Print (disabled until blob), Download
      (disabled until URL), "Loading PDF..." for loading / error / no data

Gates: [x] view-only (host lockedBanner + showEditForm) [x] Write Notes flag [x] gynaec access
[x] Zydus nursing rule [x] isEditable from router state (passed to section controllers as legacy)

Empty / loading / error: legacy rendered nothing when there was no data. v2 shows an EmptyState
("No admission assessment recorded"), and a LoadingSkeleton with the configured section titles
while `assessment.loading` is true. There is no error flag in the slice; a failed read shows the
empty state.

Responsive: container-sized ValueGrid (4/3/2/1), tables scroll inside ClinicalTableFrame, the print
page stacks its panels under 760px of container width. Not checked in a browser in this run
(servers and browsers are out of bounds for builders): 1024x768 [ ] 768x1024 [ ] 1366x900 [ ]
1842x1345 [ ] 480 [ ].
Copy: no em dash [x] 12-hour time [x] "-" empties [x] Name (F, 18Y) [n/a: no patient line here]

Reviewer pass (assessment-preview reviewer): parity, controller moves (verbatim diff against HEAD
69d3d75dc), legacy JSX restore and section effects re-checked. Presentation-only fixes: obstetric
parts no longer nest a SubGroup inside the "Obstetric History" SubGroup (label-level h6 titles),
history group titles drop to the field-label level (12/16 400) so the scale stays strictly
hierarchical, and rich-text parts keep a 1100px measure on large screens.
