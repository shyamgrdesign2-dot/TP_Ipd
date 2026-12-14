# Discharge Summary preview and drawers (discharge-preview) legacy bridges

Imports from `src/pages/ipd/v2/discharge/preview/**` that resolve outside v2 (SPEC.md 1, rule 5).
Same table format as `src/pages/ipd/v2/kit/legacyBridges.md`.

| Path | Category | Used by | Reason |
|---|---|---|---|
| `src/pages/ipd/dischargeSummary/useDischargeSummaryReadonlyController` | a | DischargeSummaryDocumentV2.jsx | shared behaviour of DischargeSummaryReadonly (moved verbatim): PDF build, print, download, the imperative handle the host toolbar calls |
| `src/pages/ipd/dischargeSummary/usePreviewDischargeSummaryController` | a | PreviewDischargeSummaryV2.jsx | shared behaviour of the print preview page (moved verbatim): shared-route lookup, summary fetch, PDF build, v0.6 print gate, print, download, settings navigation, back |
| `src/pages/ipd/dischargeSummary/components/useDischargeConfirmationController` | a | DischargeConfirmationDrawerV2.jsx | shared behaviour of the discharge details drawer (moved verbatim): form state, master options, required toasts, submit payload, clearFormData |
| `src/pages/ipd/dischargeSummary/components/dischargeConfirmationPopupHelpers` | a | DischargeConfirmationPopupV2.jsx | confirmation copy per apiToCall (moved verbatim) |
| `src/pages/ipd/dischargeSummary/components/useDischargeVersionPdfController` | a | DischargeVersionPdfModalV2.jsx | shared behaviour of the version PDF modal (moved verbatim): version PDF build and object URL lifecycle, pdf.js worker setup |
| `src/pages/ipd/dischargeSummary/components/dayWiseDiagnosisHelpers` | a | DayWiseDiagnosisComparisonV2.jsx | getRows (moved verbatim): the day-wise diagnosis row mapping |
| `src/pages/ipd/dischargeSummary/components/CollapsibleSummaryTracker/useSummaryTrackerController` | a | SummaryTrackerV2.jsx | shared behaviour of the Summary Progress tracker (moved verbatim): store read, open section, section mapping, filled / total, toggle |
| `src/pages/ipd/tabRx/components/DischargeSummaryActions` | c | (none since integration) | The integrator swapped DischargeSummaryPreviewV2 to the v2 twin `v2/handwritten/DischargeWrittenViewV2` (same props), which reaches DischargeSummaryActions only through its shared useDischargeWrittenController |
| `src/pages/ipd/dischargeSummary/components/DayWiseDiagnosisComparison` | c | DischargeSummaryPreviewV2.jsx | Owner 07-Dec-2026 ("I wanted my exact older discharge summary"): the typed tab renders the production Day-wise Diagnosis Comparison unchanged, same props as the legacy branch |
| `src/pages/ipd/dischargeSummary/DischargeSummaryReadonly` | c | DischargeSummaryPreviewV2.jsx | Same owner rule: the production read-only summary (Summary Progress tracker + PDF pages) unchanged, same ref and props as the legacy branch |
| `src/utils/reactPdfSafety` | b | DischargeSummaryDocumentV2.jsx, PreviewDischargeSummaryV2.jsx | `noop` handlers the legacy react-pdf Document / Page used (onLoadError, onSourceError, onRenderError) |

Package renderers (not repo paths, listed for review): `react-pdf` `Document` / `Page` in
DischargeSummaryDocumentV2.jsx, PreviewDischargeSummaryV2.jsx and DischargeVersionPdfModalV2.jsx
(category c, PDF document preview: the same renderer and props legacy used, so the pages are
identical). `dayjs` (+ customParseFormat) in dischargeConfirmationView.js: converts the DS
picker values to the exact legacy stored strings ("DD-MM-YYYY", "hh:mm A").

The stub rows for `DischargeSummaryReadonly` and `DayWiseDiagnosisComparison` in
`kit/legacyBridges.md` are no longer used by the v2 preview (the integrator can delete them);
the `DischargeSummaryActions` stub row is now the category c bridge above.
