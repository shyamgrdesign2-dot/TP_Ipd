# IPD Tesseract redesign — Claude handoff

Updated: 3 December 2026. Working document; **not a claim of completed visual parity**.

## Start here

Repository: `/Users/shyamsundar/Documents/work-tp/Pm-Doctor-Portal`
Branch: `codex/ui-enhancement` (UAT/IPD baseline `origin/ipd-dev`, initial baseline `69d3d75dc`). Changes are uncommitted. Inspect `git status` before editing; do not reset or overwrite the accumulated work. `VOICERX-PR4169-ISSUES.md` is unrelated.

The user's current priority is **inside IPD forms and their patient previews**. Earlier work also covered the IPD list shell, filters, tables, ward management, billing and discharge configuration. Do not expand into OPD. OPD history/certificates accessed from IPD must remain scoped to the IPD host.

The user calls the design rules the **Godbook**, not guardbook. No exact file named Godbook has been located. Do not claim to have read an unidentified document. Read the actual references below and inspect the running HMS screen. Some older notes contain stale paths and rules; the latest user corrections take precedence.

## Non-negotiable contracts

- Presentation changes only: preserve field meanings, values, validation, defaults, conditions, role permissions, routes, Redux ownership, callbacks, services and request payloads.
- Preserve all existing options/actions. A component replacement must reproduce its event contract, including clear/null, multi-select, disabled/read-only, dates/timezones and debouncing.
- Preserve timeline/day grouping, note order, clinical sections and preview structure. Remove wasted padding without flattening information hierarchy.
- Preserve written canvas strokes, pointer mapping, document dimensions and export. CSS rotation alone is unsafe.
- Screen styling must not leak into print/PDF content, margins, pagination or signatures.
- Do not save clinical data, prescriptions, discharge configuration or billing changes just to test appearance. Use unsaved drafts or dedicated fixtures.
- Do not globally replace theme tokens/fonts. IPD uses a route-scoped host.

## Reference sources

1. HMS V3 source: `/Users/shyamsundar/.codex/worktrees/ambulatory-uat-release/gen-hims-v3-ambulatory-ui/HIMS-Frontend/radt-frontend/src`.
2. Read `tesseract-kit/README.md`, `tesseract-kit/table/README.md`, `tesseract-kit/table/TRUNCATION.md`, `tesseract-kit/page/page.module.css`, and page/form scaffold source under that root.
3. User-supplied prototype: `/Users/shyamsundar/Documents/TP_Hims/`. Read `apps/admission/src/features/shared/TESSERACT-USAGE.md`, registration forms and nursing patient workspace/list.
4. Live HMS references supplied by user: `https://localhost:8282/app/admission/ambulatoryCare/patientRegistration` and `/appointments`; user later identifies localhost:8080 as HMS V3. Confirm what each local port serves before using it.
5. Installed library: `node_modules/@dhspl-tatvacare/tesseract-ui`. This checkout has 1.0.6; HMS comparison previously used 1.1.0. Do not upgrade app-wide as a shortcut.
6. Design-system source for inspection: `/Users/shyamsundar/Documents/work-tp/tesseract-design-system/src/components/`.
7. Remote component source for contract inspection: `/Users/shyamsundar/Documents/work-tp/pm-storybook-ui/src/components/`. `LayoutWithMenu`, `PatientDetails`, `CollapsibleWrapper`, `UnitInput`, and `RichTextEditWrapper` are important.
8. Earlier local records: `docs/ipd-tesseract-visual-plan.md`, `docs/ipd-visual-parity-register.md`. These include historical results; latest corrections here supersede older conflicting statements.

Reference conflicts: kit README says violet is AI-only, but the user explicitly requests the HMS violet hero and softly violet clinical section/preview accents. Follow the requested reference. Do not mechanically turn existing routed forms into drawers just because an older kit rule recommends drawers.

## Desired visual hierarchy

### Shell and form navigation

- Compact white header, aligned back-button cell/divider and sidebar rail; short title and existing actions. User specifically says assessment header is too tall. Target a compact measured header, not a CSS height change while retaining an incorrect scroll offset.
- Form sidebar should be a complete Tesseract implementation: current item, normal/selected icons, touch/keyboard interaction, scrollspy and section navigation. Replacing only an image is not equivalent to replacing the component.
- White/neutral rail, readable labels; selected icon uses matching bulk variant, unselected linear. Use actual supported Tesseract names. Settings pair is `settings:setting` rounded linear/bulk, not two different symbols.
- Keep customization, custom modules, conditional/hidden sections and active-section behavior.

