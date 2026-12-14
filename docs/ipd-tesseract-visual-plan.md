# IPD Tesseract visual transformation plan

Date: 2 December 2026  
Branch: `codex/ui-enhancement`  
Baseline: `origin/ipd-dev`, `69d3d75dc`  
Status: IPD-scoped presentation implemented; sampled browser checks completed. Remaining parity checks are recorded in the companion register.

## Objective and boundaries

Make the complete existing IPD experience visually consistent with the HMS V3 Tesseract system and usable on compact desktops and iPads in both orientations. Reduce oversized decorative space; improve hierarchy, alignment, content density and touch usability. Preserve all functionality.

Hard constraints:

- No backend, API, payload, service, permission, feature-flag, business-rule or data-model changes.
- No added or removed options, fields, tabs, filters, actions or workflow steps. Preserve conditional/disabled choices as well as visible ones.
- Preserve routes, browser history, callback contracts, defaults, validation, dirty-state behavior, loading/error handling, save/cancel/approval behavior and existing keyboard behavior.
- OPD is outside scope. OP visit history, certificates and medical records displayed inside IPD may receive an IPD-scoped presentation only. Their OPD consumers retain their existing presentation and behavior.
- No live patient writes, billing transactions, voice-session initiation or discharge actions during visual auditing. Use synthetic fixtures for interactive parity checks.
- Screen preview changes must not change the generated print/PDF content, pagination, signatures, margins or print settings.
- Do not mechanically transplant HMS features such as new More menus, filter chips, sorting, expand controls, collapsible summaries or dialog-to-drawer conversions. They are not authorized additions simply because the kit provides them.

## Sources of truth

HMS V3 reference root:
`/Users/shyamsundar/.codex/worktrees/ambulatory-uat-release/gen-hims-v3-ambulatory-ui`

1. `HIMS-Frontend/radt-frontend/src/tesseract-kit/README.md`: presentation-only contracts, tokens, component/scaffold conventions, pane-fill rules.
2. `HIMS-Frontend/radt-frontend/src/tesseract-kit/table/README.md`: table structure, responsive container tiers, touch and keyboard guidance.
3. `HIMS-Frontend/radt-frontend/src/tesseract-kit/page/page.module.css` and `PageCard.jsx`: actual hero/card/typography implementation.
4. `.agents/skills/radt-workflow-review/references/interaction-patterns.md`: later owner preferences, table-fit target, rendered-geometry checks.
5. `docs/claude-handoff-20261130/START-HERE.md`: consistent control heights, stroke, radius, spacing and scroll containment.

Precedence: this user's current scope > applicable repository instructions > HMS reference conventions. The older landscape-only tablet scope does not apply to this request. The separate ZYDOC orange/Mont theme is not the reference.

Compatibility: HMS uses Tesseract 1.1.0; this checkout uses 1.0.6. Inspect installed exports, props and tokens before adaptation. Do not upgrade the application-wide package or override its global token stylesheet as part of this visual task.

## Verified source findings

| Finding | Source | Consequence |
| --- | --- | --- |
| Global `.sub-header` is defined with 170px and 200px fixed heights, 32px padding and hardcoded Poppins 24/32px headings | `src/pages/ipd/components/SubHeader.scss`; `src/pages/ipd/inPatients/components/SubHeader.scss` | Oversized banners; conflicting load-order-dependent geometry; no coherent responsive typography |
| One hero rule contains invalid `gap: -203px` | `src/pages/ipd/components/SubHeader.scss` | Alignment is not governed by a valid spacing rule |
| Patient column minimum is 200px; many other columns are at least 180px; body cell padding is 18px 12px | `src/pages/ipd/inPatients/InPatients.scss` | Ordinary tables consume more width and height than the tablet workspace offers |
| Progress-note fields use `calc(33% - 28px)` and large margins with incomplete narrow-grid changes | `src/pages/ipd/progressNotes/` | Field alignment and useful editing space degrade in narrow containers |
| Consultant preview attribution includes 363px minimum width and oversized avatar/line spacing | `src/pages/ipd/consultantNotes/ConsultantNotesPreview.scss` | Preview furniture competes with the clinical document |
| `HomePageLayout` covers list/dashboard routes, not all standalone patient forms/previews | `src/App.js`; `src/pages/ipd/HomePageLayout.jsx` | A fix scoped only to this layout misses much of IPD |
| IPD shell uses shared `.portal-header` and `.SidebarDoctor` selectors | `src/pages/ipd/components/IPDHeader.jsx`; `IPDNavBar.jsx` | Global fixes risk OPD regressions |
| PatientDetailsLayout, LayoutWithMenu and several editors/tables are remote components | `src/shared/remoteComponents.js` | Local Tesseract installation alone does not control clinical shells; inspect real remote APIs and DOM |

