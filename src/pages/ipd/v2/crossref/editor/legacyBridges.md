# Cross Referral editors (crossref-editor) legacy bridges

Imports from `src/pages/ipd/v2/crossref/editor/**` that resolve outside v2 (SPEC.md 1, rule 5).
Same table format as `src/pages/ipd/v2/kit/legacyBridges.md`.

| Path | Category | Used by | Reason |
|---|---|---|---|
| `src/pages/ipd/crossReferral/useCrossReferralController` | a | CrossReferralEditorV2.jsx | shared behaviour of the request form (route state, redux reads, custom modules, request data, effects, customisation, Voice AI / Snap Rx digitisation, save with its toasts and navigation, main CTA lock, filled-by state, back confirmation), moved verbatim from CrossReferral.jsx |
| `src/pages/ipd/crossReferral/useReferralInformationController` | a | ReferralInformationSectionV2.jsx | shared behaviour of the Referral Information section (lookups, admitting-doctor prefill, Voice AI, every field handler), moved verbatim from ReferralInformation.jsx |
| `src/pages/ipd/crossReferral/useCrossReferralConsultantNotesController` | a | CrossReferralResponseEditorV2.jsx, ResponseSectionsV2.jsx (through the parent) | shared behaviour of the consultant response form (route state incl. fullData, selected note, custom modules, effects, per-field Voice AI, change, follow-up date, customisation, digitisation, save with its toasts and navigation, back confirmation), moved verbatim from CrossReferralConsultantNotes.jsx |
| `src/pages/ipd/crossReferral/crossReferralFormHelpers` | a | ReferralInformationSectionV2.jsx, ResponseSectionsV2.jsx | pure option builders (legacy JSON keys parsed into the payload), date / time formats and date normalisers, moved verbatim from the legacy views |
| `src/pages/ipd/crossReferral/useReferralInformationViewController` | a | ReferralSummaryV2.jsx | shared read of one referral (owned by crossref-preview); the response form shows it read-only |
| `src/utils/utils` | b | ReferralSummaryV2.jsx | isEmptyRichText: the legacy hide rule of the referral summary and its reason |
| `src/shared/remoteComponents` | c | ReferralInformationSectionV2.jsx, ResponseSectionsV2.jsx, CustomiseFormDrawerV2.jsx | remote RichTextEditWrapper (clinical rich text INPUT with Voice AI and erase) and the remote Customization editor (reorder, show / hide sections and fields, rename / delete custom modules); rebuilding either risks Slate and customisation behaviour |
| `src/assets/images/icons` | c | ReferralInformationSectionV2.jsx, ResponseSectionsV2.jsx | voiceAiIcon handed to the remote RichTextEditWrapper (its own Voice AI button, unchanged) |
| `src/pages/ipd/components/GlobalVoiceAI` | c | VoiceAssistV2.jsx | Voice AI / Snap Rx launcher (AI internals out of scope) |
| `src/pages/ipd/components/AgentAlexVoicePanel` | c | VoiceAssistV2.jsx | voice recording panel; submits through the controller's whole-form Voice AI handler |
| `src/pages/ipd/components/AgentAlexSnapRxPanel` | c | VoiceAssistV2.jsx | Snap Rx capture panel; applies through the controller's handleDigitizationSuccess |

Custom modules (response form) render through `renderCustomModuleSection` / `renderCustomModulesFooter`
returned by the controller (from `src/hooks/useIpdCustomModules`, reached only through the
controller, so it is not imported here).
