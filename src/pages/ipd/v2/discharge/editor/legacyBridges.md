# Discharge Summary editor (discharge-editor) legacy bridges

Imports from `src/pages/ipd/v2/discharge/editor/**` that resolve outside v2 (SPEC.md 1, rule 5).
Same table format as `src/pages/ipd/v2/kit/legacyBridges.md`.

| Path | Category | Used by | Reason |
|---|---|---|---|
| `src/pages/ipd/dischargeSummary/useDischargeSummaryController` | a | DischargeSummaryEditorV2.jsx | shared editor behaviour (route state, MRD legal hold, redux reads, custom modules, request data, draft revision / normal save with toasts, GenX order sync, navigation, main CTA lock, customisation, back confirmation, Voice AI / Snap Rx), moved verbatim from DischargeSummary.jsx |
| `src/pages/ipd/dischargeSummary/components/usePatientInformationController` | a | sections/PatientInformationSectionV2.jsx | Patient Information reads + Date of Discharge handler, moved verbatim |
| `src/pages/ipd/dischargeSummary/utils/dischargeEditorHelpers` | a | sections/PatientInformationSectionV2.jsx | discharge date display format and normaliser, moved verbatim |
| `src/pages/ipd/dischargeSummary/components/usePatientHistoryController` | a | sections/PatientHistorySectionV2.jsx | Presenting Complaints drawer state + handlers, moved verbatim |
| `src/pages/ipd/dischargeSummary/components/useFinalDiagnosisController` | a | sections/DiagnosisSurgerySectionV2.jsx | Final Diagnosis reads + templates, moved verbatim |
| `src/pages/ipd/dischargeSummary/components/useProvisionalDiagnosisController` | a | sections/DiagnosisSurgerySectionV2.jsx | Provisional Diagnosis reads + templates + autofill pill, moved verbatim |
| `src/pages/ipd/dischargeSummary/components/useSurgeriesPerformedController` | a | sections/DiagnosisSurgerySectionV2.jsx | Surgeries Performed read, moved verbatim |
| `src/pages/ipd/dischargeSummary/components/useCourseInHospitalController` | a | sections/CourseInHospitalSectionV2.jsx | chronological summary templates, Voice AI, initial value transform, moved verbatim |
| `src/pages/ipd/dischargeSummary/components/useDischargeNotesController` | a | sections/DischargeNotesSectionV2.jsx | Patient Condition templates, Voice AI, change handler, moved verbatim |
| `src/pages/ipd/dischargeSummary/components/useDischargeAdviceController` | a | sections/DischargeAdviceSectionV2.jsx | six template bundles, Voice AI handler factory, initial values, mount fetch, moved verbatim |
| `src/pages/ipd/dischargeSummary/components/useFollowUpController` | a | sections/FollowUpSectionV2.jsx | follow-up rows (seed, add, remove, interval, date, quick options, doctors, clear), doctor fetch, Additional Notes Voice AI, moved verbatim |
| `src/redux/ipd/dischargeSummarySlice` | b | sections/DiagnosisSurgerySectionV2.jsx, CourseInHospitalSectionV2.jsx, DischargeNotesSectionV2.jsx, DischargeAdviceSectionV2.jsx | the erase actions the legacy remote editors dispatched (setFinalDiagnosis, setProvisionalDiagnosis, setCourseInHospital, setChronologicalSummary, setPatientCondition, setDiet, setPhysicalActivities), same arguments |
| `src/redux/ipd/inPatientsSlice` | b | sections/FollowUpSectionV2.jsx | fetchFilters({ field: "doctor", search }) while typing in the doctor search, as the antd Select onSearch did |
| `src/utils/utils` | b | sections/*.jsx | isEmptyRichText (legacy emptiness rule) and convertPatientDataToIpdFormat (Patient Information values) |
| `src/shared/remoteComponents` | c | sections/remote.js | remote RichTextEditWrapper (clinical rich text INPUT with templates, Voice AI, erase; the frame the domain pickers render in) and the remote Customization editor |
| `src/assets/images/indices` | c | sections/*.jsx | header icon URLs handed to the remote RichTextEditWrapper (its own header, unchanged) |
| `src/assets/images/icons` | c | sections/*.jsx | voiceAiIcon handed to the remote RichTextEditWrapper (its own Voice AI button) |
| `src/pages/ipd/components/DiagnosisPickerTable/DiagnosisPickerTable` | c | sections/DiagnosisSurgerySectionV2.jsx | ICD diagnosis search picker table |
| `src/components/DynamicPickerTable/TreatmentGiven` | c | sections/CourseInHospitalSectionV2.jsx | Treatments Given picker table |
| `src/components/DynamicPickerTable/DietPickerTable` | c | sections/DischargeAdviceSectionV2.jsx | Diet picker table |
| `src/components/DynamicPickerTable/PhysicalActivitiesPickerTable` | c | sections/DischargeAdviceSectionV2.jsx | Physical Activities picker table |
| `src/pages/ipd/assessmentForm/ChiefComplaint` | c | sections/PatientHistorySectionV2.jsx | Presenting Complaints read view + editable drawer body (remote rich text, templates, OPD autofill), owned by assessment-editor |
| `src/pages/ipd/assessmentForm/PastMedicalHistory` | c | sections/PatientHistorySectionV2.jsx | medical history list + drawer + Voice AI + OPD autofill |
| `src/pages/ipd/assessmentForm/GynecHistory` | c | sections/PatientHistorySectionV2.jsx | gynaec history list + drawer |
| `src/pages/ipd/assessmentForm/ObstetricHistory` | c | sections/PatientHistorySectionV2.jsx | obstetric summary + drawer |
| `src/pages/ipd/assessmentForm/PhysicalExamination` | c | sections/AdmissionPartSectionsV2.jsx, DischargeSummaryEditorV2.jsx | admission physical examination (read view + linked editable drawer), owned by assessment-editor |
| `src/pages/ipd/assessmentForm/FunctionalAssessment` | c | sections/AdmissionPartSectionsV2.jsx, DischargeSummaryEditorV2.jsx | admission functional assessment (read view + linked editable drawer), owned by assessment-editor |
| `src/pages/ipd/assessmentForm/Vitals` | c | sections/DischargeNotesSectionV2.jsx | discharge vitals entry (formName dischargeSummary; ranges, BMI) |
| `src/pages/ipd/assessmentForm/CurrentMedications` | c | sections/DischargeNotesSectionV2.jsx | discharge medications: medicine search picker / MedicationsBox (CPOE source) |
| `src/pages/ipd/otNotes/OtNotesTimeline` | c | sections/OtNotesSectionV2.jsx | OT notes timeline in lite mode, owned by ot-preview |
| `src/pages/ipd/components/GlobalVoiceAI` | c | VoiceAssistV2.jsx | Voice AI / Snap Rx launcher (AI internals out of scope) |
| `src/pages/ipd/components/AgentAlexVoicePanel` | c | VoiceAssistV2.jsx | voice recording panel; submits through the controller's handleAIRecordingComplete |
| `src/pages/ipd/components/AgentAlexSnapRxPanel` | c | VoiceAssistV2.jsx | Snap Rx capture panel (previousOutput = reqData, schemaKey DISCHARGED_SUMMARY, onSuccess as legacy) |
