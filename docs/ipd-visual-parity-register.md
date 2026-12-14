# IPD visual parity register

Date: 2 December 2026  
Branch: `codex/ui-enhancement`  
Baseline: `69d3d75dc` (`origin/ipd-dev` when setup began)  
Reviewer: independent contract/scope review  
Status: presentation implementation and sampled read-only browser validation complete; exhaustive behavioral/print parity remains pending.

This register accompanies `ipd-tesseract-visual-plan.md`. It records coverage and behavioral boundaries, not a claim of completed visual testing. No patient records or credentials belong in this document.

## Hard acceptance boundaries

- Presentation only. Keep route paths, navigation state, history behavior, props, callbacks, validation, dirty state, Redux operations, API/service code, payloads, permissions, flags and enabled/disabled conditions unchanged.
- Keep every existing field, filter, option, action, table value and conditional destination. No new More menu, expansion, sort, filter, drawer workflow or hidden column merely to match a reference component.
- IPD styling must not change OPD consumers, including shared patient-history, certificate, billing and print components.
- Reflow the same editor tree. Resizing must not remount forms, discard unsaved values, reset selections or restart assistant sessions.
- Preserve screen-preview/document separation: screen chrome and viewer fit may change; generated document content, paper size, pagination, margins, signatures, watermarks and configured output must not.
- Do not enable commented routes or feature-gated surfaces. A disabled or hidden action must stay disabled or hidden under the same condition.

## Route and surface inventory

All routes are relative to `/ipd` unless marked otherwise. Source route baseline is `src/App.js`; exact user-visible fields and controls still require per-screen before/after recording. Every row is **source inventoried**. Runtime sampling is summarized below; untested conditions remain pending.

