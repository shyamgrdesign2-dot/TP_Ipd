# Admission Assessment editor (assessment-editor) legacy bridges

Imports from `src/pages/ipd/v2/assessment/editor/**` that resolve outside v2 (SPEC.md 1, rule 5).
Same table format as `src/pages/ipd/v2/kit/legacyBridges.md`.

| Path | Category | Used by | Reason |
|---|---|---|---|
| `src/pages/ipd/assessmentForm/useAssessmentsFormController` | a | AssessmentEditorV2.jsx | shared editor behaviour (route state, redux reads, effects, custom modules, request data, save with toasts / GenX order sync / navigation, main CTA lock, customisation, back confirmation, Voice AI), moved verbatim from AssessmentsForm.jsx |
| `src/pages/ipd/assessmentForm/useBasicInfoController` | a | sections/BasicInfoSectionV2.jsx | shared Basic Info reads, moved verbatim from BasicInfo.jsx |
| `src/pages/ipd/assessmentForm/usePhysicalExaminationController` | a | sections/PhysicalExaminationSectionV2.jsx | shared Physical Examination behaviour (Others templates, Voice AI), moved verbatim from PhysicalExamination.jsx |
| `src/pages/ipd/assessmentForm/useExaminationSectionController` | a | sections/ExaminationPartV2.jsx | shared General Examination behaviour (templates, per-finding notes, Voice AI, radio normalisation, Clear), moved verbatim from ExaminationSection.jsx |
| `src/pages/ipd/assessmentForm/useVitalsController` | a | sections/VitalsPartV2.jsx | shared vitals read and change handler, moved verbatim from Vitals.jsx |
| `src/pages/ipd/assessmentForm/useFunctionalAssessmentController` | a | sections/FunctionalAssessmentSectionV2.jsx | shared Functional Assessment behaviour, moved verbatim from FunctionalAssessment.jsx |
| `src/pages/ipd/assessmentForm/useProvisionalDiagnosisWrapperController` | a | sections/ProvisionalDiagnosisSectionV2.jsx | shared provisional diagnosis read, moved verbatim from provisinalDiagnosisWrapper.jsx |
| `src/pages/ipd/assessmentForm/useTreatmentPlanController` | a | sections/TreatmentPlanSectionV2.jsx | shared Treatment Plan behaviour (templates, Voice AI), moved verbatim from TreatmentPlan.jsx |
| `src/pages/ipd/assessmentForm/useNoteSectionController` | a | sections/AdditionalNotesSectionV2.jsx | shared Additional Notes behaviour (templates, Voice AI), moved verbatim from NoteSection.jsx |
| `src/pages/ipd/assessmentForm/AssessmentsForm` | c | AssessmentEditorV2.jsx | read-only use of the route (router state isEditable false, never sent by the host today) keeps the legacy read view, which assessment-preview owns |
| `src/pages/ipd/assessmentForm/ChiefComplaint` | c | sections/BasicInfoSectionV2.jsx | Presenting Complaints sub-editor: remote rich text with templates, OPD autofill, Voice AI, erase |
| `src/pages/ipd/assessmentForm/HistoryOfPresentIllness` | c | sections/BasicInfoSectionV2.jsx | History of Present Illness remote rich text |
| `src/pages/ipd/assessmentForm/CurrentMedications` | c | sections/BasicInfoSectionV2.jsx | medicine search / MedicationsBox (domain picker; mobile MedicationBoxIpd) |
| `src/pages/ipd/assessmentForm/LabResults` | c | sections/BasicInfoSectionV2.jsx | lab parameter table + "Add Lab Results" drawer (lab search picker) + OPD autofill |
| `src/pages/ipd/assessmentForm/PastMedicalHistory` | c | sections/BasicInfoSectionV2.jsx | medical history list + history drawer + Voice AI + OPD autofill |
| `src/pages/ipd/assessmentForm/GynecHistory` | c | sections/BasicInfoSectionV2.jsx | gynaec history list + drawer + OPD autofill |
| `src/pages/ipd/assessmentForm/ObstetricHistory` | c | sections/BasicInfoSectionV2.jsx | obstetric summary + obstetric drawer + OPD autofill |
| `src/pages/ipd/dischargeSummary/components/ProvisionalDiagnosis` | c | sections/ProvisionalDiagnosisSectionV2.jsx | ICD diagnosis picker table + templates (owned by discharge-editor) |
| `src/shared/remoteComponents` | c | sections/*.jsx, CustomiseFormDrawerV2.jsx | remote RichTextEditWrapper (clinical rich text INPUT with templates, Voice AI, erase) and the remote Customization editor (reorder, show / hide, rename / delete custom modules) |
| `src/assets/images/assessmentIcons` | c | sections/ExaminationPartV2.jsx, PhysicalExaminationSectionV2.jsx, FunctionalAssessmentSectionV2.jsx, TemplateRichTextPart.jsx | header icon URL handed to the remote RichTextEditWrapper (its own header, unchanged) |
| `src/assets/images/icons` | c | sections/ExaminationPartV2.jsx, PhysicalExaminationSectionV2.jsx, FunctionalAssessmentSectionV2.jsx, TemplateRichTextPart.jsx | voiceAiIcon handed to the remote RichTextEditWrapper (its own Voice AI button) |
| `src/utils/utils` | b | sections/*.jsx | isEmptyRichText: the exact legacy emptiness rule for gates and isDataPresent |
| `src/redux/ipd/assessmentsFormSlice` | b | sections/BasicInfoSectionV2.jsx, FunctionalAssessmentSectionV2.jsx | setTopInformant / setReferredDocForReview, dispatched with the typed text exactly as the remote UnitInput did |
| `src/pages/ipd/components/GlobalVoiceAI` | c | VoiceAssistV2.jsx | Voice AI / Snap Rx launcher (AI internals out of scope) |
| `src/pages/ipd/components/AgentAlexVoicePanel` | c | VoiceAssistV2.jsx | voice recording panel; submits through the controller's handleAIRecordingComplete |
| `src/pages/ipd/components/AgentAlexSnapRxPanel` | c | VoiceAssistV2.jsx | Snap Rx capture panel (previousOutput = reqData, as legacy) |