These are source findings, not a claim that every screen has been browser-tested. Record measured browser evidence separately.

Baseline evidence status: the preceding setup verified a successfully compiled app and an authenticated IPD patient list. In this planning pass, both the in-app browser inspection and automated multi-viewport audit timed out. Fresh desktop/portrait/landscape geometry and screenshots are therefore pending; no numerical improvement or full-screen visual compliance is claimed.

## Design rules for IPD

### Shell, hero and hierarchy

- Reuse the Tesseract hero and overlapping white card composition with one intentional interior padding layer.
- The HMS implementation uses a 120px hero, 42px action line and 52px overlap, placing the card about 84px into the page. Use this as a verified reference, not an unconditional fixed height for every viewport.
- Match heading/body font, size, weight and line-height tokens; remove competing local typography inside the IPD scope.
- Let title/action content determine required height at narrow widths and text zoom. Avoid clipped labels, accidental horizontal page scroll or large empty banner regions.
- Compact the existing sidebar and top bar using consistent spacing and active/focus states; retain every destination, clinic selector and existing role/iframe condition.
- Keep glyphs optically aligned and readable; compact surrounding whitespace instead of shrinking interaction targets. Use known Tesseract icons with visible labels/accessibility names.

### Forms, timelines and assistants

- Adapt existing full-page forms as full-page forms and existing dialogs/panels in place. Keep navigation and save boundaries unchanged.
- Build consistent section headings, field label spacing, helper/error text and form action alignment using existing Tesseract primitives and CSS Modules.
- Base field grids on available container width, including the space consumed by patient navigation and assistant panels. Move from multiple columns to fewer columns without changing semantic field order.
- Standardize timeline date markers, card padding, author metadata and action alignment while retaining all entries, versions and controls.
- Keep patient identity/context available as content scrolls; avoid multiple competing sticky regions that leave too little editor space.
- Resize existing assistant panels and their visual chrome without touching microphone permissions, recording, requests, session state, generated content or apply/save flows.

### Tables and filters

- Inventory every current column/filter/action before changing layout. Retain values, ordering, permissions, handlers, filtering scope and pagination semantics.
- Allocate width by meaning: patient identity, operational state, identifiers, time and existing next actions. Wrap deliberately and reduce wasteful padding.
- Do not hide columns, clip values, shrink all text or add detail-expansion controls to force fit. Use an explicit horizontal scroller where essential data cannot fit.
- Use the same Tesseract control-height/radius/border tokens across search, dropdowns and date controls. Align the actual rendered glyph and text baselines.
- Prefer one toolbar line where it fits. At portrait widths or enlarged text, allow a deliberate second row with the same existing controls rather than clipping or adding a new filter interaction.
- Use the HMS table-fit target: at least 90% of reviewed ordinary tables fit compact desktop widths; count actual tables/views and document exceptions. Tablet data completeness takes priority over a forced fit.
- Preserve touch access: reference action hit areas are 44px, touch rows at least 48px; verify which installed tokens implement these. Full identities must remain accessible without hover-only interactions.

### Previews and scroll behavior

- Separate responsive screen viewer/chrome from the printable document. Fit the existing document to available width without changing the PDF/print source geometry.
- Compact surrounding patient metadata, title/action bars and blank margins. Retain every existing preview, history, share, download, print and approval control.
- Prefer one clearly owned content scroller. Use measured available height rather than a list of guessed `100vh - Npx` calculations.
- Carry forward HMS pane-fill fallback: if viewport width/height is under 640px, or fixed chrome leaves less than 240px of usable rows, allow normal page scrolling. Validate against actual existing shell behavior.
- Preserve focus visibility, menu clipping boundaries and first-Escape dismissal of nested popups.

## Complete scope register