| ID | Surface / existing route | Source anchor | Contract / coverage requirement |
| --- | --- | --- | --- |
| S01 | Shared list shell and sidebar/top bar | `pages/ipd/HomePageLayout.jsx`, `components/IPDHeader.jsx`, `components/IPDNavBar.jsx` | Retain clinic selection, destinations, active states and role/iframe/hospital/permission conditions. Preserve 72px clinical offset unless coordinated as presentation. |
| L01 | `inPatients` | `pages/ipd/inPatients/` | Same row identity, filters, table values, actions, pagination and admission navigation. |
| L02 | `approveToDischagePatients`, `dischargedPatients`, `intimate-discharge`, `discharge-planned` | `src/App.js` list routes | Preserve existing spelling/URLs, hospital-specific states, discharge operations and selected records. |
| A01 | `add-admission`, `patient-admission`, `create-admission`, `add-new-patient` | `pages/ipd/createAdmission/`, `patientAdmission/` and routed components | Same lookup choices, form defaults, required fields, validation, registration/admission requests and save boundaries. |
| W01 | `ward-bed-management` | `pages/ipd/wardAndBedManagement/` | Retain ward/bed menus, capacities, selection, disabled states and existing dialogs; no operational changes. |
| D01 | `discharge-config` | `pages/ipd/dischargeSummary/DischargeLookupConfig.jsx` | Keep lookup edit permission and values. |
| B01 | `billing-history` | `pages/ipd/billing/IpdBillingHistory.jsx` | Same billing row data, filters, payment/print/receipt actions and history. |
| P01 | `patient-details` | `pages/ipd/patientDetails/patientDetails.jsx` | Remote patient layout plus 12 source menu entries; retain order, patient/admission context, role/flag filters and header CTAs. |
| F01 | `patient-details/assessment-form` | `pages/ipd/assessmentForm/AssessmentsForm.jsx` | Preserve section configuration, required content, autofill, customization, close confirmation and save. |
| F02 | `patient-details/progress-notes` | `pages/ipd/progressNotes/progressNotes.jsx` | Preserve save/submitting locks, rich-text values, autofill, customization and close confirmation. |
| F03 | `patient-details/consultant-notes` | `pages/ipd/consultantNotes/ConsultantNotes.jsx` | Same clinical editor and actions, permission conditions, medication/investigation controls. |
| F04 | `patient-details/ot-notes` | `pages/ipd/otNotes/OtNotes.jsx` | Same operative sections, team controls, notes and save/close contracts. |
| F05 | `patient-details/cross-referral` and `/consultant-notes` child | `pages/ipd/crossReferral/` | Preserve referral status, specialty/doctor inputs, date/time serialization, cancellation and consultant response. |
| F06 | `patient-details/discharge-summary` | `pages/ipd/dischargeSummary/DischargeSummary.jsx` | Preserve draft/history/approval/revoke/revision/lock state, medication and discharge values. |
| T01 | Progress, consultant, OT, cross-referral timelines and read-only cards | Corresponding clinical module directories | Retain every entry, date filter, author, version, note content and existing edit/print/download action. |
| C01 | `patient-details/lab-results` and workspace Lab Results | `pages/ipd/labResults/` | Preserve supported lab modes, units, ranges, flags, date selection and report links. |
| C02 | Workspace Medical Records | `pages/ipd/medicalRecords/IPDMedicalRecords` | Existing upload/view/delete and document types retained. Standalone `/patient-details/medical-records` route is commented out: do not activate. |
| C03 | Workspace Activity Logs | `pages/ipd/patientDetails/components/ActivityLogs.jsx` | Same log records, search, ordering and attribution. |
| C04 | Workspace IPD Billing | `pages/ipd/admissionBilling/AdmissionBilling.jsx` | Preserve financial controls, amounts, advances, callbacks and hospital exclusions. No billing writes in visual audit. |
| C05 | Workspace OPD Visit History | Shared `src/pages/PatientDetails.js`, rendered with `isIPD={true}` | Restyle only IPD host; standalone OPD rendering and data fetching remain unchanged. |
| C06 | Workspace Certificate | Shared `components/medical_certificate/CertificateDetails.js` | Keep feature flag, existing create drawer trigger and certificate options; global shared styles unchanged. |
| V01 | `admission-assessment/preview`, `progress-notes/preview`, `consultant-notes/preview`, `ot-notes/preview`, `cross-referral/preview` | Preview components routed in `src/App.js` | Compact viewer chrome only; same PDF data, paper, printing, download and settings round trip. |
| V02 | `discharge-summary/preview`, `discharge-summary/share-preview/:patientId/:admissionId`, `discharge-summary/share-preview/:patientId` | `PreviewDischargeSummary.jsx` | Retain draft watermark, historical edition selection and approval/permission-specific print restrictions. |
| V03 | Six existing `*/configure-print-settings` routes | `src/App.js`, shared `PrintSettings`, discharge `ConfigurePrintSettings` | Preserve settings values, persistence and output generation. Screen controls may reflow. |
| X01 | Existing Dr Agent/Agent Alex/voice/SnapRx auxiliary surfaces | `pages/ipd/doctorAgent/` and clinical hosts | Preserve recording/session/API behavior and all controls. Audit portals and assistant-open editor width. |
| X02 | `snap-rx`, `snap-rx/preview`, `snap-rx/digitise`, restricted `snap-rx/mobile-upload` | Existing IPD SnapRx components | Preserve restricted-upload auth, selected admission, file handling and review operations. |
| X03 | `patient-details/tab-rx`, `patient-details/tab-rx/review` | `pages/ipd/tabRx/` | Preserve WriteNotesGate, canvas geometry/coordinates, handwritten export, draft persistence and review operations. Do not scale drawing coordinates through global CSS. |
| X04 | `neo-captures`, `neo-captures/:captureId` | Existing Neo captures components | Keep source/session selection and capture actions unchanged. |
| X05 | `nhcx` | `pages/ipd/nhcx/` | Preserve navigation allowlist, cashless wizard steps, consent and request contracts. No claim/payment mutation during visual audit. |
| X06 | `research-dashboard` | Existing routed Research Dashboard | Preserve filters, values and existing actions; no added data access. |
| R01 | `cross-referral-patients` redirect | `src/App.js` | Keep redirect to `/ipd/inPatients` with replace behavior. |

Patient workspace menu baseline (`src/utils/locale.js:2700`): Admission Assessment, Progress Notes, Consultant Notes, OT Notes, Cross Referral, Lab Results, Medical Records, Activity Logs, IPD Billing, Discharge Summary, OPD Visit History, Certificate. `patientDetails.jsx` filters Certificate by feature flag and Billing by GenX integration. These conditions are part of parity.

