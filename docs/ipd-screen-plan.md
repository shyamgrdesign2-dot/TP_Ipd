# IPD screen plan

Updated 3 December 2026. Branch `codex/ui-enhancement` (uncommitted, local only). Companion to `IPD-TESSERACT-CLAUDE-HANDOFF.md`.
Every screen below was opened read-only on the local build (doctor login, Apex Ortho Clinic) at 1366x900 before planning. The InPatients list was also opened at 1024x768, 768x1024 and 375x812.

## Rules for every row
- No service, API, payload, route, permission, validation, Redux or print change. No clinical save, print or export to test looks.
- Checks (C): 375x812, 768x1024, 1024x768, 1366x900, 1920x1080; zero page-level sideways scroll; text and icons pass contrast; keyboard focus visible; menus inside the viewport.
- State: D done, P partial, U untouched (before this pass).
- The user's latest words win over the Godbook: patient is `(F, 18Y)`; IPD forms stay routed pages; 36px list toolbar controls.

## Choices made (not asked, listed for review)
1. The IPD rail, the patient rail and the form rail stay one always-labelled 80px menu each. A peek or pin panel would add a second menu that shows nothing new. On phones each becomes one row that scrolls sideways with an edge shade.
2. One section card per menu section in every editable form. Inner groups are flat. Sections without their own chevron get one from the layout; fields stay mounted while collapsed.
3. Dates in tables stay `DD-MM-YYYY`: the same format is used by the filters and exports on these screens.
4. "Write Notes / Write Form / Write summary" buttons become "Stylus" (user, 3 Dec). The menu reads "Stylus" and "Type". The Written / Digital view switch stays.
5. Add New Patient opens the new prod sidebar (`src/pages/add-patient`, copied verbatim from `origin/prod`). Hospitals with Parent Link keep the routed form, because the sidebar has no parent link yet. The route stays.
6. Contrast: one root rule (`body span { color: #454551 !important }`, legacy global) causes dark icons and text on solid colours. It is neutralised once inside the IPD host, not per button.

## Shared pieces (built first)
| Piece | State | Gap seen | Change | Files |
|---|---|---|---|---|
| Contrast | P | Selected form-rail icon dark on blue; "Write Notes" in the hero white on white; "Created At" pale violet; "Advance Balance" pale on pale | Icons and labels inherit their control's colour; hero split button is white with blue text; pills darken | `IpdContrast.module.scss`, `IpdPresentation.jsx` |
| Top bar | D | 62px, fine | Keep | `IPDHeader.jsx` |
| IPD rail | P | Two menus share the `logout` icon; 375px loses 80px to the rail | Distinct icons; sideways row on phones | `IPDNavBar.jsx`, `IpdResponsiveRails.module.scss` |
| Patient rail | P | Progress, Consultant, OT share one icon | Distinct icon per entry; sideways row on phones | `ipdSectionIcons.js`, `IpdSidebarIcons.jsx` |
| Form rail | P | Labels cut ("Provisiona..."), seven identical icons, dark selected icon | Two-line labels, distinct icons, white selected glyph | `IpdFormLayout.*` |
| Hero | P | No purpose info | Info icon beside the title | `IpdPageHeader.jsx` |
| Container | D | White card over the hero, internal scroll | Keep | `IpdTable.module.scss` |
| Section cards | P | Consultant: some groups are cards, some are plain, inner editors repeat the gradient. Progress: card in card | One card per section | `IpdSectionCards.module.scss`, `IpdFormLayout.jsx` |
| Scroll edges | U | Nothing shows that a row or menu continues | Edge shades (HIMS `hscrollEdges`) | `ipdScrollEdges.js` |
| Empty states | U | Three different illustrations and sizes, two different card heights | One: large bulk icon, no tonal background, text, same actions | `IpdEmptyState.jsx` |

