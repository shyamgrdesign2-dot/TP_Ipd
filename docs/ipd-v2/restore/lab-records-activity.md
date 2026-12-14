# Legacy restore: lab-records-activity

Goal: with the flag off, these screens render as git HEAD 69d3d75dc. Each legacy view now calls a
controller that holds its behaviour verbatim (`git diff HEAD` shows only the move).

| File | Reverted (presentation) | Kept (behaviour) |
|---|---|---|
| `src/pages/ipd/labResults/GenxLabResults.jsx` | `article` card, `IpdTimelineAction` download icon, "Open report" button, "Lab report" fallback title | none; behaviour moved to `useGenxLabResultsController.js` + `genxLabResultsHelpers.js` |
| `src/pages/ipd/labResults/EmptyState.jsx` | `IpdEmptyState` swap and `icon` prop (file restored to HEAD; also used by ConsultantNotesTimeline, which passes only `label`) | none |
| `src/pages/ipd/labResults/styles.scss` | removed `.empty-state*` rules restored (file = HEAD) | none |
| `src/pages/ipd/labResults/PathologyResults.jsx` | `IpdActiveFilterBar` (search / date chips with remove and Clear all: not at HEAD) | `debouncedSearch.cancel()` at the top of `handleSearchClear` (now `usePathologyResultsController.js`, handleSearchClear): a clear can no longer be overwritten by a pending debounced search |
| `src/pages/ipd/labResults/ScanResults.jsx` | `IpdActiveFilterBar` (category / date chips) | none; behaviour moved to `useScanResultsController.js` |
| `src/pages/ipd/labResults/LabResults.jsx` | none (unchanged in the working tree) | tab state moved to `useLabResultsController.js` |
| `src/pages/ipd/patientDetails/components/ActivityLogs.jsx` | `SearchInput` swap, `IpdActiveFilterBar`, `IpdEmptyState`, ARIA table roles, sentence-case headers | none; behaviour moved to `useActivityLogsController.js` |
| `src/pages/ipd/patientDetails/components/ActivityLogs.scss` | removed `.activity-logs-empty` and the 820px stacked layout restored (file = HEAD; imported only by ActivityLogs.jsx) | none |
| `src/pages/ipd/medicalRecords/IPDMedicalRecords.jsx` | no change (commented out at HEAD and in the working tree) | none |