“Mission Assist” is not a verified literal label. Admission Assessment and existing assistant surfaces are included separately; exact label mapping remains unverified.

## Shared and routed-out boundaries

| Boundary | Verified source evidence | Required treatment |
| --- | --- | --- |
| Remote clinical shells | `src/shared/remoteComponents.js` loads `shared_ui/components`: `PatientDetailsLayout`, `LayoutWithMenu`, editor/table/card primitives | Do not modify remote defaults or loader/auth/AI callbacks. Use supported local presentation wrappers. Runtime remote DOM remains to be inspected. |
| Root scope | `HomePageLayout` does not contain standalone patient forms/previews | Apply explicit presentation scope to all intended IPD families, including portal content; do not change routing or authorization. |
| Shared certificate preview | `CertificateDetails.js` navigates to `/certificate_print_view` | This shared route is outside `/ipd`. Keep OPD baseline untouched; record as routed-out shared output unless explicit contract-safe IPD provenance exists. Do not globally theme it for coverage. |
| Billing output | `AdmissionBilling.jsx` opens configured doctor portal `/opd-bill` | Preserve URL construction and behavior. External/shared output is not implicitly covered by local IPD CSS. |
| Shared OP history | `patientDetails.jsx` embeds `<PatientDetails isIPD={true}>` | IPD-only styles/opt-in presentation; OPD history outside IPD unchanged. |
| Body portals | DoctorAgentPanel, TabRxEntryCard/TpMenu, pendant cards/notices; Ant dropdowns/drawers | Explicit IPD portal identity or supported popup class/host; check clipping, focus and route-exit cleanup. Avoid global `.ant-*` overrides. |
| Top bar offsets | Seven form hosts pass `headerOffset={72}` | Keep offsets aligned with actual rendered top bar; no editor overlap or dead space. |
| Rich text wrapper | `remoteComponents.js:108–155` injects magic-pen callback and voice-AI flag props | No callback, context or flag changes when restyling. |
| Print fallback | `progressNotes/utils/helper.js` captures an HTML element to A4 via html2pdf | Screen-only CSS must not leak into captured document layout. PDF-source unchanged alone is insufficient proof. |

## Verification checklist and evidence ledger

Statuses: **PENDING** = not verified; **SOURCE** = code inspection only; **PASS** = actual evidence recorded; **N/A** = justified exclusion. Never infer runtime parity from a CSS-only diff.

| Check | Status | Evidence / next check |
| --- | --- | --- |
| Baseline routes/menu/conditional boundary inventory | SOURCE | Sources above; exhaustive per-control screenshots and handler inventory still pending. |
| Backend/API/service/Redux/permission/flag files unchanged | SOURCE | Implementation checkpoint: no changes under src/api, src/redux, src/utils, src/hooks, src/shared, package.json or package-lock.json. Repeat against final changed paths. |
| JSX control count, labels, options, values and callbacks unchanged | PENDING | Compare semantic JSX diff; allowed class/style/data attributes only unless separately reviewed. |
| Document source/export/settings contracts unchanged | PENDING | Diff PDFGenerator, print/download helpers, React-PDF documents, settings and serializers; test synthetic multi-page output. |
| All screen families visually covered | PENDING | Every row above needs actual rendered evidence or an explicit exclusion; list-page proof does not cover clinical/remote forms. |
| Desktop and portrait/landscape geometry | PENDING | 1440x900, 1366x768, 1280x800, 1180x820, 1024x768, 820x1180, 768x1024; narrow fallback and zoom. |
| Action reachability and data completeness | PENDING | All existing controls usable; no hidden columns/labels/focus rings; horizontal table scrolling documented when needed. |
| Form state through resize/assistant open | PENDING | Synthetic unsaved values survive resize and panel reflow; focus/selection remains; same component identity. |
| Dropdown/dialog/portal behavior | PENDING | Keyboard/touch opening, outside click, Escape hierarchy, disabled actions, nested overlays, route exit. |
| OPD leakage | PENDING | Compare standalone OPD and shared views before IPD, while applicable, and after returning from IPD; ensure root markers/styles clean up. |
| Clinical lifecycle conditions | PENDING | Synthetic editable/read-only/draft/approved/history/billing-cleared/discharged states; same visibility and disabled predicates. |
| Final application build | PENDING | Parent owns build evidence; this reviewer does not run builds. |