## Lists
| Screen, states | State | Gap | Change | Must survive | Files |
|---|---|---|---|---|---|
| InPatients | P | `MALE, 23y` on its own line; filters wrap to three rows and the pinned action column covers the names on phones; date trigger indented; kebab far from Open | `Name (F, 23Y)`; one filter row that scrolls; action column is compact on phones; "Dr." names | Four filters, chips, saved filters, infinite load, sort, every kebab item and its condition, billing state | `inPatients/**`, `IpdTable`, `IpdFilters` |
| Discharged Patients | P | Discharged On hidden under the pinned column at 1366 | Tighter widths | Discharge type, remarks popover | same |
| Discharge Queue, Planned, Intimate | P | Role-gated; not visible for this login | Same shared table | MAHE / Zydus conditions | same |
| Loading, empty, error | P | Table spinner; empty icon on a tonal tile | Skeleton rows; bulk icon only | Texts | same |
| Drawers: admission details, transfer ward, cross consultation | U | Legacy drawers | Header, bold close-square, spacing, asterisks | Fields, payload, success callbacks | `inPatients/components/*Drawer*` |

## Ward and beds
| Screen | State | Gap | Change | Must survive | Files |
|---|---|---|---|---|---|
| Wards | P | Table column labels in four tones; header action mix | Calm tiles; consistent sort icon; pinned action | Counts, sorts, add ward or bed | `wardAndBedManagement/**` |
| Beds of a ward, add beds drawer, block dialogs | P | Drawer not reviewed at tablet | Header, rows, asterisks, close icon | Codes, statuses, menu conditions | same |

## Billing
| Screen | State | Gap | Change | Must survive | Files |
|---|---|---|---|---|---|
| IPD Billing History, Advance Deposit | P | Doctor filter 18px text; "No data" default art; summary tiles | Same 36px controls; IPD empty state | Tabs, tiles as filters, download, Form 3C | `billing/**`, IPD-gated `opdBilling` parts |
| Patient IPD Billing | P | Advance chip floats left in the hero, pale text | Right-aligned, readable | Create bill, advance | `admissionBilling/**` |

## Admission
| Screen | State | Gap | Change | Must survive | Files |
|---|---|---|---|---|---|
| Create New Admission, edit, embedded | P | Back icon invisible on the hero; page-in-page grey card; "Add New Patient" leaves the page | Visible back; one card per section; new patient sidebar over the page | URL hand-over, validation, NHCX embed, payload | `createAdmission/**` |
| Add New Patient (route) | U | Form covers the hero title | Spacing; kept for Parent Link hospitals and deep links | Everything | `addNewPatient/**` |
| Add admission, patient admission (Zydus) | U | Flag-gated | Same shell | Everything | `patientAdmission/**` |

## Patient workspace (12 entries)
| Entry | State | Gap | Change | Must survive | Files |
|---|---|---|---|---|---|
| Header | P | Consultant without "Dr." | Keep identity; "Dr." once | ABHA, ward, admitted | `IpdPatientIdentity.jsx` |
| Admission Assessment preview | P | Clipped decorative avatar; pale date pill | Plain icon; readable pill | Written / Digital / Digitize, toolbar | `IpdAdmissionPreview` |
| Progress timeline | P | Invisible hero button; double border on the date filter; toolbar covers card footers; violet on violet | Fixed CTA; one border; bottom clearance; neutral day card | Day groups, order, edit window | `IpdProgressPreview` |
| Consultant, OT, Cross Referral timelines | P | Copy "Cross Referralfor"; empty art | Space fixed; shared empty state | Same as above | timelines, `WriteNotesEmptyState` |
| Lab Results, Medical Records, Activity Logs | P | Empty art differs; logs table has no container rhythm | Shared empty state; table spacing | Data, upload, search | `labResults/**`, `medicalRecords/**`, `ActivityLogs.jsx` |
| Discharge Summary | P | Switch sits in the hero; tracker tags square | Keep switch, tidy tracker | AI Smart Summary structure, version rules | `dischargeSummary` read-only |
| OPD Visit History, Certificate | P | Cards start over the hero with legacy type | Container only | OPD consumers unchanged | IPD host rules only |

