# Lab Results, Medical Records and Activity Logs (lab-records-activity) legacy bridges

Imports from `src/pages/ipd/v2/aux/**` that resolve outside v2 (SPEC.md 1, rule 5).
Same table format as `src/pages/ipd/v2/kit/legacyBridges.md`.

| Path | Category | Used by | Reason |
|---|---|---|---|
| `src/pages/ipd/labResults/useGenxLabResultsController` | a | LabResultsV2.jsx | shared behaviour of GenxLabResults (moved verbatim): uhid, paged GenX reads, PDF build for preview and download, error toast |
| `src/pages/ipd/labResults/genxLabResultsHelpers` | a | LabReportPreviewDrawerV2.jsx | fileNameFor / pdfPreviewUrl / toIsoDate (moved verbatim from GenxLabResults) so the preview URL and file name stay identical |
| `src/pages/ipd/labResults/labReportPdf` | b | LabReportPreviewDrawerV2.jsx | base64ToPdfBlob: the same PDF blob legacy saved from the preview's download |
| `src/pages/ipd/labResults/useLabResultsController` | a | LabResultsPageV2.jsx | shared behaviour of LabResults: active tab in redux, setActiveTab |
| `src/pages/ipd/labResults/usePathologyResultsController` | a | PathologyResultsV2.jsx | shared behaviour of PathologyResults (moved verbatim): reads, selection, search, date range, error toasts, Add to Discharge Summary |
| `src/pages/ipd/labResults/useScanResultsController` | a | ScanResultsV2.jsx | shared behaviour of ScanResults (moved verbatim): getScanResults read, error toast, GenX gate, category and date handlers |
| `src/pages/ipd/patientDetails/components/useActivityLogsController` | a | ActivityLogsV2.jsx | shared behaviour of ActivityLogs (moved verbatim): search filter and IST date / time split |
| `src/pages/medicalRecords/components/documentPreview/DocumentPreview` | c | LabReportPreviewDrawerV2.jsx | PDF DocumentPreview (viewer, zoom, rotate, page navigation, its own dark header with Close and download); legacy props unchanged |
| `src/pages/medicalRecords/components/recordCard/RecordCard` | c | ScanResultsV2.jsx | shared OPD / IPD medical record card (thumbnail, preview drawer, download, firebase hooks); rebuilding it would fork the records flows. Legacy props unchanged |
| `src/pages/medicalRecords/components/visitMedicalRecords/VisitMedicalRecords` | c | MedicalRecordsV2.jsx | shared OPD records grid with upload / edit / delete / preview flows (task scope: stays a bridge). Legacy props unchanged |
| `src/pages/ipd/components/ToolbarActions/ToolbarActions` | c | PathologyResultsV2.jsx | the floating glass toolbar (selection count, Add to Discharge Summary); never rebuilt (hard rule 3), legacy block verbatim |
| `src/utils/locale` | b | ScanResultsV2.jsx | IPD.SCAN_RESULTS_CATEGORIES: the scan category list, order and names |

Package imports (not repo paths, listed for review): `file-saver` `saveAs` in LabReportPreviewDrawerV2.jsx
(the same download call legacy made from the preview).
