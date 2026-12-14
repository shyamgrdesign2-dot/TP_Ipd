# Handwritten (Stylus) v2: legacy bridges

Every import from `src/pages/ipd/v2/handwritten/**` that leaves `src/pages/ipd/v2`. Same table
format as `kit/legacyBridges.md`; the guard test reads the backticked paths.

| Path | Category | Used by | Reason |
|---|---|---|---|
| `src/pages/ipd/tabRx/useIpdTabRxEditorController` | a | TabRxEditorV2.jsx | Stylus editor behaviour, moved verbatim from IpdTabRxEditor.jsx |
| `src/pages/ipd/tabRx/useIpdTabRxReviewController` | a | TabRxReviewV2.jsx | digitize review behaviour, moved verbatim from IpdTabRxReview.jsx |
| `src/pages/ipd/tabRx/ipdTabRxReviewHelpers` | a | TabRxReviewV2.jsx | split limits (SPLIT_MIN / SPLIT_MAX) for the separator's aria values |
| `src/pages/ipd/tabRx/components/useTabRxEntryCardController` | a | TabRxEntryCardV2.jsx | entry card behaviour, moved verbatim from TabRxEntryCard.jsx |
| `src/pages/ipd/tabRx/components/useWrittenViewController` | a | WrittenViewV2.jsx | page viewer zoom / expand / page tracking, moved verbatim from TabRxEntryCard.jsx WrittenView |
| `src/pages/ipd/tabRx/components/useLegacyDigitalPreviewController` | a | DigitalPreviewV2.jsx | digitized values + display meta, moved verbatim from LegacyDigitalPreview.jsx |
| `src/pages/ipd/tabRx/components/useDischargeWrittenController` | a | DischargeWrittenViewV2.jsx | written discharge summary behaviour, moved verbatim from DischargeSummaryActions.jsx |
| `src/pages/ipd/tabRx/components/digitizedContentHelpers` | a | DigitizedContentV2.jsx | digitized value rules, moved verbatim from DigitizedContent.jsx |
| `src/pages/ipd/tabRx/components/periodTitleHelpers` | a | TabRxEntryCardV2.jsx | period label rule, moved verbatim from PeriodTitle.jsx |
| `src/pages/ipd/tabRx/components/entryModeHelpers` | a | EntryModeButtonV2.jsx | Stylus / Type choice copy, moved verbatim from EntryModeButton.jsx |
| `src/pages/ipd/tabRx/constants` | b | EntryModeButtonV2.jsx, WriteNotesEmptyStateV2.jsx | ENTRY_MODES, entryNounFor |
| `src/pages/ipd/tabRx/utils/viewMemory` | b | useEditorOrientation.js | readView / writeView for the pen Toolbar's saved layout (`editor:toolbar`), so the editor can dock it by orientation without editing Toolbar.js |
| `src/pages/ipd/tabRx/utils/digitizedDisplay` | b | DigitizedContentV2.jsx | imageSrcOf (signature / data-image values) |
| `src/pages/ipd/tabRx/canvas/TabRxCanvas` | c | TabRxEditorV2.jsx | the handwriting canvas engine (never rebuilt, rule 3) |
| `src/pages/ipd/tabRx/review/formSheet/FieldControl` | c | FormSheetV2.jsx | schema field controls (already pure Tesseract: dropdowns, dates, tables, signature pad, body diagram); rebuilding them risks the reviewed values |
| `src/pages/ipd/tabRx/review/formSheet/layout` | b | FormSheetV2.jsx | gridStyle: schema width to 12-column span |
| `src/pages/ipd/components/ToolbarActions/ToolbarActions` | c | TabRxEntryCardV2.jsx, DischargeWrittenViewV2.jsx | the floating glass toolbar (never rebuilt, rule 3), same props as legacy |
| `src/components/GenRxLoaders` | c | TabRxReviewV2.jsx | the legacy digitizing loader, shown unchanged while digitizing (owner, 09-Dec-2026) |
