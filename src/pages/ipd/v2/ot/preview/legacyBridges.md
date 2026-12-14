# OT Notes preview (ot-preview) legacy bridges

Imports from `src/pages/ipd/v2/ot/preview/**` that resolve outside v2 (SPEC.md 1, rule 5).
Same table format as `src/pages/ipd/v2/kit/legacyBridges.md`.

| Path | Category | Used by | Reason |
|---|---|---|---|
| `src/pages/ipd/otNotes/useOtNotesTimelineController` | a | ot/preview/OtNotesPreviewV2.jsx | shared behaviour of the OT timeline (redux reads, customization fetch, date filter state + redux sync, mapped typed + written items, edit / print / download / digitize handlers, written-entry TabRxEntryCard gates), moved verbatim from OtNotesTimeline.jsx |
| `src/pages/ipd/otNotes/otNotesTimelineHelpers` | a | ot/preview/OtNotesPreviewV2.jsx | shared group-header computations (Written / Digital print choices, start / end clock text incl. reviewed handwritten data, duration text), moved verbatim from OtNotesTimeline.jsx renderCustomGroupHeader |
| `src/pages/ipd/tabRx/services/writtenEntriesApi` | b | ot/preview/OtNotesPreviewV2.jsx | isWrittenOtNote: the same typed / written split and Edit gate the legacy header and body use |
| `src/utils/utils` | b | ot/preview/otNoteModel.js | isEmptyRichText, hasNoData, groupIpdCustomModulesById, isZydus (the exact read-only rules of the legacy section renderers and FilledByCards) |