| Workstream | Coverage |
| --- | --- |
| IPD shell | Sidebar, top bar, clinic/profile area, hero, card, titles, navigation and responsive scroll |
| Lists | Inpatients, discharge queues/configuration, discharged patients, ward/bed management, billing history and other existing IPD lists |
| Admission | Existing admission creation/editing, patient admission and Admission Assessment |
| Patient workspace | Patient summary/header, section navigation, tab layouts, shared toolbars and existing contextual actions |
| Clinical documentation | Progress notes, consultant notes, OT notes, cross-referrals and referral consultant notes |
| Timelines | Every existing note timeline, date filters, cards, versions, history and related action surfaces |
| Discharge | Discharge summary edit/read-only/view/preview, approval/history/versions and print-configuration screens |
| Clinical data | Labs, medical records, activity logs, IP billing, embedded OP visit history and certificates |
| Previews | Assessment, progress, consultant, OT, cross-referral, discharge and all associated existing preview/settings surfaces |
| Assistants | Existing Agent Alex, Dr Agent, voice-note/SnapRx side panels and their responsive editor relationships |
| Remaining IPD routes | Existing Neo captures, SnapRx, TabRx, NHCX and research dashboard routes; no enabling hidden features |

“Mission Assist” was not found as a literal source label. Include Admission Assessment and existing assistant surfaces in the audit; confirm the intended label during the screen walkthrough before claiming exact coverage.

## Architecture and implementation sequence

### 1. Freeze visual and functionality baselines

- Produce a route-to-screen register from `src/App.js`, patient workspace tabs and nested dialogs/previews.
- For each screen record all fields, column values, filters, options, action handlers, disabled/permission conditions and existing request contracts. Mark each retained in place or visually restyled; no unaccounted entries.
- Capture representative desktop/landscape/portrait screenshots and geometry, including long labels, empty/loading/error states and dense synthetic records.
- Map local versus remote components and print/export dependencies. Record remote/library versions where observable.

### 2. Establish an isolated IPD presentation layer

- Use an explicit IPD root/adapter for every IPD route family, including standalone forms/previews. Do not rely solely on `HomePageLayout` or global body styles.
- Use CSS Modules and narrowly scoped `data-*` attributes. Scope portal content explicitly using supported component APIs; do not assume a portal inherits its parent's CSS scope.
- Inspect remote component props before applying overrides. Prefer supported local wrappers and composition. If an essential change requires a remote component API addition, record that dependency rather than silently modifying shared remote defaults.
- Keep adapters presentation-only: no data fetching, transformed business state or replacement service logic.
- Seven clinical forms pass `headerOffset={72}`. If header geometry changes, update the corresponding presentation offsets together and verify sticky positions.
- Preserve component identity during responsive reflow: resizing must not remount editors, lose drafts, reset selection or restart assistant sessions.
- Inspect the HTML-to-A4 fallback in `src/pages/ipd/progressNotes/utils/helper.js` as well as PDF viewers. Screen CSS can affect DOM-captured output even when PDF component code is unchanged.

### 3. Implement the representative pilot

Pilot: Inpatients list plus one existing patient workspace and Progress Notes form/preview. This exercises shell, banner, filters, table, clinical form, timeline, assistant area and preview rather than polishing only the easiest list.

Exit criterion: matching Tesseract hierarchy and responsive geometry, complete option/handler parity, no OPD style leakage. Review actual screenshots and measurements before propagating the pattern.

### 4. Roll out by shared visual pattern

1. All list/queue/filter/table surfaces and admission screens.
2. Patient workspace and clinical forms: assessment, progress, consultant, OT, cross-referral and discharge.
3. Timelines, assistants and every form's previews/print-settings chrome.
4. Labs, medical records, activity logs, IP billing, embedded OP history and certificates.
5. Remaining existing IPD routes and conditional role states from the register.

Use small reviewable commits by pattern/module. Do not bundle unrelated cleanup, backend fixes or global dependency upgrades.

### 5. Independent acceptance and handoff

- Layout agent owns scoped visual implementation and evidence.
- Contract reviewer checks handler/option/permission/request parity; does not implement backend changes.
- Independent critic reviews rendered results and challenges long labels, dense tables, portrait views, nested popups, print fidelity and OPD isolation.
- Fix demonstrated issues and repeat affected checks. Maintain a coverage ledger; sampled screens do not establish complete IPD coverage.

## Acceptance matrix

Viewports: 1440×900; compact desktop 1366×768 and 1280×800; iPad landscape 1024×768 and 1180×820; portrait 768×1024 and 820×1180. Also inspect 200% text/zoom and a narrow 390px fallback without inventing a separate mobile workflow.

For each covered screen:

- Measured hero/title/action geometry, font tokens, input heights, icon centers, row alignment and actual available content width.
- No unintended page-level horizontal overflow. Table exceptions have an accessible scroller and documented reason, not hidden data.
- No overlapping/clipped labels, menus, focus rings, action buttons or sticky headers; all options remain reachable by keyboard and touch.
- All prior fields/actions/filters/options/conditions accounted for. Identical service endpoints, payload construction, permissions and callback wiring.
- Screen-only styling does not alter print/PDF output. Compare representative multi-page documents with synthetic data.
- OPD sample pages, shared medical records, certificate/history views and portal-based controls retain baseline appearance and behavior outside IPD.
- Repeat OPD checks after entering and leaving IPD to catch document-root theme changes and leaked portal styles, not only on a fresh OPD load.
- Existing build/checks pass; run meaningful contract tests when adapting controls. Use isolated fixtures for save/approval/billing behavior, never live writes for visual proof.

Completion means the full register has evidence or an explicit unresolved dependency, not merely a successful build or a visually improved landing screen.


## Implementation and validation — 2 December 2026

Implemented in `src/pages/ipd/presentation/`: stable route scope, shell/table styles, editable clinical-form styles, preview chrome, auxiliary surfaces, typography and explicitly opted-in popup styles. The latest user instruction takes precedence over heavier heading weights in the reference kit: interface body text uses Inter 400; headings use Mulish 500; actions use 400/500. No bold UI is introduced. Local licensed font assets use private IPD family names to avoid changing OPD fallback resolution. Superseded by the correction below: banners use the actual violet HeroBanner surface and white primary actions on dark surfaces.

Source hooks are presentation markers/classes. Existing options, callbacks, API calls, permission conditions and document-generation code remain unchanged. Generated clinical documents and clinician-authored rich text retain their content formatting; the surrounding interface receives the visual rules.

The authenticated local preview runs at `http://127.0.0.1:3000/ipd/inPatients`. Read-only browser sampling covered the patient list at 1366, 1024, 768 and 390 pixels, all twelve patient-workspace tabs, portrait tablet views, and the editable progress-note form. Main page horizontal overflow measured zero; wide tables retain internal horizontal scrolling. The discharge PDF canvas retains its original aspect ratio on portrait tablet. No records were saved or operational actions performed.

Development compilation, 24 JS/JSX syntax parses, six SCSS compilations, installed-token resolution and diff whitespace checks passed. Remaining checks include exhaustive role/clinical-state parity, standalone preview routes, generated multi-page output comparison and assistant-session behavior. Browser automation isolated an existing Moengage initialization failure with a browser-only stub; no analytics source was changed. This pass is not certification of those outstanding workflows.


## Component correction after visual feedback

The original pass did not achieve the required visible component match. Follow the implemented HMS V3 `PageHeader.jsx` (tone violet), not the older README's blue description. Three IPD local header hosts now use a shared actual Tesseract HeroBanner; remote headers use that component's violet surface formula. On-dark primary actions are white with blue-900 labels.

Actual Tesseract atoms now used: Header (62px), InputBox (search), Button (filters, create admission and row view), DataCell (patient identity) and registered navigation/action icons. List/table state, comparators, sort callbacks and loading remain on the existing Ant engine to retain their contracts. Its visual adapter follows DataTable row/header/metadata geometry; no new options, hidden columns or changed sorting behavior. Remote patient/form rails receive the SecondarySidebar violet treatment because their current API does not expose a replacement navigation renderer.

Read-only workspace cards use SectionCard's neutral surface and header/body spacing, scoped to remote card wrappers. Editable inputs and controls use matching borders, sizes, typography and focus treatment. Clinical contenteditable text and generated PDFs are excluded from interface typography overrides.

Verified after the correction: list headers62px, banners120px at1773/1366/1024/768; zero page overflow; list table fits1627px and1220px containers at1773/1366; retains internal scrolling at1024/768. Search value and existing clear action work; date sort toggles ascending then descending; doctor dropdown opens with14 existing checkbox choices. Patient detail entry action works; workspace retains12 entries. Tablet edit-form rail chips are34px square, long labels wrap, navigation scrolls; no inputs saved. Read-only assessment cards inspected in browser. Development compilation succeeds;30 JS/JSX sources and11 SCSS modules parsed/compiled. Independent contract review found no callback/option/sort changes and caught DataCell's inline truncation, which is explicitly reset in the IPD table adapter.