### Concrete final diff review

Run from the repository root, comparing against `69d3d75dc`:

```sh
git diff --name-status 69d3d75dc
git diff --check
git diff --numstat 69d3d75dc
git diff 69d3d75dc -- src/App.js src/shared/remoteComponents.js src/api src/redux src/utils/locale.js src/utils/genxPrivileges.js src/hooks/usePermission.js src/config.js src/EnvironmentConfig.js package.json package-lock.json
git diff 69d3d75dc -- src/pages/ipd/utils/printDownload.js src/pages/ipd/progressNotes/utils/helper.js src/components/PDFGenerator src/utils/printSettings.js
```

For changed JSX, inspect each addition/removal of `on*`, `value`, `default*`, `disabled`, `readOnly`, `required`, `name`, `type`, `key`, conditionals, children ordering, routes, render callbacks and request invocations. Preserve native control event semantics if a UI primitive is adapted. A changed `type` may turn a harmless button into a form submit; a changed `key` may erase a draft.

Review SCSS/CSS for broad selectors, `display:none`, `overflow:hidden`, transforms/zoom, canvas dimensions, forced heights, fixed positioning, `pointer-events`, `order`, specificity escalation, global token overrides and print media leakage. This is a manual audit list, not a claim that each property is always forbidden.

## Review log

- 2 December 2026: initial source inventory and risk review completed. No source edited by this reviewer. No browser/build/API or live patient mutation performed. This document is the reviewer's only owned file.
- Initial implementation checkpoint: reviewed seven clinical-form JSX diffs and six preview JSX diffs. Changes at this checkpoint were presentation data attributes only; no handlers, conditions, request code, field options or document-generation props changed. New clinical styles target editable markers and preview styles target screen chrome. This is a source-level checkpoint, not final or runtime parity approval; CSS/remote DOM, portals and print fidelity remain pending.

- Root/shell checkpoint: `App.js` adds a stable presentation wrapper without changing routes or guards. `HomePageLayout` adds structural presentation markers; patient table changes horizontal sizing from fixed 1300px to max-content. No source-level functional discrepancy identified at this checkpoint. `git diff --check` passed. Clinical agent confirmed installed token names/fallbacks, with structural field-width budgets and guardbook hit-area dimensions distinguished from tokens. No runtime parity approval is implied.


## Final implementation checkpoint — 2 December 2026

- **PASS — compilation:** development server compiled successfully; all 24 changed/new JS/JSX sources parsed, all six presentation SCSS modules compiled, and every referenced Tesseract variable exists in the installed package. `git diff --check` passed.
- **SOURCE — behavior:** normalized AST comparison of 23 tracked JS/JSX changes found only presentation imports/attributes/wrappers and table scroll sizing. The remaining HomePageLayout difference was manually reviewed: fragment replaced by a marked shell div; conditional rendering and children are unchanged. No API, Redux, hooks, permissions, shared components, dependency manifests, PDF generators or print helpers changed.
- **PASS — sampled geometry:** list at 1366/1024/768/390 widths has no document horizontal overflow. Table overflow stays inside its scroller. Desktop patient-workspace sampling covered all twelve menu entries. Portrait sampling covered assessment, progress, discharge, records and logs. Typed progress form checked at 1366 and 768 without saving.
- **PASS — sampled typography:** computed workspace hero title uses private Mulish, 20px, weight 500. Timeline/empty-state legacy Poppins descendants were corrected after computed-style inspection. UI weights use regular/medium; authored notes and rendered PDF pages are intentionally excluded.
- **PASS — portrait PDF fit:** discharge canvas source aspect ratio 0.70749, displayed ratio 0.70729 (rounding difference); no page overflow. Summary tracker stacks above the viewer on portrait tablets.
- **PASS — route scope smoke check:** non-IPD `/our-offerings` has zero IPD presentation markers. This is not an exhaustive OPD visual comparison; this UAT branch is IPD-focused.
- **SOURCE — body portals:** IPD-owned list menus/drawers/modals, date picker, clinic selector and entry-mode menu receive explicit popup classes. Exhaustive nested-overlay/keyboard parity remains pending.
- **PENDING — remaining coverage:** standalone preview routes, multi-page exported output comparison, all role/permission/clinical lifecycle states, unsaved form-state resize, assistant sessions and every auxiliary route. Shared routed-out print/billing pages remain excluded as documented above.
- **Environment caveat:** read-only automated browser checks required a browser-only Moengage stub because the existing analytics initialization could fail on `add_unique_user_id`. Application analytics code was not modified. Saved preview authentication was used without persisting credentials in source or documentation.