## Editable forms
| Form | State | Gap | Change | Must survive | Files |
|---|---|---|---|---|---|
| Admission Assessment | P | Meds and lab search inset; heading said twice (Provisional Diagnosis) | Flat groups, one inset | Customise, autofill, save | `IpdAssessment` |
| Progress Notes | P | Card in card in General Examination | Flat groups | Autofill from previous | `IpdProgressForm` |
| Consultant Notes | P | Wide unit boxes, wrapped `:`; mixed cards | Intrinsic units, labels on one line | Progress Summary panel | `IpdConsultantForm` |
| OT Notes | D | Best of the set | Required marks in red | Dates, team pickers | `IpdOtNotes` |
| Cross Referral (request, consultation) | P | Fields in one row start at three heights; empty cards | Aligned grid | Status, date serialising | `IpdCrossReferral` |
| Discharge Summary | P | Wide unit boxes; patient tiles with clipped art; follow-up strip | Compact facts, intrinsic units | Drafts, approval, lock | `IpdDischargeForm` |
| Stylus editor and review | P | Landscape toggle and Pencil not proven | Chrome only, pointer maths untouched | Strokes, export, drafts | `tabRx/**` |

## Print preview and settings
| Screen | State | Change | Must survive | Files |
|---|---|---|---|---|
| Six previews, six print settings, share preview | P | Screen chrome only | Paper, margins, PDF source | `IpdPreviews` |

## Other IPD routes
| Screen | State | Change | Files |
|---|---|---|---|
| Discharge Configuration | P | Info tip instead of two helper lines; Save clear of the chat button; required marks; drag order is not offered by live, so none is added | `DischargeLookupConfig.jsx`, `IpdDischargeConfig` |
| Tatva Pendant list, detail | P | Body font and card height; shared empty state | `neoCaptures/**` |
| Research Dashboard | P | Role-gated; shared table rules only | `researchDashboard/**` |
| NHCX | U | Role-gated, own design; left as is | `nhcx/**` |
| SnapRx routes | U | Left as is this pass | `snapRx/**` |

## Open gaps carried from the handoff
Physical iPad keyboard and Pencil; canvas landscape toggle; patient switcher in the header (needs an authorised list and reset contract); login-dependent back logo; printed output comparison; role-gated screens need another login.

## Results

### Implementation

- Patient lists share the Tesseract table and filter presentation. Doctor and ward menus share applied state with their column-header triggers. Draft selections commit on Apply and are discarded on Escape. The table header stays sticky within the row scroller. Open uses the same 12px padding on both sides.
- The admin routes received narrower ward and bed actions, a responsive discharge configuration grid, contained billing tables, and the shared Tatva Pendant empty state. Patient billing creation was outside this pass.
- Patient previews keep their existing section and day structure. Progress, consultant, OT and referral timeline actions have accessible names and use the shared treatment. Activity Logs scroll within their table. Empty states reuse the IPD component.
- Editable forms distinguish outer section cards from plain inner groups. Folded fields stay mounted and leave the keyboard tab order while collapsed. The phone rail sits above the content and section navigation accounts for its height. Progress Notes can wrap a long autofill label without increasing the page width.
- The Stylus editor fits a page to its viewport and keeps a clinician's manually selected zoom when reopened. Fit to screen clears that preference. Writing tools and review divider expose keyboard controls.

### Desktop, phone and iPad-sized browser checks

