# Parity: Lab Results, Medical Records, Activity Logs (lab-records-activity)

Legacy at git HEAD 69d3d75dc. V2 in `src/pages/ipd/v2/aux/`. Tests in `src/pages/ipd/v2/aux/__tests__/`.

## 1. Lab Results workspace tab (GenX reports)

Surface: Lab Results tab. Legacy: `src/pages/ipd/labResults/GenxLabResults.jsx`. V2: `aux/LabResultsV2.jsx`, `aux/LabReportPreviewDrawerV2.jsx`.
Entry: patientDetails renderContent / renderContentV2 case "labResults" (no props). Router state `patientDetails.mrno` = uhid.
Data: `ApiLabResults.getGenx2LabResults({ uhid, page })` (controller `useGenxLabResultsController`).

- [x] One entry per report, title `serviceName` (v2: "-" when missing; long names wrap)
- [x] Open report (legacy: click the tile) = v2 name button + tonal eye "Open report" (aria "Open report: <name>")
- [x] Download (legacy text link) = v2 tonal "Download" (aria "Download report: <name>"); same `saveAs(base64ToPdfBlob, lab-report-<sampleId|labResultId>.pdf)` (test)
- [x] Load more, shown when `page + 1 < totalPages`, requests `page + 1` (test); legacy hid it while loading and showed a spinner, v2 shows the button in its loading state
- [x] Preview drawer: right, full width, no own close icon, closes on overlay / Escape / DocumentPreview Close; DocumentPreview gets the legacy cardData (url with `#<file>.pdf`, investigation_date YYYY-MM-DD), no-op edit / delete, isEditable false, both download handlers (test)
- [x] Toast "Could not generate the lab report" (controller, unchanged)
- [x] Empty: no uhid, or no rows after load: "No Lab Results available" (test)
- [x] Error: "Could not load lab results. Please try again." (no retry in legacy, none added) (test)
- [x] Loading first page: legacy spinner, v2 skeleton (test)
- [x] Scroll owner: same height `calc(100vh - 150px)` scroll body

## 2. Lab Results page (route /ipd/patient-details/lab-results)

Legacy: `LabResults.jsx`, `PathologyResults.jsx`, `ScanResults.jsx`, `ReferenceRangeTooltip.jsx`, `EmptyState.jsx`. V2: `aux/LabResultsPageV2.jsx`, `PathologyResultsV2.jsx`, `ScanResultsV2.jsx`, `DateRangeFilterV2.jsx`.

Tabs
- [x] "Pathology Results", "Scan Results", same order; active tab in redux `labResults.activeTab` via `setActiveTab` (test); only the active tab mounts; v2 tabs activate on click / Enter / Space (manual, like antd)

Pathology (controller `usePathologyResultsController`)
- [x] Read on mount: `getPathologyResults({ mrno, noOfDays: 6000, patientId, admissionId, filterStartDate, filterEndDate, search })` (test); `loadAddedSelections` after rows load
- [x] Search "Search by test name or category": 300ms debounced redux search; clear resets at once (test)
- [x] Date filter "Filter by date": presets Today, Yesterday, Last 7 Days, Last Month, Custom range; Apply Filter; Clear Filter (= onDateCancel); handler gets the legacy `(dates, ["DD-MM-YYYY","DD-MM-YYYY"])`
- [x] Header: select-all checkbox (checked / indeterminate as legacy; click = `!isAllSelected`, test), "Name", one column per available date
- [x] Category row: name (with count from the selector), checkbox (selected / indeterminate), expand toggle (redux `toggleCategory`, test)
- [x] Test row: checkbox (legacy select / deselect + category auto-select rule, test), name, reference range tooltip ("Reference Range", "Male:", "Female:", disclaimer text), values per date ("-" when empty; legacy "--"), up / down flag in error tone when above / below the range (test)
- [x] ToolbarActions block verbatim when `selectedTests.length > 0`: selection count, Add to Discharge Summary (same `updatePathologyResults` payload as the legacy view, test), the legacy console.log stubs for preview / print / settings / download. Placement: fixed bottom centre as legacy (the legacy dock rule lives in labResults/styles.scss under `.lab-results-container`, which v2 does not load, so `styles.toolbarDock` re-creates it; reviewer fix)
- [x] Toasts: "Selected Lab Results Added to Discharge Summary", "Failed to add items to discharge summary", "Error loading lab results: ...", "Error updating lab results: ...", "Error loading scan results: ..." (controller, unchanged)
- [x] Empty: "No Pathology Results available" (test); loading: skeleton (legacy spinner)
- [x] Horizontal scroll of dates: legacy synced header / row scrollers; v2 one frame scrolls with a sticky Name column and sticky header (same reading, no sync needed)

Scan (controller `useScanResultsController`)
- [x] Read: `getScanResults({ patientId, admissionId, subCategory, filterStartDate, filterEndDate, noOfDays: 1500, mrno })` (test)
- [x] GenX integrated hospitals: no category / date filters (same `isGenxIntegratedIpdHospital()` gate)
- [x] Categories from `IPD.SCAN_RESULTS_CATEGORIES`, same order and names, one active (aria-pressed) (test)
- [x] Date filter as Pathology
- [x] Cards: shared `RecordCard` with the legacy props (`isIpd`, no-op handlers) (test)
- [x] Empty: "No Scan Results available" (test)

## 3. Medical Records tab

Legacy: patientDetails case "records" renders the shared OPD `VisitMedicalRecords` in a full-width wrapper. `src/pages/ipd/medicalRecords/IPDMedicalRecords.jsx` is fully commented out at HEAD (no change, no route).
- [x] Same 10 props forwarded unchanged (test); bridge kept (task scope); v2 owns the ScopeRoot wrapper only
- [x] Empty state is the host's (isDataPresent), unchanged

## 4. Activity Logs tab

Legacy: `src/pages/ipd/patientDetails/components/ActivityLogs.jsx`. V2: `aux/ActivityLogsV2.jsx`. Props: `logs`.
- [x] Search "Search by status, info or user", filters status / user / info (test, legacy view compared)
- [x] Columns in order: #, Status, Date & Time (legacy "DATE/TIME"), Info (every line), User (test)
- [x] Date / time from the controller (UTC to IST); shown as "04 Dec'26" and "2:05 PM"; unparseable values shown as received (test)
- [x] "-" for empty status / user / info (test)
- [x] Empty: "No activity logs available." (test)
- [x] Sticky header, horizontal scroll inside the frame, values wrap

## Responsive and copy
Responsive: container / flex-wrap based; filter rows wrap; tables scroll inside their frame; 480px search takes the full row. Not checked in a browser (no dev server per run rules).
Copy: no em dash [x]  12-hour time [x]  "-" empties [x]  Name (F, 18Y): n/a (no patient line on these surfaces)