The earlier ledger records the original exhaustive acceptance checklist. The checkpoint above supplies evidence only for the named checks; it does not convert untested rows to PASS.


## Visual-feedback correction checkpoint

This checkpoint supersedes the first pass's blue banner and minor shell-only styling. Actual Tesseract Header, HeroBanner, InputBox, Button, DataCell and navigation icons are integrated into local IPD hosts. Remote patient/form rails and read-only section wrappers receive scoped component adapters. The existing table sorting engine is retained deliberately; all original columns, row actions, comparator functions and onChange callbacks remain.

Runtime checks: list at1773/1366/1024/768 widths; header62px, hero120px, zero document overflow. List table fits desktop widths; tablet uses internal scroll. Search/clear, doctor filter opening, ascending/descending sort and View Details navigation passed. Remote patient workspace has12 menu entries, independently scrollable; editable tablet rail fixed at34px icon chips with whole-word label wrapping. Read-only assessment section cards visually checked. No live writes.30 JS/JSX parses,11 SCSS compilations and development build passed. Independent review found and resolved inline DataCell truncation; confirmed callbacks, options, permissions and PDF code unchanged.

Remaining unverified conditions from the prior ledger still apply; these checks do not certify every remote form variant, role state or exported document.


## 2026-12-03 — table, filter and header correction

Matched IPD table headings to Tesseract 12px/500 secondary text on slate-100; body controls use 14px/400 Inter. Corrected legacy overrides on solid-primary labels, clear-filter actions, borderless tonal applied chips, and profile initials. Shared search fields now retain their control height in billing as well as patient lists. Date labels shorten at tablet widths while retaining the full accessible name; the invisible RangePicker anchor no longer leaks text behind the trigger.

Browser evidence: 1663, 1366, 1024 and 768px widths have zero document horizontal overflow. Desktop table fits at1366; tablet table scrollLeft advances300px inside its container. Touch emulation confirms clinic/profile/search controls44px; desktop clinic/profile36px. Live Apply label and nested text are white; Clear Filter uses the error token; avatar text is slate-700 against slate-200. Applied doctor selection and Clear all pass. Auxiliary checks covered ward search/sort, bed status, billing search/status/tabs; billing row actions were source-checked because the available bill dataset was empty. Research remains role-gated, and not every clinical route has been browser-tested in this pass.

Validation: six applied-filter interaction tests pass using the temporary optional-canvas exclusion hook (the machine lacks canvas.node); development compilation and git diff whitespace checks pass. No backend contracts, permissions or persistence callbacks changed in this correction. No clinical records were edited during browser checks.


### Follow-up: selected icons and toolbar behavior

Main IPD navigation now passes active state to Tesseract TPIcon (`bulk` selected, `linear` idle). Federated patient/form layouts expose no icon renderer, so an IPD-only visual portal adapter replaces their image glyphs with TPIcon while retaining the original navigation buttons, callbacks, editable dots and role visibility. Verified patient section changes and structured Progress Notes section selection without entering/saving data.

All four list-toolbar controls measure36px. Combined search+doctor+ward+date produced4 applied chips; isolated removal preserved3; Clear all removed all4. Open replaces View Details, with a right-facing chevron and the original navigation callback. Six filter interaction tests continue to pass (temporary optional-canvas exclusion as above).


### Follow-up: fixed table chrome, neutral rail, and discharge runtime

