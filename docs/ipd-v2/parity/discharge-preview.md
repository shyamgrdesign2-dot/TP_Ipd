# Parity: Discharge Summary preview and drawers (discharge-preview)

```
Surface: Discharge Summary workspace tab (typed + written), print preview page, discharge
details drawer, confirmation popup, version PDF viewer, Summary Progress tracker, Day-wise
Diagnosis Comparison.
Legacy files (HEAD 69d3d75dc): src/pages/ipd/dischargeSummary/DischargeSummaryReadonly.jsx,
  PreviewDischargeSummary.jsx, ConfigurePrintSettings.jsx,
  components/DischargeVersionPdfModal.jsx, DischargeConfirmationModal.jsx,
  DischargeConfirmationPopup.jsx, DayWiseDiagnosisComparison.jsx,
  CollapsibleSummaryTracker/{DischargeSummaryTracker,CollapsibleSummaryTracker}.jsx,
  DischargeSummaryLoading/**, PrintPreviewShimmer/**
V2 files: src/pages/ipd/v2/discharge/preview/{DischargeSummaryPreviewV2, DischargeSummaryDocumentV2,
  SummaryTrackerV2, DayWiseDiagnosisComparisonV2, PreviewDischargeSummaryV2,
  DischargeConfirmationDrawerV2, DischargeConfirmationPopupV2, DischargeVersionPdfModalV2}.jsx
Entry points: workspace tab "dischargeSummary" (renderContentV2), route
  /ipd/discharge-summary/preview (+ shared route with patientId / admissionId / genrxToken
  params, + version preview via router state), host drawers in patientDetails.jsx
  (DischargeConfirmationModal / Popup / DischargeVersionPdfModal).
Data: redux dischargeSummary.actualDischargeSummaryData, printSettings.printSettings
  .dischargeSummary + fileStates, doctors.frequencyList / timingList; getDischargeSummaryData,
  IpdService.getPatients (shared route), ApiIpdService.getMastersConfig /
  getGenxMastersLookup (drawer). All unchanged, in the shared controllers.
```

## Workspace tab (typed)
- [x] Lock notice (host node, legacy isDsLocked condition, em dash re-punctuated by shell)
- [x] Day-wise Diagnosis Comparison: title, columns Date / Day-wise Diagnosis / Discharge Report
      Diagnosis, legacy row mapping (getRows), hidden when no rows, "-" empties
- [x] Summary Progress tracker: title "Summary Progress", "Track completion status of each
      section", one row per IPD.DEFAULT_DISCHARGE_SUMMARY_FORM_STRUCTURE section (heading ||
      title), "NN/NN Information Added" / "Not Filled Yet", one section open at a time (legacy
      toggle), per-field "Information Added" / "Not Filled Yet" and the hint chip
- [x] PDF pages (react-pdf, same props), "Loading PDF..." while loading / on error / no data
- [x] Active revision draft: data + forceDraftWatermark passed exactly as legacy
- [x] dischargeSummaryReadonlyRef: handlePrintClick / handleDownloadClick (identity test)
- [x] ToolbarActions node rendered once, after the content, unchanged (Edit Summary, legal-hold
      disable + tooltip, print preview, print, settings, download, dsCanPrint gates)
## Workspace tab (written)
- [x] Lock notice; DischargeWrittenView (bridge) with readOnly = isOnlyViewMode || isDsLocked;
      no toolbar (legacy)
## Print preview page
- [x] Loading "Loading admission details..."; error "Unable to load discharge summary preview"
      with the legacy reason text; shared route iframe "Discharge Summary PDF" /
      "Generating PDF..."
- [x] Back (hidden on the shared route), title "Print Preview (Discharge Summary)" or
      "Discharge Summary: vN" (legacy em dash re-punctuated)
- [x] Actions panel hidden for a non-printable version preview; Configure Print Setting hidden
      on version previews and the shared route; "Printing is available after the summary is
      approved." when !isVersionPreview && !dsPrintAllowed; Print disabled when !printBlob ||
      !effectivePrintAllowed; Download disabled when !pdfUrl || !effectivePrintAllowed
- [x] "Preview" heading + pages (react-pdf, legacy props, file = pdfFile)
## Discharge details drawer
- [x] Title "Add <title>" per flow (legacy DrawerWrapper prefix), save label per flow
- [x] Date / time labels per flow, required unless initiate / edit-details flow
- [x] Type (Discharge Summary Type / Type of Discharge), Reason for Discharge, Discharge Priority
      (required, configured masters else legacy fallbacks); intimation flow hides them
- [x] MAHE planning fields (Post-discharge services needed, OPD / follow-up bookings,
      Readmission risk) behind showPlanningFields
- [x] Additional Remarks with the legacy placeholder
- [x] Toasts: "<type label> is required.", "Reason for Discharge is required.", "Discharge
      Priority is required." (controller, unchanged)
- [x] Submit payload identical (test: legacy vs v2 submitClick args); clearFormData ref
- [x] Close cross = legacy back arrow (closeClick)
## Confirmation popup
- [x] Title / confirm label / warning body per apiToCall (shared helper), "No, Go Back"
- [x] Go back disabled while loading; confirm shows loading
## Version PDF viewer
- [x] Title "Discharge Summary Version", loading spinner, pages at width 820, close = onClose
## Gates
- [x] v2 drawers / popup only in the patient workspace; the InPatients list keeps legacy
- [x] All print gates stay in the controllers (dsPrintAllowed, versionAllowPrint, DS_PRINT)
## Not converted (see report)
- ConfigurePrintSettings.jsx (redirect wrapper around the out-of-scope shared
  IPDConfigurePrintSetting page; no presentation of its own)
- DischargeSummaryLoading / PrintPreviewShimmer (not rendered at HEAD)

Responsive: 1024x768 [designed, not browser-checked]  768x1024 [designed]  1366x900 [designed]
1842x1345 [designed]  480 [designed]. Container queries: tracker beside the document at >= 880px
container width, stacked below; print page panels side by side at >= 760px; drawer fields 2 / 1
columns.
Copy: no em dash [x]  12-hour time [x] (time picker 12-hour)  "-" empties [x]