### Outer clusters versus subclusters — critical correction

- Only **outer clinical clusters** get the rounded SectionCard boundary and subtle violet-to-white gradient. Header has no bottom divider per user.
- Nested Presenting Complaints, medications, vitals, examinations etc. must not repeat the same gradient card inside a gradient card.
- Inner groups need readable headings, consistent gaps and neutral structure. Keep actual input/editor borders. Remove redundant wrapper borders/padding, not the field's affordance.
- A standalone custom note module can be its own outer card. Its editor toolbar should not become an additional colored header card.
- Avoid indiscriminate descendant selectors. Check whether a component is standalone or nested before applying a treatment.
- Accordion must use a Tesseract chevron, existing expanded state and handler. Portal glyphs must have `pointer-events:none` so the federated React button receives its own click.

### Controls and compact spacing

- Compare actual computed font family, loaded font face, size, weight, line height and color. A CSS declaration alone does not prove the correct weight is loaded.
- Reference measurements from prior live comparison: table heading Inter12/600/18, body Inter14/400, search12/400; hero Mulish18/700/20.7; CTA14/600. User initially said no bold, later explicitly requested exact HMS reference weights. Do not force every element to400 or700.
- Private IPD font-family aliases avoid collisions: `IPD Tesseract Inter`, `IPD Tesseract Mulish`. Real 400/500/600 and required700 font files are local; preserve licenses.
- Vital-unit suffixes previously reserve100px each. Use compact intrinsic suffix width, bounded for longer units; give the input remaining space. Never truncate a unit into ambiguity.
- Date/time, selects, checkbox/radio, text and segmented controls must use appropriate semantics. Use segmented controls only for existing mutually exclusive small sets; don't change multi-selects into single selection.
- Maintain clear focus and disabled states, long-label wrapping, 44px touch targets where practical, and16px touch input text to avoid iOS zoom. The user explicitly requested36px list-toolbar controls; do not accidentally change those while tuning forms.
- Dropdowns must remain visible near the viewport edge, scroll long lists, work with keyboard and touch, and not be clipped by decorative `overflow:hidden` wrappers.
- Check virtual-keyboard occlusion and focus scrolling on an actual iPad; viewport simulation alone cannot prove those behaviors.

### Previews

- Preserve the current day/timeline structure and existing actions (write/edit, written/digital, print/download).
- Reduce excessive left/right indentation and padding. Use violet icon/heading accents and neutral readable content, not a full gradient across the whole document.
- Empty states should be readable and intentionally placed within the card; don't leave tiny text in a huge blank area.
- Match author/date/role metadata; never invent patient IDs or initials. Show an available UHID, otherwise label the existing identifier accurately.

## Implementation map and current status

All paths below are repository-relative.