- Checked geometry at 375×812, 768×1024, 1024×768, 1366×900 and 1920×1080. InPatients, Discharged Patients, Ward and Bed Management, Discharge Configuration, Billing History, Tatva Pendant and the typed Progress Notes editor had zero page-level horizontal overflow. The Progress Notes form itself had zero horizontal overflow.
- Discharged Patients rendered ten columns and three 36px filter triggers at each size. The reported `showWardFilter` error did not recur. Applying two wards and Last 7 Days exposed three applied filters. InPatients shared that state. Clear all on InPatients restored the toolbar, and a no-match search showed the empty result. Applying a custom date range showed the correct dates in the trigger and filter chip. Clear all removed that chip.
- Admission Assessment, Progress Notes, Consultant Notes, OT Notes, Cross Referral, Lab Results, Medical Records, Activity Logs and patient IPD Billing rendered their expected headings at 768×1024 and 1366×900 without page-level horizontal overflow. The Discharge Summary preview was checked at all five sizes with the same result. This was a layout smoke check with the available patient, not a record-state or role matrix.
- InPatients used a 400-weight search placeholder, equal 12px Open padding and a sticky table header. The table had scrollable rows while the document had zero vertical scroll in the checked desktop view. A sampled white hero CTA had a 10.87:1 foreground contrast ratio.
- On the typed form at phone width, the Vitals section aligned with the bottom of the sticky rail. Folding a section kept its fields mounted and made the collapsed contents inert.
- The Admission Assessment editor had zero internal or page-level horizontal overflow and a 52px header at all five sizes. Its Basic Info section had a gradient outer card with a 12px radius. The accordion control had a 0px bottom border.
- Typed Consultant Notes overflowed at 375px because its action group could not wrap. After the shared form toolbar fix it had zero form and page overflow at all five sizes. The typed Cross Referral request and Discharge Summary editor also had zero form and page overflow at all five sizes. Typed OT Notes had zero overflow at 375px, 768px and 1366px.
- In the live Stylus editor, Zoom in changed 49% to 59%. Reopening retained 59%, and Fit to screen restored 49%. The editor was closed without saving any clinical entry.

### Regression checks and outstanding coverage

- The final `REACT_APP_ENV=ipd` production build compiled successfully with source maps disabled. It wrote to `/private/tmp/ipd-production-final-eo0iMy` and did not replace the repository's `build/` directory. `git diff --check` passed.
- All six focused applied-filter tests passed. A targeted `no-undef` lint check passed for 120 changed or added JavaScript and JSX files. The narrow OPD smoke check rendered the OPD Billing heading and three tables outside the IPD presentation wrapper. Review confirmed the shared billing styles default to the OPD path for existing consumers. A separate before-and-after OPD visual comparison was not captured.
- Create Admission opened the approved production Add New Patient drawer with keyboard selection and closed it without creating a record. The six reused files remain verbatim copies of `origin/prod`. The production drawer has stricter name validation and a salutation-derived initial gender compared with the legacy routed form. The Parent Link route still uses its existing form. Live save was not exercised.
- The browser checks used one doctor login and emulated viewport sizes. Physical iPad Safari, Pencil, on-screen keyboard, the shared role-gated queues, Research Dashboard, and print and export output remain unverified. Device-specific canvas landscape and patient switching remain open as listed above. No clinical records were created or modified during verification.

### Populated Admission Assessment follow-up

- The reported typed assessment now uses one inset per section, a 42px section header, flat inner groups, and a compact author strip. The author image occupies a 24px slot. The existing footer metadata wraps without clipping its artwork. The same record's readable content measured 1,345px high at the reported desktop size, down from 1,977px before the change.
- Lab results render as a semantic table with one column for each report date. The test name and each date align with their corresponding values. Low and high results retain their direction indicators and use a darker Tesseract error color. Full Remarks wrap in the same cells. The lab regression test verifies different values in reports with the same date and clears stale results when the table is emptied.
- The medication table keeps all six columns, uses 14px body text and scrolls inside its own labelled, keyboard-focusable frame at phone width. Both tables fit at 768, 1024, 1366 and 1842px on the populated assessment. Keyboard scrolling moved the medication frame by 80px while the page stayed in place. The populated Consultant Notes table also fit at 768px after the shared change.
- All icons in the sampled typed record loaded. The author image had previously been hidden and the footer's decorative image was clipped by its positioning. In a second assessment, all four handwritten pages loaded and fit the iPad-sized viewer. Its Digital view rendered a section icon. The digital image error fallback was added for a failed image URL but was not triggered by the sampled record.
- Seven focused tests passed across the lab matrix and applied filters. The local development build rendered the final changes. This follow-up did not rerun the production build or invoke print, download, save or digitization. The prior production build result above applies to the preceding pass.

### Progress Notes and handwritten viewer follow-up

