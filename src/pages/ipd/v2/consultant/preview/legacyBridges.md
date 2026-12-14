# Consultant Notes preview (consultant-preview) legacy bridges

Imports from `src/pages/ipd/v2/consultant/preview/**` that resolve outside v2 (SPEC.md 1, rule 5).
Same table format as `src/pages/ipd/v2/kit/legacyBridges.md`.

| Path | Category | Used by | Reason |
|---|---|---|---|
| `src/pages/ipd/consultantNotes/useConsultantNotesTimelineController` | a | consultant/preview/ConsultantNotesPreviewV2.jsx | shared behaviour of the timeline (redux reads, date filter + getConsultantNotes call, edit / print / download / digitize handlers, Written / Digital choices, mapped typed + written items with their TabRxEntryCard gates), moved verbatim from ConsultantNotesTimeline.jsx |
| `src/pages/ipd/consultantNotes/consultantNotesPreviewHelpers` | a | consultant/preview/ConsultantNoteBodyV2.jsx | shared display rules of one typed note (vitals emptiness, vitals labels / units, "has any content", camelToTitle), moved verbatim from ConsultantNotesPreview.jsx |
| `src/pages/ipd/consultantNotes/components/labInvestigationHelpers` | a | consultant/preview/ConsultantNoteBodyV2.jsx | shared Lab Investigation row rules (name / notes fallbacks, recurring details), moved verbatim from LabInvestigationTable.jsx |
| `src/components/PDFGenerator/utils/pdfUtils` | b | consultant/preview/ConsultantNoteBodyV2.jsx, consultant/preview/noteDisplayRules.js | isEmptyRichText, the exact function legacy imports through components/PDFGenerator/index.js (imported from its source file so v2 does not pull the PDF generator) |
| `src/utils/utils` | b | consultant/preview/ConsultantNoteBodyV2.jsx, consultant/preview/medicationRows.js, consultant/preview/noteDisplayRules.js | groupIpdCustomModulesById, capitalize, isNumeric, medicine_freq_dosage_format, isZydus (same rules as legacy) |
| `src/utils/constants` | b | consultant/preview/medicationRows.js | EXTRA_OPTIONS (medication duration rule of MedicationReadonlyTable) |
| `src/utils/locale` | b | consultant/preview/ConsultantNoteBodyV2.jsx | IPD.DEFAULT_CONSULTANT_NOTES_FORM_STRUCTURE[3]: the General Examination item list legacy passes to CNExaminationSection |
| `src/hooks/useCheckExaminationData` | b | consultant/preview/ConsultantNoteBodyV2.jsx | the legacy "examination has data" gate of the General Examination section |
| `src/pages/ipd/tabRx/components/useTabRxEntryCardController` | a | consultant/preview/WrittenRecordCardV2.jsx (also used by ot/preview) | the shared behaviour of a handwritten entry card (gates, Written / Digital view, print / download / delete / edit / digitize / repeat), the same hook TabRxEntryCardV2 uses; the record row's actions are added to its header kebab |
| `src/pages/ipd/tabRx/components/periodTitleHelpers` | a | consultant/preview/WrittenRecordCardV2.jsx, consultant/preview/ConsultantNotesPreviewV2.jsx | the period label rule ("Morning" ...) of the handwritten cards, reused for the typed note title |

Pending promotion: `WrittenRecordCardV2.jsx` mirrors the timeline branch of `handwritten/TabRxEntryCardV2.jsx` only to add the record row's Print / Download (Written | Digital) to the entry card's header. Once TabRxEntryCardV2 accepts record actions (e.g. a `recordActions` prop merged into its kebab), delete it and pass the actions through.