| Area | Main files | Status / caution |
| --- | --- | --- |
| Route scope | `src/pages/ipd/presentation/IpdPresentation.jsx` | Combines multiple modules, IPD-only, boxless host. Audit specificity; many historic overrides accumulated. |
| Font rules | `presentation/IpdTypography.module.scss` | Real private fonts and reference typography. Verify control-specific inheritance. |
| Form clusters | `presentation/IpdSectionCards.module.scss` | Latest pass restricts gradient to outer clusters, removes nested wrapper borders and duplicated padding. |
| Admission assessment | `presentation/IpdAssessment.module.scss`, `assessmentForm/AssessmentsForm.jsx` | Agent pass compact units/grids; latest browser validation still required for that pass. |
| Progress form | `presentation/IpdProgressForm.module.scss`, `progressNotes/progressNotes.jsx`, `progressNotes/Vitals.jsx` | Editable-only responsive spacing/units. Timeline preview uses `IpdProgressPreview.module.scss` and keeps the existing day groups and actions. |
| Consultant form | `presentation/IpdConsultantForm.module.scss`, `consultantNotes/ConsultantNotes.jsx` | Scoped form density; callbacks unchanged. Browser validation pending. |
| OT | `presentation/IpdOtNotes.module.scss`, `otNotes/OtNotes.jsx`, `otNotes/OtNotesTimeline.jsx` | Surgery/team grids, preview indentation; source checks passed. Browser validation pending. |
| Cross-referral | `presentation/IpdCrossReferral.module.scss`, crossReferral components | Form/consultation/preview scopes; timeline structure retained. Browser validation pending. |
| Discharge summary | dischargeSummary components and new scoped module | The scoped form pass and normal preview shell spacing are implemented. Inspect the current diff and verify in the browser. Do not confuse with config page. |
| Writing canvas | `tabRx/IpdTabRxEditor.jsx`, `.scss`, `canvas/TabRxCanvas.js` | Period uses Dropdown, metadata strip, fit width AND height. Device/pointer verification pending. |
| Patient identity | `presentation/IpdPatientIdentity.jsx`, `.module.scss`, `patientDetails/patientDetails.jsx` | Actual initials/circular avatar, available UHID/PatientID. Portal adapter because remote has no slot. |
| Icon adapter | `presentation/IpdSidebarIcons.jsx` | Remote nav/back/accordion glyphs. This is an adapter, not complete sidebar replacement. |
| Common finishing | `presentation/IpdPolish.module.scss` | Ward/billing/empty-state refinements. Avoid adding unrelated form behavior here. |
| Filters | `presentation/IpdFilters.module.scss`, `IpdActiveFilterBar.jsx`, `inPatients/components/FilterControls.js`, `FilterDropdown.jsx`, `components/DateRangeFilter.js` | Existing filters retained, applied chips/clear-all,36pxcontrols, date anchor hidden. Six filter tests pass. |
| Tables | `PatientsTable.js`, `IpdSortIcon.jsx`, auxiliary table styles | Open+chevron, sort/filter alignment, internal table scroll; not every route verified. |
| Discharge config | `dischargeSummary/DischargeLookupConfig.jsx`, `IpdDischargeConfig.module.scss` | Hero/tabbed Code/Label table; old data handlers kept. Unsaved/tab behavior needs live test. |
| Ward | wardAndBedManagement + auxiliary styles | Compact summaries, equal row actions, transparent More, right-pinned action. Live tablet check pending. |
| Billing | IPD opt-in shared opdBilling components + auxiliary styles | Must remain IPD-gated; OPD shared consumers must not inherit changes. |

## Known gaps — don't label these complete

- Editable structured forms now use `IpdFormLayout.jsx` with the Tesseract Sidebar and Header. Written and digitized review editors have their own layouts. The prior visual adapter remains for federated screens.
- Full field-by-field desktop and iPad verification across all forms is unfinished. No real iPad virtual-keyboard or Apple Pencil test has been performed.
- Canvas landscape toggle is not implemented. View rotation requires correct inverse pointer transforms and export tests; Safari cannot be assumed to support programmatic device orientation lock.
- Patient-switch dropdown is not implemented. Patient-detail page lacks a safely owned authorized patient list and tested admission-state transition/reset contract. Do not reuse stale patient state across admissions.
- Login-dependent logo/back behavior remains uncertain; user permits leaving it unchanged if its rule cannot be found.
- Labs, medical records, activity logs, patient billing, OPD history and certificates require focused preview review. Earlier broad CSS is not proof of full parity.
- Main header/back sizing, unit suffixes, keyboard focus and long-content cases need regression testing after all agent changes integrate.

## Validation evidence and next sequence

Passed: modified JSX parses, touched SCSS compiles, `git diff --check`; `ipdAppliedFilters.test.jsx`6/6. Tests emit pre-existing React act/AntD deprecation warnings. Optional local canvas native dependency was bypassed with a temporary test-only require hook; don't commit that hook.

Live browser reconnected after earlier timeouts. Reviewed assessment Basic Info and Physical Examination on desktop, and Basic Info at768×1024. Confirmed outer-only tint, neutral nested wrappers, Informant redundant20px inset removed, no page horizontal overflow in measured portrait sample. Confirmed Physical Examination accordion changes `aria-expanded` tofalse after correcting portal pointer events; reopened it. This does not validate every form or every input.

Next reviewer should:
1. Inspect current diff and agent completion notes; compare against latest user screenshots.
2. Verify assessment at768×1024,1024×768,1366×900,2065×1345; include long labels/units and customization.
3. Repeat per form: Progress, Consultant, OT, Cross Referral, Discharge. Preserve day timeline and preview arrangement.
4. Test focus/tab order, section scrollspy, collapse/reopen without losing field state, dropdown overflow, long option lists, clear and disabled states, input validation, unsaved back-confirmation.
5. On actual iPad test keyboard occlusion, touch scrolling, orientation change and Pencil coordinates. Don't simulate clinical saves.
6. Verify print/export unchanged and OPD unaffected before claiming completion.

## Preview and credentials

Local preview: `http://127.0.0.1:3000`. Start only if not already running: `REACT_APP_ENV=ipd PORT=3000 HOST=127.0.0.1 BROWSER=none npm start`.
Read repository AGENTS.md for authorized saved-token sign-in. Never paste token into this document, source, screenshots, logs, commits or final links. Confirm port serves PM Doctor Portal before using its existing auth flow. An expired token requires user replacement, not an auth bypass.

