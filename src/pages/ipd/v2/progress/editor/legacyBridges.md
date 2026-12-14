# Progress Notes editor (progress-editor) legacy bridges

Imports from `src/pages/ipd/v2/progress/editor/**` that resolve outside v2 (SPEC.md 1, rule 5).
Same table format as `src/pages/ipd/v2/kit/legacyBridges.md`.

| Path | Category | Used by | Reason |
|---|---|---|---|
| `src/pages/ipd/progressNotes/useProgressNotesController` | a | progress/editor/ProgressNotesEditorV2.jsx | shared behaviour of the editor (route state, redux reads, custom modules, effects, request data, Voice AI / Snap Rx digitisation, save with its toasts and navigation, main CTA lock, autofill, customisation, back confirmation), moved verbatim from progressNotes.jsx |
| `src/pages/ipd/progressNotes/useChiefComplaintController` | a | progress/editor/sections/ChiefComplaintSectionV2.jsx | shared section behaviour (templates, autofill with undo, Voice AI, erase), moved verbatim from ChiefComplaint.jsx |
| `src/pages/ipd/progressNotes/useFindingsController` | a | progress/editor/sections/FindingsSectionV2.jsx | shared section behaviour, moved verbatim from Findings.jsx |
| `src/pages/ipd/progressNotes/useVitalsController` | a | progress/editor/sections/VitalsSectionV2.jsx | shared redux read and per-vital change handler, moved verbatim from Vitals.jsx |
| `src/pages/ipd/progressNotes/useAdditionalRemarksController` | a | progress/editor/sections/AdditionalRemarksSectionV2.jsx | shared section behaviour, moved verbatim from AdditionalRemarks.jsx |
| `src/utils/utils` | b | ProgressNotesEditorV2.jsx, sections/ChiefComplaintSectionV2.jsx, sections/FindingsSectionV2.jsx, sections/AdditionalRemarksSectionV2.jsx | formatDateWithTime (legacy autofill label), formatDateToShortMonthYear (remote opdDate), isEmptyRichText (remote isDataPresent): the exact legacy strings and rules |
| `src/shared/remoteComponents` | c | sections/*SectionV2.jsx, CustomiseFormDrawerV2.jsx | remote RichTextEditWrapper (clinical rich text INPUT with templates, autofill, Voice AI, erase) and the remote Customization editor (drag to reorder, show / hide sections and vitals, rename / delete custom modules); rebuilding either risks template, Slate and customisation behaviour |
| `src/assets/images/icons` | c | sections/ChiefComplaintSectionV2.jsx, sections/FindingsSectionV2.jsx, sections/AdditionalRemarksSectionV2.jsx | voiceAiIcon handed to the remote RichTextEditWrapper (its own Voice AI button, unchanged) |
| `src/pages/ipd/assessmentForm/PNExaminationSection` | c | sections/ExaminationSectionV2.jsx | General Examination body (finding values, per-finding notes, Voice AI, Clear). Owned by assessment-editor and has no shared controller yet; rendered unchanged inside a kit FormSection |
| `src/pages/ipd/components/GlobalVoiceAI` | c | VoiceAssistV2.jsx | Voice AI / Snap Rx launcher (AI internals out of scope) |
| `src/pages/ipd/components/AgentAlexVoicePanel` | c | VoiceAssistV2.jsx | voice recording panel; submits through the controller's handleAIRecordingComplete |
| `src/pages/ipd/components/AgentAlexSnapRxPanel` | c | VoiceAssistV2.jsx | Snap Rx capture panel; applies through the controller's handleDigitizationSuccess |
