# Consultant Notes editor (consultant-editor) legacy bridges

Imports from `src/pages/ipd/v2/consultant/editor/**` that resolve outside v2 (SPEC.md 1, rule 5).
Same table format as `src/pages/ipd/v2/kit/legacyBridges.md`. Image assets (png) are not listed;
the guard skips them.

| Path | Category | Used by | Reason |
|---|---|---|---|
| `src/pages/ipd/consultantNotes/useConsultantNotesController` | a | ConsultantNotesEditorV2.jsx | shared behaviour of the editor (route state, redux reads, customisation, custom modules, effects, request data, save with its warnings / GenX2 order / toast / navigation, main CTA lock, autofill, Agent Alex and Voice AI / Snap Rx state), moved verbatim from ConsultantNotes.jsx |
| `src/pages/ipd/consultantNotes/useVitalsController` | a | sections/VitalsSectionV2.jsx | shared redux read and per-vital change handler, moved verbatim from Vitals.jsx |
| `src/pages/ipd/consultantNotes/useClinicalAssessmentController` | a | sections/ClinicalAssessmentSectionV2.jsx | shared section behaviour (templates, autofill with undo, Voice AI), moved verbatim from ClinicalAssessment.jsx |
| `src/pages/ipd/consultantNotes/useAdditionalRemarksController` | a | sections/AdditionalRemarksSectionV2.jsx | shared section behaviour, moved verbatim from AdditionalRemarks.jsx |
| `src/pages/ipd/consultantNotes/useAgentAlexController` | a | AgentAlexPanelV2.jsx | shared Agent Alex panel behaviour (expand / collapse, close, latest progress note), moved verbatim from AgentAlex.jsx |
| `src/redux/ipd/consultantNotesSlice` | b | ConsultantNotesEditorV2.jsx, sections/ClinicalAssessmentSectionV2.jsx, sections/AdditionalRemarksSectionV2.jsx | resetConsultantNotes (legacy onRequestClose), setClinicalAssessmentPlan / setAdditionalRemarks (the legacy inline onChange / onErase of the remote editors) |
| `src/components/PDFGenerator` | b | sections/ClinicalAssessmentSectionV2.jsx, sections/AdditionalRemarksSectionV2.jsx | isEmptyRichText: the legacy initialValue / isDataPresent rule handed to the remote editor |
| `src/utils/utils` | b | sections/BridgedSectionsV2.jsx | isGenxIntegratedIpdHospital (the legacy isIpd prop of the medicine / lab boxes) |
| `src/shared/remoteComponents` | c | sections/ClinicalAssessmentSectionV2.jsx, sections/AdditionalRemarksSectionV2.jsx, CustomiseFormDrawerV2.jsx | remote RichTextEditWrapper (clinical rich text INPUT with templates, autofill, Voice AI, erase) and the remote Customization editor; rebuilding either risks template, Slate and customisation behaviour |
| `src/assets/images/icons` | c | sections/ClinicalAssessmentSectionV2.jsx, sections/AdditionalRemarksSectionV2.jsx | voiceAiIcon handed to the remote RichTextEditWrapper (its own Voice AI button, unchanged) |
| `src/pages/ipd/assessmentForm/CNExaminationSection` | c | sections/BridgedSectionsV2.jsx | General Examination body (finding radios, notes, Clear). Owned by assessment-editor, no shared controller yet; rendered unchanged inside a kit FormSection |
| `src/pages/ipd/assessmentForm/FluidBalanceSection` | c | sections/BridgedSectionsV2.jsx | Fluid Input / Output / Balance (balance effect, numeric parse). Owned by assessment-editor, no shared controller yet; rendered unchanged, its remote header replaced by the FormSection header |
| `src/components/MedicationsBox` | c | sections/BridgedSectionsV2.jsx | domain picker: medicine search, dosing table, templates, Pill-up (desktop) |
| `src/components/medicationBoxIpd` | c | sections/BridgedSectionsV2.jsx | domain picker: medicine search for touch devices (legacy isMobile branch) |
| `src/components/InvestigationBox` | c | sections/BridgedSectionsV2.jsx | domain picker: lab search, recurring services, templates, autofill (desktop) |
| `src/components/tab_design/TabInvestigationBox` | c | sections/BridgedSectionsV2.jsx | domain picker: lab search for touch devices (legacy isMobile branch) |
| `src/pages/ipd/components/GlobalVoiceAI` | c | VoiceAssistV2.jsx | Voice AI / Snap Rx launcher (AI internals out of scope) |
| `src/pages/ipd/components/AgentAlexVoicePanel` | c | VoiceAssistV2.jsx | voice recording panel; submits through the controller's handleAIRecordingComplete |
| `src/pages/ipd/components/AgentAlexSnapRxPanel` | c | VoiceAssistV2.jsx | Snap Rx capture panel; applies through the controller's handleDigitizationSuccess |
| `src/pages/ipd/progressNotes/progressNotesView/progressNotesView` | c | AgentAlexPanelV2.jsx | latest progress note in summary mode inside Agent Alex (content renderer owned by progress-preview; no shared v2 renderer to import across areas) |