- The patient workspace keeps the existing day keys, timeline ordering, note actions and edit permissions. The Progress Notes styling tightens section and card spacing, adds a Tesseract calendar glyph to each day header, and uses dark 14px clinical text. Typed and digital notes can grow with their content. Handwritten notes retain their page viewer.
- On a populated day with two notes, the live preview fit both side by side at 768×1024 and 1024×768 without page-level horizontal overflow. The typed note's More actions opened from the keyboard and Escape returned focus to its button. The final grid rule reduces unused tracks for day groups with few notes.
- The Admission Assessment handwritten viewer extends to within 4px of the outer card at the reported desktop width and both iPad orientations. Scrolling to the end positioned the last page 9px above the floating controls in the desktop check. No records were edited or exported.

### UAT preview parity correction

- The user identified the deployed UAT preview as the visual reference. This supersedes the earlier flat-card and recoloring decisions for patient previews. Compact the existing section cards and timelines while retaining the UAT palette and clinical grouping. The original digital field layouts and assessment Lab Results renderer are back in use.
- Measured UAT on populated Admission Assessment, Progress Notes and Consultant Notes. UAT uses tinted section and day-group surfaces, the original author badges and the shared glass toolbar. The local styles now let those components own their visual treatment. Additional rules handle padding, narrow-width wrapping, table scrolling and rounded-edge clipping. The shared toolbar source and actions are untouched.

### Patient preview layout refinements

- The shared Filled By strip uses a leading violet gradient, a 40px minimum height and smaller labels. The populated Written preview measured 40px at desktop and iPad widths and wrapped to 54px on phone. Editable controls retain larger touch targets.
- The header now participates in the patient layout instead of reserving a fixed offset. The live banner started at the header edge at desktop and both iPad sizes. On phone, the compact horizontal patient navigation remains between header and banner. No page-level horizontal overflow was measured at the four tested widths.
- The shared handwritten viewer shows its page counter 8px from the top. Glass toolbar contents clip at the existing rounded edge. In Progress Notes the banner uses the 60px HMS title-row scale, the Stylus split button has square inside edges, the date is 16px, and the day actions have blue foreground, a tonal fill and a border. The author name and role use the same row where space permits.

### Consultant Notes compact preview

- The spacing rules are scoped to the Consultant Notes timeline. They reduce the filter inset, section gaps, examination list spacing, table cell padding and author-card padding. The existing card order, colors and glass toolbar are retained.
- The populated note measured 959px before and 820px after at 1366×900. At 768×1024 it went from 1,003px to 856px. Both tables fit at those sizes and at 1024×768, with all three lab columns visible and no horizontal page overflow. The toolbar retained its 74px height, padding and gradient in all three checks.

### Clinical preview hierarchy and tablet spacing

- Patient preview titles use 22px on desktop and 20px at iPad widths. Timeline group headings use 20px and 18px at those sizes. Clinical subsections retain their own labels and content. Progress Notes text uses a 14px reading size and an unstroked tinted day group. Consultant Notes uses the existing group surfaces with flat nested sections.
- Shared timeline actions use Tesseract bulk icons on a blue tonal fill with hover, press, and open states. The action targets measured 36px on desktop and 44px on iPad portrait and landscape. The shared glass toolbar and clinical action handlers were retained.
- Typed and digital Admission Assessment use compact section headers and insets. The typed medication and lab tables fit at 1024×768. A populated OT Notes body measured 799px versus 951px at 1366×900, and 864px versus 1,020px at 1024×768. Expand and collapse and the Written/Digital download choices were checked.
- Cross Referral has compact separate header and body treatments for its existing clinical sections. Lab Results uses compact report cards with a distinct title, open control, and tonal download icon. Source checks cover those populated layouts. The browser sample showed empty states for both.

### OT preview and original form layout

- OT Notes puts the procedure, date, and time in one row when space allows. At narrow widths the metadata moves below a single-line procedure title. The full procedure remains in Surgery Details. At 1366×900, the six team members fit on one row. At 1024×768, they fit in two rows of three. Surgery Details and Surgery Team have an 8px gap between heading and content.
- The editable Assessment, Progress Notes, Consultant Notes, OT Notes, Cross Referral, Cross Referral consultant response, and Discharge Summary routes use the original shared `LayoutWithMenu` with scoped typography. The scrollable read-only previews keep their separate rendering and the existing action handlers.
