# Restore: Admission Assessment editor (assessment-editor)

Legacy presentation of every owned file equals git HEAD 69d3d75dc. `git diff HEAD` on each shows only
the controller extraction (deleted hook / handler bodies, added hook call and destructuring,
imports adjusted). No presentation hunk from the in-place restyle remained in these files; no
behaviour hunk had to be kept.

| File | Hunks reverted | Hunks kept |
|---|---|---|
| `src/pages/ipd/assessmentForm/AssessmentsForm.jsx` | none left | extraction to `useAssessmentsFormController.js` (HEAD lines 61-239, 301-458, 545-576; Drawer onClose arrow 655-667 as handleCustomisationDrawerClose) |
| `BasicInfo.jsx` | none left | extraction to `useBasicInfoController.js` (23-41) |
| `PhysicalExamination.jsx` | none left | extraction to `usePhysicalExaminationController.js` |
| `ExaminationSection.jsx` | none left | extraction to `useExaminationSectionController.js` (29-165, 214-612; outer onErase arrow 689-696 as handleEraseAllExamination). renderReadOnlyExamination and the renderEditableExamination useMemo (last hook) stay in the view |
| `Vitals.jsx` | none left | extraction to `useVitalsController.js` |
| `FunctionalAssessment.jsx` | none left | extraction to `useFunctionalAssessmentController.js` (33-138) |
| `provisinalDiagnosisWrapper.jsx` | none left | extraction to `useProvisionalDiagnosisWrapperController.js` (10-14) |
| `TreatmentPlan.jsx` | none left | extraction to `useTreatmentPlanController.js` (16-138) |
| `NoteSection.jsx` | none left | extraction to `useNoteSectionController.js` |
| `ChiefComplaint.jsx`, `HistoryOfPresentIllness.jsx`, `CurrentMedications.jsx`, `LabResults.jsx`, `PastMedicalHistory.jsx`, `GynecHistory.jsx`, `ObstetricHistory.jsx`, `CNExaminationSection.jsx`, `PNExaminationSection.jsx`, `FluidBalanceSection.jsx` | untouched (equal to HEAD) | none |

Not owned here: `AssessmentWriteView.jsx`, `PreviewAdmissionAssessment.jsx`, `PrintPreviewCrossReferral.jsx`,
`PrintPreviewOTNotes.jsx`, `assessmentFormViewDetails/**` (assessment-preview / ot-preview / crossref-preview).
