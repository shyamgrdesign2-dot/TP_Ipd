# Cross Referral preview (crossref-preview) legacy bridges

Imports from `src/pages/ipd/v2/crossref/preview/**` that resolve outside v2 (SPEC.md 1, rule 5).
Same table format as `src/pages/ipd/v2/kit/legacyBridges.md`.

| Path | Category | Used by | Reason |
|---|---|---|---|
| `src/pages/ipd/crossReferral/useCrossReferralTimelineController` | a | crossref/preview/CrossReferralPreviewV2.jsx | shared behaviour of the timeline (redux reads, customization fetch, date filter state + handlers, mapped typed + written items with their TabRxEntryCard gates, add / edit consultant note navigation, cancel referral API + toasts + refetch, day print / download), moved verbatim from CrossReferralTimeline.jsx |
| `src/pages/ipd/crossReferral/crossReferralTimelineHelpers` | a | crossref/preview/CrossReferralPreviewV2.jsx | the legacy ReusableStepper groupBy / sortGroups (day key, newest day first), moved verbatim |
| `src/pages/ipd/crossReferral/useReferralInformationViewController` | a | crossref/preview/ReferralRecordV2.jsx | shared behaviour of the Referral Information block (props defaults, router state, "edit referral request" navigation), moved verbatim from ReferralInformationView.jsx |
| `src/pages/ipd/tabRx/components/VersionChoiceMenu` | a | crossref/preview/CrossReferralPreviewV2.jsx | versionChoicesFor only: the legacy Written / Digital choice list (labels, hints, disabled Digital rule) for the day Print / Download; the menu itself is rebuilt (ChoiceMenu.jsx) |
| `src/utils/utils` | b | crossref/preview/CrossReferralPreviewV2.jsx, crossref/preview/ReferralRecordV2.jsx, crossref/preview/crossReferralGates.js | getTokenData (user_id for the referee gate, as legacy), isEmptyRichText, groupIpdCustomModulesById (same rules as legacy) |
| `src/utils/locale` | b | crossref/preview/ReferralRecordV2.jsx | IPD.DEFAULT_CROSS_REFERRAL_FORM_STRUCTURE_VIEW_DETAILS: the consultant-note field list, titles and order legacy renders |

Content renderers reached THROUGH the shared controller (not imported by v2 files): the written /
digital entry body is the controller's `renderStepItem()` (legacy TabRxEntryCard: handwritten
page images, digitized content, its own Edit / Edit digital / Digitize footer and 24-hour lock
reason). Rebuilding it would risk the handwritten viewer and its gates (category c).