Patient and ward tables retain header position after300px vertical scroll at desktop/iPad widths; shell scroll remains0 and page horizontal overflow0. Header vertical padding6px. Billing viewport/tab checks pass with empty data; actual billing-row scrolling and role-gated Research/Neo remain source-verified. Open action padding is12px each side. Toolbar controls are uniformly36px, applied count badges use blue-100/blue-700 and500 weight, and duplicate applied-bar bottom margin was removed.

Patient/form sidebars now use white80px rails with11px labels; patient back-button column is also80px with matching divider. Discharge Config resolves to the supplied Tesseract settings/setting glyph, varying linear/bulk only.

Corrected an introduced undefined showWardFilter reference in four discharge-list tableFilter adapters; explicit true matches their existing toolbar default. All modified JavaScript passes no-undef; Discharged Patients browser render and ward dropdown pass without ReferenceErrors.

Typography correction: reference HeroBanner titleSize=sm is18px/1.15 (not plain Page title20/28). Hero and patient-section chrome corrected; rendered main heading verified Mulish18/500/20.7, table heading Inter12/500/18, table/input/dropdown Inter14/400/20, sidebar11px. Medium500 retained instead of reference default700 per the explicit no-bold instruction. Authored document/rich-text font weights remain unchanged.

## Admission Assessment and exact-reference typography (latest pass)
Live HMS Patient Registration inspection confirmed Mulish18/700 banner, Inter14/600 CTA, Inter12/600 table headers, Inter12/400 search with slate-400 placeholder, clinic13/500 and profile13/600. Latest user request for exact matching supersedes earlier no-bold restriction. Added genuine600/700 font files, restored these weights, and replaced the list empty illustration with a Tesseract tonal icon without adding actions.
Admission Assessment preview/edit styles now have dedicated screen-only classes: neutral12px-radius cards,14px/600 card titles,12–16px spacing, wrapped responsive field groups, and compact editor furniture. No field/save/permission/print handlers edited. JSX/SCSS and whitespace checks passed. Final desktop/iPad render verification remains pending after the interrupted session stopped the dev server/test browser; server restarted and rebuilding. Do not claim latest assessment screenshots verified.

### Resumed validation
Preview server restored and compiled. Live typography now matches measured reference: hero18/700, table headings12/600, CTAs14/600, search12/400. Corrected remaining table/card title specificity. Admission Assessment preview checked with sparse and denser existing data at1366 and768: cards12px radius, title600, no horizontal page overflow. Fixed tablet patient header wrapping over banner/sidebar by keeping62px header and horizontally scrollable detail chips. Combined4 filters, removal→3, clear→0, uniform36px controls, Open navigation, active bulk icons and Discharged Patients rendering pass. Six applied-filter tests pass. Existing assessment entries tested expose no edit control under their edit-window rules; latest assessment edit styling remains source-checked, not a live edit/save verification. No records saved or permissions bypassed.


### Resumed form and auxiliary-screen refinements — 3 December 2026
- Attached shared editable SectionCard styling: violet fade, soft outline, no header divider; preserves editor trees and field callbacks. Godbook is the user's terminology; no file with that name was located in the supplied TP_Hims tree, so installed SectionCard and registration source were inspected.
- Added patient initials/circular avatar and available UHID/Patient ID display via the remote-header adapter. Patient switching remains unimplemented pending an authorized list and admission-state transition contract.
- Shared writing metadata uses a Tesseract period selector; canvas initial fit now measures both available axes rather than window width alone. Landscape rotation remains unimplemented because stroke coordinates/export need a tested transform, not a CSS rotation.
- Discharge configuration now uses a hero and tabbed editable tables, retaining existing load/save/add/remove handlers. No configuration or clinical data was saved during this pass.
- Added scoped ward/billing table and selected-card refinements, reduced ward summaries, and aligned Tatva Pendant filter-bar insets.
- Validation: integrated JSX parsing, SCSS compilation and git diff whitespace checks pass; existing applied-filter suite passes 6/6. Live desktop/iPad verification of this latest pass is pending: local browser bridge timed out and isolated preview navigation did not complete. Do not treat static checks as visual sign-off.