## Suggested Claude continuation prompt

Read this handoff, current diff, and the actual HMS Tesseract kit references. Continue the IPD-only form and patient-preview redesign one form at a time. Preserve backend/field/permission/print contracts. Fix outer-versus-inner cluster hierarchy and compact spacing before styling details. Fully implement the form sidebar using Tesseract while preserving section navigation and scrollspy. Verify desktop and iPad, record measured results and remaining gaps, and never equate static checks with visual sign-off.


### Admission workspace preview pass (2026-12-03, source-validated)
- New `IpdAdmissionPreview.module.scss` attached only to patientDetails admission preview wrapper: no-CTA hero88px, compactauthor row with alignedinsets/mildvioletgradient, reducedwrittenouterpadding, liquidglass existingfloatingtoolbar, bottomclearance retained. No writtenimageaspect/zoom/handlers changed.
- `tabRx/components/AssessmentDigitalPreview.jsx` now uses actual Tesseract SectionCard/TPIcon and semantic label/value grid instead of pipe-separated run-on values. Existing `assessmentDigitalSections`/`toTypedBody` data mapping and grouping unchanged; images preserved. This component is only consumed by on-screen LegacyDigitalPreview, not PDFGenerator.
- Static JSX/SCSS/diff checks passed. Pending detailed browser checks include long label and value wrapping, image proportions, author alignment, floating toolbar access, and clearance after the last row. The verification update below covers basic rendering and mode switching. No clinical save/print/download performed.

### Final scope and responsive verification

- Patient identity now formats demographics as `(F, 18Y)` or `(M, 18Y)` when source data is available. The ID appears below the name. Consultant and admission labels are muted and their values are emphasized.
- The latest preview pass covers lab results, medical records, and activity logs through `IpdPatientAuxPreviews.module.scss`. Billing scope is the data table. Bill creation and OPD visit history are outside this pass. Certificates and AI Smart Summary retain their existing structure.
- Verified the structured Progress Notes entry through the mode menu. The Tesseract header measured 56px. Keyboard selection of Vitals marked it active and scrolled it to 56px from the viewport top. At 768×1024 and 1024×768 there was zero page-level horizontal overflow. The sampled vital unit suffix was about 40px. These are browser viewport checks.
- The restarted build compiled successfully. In a fresh browser tab, confirmed the requested name format, emphasized header values, digital label/value grid, and switch to Written. At 768px the digital grid and four written pages rendered with zero page-level horizontal overflow. Consultant Notes, OT Notes, Cross Referral, Lab Results, Medical Records, Activity Logs, IPD Billing, and Discharge Summary opened at the same viewport width without page-level horizontal overflow. This covers rendering and navigation only. Detailed field interactions, printed output, and physical iPad keyboard and Pencil checks remain pending.

### Resumed multi-agent verification (3 December 2026)

- The shared editable form layout now checks the visual viewport when revealing focused controls, accounts for the sticky header, and clamps sidebar navigation to the actual scroll range. Sidebar navigation respects reduced-motion preferences, and touch header actions have 44px minimum targets.
- Picker inputs in OT, Cross Referral, and Discharge expose accessible names. The follow-up interval clear action is keyboard-operable. OT multi-select tags wrap, and the discharge Prepared By field can use more of the available width.
- In the browser, the OT anaesthesia picker at 768×1024 and Cross Referral department picker at 1024×768 opened from the keyboard, stayed within the viewport, and closed with Escape. At 768×1024, Consultant Notes selected Vitals with zero page overflow. In OT, the final section stayed selected and visible, and No, Stay dismissed the unsaved-exit prompt while preserving the editor.
- The OT Surgery Date popup clipped the top of a 1280×720 viewport. The shared IPD picker alignment option allows a panel to flip and then shift within the viewport. The corrected OT panel measured 0–354px vertically in the same viewport. This option also applies to the reviewed referral and discharge date/time fields.
- Source comparison against the baseline found all six print modules and the discharge export equivalent after stripping the added screen class and data hooks. The audited presentation selectors are screen-only, and the PDF generator/export helpers did not change. No patient records were saved, printed, or exported during verification.
- All six applied-filter tests passed. Physical iPad keyboard/Pencil, actual print/PDF output, and the structured discharge follow-up interaction still need device or eligible-record verification. The checked discharge record offered Written Summary but had no digitized summary to edit.
