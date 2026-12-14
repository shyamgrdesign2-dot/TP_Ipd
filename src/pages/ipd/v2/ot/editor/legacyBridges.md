# OT Notes editor (ot-editor) legacy bridges

Imports from `src/pages/ipd/v2/ot/editor/**` that resolve outside v2 (SPEC.md 1, rule 5).
Same table format as `src/pages/ipd/v2/kit/legacyBridges.md`.

| Path | Category | Used by | Reason |
|---|---|---|---|
| `src/pages/ipd/otNotes/useOtNotesController` | a | ot/editor/OtNotesEditorV2.jsx | shared page behaviour (route state, redux reads, customisation, custom modules, request data, effects, required-field rule, GenX OT request, save with its toasts and navigation, main CTA lock, autofill, Voice AI / Snap Rx digitisation, back confirmation), moved verbatim from OtNotes.jsx |
| `src/pages/ipd/otNotes/otNotesHelpers` | a | OtNotesEditorV2.jsx, sections/SurgeryDetailsSectionV2.jsx, sections/SurgeryTeamSectionV2.jsx, sections/PostOperativeNotesSectionV2.jsx | pure option builders (procedure with the custom entry, GenX lookups, anaesthesia types, team roles with the doctor / nurse filter and de-duplication, GenX surgeons, wards) and the autofill label, moved verbatim from the legacy views |
| `src/pages/ipd/otNotes/useSurgeryDetailsController` | a | sections/SurgeryDetailsSectionV2.jsx | shared section behaviour (option fetch, procedure search / change incl. custom surgery creation, GenX lookups, date / time formats, diagnosis templates, Voice AI, erase), moved verbatim from SurgeryDetails.jsx |
| `src/pages/ipd/otNotes/useSurgeryTeamController` | a | sections/SurgeryTeamSectionV2.jsx | shared section behaviour (doctor / GenX surgeon fetch, search, role change parsing), moved verbatim from SurgeryTeam.jsx |
| `src/pages/ipd/otNotes/useOperativeNotesController` | a | sections/OperativeNotesSectionV2.jsx | shared section behaviour (redux key map, templates, Voice AI, change / erase maps), moved verbatim from OperativeNotes.jsx |
| `src/pages/ipd/otNotes/useIntraOperativeNotesController` | a | sections/IntraOperativeNotesSectionV2.jsx | shared section behaviour (rich text fields, metrics handleChange with parentId, templates, Voice AI), moved verbatim from IntraOperativeNotes.jsx |
| `src/pages/ipd/otNotes/usePostOperativeNotesController` | a | sections/PostOperativeNotesSectionV2.jsx | shared section behaviour (wards, destination change, additional instructions templates / Voice AI / erase), moved verbatim from PostOperativeNotes.jsx |
| `src/utils/utils` | b | sections/OperativeNotesSectionV2.jsx, sections/IntraOperativeNotesSectionV2.jsx, sections/PostOperativeNotesSectionV2.jsx | isEmptyRichText / hasNoData: the legacy read-only hide rules |
| `src/shared/remoteComponents` | c | sections/*SectionV2.jsx, CustomiseFormDrawerV2.jsx | remote RichTextEditWrapper (clinical rich text INPUT with templates, Voice AI, erase) and the remote Customization editor (drag to reorder, show / hide sections, rename / delete custom modules); rebuilding either risks template, Slate and customisation behaviour |
| `src/assets/images/icons` | c | sections/SurgeryDetailsSectionV2.jsx, sections/OperativeNotesSectionV2.jsx, sections/IntraOperativeNotesSectionV2.jsx, sections/PostOperativeNotesSectionV2.jsx | voiceAiIcon handed to the remote RichTextEditWrapper (its own Voice AI button, unchanged) |
| `src/pages/ipd/components/GlobalVoiceAI` | c | VoiceAssistV2.jsx | Voice AI / Snap Rx launcher (AI internals out of scope) |
| `src/pages/ipd/components/AgentAlexVoicePanel` | c | VoiceAssistV2.jsx | voice recording panel; submits through the controller's handleAIRecordingComplete |
| `src/pages/ipd/components/AgentAlexSnapRxPanel` | c | VoiceAssistV2.jsx | Snap Rx capture panel; applies through the controller's handleDigitizationSuccess |
