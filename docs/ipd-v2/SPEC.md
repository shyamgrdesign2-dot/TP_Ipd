# IPD patient workspace v2: design and build spec

Owner of this file: the architect. Builders read it fully before writing code and do not edit
it (ask the integrator for changes). Every rule here is concrete; when something is not covered,
follow the HMS V3 godbook (`/Users/shyamsundar/.claude/skills/hims-ui-godbook`) and write the
decision down in your final report.

Contents
1. What we are building, and the hard rules
2. Type scale
3. Cluster anatomy (boxes, headers, dividers)
4. Spacing
5. Actions
6. Forms
7. Responsive matrix
8. Copy rules
9. Kit reference
10. Controller extraction recipe
11. Switch wiring and stub contracts
12. Presentation layer gating
13. Test recipe
14. Legacy restore recipe
15. Parity checklist template
16. Ownership table
17. Gotchas (read these, they cost hours)

---

## 1. What we are building, and the hard rules

Two UIs for the IPD patient workspace, switched by one flag:

- **LEGACY**: exactly what production (git HEAD) renders. It is the default.
- **V2**: a Tesseract-only rebuild of every patient-workspace preview, editable form, flow and side
  drawer, under `src/pages/ipd/v2/`.

Business logic is written once. State, effects, handlers, API calls, payload builders and
print/export handlers move VERBATIM into `use<X>Controller.js` (or `<x>Helpers.js` for pure
functions) NEXT TO the legacy file. The legacy view and the v2 view both call that controller
(section 10).

Hard rules (owner, non-negotiable):

1. Frontend only. No backend, API, GraphQL, route URL, redux action or payload change. Save, print
   and export payloads stay byte-identical.
2. Nothing removed (option, field, action, filter, menu item, toggle, validation, permission or
   feature gate, toast text, state). Nothing added. Relocating and regrouping is fine.
3. Never change `src/pages/ipd/components/ToolbarActions/ToolbarActions.jsx`,
   `src/pages/ipd/tabRx/canvas/Toolbar.js` or anything in `tabRx/canvas/**`. V2 renders the
   `toolbar` node it is handed exactly where the host renders it today.
4. Out of scope: OPD Visit History, Certificate, IPD Billing, AI Smart Summary internals,
   Discharge Config, InPatients / Discharged lists, IPD header / nav, print / export DOCUMENT
   bodies, anything outside `src/pages/ipd` except files assigned to you.
5. V2 files import ONLY `@dhspl-tatvacare/tesseract-ui`, the v2 kit (`src/pages/ipd/v2/kit`),
   React / router / redux libraries, and legacy modules listed in a `legacyBridges.md` (shared
   controllers / helpers, redux selectors / actions, api services, utils, and content renderers
   that cannot be rebuilt without behaviour risk). No antd, @ant-design/icons, react-bootstrap,
   legacy .scss/.css, presentation/**, Tailwind, hex / rgb colours, or odd px sizes (1px borders
   allowed). CSS Modules (`*.module.css`) + `data-*` attributes + `var(--tesseract-*)` tokens.
6. Icons: Tesseract only (`TPLibraryIcon`, `TPIcon`, `TPMedicalIcon`). Linear by default; bulk on
   the tonal icon-only action buttons, section chips and selected / active states. Use names from
   `V2_ICONS` / `sectionIcon()`; add new names to `kit/icons.js` (the icon test validates them).
   Never invent icons, never hand-draw SVG, never swap the icons of the canvas toolbar.
7. Copy: no emoji; no em dash in any user-facing string; 12-hour time with AM/PM; labels with
   values take a colon inline ("BP:"); patient as `Name (F, 18Y)` (`formatPatient`).
8. Do not commit, stash, switch branches, reset, push, start servers or open browsers. Never
   `git checkout` / `git restore` files you do not own. Run only your own tests. Do not run the
   production build (the integrator does).
9. Every icon-only control has an aria-label and a Tesseract Tooltip (`ActionIcon` does both).
   Hover styles only inside `@media (hover: hover)`. Focus ring:
   `outline: 2px solid var(--tesseract-border-focus); outline-offset: 2px`.

---

## 2. Type scale

Even sizes only. Each level is strictly smaller or lighter than the one above it, so a reader can
tell page > record > section > group > field apart without boxes. All values exist as custom
properties on `ScopeRoot` (`--v2-*`); use the variables, not raw numbers.

| Level | Size / line | Weight | Font | Colour | Variable(s) | Where |
|---|---|---|---|---|---|---|
| Hero / drawer title | 18 / 26 | 600 | heading (Mulish) | fg-heading (slate-900) | `--v2-hero-size`, `--v2-hero-lh` | DrawerShell title, editor page title |
| Record / day group heading | 16 / 24 | 600 | heading | fg-heading | `--v2-record-size/-lh` | PreviewCard title, DayGroup date. 20px icon on a 36px row = the height of the action buttons beside it |
| Section title | 14 / 20 | 600 | heading | fg-heading | `--v2-section-size/-lh` | PreviewSection, FormSection. 18px violet-600 bulk icon in a 28px violet-50 chip |
| Sub group label | 12 / 16 | 600 | heading | slate-700 | `--v2-sub-size/-lh` | SubGroup, SectionBand, table header |
| Field label (preview) | 12 / 16 | 400 | body (Inter) | slate-600 | `--v2-label-size/-lh` | ValueItem label above the value |
| Value (preview) | 14 / 20 | 400 | body | slate-800 | `--v2-value-size/-lh` | ValueItem value, table cells, InlineFacts value (500) |
| Clinical body text | 14 / 22 | 400 | body | slate-800 | `--v2-body-size/-lh` | PreviewValue, RichTextView (notes, findings, plans) |
| Meta | 12 / 16 | 400 | body | slate-600; author 500 slate-800 | `--v2-meta-size/-lh` | MetaLine (author, role, time), counts |
| Table header | 12 / 16 | 600 | body | slate-700 on slate-50 | | ClinicalTableFrame |
| Badge | 12 / 16 | 500 | body | per tone | | Tesseract Badge |
| Form label | 14 / 20 | 500 | body | slate-700 | | Field / typed fields (a form label reads as a question; owner-approved HMS form rule) |
| Form helper / error | 12 / 18 | 400 | body | slate-500 / error-600 | | FieldMessage |

Why these numbers (owner feedback):
- "Text too small in Progress Notes": clinical text goes from 12-13px to 14/22 with a looser line
  height, values from 13 to 14/20.
- "Section headings too big in Admission Assessment (Basic Info, Physical Examination, Functional,
  Provisional)": sections drop to 14/20, two steps below the 18px page title and one below the
  16px record heading.
- "Record headings should match their icon and the print / download icons beside them": record
  headings are 16/24 with a 20px icon on a 36px row, the exact height of `ActionIcon`.
- Values are slate-800 (not fg-primary slate-700) so they sit one clear step darker than their
  slate-600 labels; the value is what the doctor reads.
- Never bold (700) in body text. Headings use 600. Weight 500 only for the author name, inline
  fact values and badges.
- Heading font (Mulish) on h1-h6 elements ONLY (see section 17, global rule).

---

## 3. Cluster anatomy

The owner's complaint was "clusters for each and everything". Rules:

1. **At most two boxed levels**: record card (`PreviewCard`, level 1) > section (`PreviewSection
   boxed`, level 2). Anything deeper is UNBOXED: a `SubGroup` label with content, separated from
   its siblings by a dashed divider (`SectionStack divider="dashed"`).
2. **A section with a single fact list is not boxed.** Use `PreviewSection` (unboxed, default)
   inside the card; siblings are separated by a solid hairline (`SectionStack divider="solid"`).
   Box a section (`boxed`) only when it holds several sub groups, a table, or a long mixed body.
3. **No shadows** anywhere in previews or forms. The only tinted surface in a preview is the
   record header band (slate-50). Borders: record card 1px slate-200, boxed section 1px
   slate-200 (`--tesseract-border-neutral`), inner dividers slate-100 solid or slate-200 dashed.
4. **Every header is visually separated from its content**: the record header band has a 1px
   divider below it; a boxed section header has a hairline; an unboxed section keeps an 8px gap
   and its chip + title as the separator; form sections have a 1px divider.
5. Radius: record card 12, boxed section 10, table frame 10, chips 8.
6. Timelines (Progress, Consultant, OT, Cross Referral): `DayGroup` (unboxed date header) >
   `PreviewCard` per record. No outer timeline box, no rail shadows, no vertical connector
   lines unless legacy used them to convey order (then 1px slate-200).
7. Lists of label/value facts: `ValueGrid` (4 columns max, container sized). Short facts on one
   line (vitals): `InlineFacts`. Clinical paragraphs: `PreviewValue` or `RichTextView`.
8. Tables: `ClinicalTableFrame`, one outer stroke, scroll inside the card, sticky header, values
   wrap (never truncated, never an ellipsis on clinical data).
9. Empty values show "-" (EMPTY_VALUE). An entirely empty section is hidden ONLY if legacy hid
   it; otherwise it shows its title and "-".

Anatomy of a record card (top to bottom):
```
PreviewCard (border 1px slate-200, radius 12, no shadow)
  header band (slate-50, padding 8 x space)        <- container v2-head
    [20px icon] Title 16/24            [badge] [Edit][Print][Download][kebab]   36px row
    MetaLine: Dr. Name | Role | 04-Dec-2026, 2:05 PM   (12/16)
  ---------------------------------------------- 1px divider
  body (padding = --v2-space)
    PreviewSection "Vitals" (chip + 14/20 title)
      InlineFacts  BP: 120/80 mmHg | Pulse: 72 /min
    ---- solid hairline (SectionStack) ----
    PreviewSection "Findings"
      SubGroup "General" ... - - - dashed - - - SubGroup "Systemic" ...
```

---

## 4. Spacing

- The step `--v2-space` is **12px at viewport width <= 1180px and 16px above** (ScopeRoot sets
  it). `--v2-space-tight` is 8 / 12.
- Record card: header padding 8 (block) x `--v2-space` (inline); body padding `--v2-space`.
- Between record cards in a day: `--v2-space-tight`. Between day groups: `--v2-space` x 2
  (wrap day groups in a flex column with `gap: calc(var(--v2-space) * 2)`).
- Section stack: `--v2-space` above and below each divider.
- ValueGrid gaps: 12 row x 24 column. FieldGrid gaps: `--v2-space` row x 16 column.
- Section heading to content: 8.
- Text placement: titles left-aligned with the content edge (no indentation under the icon);
  meta directly under the title row; actions right-aligned on the title row.
- Drawer header 12 x 16 padding; drawer body `--v2-space` x 16; StickyFormActions 12 x 16.

---

## 5. Actions

- Icon-only record and day actions are **blue tonal** `ActionIcon`s (Tesseract Button
  `variant="tonal" theme="primary"`, bulk icon, 36px fine pointer / 42px coarse pointer) with a
  Tooltip and aria-label. Labels: "Edit", "Print", "Download", "Print preview", "Settings",
  "More actions" (keep the legacy wording when legacy had a tooltip or label).
- **Order**: Edit > Print > Download > others > destructive. Destructive (Delete, Cancel
  referral) is last, red (`danger: true`, theme error) and always confirmed (V2ConfirmDialog with
  the legacy dialog text).
- **Primary**: Edit is primary when editing is allowed (exactly the legacy condition); otherwise
  Print. Mark it `primary: true`; it never folds.
- **Collapse** (`ActionGroup`, container query on the header):
  - header >= 560px: everything inline.
  - header < 560px (iPad portrait record cards, 480 phones, narrow drawers): primary inline,
    everything else in the kebab (`OverflowMenu`, same order, danger last).
  - `collapse="always"` for dense rows (table rows, sub records).
  - Nothing ever overflows or wraps under the title: the title wraps instead.
- The floating glass `ToolbarActions` (Written/Digital switch, Edit, Print, Download, Settings)
  stays exactly as the host renders it: render the `toolbar` prop node unchanged, in the same
  place relative to the content (after the scroll content). Never re-implement its actions in
  v2; per-record actions in cards are the ones legacy cards already had.
- Text CTAs (Save, Add, "Add/Edit Details") are Tesseract Buttons: one solid primary per view,
  others outline neutral; max two in a header or footer plus a More kebab.
- Disabled actions say why (`disabledReason`), e.g. legal hold.

---

## 6. Forms

- Container: `ScopeRoot surface="<area>-editor" fill` > page header (title 18/26 + patient
  subtitle) > scroll body `SectionCardForm` of `FormSection`s > `StickyFormActions`.
- `FormSection`: DS SectionCard, 1px slate-200, radius 12, no shadow, header separated by a
  divider, violet chip + 14/20 title, right-aligned tonal NEUTRAL collapse toggle when the
  legacy section collapsed. Keep legacy section order, titles and collapse defaults.
- `FieldGrid columns={4}` (container sized: 4 / 3 / 2 / 1). Long text, tables and pickers take
  the full row (`full`).
- Controls by choice shape (godbook form-patterns): 2-4 exclusive options `SegmentedField`; a
  question answered on purpose `YesNoField` (starts unanswered unless legacy defaulted); an
  on/off flag `CheckboxBox`; 5+ options `SelectField` (searchable); many-of `MultiSelectField`;
  dates `DateField`; times `TimeField`. NO native date / time / checkbox / radio inputs.
- Values flow through the controller unchanged: convert kit values (Date, "HH:mm") to the legacy
  shape (moment / dayjs / string) in the view glue exactly as the legacy onChange did. The
  payload builder in the controller is untouched.
- Validation messages are the legacy strings, shown under the field (`error`), and after a failed
  save `useErrorFocus(errors, submitCount)` focuses the first error. If legacy showed a toast,
  keep the toast too.
- Enter moves to the next field (fieldFlow, installed by SectionCardForm / FormDrawer). Textareas
  keep Enter for new lines.
- Repeating non-tabular groups (Surgery 1, Surgery 2): soft cluster (slate-50 fill, 1px
  slate-100 border, radius 10, "Surgery n" title, Remove only from two on). Tabular repeaters:
  one frame, header strip, S.No.
- Domain pickers (medicine, ICD, lab search) are legacy bridges: wrap them in a kit `Field`
  (`kind="picker-field"`) and list the import in your area's legacyBridges.md.
- Remote rich text editors used for INPUT stay the legacy remote component (bridge), framed by a
  kit Field; read-only rich text uses `RichTextView` (kit/bridges.js).

---

## 7. Responsive matrix

Check every surface at all five sizes. iPad LANDSCAPE is the primary target.

| Viewport | Space step | Value grid | Field grid | Header actions | Notes |
|---|---|---|---|---|---|
| 1024 x 768 iPad landscape (PRIMARY) | 12 | 3 cols in a ~720px card | 3 cols | inline when the card header >= 560 | 42px tap targets (coarse pointer). Nothing cut off by the floating toolbar: leave bottom padding >= 96px in scroll bodies that sit above ToolbarActions |
| 768 x 1024 iPad portrait | 12 | 2 cols | 2 cols | primary + kebab | Titles wrap to two lines rather than truncate |
| 1366 x 900 desktop | 16 | 4 cols | 4 cols | inline | |
| ~1842 x 1345 large | 16 | 4 cols (cards cap at the content width the host gives; never stretch one line of text past ~1100px, use ValueGrid columns) | 4 cols | inline | |
| ~480 narrow | 12 | 1 col | 1 col | primary + kebab | Headings, chips and actions wrap cleanly; tables scroll inside their frame; no horizontal page scroll |

Breakpoints are CONTAINER based (`v2-head`, `v2-values`, `v2-fields`) except the space step,
which follows the viewport. Do not add viewport media queries for layout inside cards.

---

## 8. Copy rules

- No emoji. No em dash (U+2014) in any string literal or JSX text, including aria-labels and
  tooltips. Legacy strings that contain one are re-punctuated with a comma or colon, wording
  otherwise identical (e.g. "Patient discharged: summary is view & print only"). Server text is
  shown through `cleanCopy()`.
- Empty value: "-". 12-hour time with AM/PM (`formatTime12`), dates `dd-MMM-yyyy`
  (`formatDate`), dense dates `04 Dec'26` (`formatDateShort`), date + time
  `04-Dec-2026, 2:05 PM` (`formatDateTime12`). Display only: never feed these into payloads.
- Patient: `Asha Rao (F, 18Y)` (`formatPatient`). UHID labelled "UHID:".
- Inline labels with values take a colon ("BP:", "Ward:"). Separators are thin vertical lines
  (MetaLine, InlineFacts), never dots, bullets or dashes.
- Doctor names: legacy already prefixes "Dr." in many places; never add a second prefix.
- Toast texts, dialog texts, button labels and validation messages are the legacy strings (only
  em dashes change).

---

## 9. Kit reference

Import the kit from `src/pages/ipd/v2/kit` (index.js). Bridges from `src/pages/ipd/v2/kit/bridges`.

Flag and switch
- `useIpdUiV2()` -> boolean. `setIpdUiMode("v2" | "legacy" | null)`. `resolveIpdUiV2`,
  `readIpdUiQuery`, `persistIpdUiQuery`, `useIpdUiQueryParam`, `IPD_UI_STORAGE_KEY` ("ipd-ui"),
  `IPD_UI_QUERY_PARAM` ("ipdUi").
- `IpdUiSwitch({ legacy, v2, fallback })`, `lazyV2(loader, { sections })`.

Root, icons, copy
- `ScopeRoot({ surface, as, fill })`: REQUIRED root of every v2 surface; `scopeRootClassName`.
- `V2_ICONS`, `sectionIcon(...labels)`, `SECTION_ICON_RULES`, `ALL_V2_ICON_NAMES`.
- `EMPTY_VALUE`, `isEmptyValue`, `toDate`, `formatTime12`, `formatDate`, `formatDateShort`,
  `formatDateTime12`, `formatPatient`, `cleanCopy`.

Preview vocabulary
- `PreviewCard({ title, icon, meta, badge, actions, headerEnd, footer, flush, collapsible, ... })`
- `PreviewSection({ title, icon, trailing, boxed })`, `SectionHeading`, `SectionStack({ divider:
  "solid" | "dashed" | "none" })`, `SectionBand({ icon, label, trailing })`, `SubGroup({ label,
  trailing })`, `ValueGrid({ columns })`, `ValueItem({ label, value, full, span })`,
  `InlineFacts({ items: [{ label, value, unit }] })`, `PreviewValue({ clamp })`.
- `ClinicalTableFrame({ columns, rows, rowKey, caption, maxHeight, empty, serial })` or frame
  your own `<table>` as children.
- `DayGroup({ title, count, noun, actions, headerEnd })`, `MetaLine({ author, role, time, items,
  label })`.
- `RichTextView({ value, label })` (bridges.js).

Actions
- `ActionIcon({ icon, label, onClick, theme, variant, disabled, disabledReason, pressed })`
- `ActionGroup({ actions: [{ id, label, icon, onClick, disabled, disabledReason, hidden, danger,
  primary }], collapse, moreLabel, extra })`
- `OverflowMenu({ items, label, triggerIcon, theme, align })` (stand-in for the DS Menu, which
  tesseract-ui 1.0.6 does not ship).

Feedback
- `EmptyState({ title, description, icon, action, size })`, `LoadingSkeleton({ sections, lines })`
  (pass the REAL section titles), `V2Alert({ tone, title, action, onDismiss })`.

Forms
- `Field({ label, required, helper, error, full, span, htmlFor, labelId, kind })`,
  `FieldGrid({ columns })`, `FieldMessage`, `RequiredMark`.
- `TextField`, `TextAreaField`, `SelectField`, `MultiSelectField`, `DateField`, `TimeField`,
  `CheckboxBox`, `SegmentedField`, `YesNoField` (props in `kit/form/Fields.jsx` JSDoc).
- `SectionCardForm`, `FormSection({ title, subtitle, icon, collapsible, defaultCollapsed,
  collapsed, onCollapsedChange, actions, columns, footer })`.
- `StickyFormActions({ primary, secondary, more, start, sticky })`.
- `DrawerShell` / `FormDrawer({ open, onOpenChange, title, subtitle, status, actions, footer,
  size, surface, dirty, confirmDiscard, bodyFlush })`.
- `V2ConfirmDialog({ open, onOpenChange, title, description, confirmLabel, cancelLabel,
  onConfirm, onCancel, tone, loading })`.
- `installFieldFlow`, `useFieldFlow`, `advanceFocusFrom`, `nextField`, `shouldAdvance`;
  `focusFirstError`, `useErrorFocus`, `invalidFields`, `fieldLabel`; `announce`.

Need something the kit lacks? Build it inside YOUR area folder first, Tesseract + CSS Modules
only, and name it in your report so the integrator can promote it. Do not edit kit files (they
are shared by 15 builders); report kit bugs instead.

---

## 10. Controller extraction recipe

Goal: the legacy view and the v2 view call the SAME hook, so behaviour cannot drift.

1. Read the legacy file top to bottom at git HEAD (`git show HEAD:<path>`) and in the working
   tree. Behaviour = everything that is not JSX: `useState`, `useRef`, `useEffect`, `useMemo`,
   `useCallback`, selectors, dispatches, API calls, payload builders, validation, toast calls,
   print / download / export handlers, navigation.
2. Create `use<X>Controller.js` NEXT TO the legacy file (e.g.
   `src/pages/ipd/progressNotes/useProgressNotesController.js`). Move the behaviour into it
   VERBATIM: same statement order, same hook order, same dependency arrays, same names. Do not
   rename, reformat, "fix" or simplify. Pure functions with no hooks go to `<x>Helpers.js`.
3. The hook takes what the component received (props, location state) and returns everything the
   JSX used, under the same names.
4. JSDoc header on the controller:
   ```js
   /**
    * useProgressNotesController: behaviour of the Progress Notes editor, shared by the legacy view
    * (progressNotes.jsx) and the v2 view (v2/progress/editor/ProgressNotesEditorV2.jsx).
    * Moved VERBATIM from progressNotes.jsx lines 40-612 (git HEAD 69d3d75dc).
    * Do not edit behaviour here. Presentation lives in the views.
    */
   ```
5. The legacy file becomes:
   ```jsx
   const ProgressNotes = (props) => {
     const c = useProgressNotesController(props);
     const { form, setForm, handleSave, isSaving, /* ... */ } = c;
     return ( /* the legacy JSX, unchanged */ );
   };
   ```
   Destructure every name the JSX uses so the JSX stays byte-identical.
6. The v2 view calls the same hook and renders kit components:
   ```jsx
   export default function ProgressNotesEditorV2(props) {
     const c = useProgressNotesController(props);
     return <ScopeRoot surface="progress-editor" fill>...</ScopeRoot>;
   }
   ```
7. List the controller in your area's `legacyBridges.md` (category a).
8. Verify: `git diff HEAD -- <legacy file>` shows only the move (deleted hook body, added hook
   call). A test renders the legacy view and asserts the same request payload as before (mock
   the api service and compare call arguments).

Example (small): legacy
```jsx
const [notes, setNotes] = useState([]);
useEffect(() => { dispatch(getProgressNotes(params)); }, [params]);
const onPrint = () => printModule("progressNotes", printSettings, patientDetails, notes);
```
becomes in `useProgressNotesViewController.js`
```js
export default function useProgressNotesViewController({ params, printSettings, patientDetails }) {
  const dispatch = useDispatch();
  const [notes, setNotes] = useState([]);
  useEffect(() => { dispatch(getProgressNotes(params)); }, [params]);
  const onPrint = () => printModule("progressNotes", printSettings, patientDetails, notes);
  return { notes, setNotes, onPrint };
}
```
(`dispatch` moved with it because the effect used it; the eslint-disable comments on dependency
arrays move too.)

If a component is too large to extract in one step, extract the slice the v2 view needs first
(read + handlers), leave the rest in place, and say so in your report.

---

## 11. Switch wiring and stub contracts

The architect added every switch point; builders never edit `patientDetails.jsx` or `App.js`
(except the shell builder, for the v2 branch of the chrome only).

`src/pages/ipd/patientDetails/patientDetails.jsx`
- `const isIpdUiV2 = useIpdUiV2();` (after `isWriteNotesEnabled`).
- `renderContentV2(activeItem)` sits just above `renderContent`; `renderContent` calls it first
  when `isIpdUiV2` and falls through to the untouched legacy switch when it returns undefined.
- Every v2 case is wrapped in `WorkspaceContentV2` (shell stub, a fragment today).
- The `toolbar` nodes in `renderContentV2` are verbatim copies of the legacy blocks. If a legacy
  block changes, mirror it (shell builder).
- Every preview also receives `lockState = { locked, discharged, recordLabel }` so v2 can render
  its own record-locked notice (V2Alert, re-punctuated copy) instead of the legacy
  `lockedBanner` node.

`src/App.js`: each editor route element is `<IpdUiSwitch legacy={<Legacy />} v2={<LazyV2 />} />`.
`WriteNotesGate` stays OUTSIDE the switch for tab-rx routes. The medical-records route is
commented out at HEAD and is NOT wired (wiring it would add a route).

Workspace stubs (props are passed by `renderContentV2`):

| Case | Stub path | Props |
|---|---|---|
| assessment | `v2/assessment/preview/AssessmentPreviewV2.jsx` | patientDetails, patient_data, fromTab, isEditable, isOnlyViewMode, isWriteNotesEnabled, assessmentsData, lockedBanner, lockState, onPrintPreview, onPrint, onSettings, onDownload, onEditTyped, printChoices, toolbar (null when Write Notes is on) |
| progress | `v2/progress/preview/ProgressNotesPreviewV2.jsx` | progressNotes, filteredProgressNotes, patientDetails, fromTab, patient_data, isWriteNotesEnabled, lockedBanner, lockState, onPrintPreview, onPrint, onSettings, onDownload, printChoices, toolbar |
| consultantNotes | `v2/consultant/preview/ConsultantNotesPreviewV2.jsx` | isWriteNotesEnabled, lockedBanner, lockState, onPrintPreview, onPrint, onSettings, onDownload, printChoices, toolbar (timeline data comes from redux, as legacy) |
| labResults | `v2/aux/LabResultsV2.jsx` | none |
| records | `v2/aux/MedicalRecordsV2.jsx` | medicalRecords, setUploadDocDrawer, setFilesData, handleUploadDocPopup, setIsEditDocument, handleDrawerUploadDoc, patientId, admissionId |
| otNotes | `v2/ot/preview/OtNotesPreviewV2.jsx` | isWriteNotesEnabled, lockedBanner, lockState, onAddOtNotes, onPrintPreview, onPrint, onSettings, onDownload, printChoices, toolbar |
| crossReferral | `v2/crossref/preview/CrossReferralPreviewV2.jsx` | isWriteNotesEnabled, canEditReferredPatientDetails, lockedBanner, lockState, onAddCrossReferral, onPrintPreview, onPrint, onSettings, onDownload, printChoices, toolbar |
| dischargeSummary | `v2/discharge/preview/DischargeSummaryPreviewV2.jsx` | view ("written" or "typed"), isWriteNotesEnabled, dischargeView, lockNotice, isDsLocked, isDsFrozen, isLegalHold, isDsActiveEditionEditable, dsCanPrint, isOnlyViewMode, patientDetails, patient_data, fromTab, dsActiveDocument, hasActiveRevisionDraft, dischargeSummaryReadonlyRef (call `.current.handlePrintClick()` for print; keep it attached to the component that prints), actualDischargeSummaryData, printSettings, onEdit, onPrintPreview, onPrint, onSettings, onDownload, toolbar (null for written) |
| activityLogs | `v2/aux/ActivityLogsV2.jsx` | logs |

Route stubs (no props; the legacy editors read location state, redux and search params):

| Route | Stub path |
|---|---|
| /ipd/patient-details/assessment-form | `v2/assessment/editor/AssessmentEditorV2.jsx` |
| /ipd/patient-details/progress-notes | `v2/progress/editor/ProgressNotesEditorV2.jsx` |
| /ipd/patient-details/consultant-notes | `v2/consultant/editor/ConsultantNotesEditorV2.jsx` |
| /ipd/patient-details/ot-notes | `v2/ot/editor/OtNotesEditorV2.jsx` |
| /ipd/patient-details/cross-referral | `v2/crossref/editor/CrossReferralEditorV2.jsx` |
| /ipd/patient-details/cross-referral/consultant-notes | `v2/crossref/editor/CrossReferralResponseEditorV2.jsx` |
| /ipd/patient-details/discharge-summary | `v2/discharge/editor/DischargeSummaryEditorV2.jsx` |
| /ipd/patient-details/tab-rx | `v2/handwritten/TabRxEditorV2.jsx` (inside WriteNotesGate) |
| /ipd/patient-details/tab-rx/review | `v2/handwritten/TabRxReviewV2.jsx` (inside WriteNotesGate) |
| /ipd/patient-details/lab-results | `v2/aux/LabResultsPageV2.jsx` |
| (medical-records, not routed) | `v2/aux/MedicalRecordsPageV2.jsx` placeholder, renders null |

Shell: `v2/shell/WorkspaceContentV2.jsx` (`{ activeItemId, children }`), `v2/shell/index.js`.
Handwritten: `v2/handwritten/index.js` exports both route stubs.

Replacing a stub: keep the file path, the default export and the props contract. Render
`<ScopeRoot surface="<area>-preview">` at the root, and render `toolbar` exactly once, after the
scroll content (as legacy did). Remove the stub's legacy rows from `kit/legacyBridges.md` only by
asking the integrator (it is a shared file); meanwhile list new imports in YOUR area's
`v2/<area>/legacyBridges.md` (the guard reads every `legacyBridges.md` under v2).

Toggle locally:
- `?ipdUi=v2` (or `?ipdUi=legacy`) on any IPD URL; it persists to localStorage.
- `localStorage.setItem("ipd-ui", "v2")`, or `setIpdUiMode("v2")` from the console of a build
  that exposes it; `localStorage.removeItem("ipd-ui")` returns control to GrowthBook
  (`ipd-tesseract-ui`). Default with nothing set: legacy.

---

## 12. Presentation layer gating

`src/pages/ipd/presentation/` holds an earlier in-place restyle (untracked at HEAD). Its
WORKSPACE rules must not apply in legacy mode and must not leak into v2; its list / shell rules
(header, sidebar, lists, filters, geometry, polish, contrast, rails, controls, auxiliary,
admission, table, popup) stay on.

Implementation (least invasive, reversible): every rule of the workspace modules is wrapped in an
ancestor gate that nothing sets:
```scss
@media screen {
  // Workspace restyle gate (docs/ipd-v2/SPEC.md 12) ...
  :global([data-ipd-workspace-restyle="on"]) {
    ...the original rules, unchanged...
  }
}
```
Gated modules: IpdAssessment, IpdAdmissionPreview, IpdTimelines, IpdOtNotes, IpdCrossReferral,
IpdPatientAuxPreviews, IpdDischargeForm, IpdConsultantForm, IpdProgressForm, IpdFormFields,
IpdPreviews, IpdClinical, IpdReadOnly, IpdSectionCards, IpdFilledBy, plus the three editor
selectors in IpdTypography (`[data-ipd-clinical-form="editable"]` ...). JS imports and class
names are untouched, so no other file changed. To compare against the old restyle in a browser,
run `document.documentElement.dataset.ipdWorkspaceRestyle = "on"`.

Still active and able to touch v2 (handled by the kit, do not fight them): IpdContrast makes
Tesseract icons and button labels inherit their control colour; IpdTypography sets 14px medium
on `.content-card button` text; IpdControls whitens solid-primary button labels. v2 respects all
three.

The legacy-restore recipe (section 14) removes the restyle's leftovers from legacy JSX
(`data-ipd-clinical-form`, `data-ipd-preview-*`, presentation class names, IpdEmptyState /
IpdActiveFilterBar / IpdTimelineAction swaps) so legacy matches HEAD.

---

## 13. Test recipe

Run only your own tests: `CI=true npm test -- --watchAll=false src/pages/ipd/v2/<area>` (and the
controller test next to the legacy file).

- Every v2 test file starts with this docblock on line 1 (the repo's `canvas` package has no
  native build, which breaks jsdom):
  `/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */`
- Render with `renderV2(ui, { route, state, preloadedState, features, ipdUi })` from
  `src/pages/ipd/v2/__tests__/testUtils.js` (GrowthBook, redux store, MemoryRouter).
- Remote components: `jest.mock("<rel>/shared/remoteComponents", () =>
  require("<rel>/pages/ipd/v2/__tests__/testUtils").remoteComponentsMock());`
- Mock api services (`jest.mock(".../api/services/...")`) and assert the CALL ARGUMENTS equal the
  legacy ones (payload identity). For print / download, mock `printModule` / `downloadModule` and
  assert the same arguments.
- Real Tesseract components render under Jest (no need to mock the package). Popovers portal to
  `document.body`: query with `screen`.
- Required tests per surface: (1) parity: every legacy field / action / menu item / toast text is
  present (drive them from a fixture list taken from the parity checklist); (2) payload identity
  for every save / print / export; (3) empty, loading and error states; (4) icon-only controls
  have accessible names; (5) gates: actions hidden under the same conditions as legacy
  (view-only, locked, legal hold, Write Notes flag).
- The guard `v2/__tests__/v2KitRules.test.js` must stay green (banned imports, CSS Modules only,
  no colours, no em dashes, no native inputs, bridges listed, no odd px, icons exist).

---

## 14. Legacy restore recipe

Goal: in LEGACY mode a file you own renders exactly as git HEAD, while keeping any genuine
behaviour fix made in the working tree.

1. `git diff HEAD -- <file>` and `git show HEAD:<file>`. The pre-run restyle is also preserved on
   branch `ipd-inplace-restyle-snapshot` (`git show ipd-inplace-restyle-snapshot:<file>`).
2. Classify every hunk:
   - PRESENTATION (revert): presentation imports and class names
     (`../presentation/*`), `data-ipd-*` attributes added for styling, `IpdEmptyState`,
     `IpdActiveFilterBar`, `IpdTimelineAction`, `IpdPageHeader` swaps, antd to Tesseract swaps,
     icon swaps, inline style / className changes, copy re-punctuation, `workspacePreview`-style
     props that only add classes.
   - BEHAVIOUR (keep): changes to conditions, handlers, effects, data mapping, payloads, API
     calls, permission / feature gates, null-guards, bug fixes.
   - Unsure: keep it, and list it under "kept, needs owner review".
3. Rebuild the file from HEAD and re-apply only the behaviour hunks with Edit (never
   `git checkout` / `git restore` on a file another agent might hold; you own only your files).
4. Write `docs/ipd-v2/restore/<area>.md` listing per file: hunks reverted (one line each) and
   hunks KEPT with a one-line reason and the line range.
5. `git diff HEAD -- <file>` afterwards shows only the kept behaviour hunks plus the controller
   extraction. Run the legacy screen's tests (or a render smoke test) in legacy mode.

---

## 15. Parity checklist template

Copy into `docs/ipd-v2/parity/<area>.md` and tick every line against the legacy file at HEAD.

```
Surface: <name>            Legacy files: <paths at HEAD>        V2 files: <paths>
Entry points: <routes / workspace tab / drawer openers / router state read>
Data: <redux slices, selectors, api calls with request variables>
Sections (order, title, collapse default):
  [ ] ...
Fields per section (label, control, required, default, options source, validation text):
  [ ] ...
Record / row actions (label, icon, condition, order, confirm text, toast text):
  [ ] ...
Header / toolbar actions and the ToolbarActions block (unchanged node):
  [ ] ...
Filters / search / date range (fields, defaults):
  [ ] ...
Gates: view-only, record locked, discharged, legal hold, Write Notes flag, permissions:
  [ ] ...
Empty / loading / error states (legacy text):
  [ ] ...
Print / download / export (function, arguments, settings):
  [ ] ...
Save payloads (builder, keys) and identity test name:
  [ ] ...
Toasts (exact text):
  [ ] ...
Responsive: 1024x768 [ ]  768x1024 [ ]  1366x900 [ ]  1842x1345 [ ]  480 [ ]
Copy: no em dash [ ]  12-hour time [ ]  "-" empties [ ]  Name (F, 18Y) [ ]
```

---

## 16. Ownership table

| Area | Owns |
|---|---|
| shell | Patient workspace shell (host chrome). `src/pages/ipd/patientDetails/patientDetails.jsx` (ONLY the v2 branch of its chrome; keep the architect's switch points), `src/pages/ipd/v2/shell/**` |
| assessment-preview | Admission Assessment preview. `src/pages/ipd/assessmentForm/AssessmentWriteView.jsx`, `src/pages/ipd/assessmentForm/assessmentFormViewDetails/**`, `src/pages/ipd/tabRx/components/AssessmentDigitalPreview*`, `src/pages/ipd/assessmentForm/PreviewAdmissionAssessment.jsx` (drawer chrome only, print body unchanged), `src/pages/ipd/v2/assessment/preview/**` |
| assessment-editor | Admission Assessment editable form. `src/pages/ipd/assessmentForm/AssessmentsForm.jsx` and every section file in `src/pages/ipd/assessmentForm/` except the preview / print files owned by assessment-preview, `src/pages/ipd/v2/assessment/editor/**` |
| progress-preview | Progress Notes preview. `src/pages/ipd/progressNotes/progressNotesView/**`, `src/pages/ipd/progressNotes/previewProgressNotes.jsx` (drawer chrome only), `src/pages/ipd/v2/progress/preview/**` |
| progress-editor | Progress Notes editable form. `src/pages/ipd/progressNotes/progressNotes.jsx`, `Findings.jsx`, `ChiefComplaint.jsx`, `Vitals.jsx`, `AdditionalRemarks.jsx`, `utils/**`, `src/pages/ipd/v2/progress/editor/**` |
| consultant-preview | Consultant Notes preview. `src/pages/ipd/consultantNotes/ConsultantNotesTimeline.jsx`, `ConsultantNotesPreview.jsx`, `PrintPreview.jsx` and `PrintSettings.jsx` (drawer chrome only), `components/**` (MedicationTable, FilledByCard, LabInvestigationTable, CustomTable, ConsultantNotesPreviewHeader), `src/pages/ipd/v2/consultant/preview/**` |
| consultant-editor | Consultant Notes editable form. `src/pages/ipd/consultantNotes/ConsultantNotes.jsx`, `Vitals.jsx`, `AdditionalRemarks.jsx`, `ClinicalAssessment.jsx`, `ProgressSummary.jsx`, `AgentAlex.jsx`, `src/pages/ipd/v2/consultant/editor/**` |
| ot-preview | OT Notes preview. `src/pages/ipd/otNotes/OtNotesTimeline.jsx`, `src/pages/ipd/otNotes/components/**`, `src/pages/ipd/assessmentForm/PrintPreviewOTNotes.jsx` (drawer chrome only), `src/pages/ipd/v2/ot/preview/**` |
| ot-editor | OT Notes editable form. `src/pages/ipd/otNotes/OtNotes.jsx`, `SurgeryDetails.jsx`, `SurgeryTeam.jsx`, `OperativeNotes.jsx`, `IntraOperativeNotes.jsx`, `PostOperativeNotes.jsx`, `src/pages/ipd/v2/ot/editor/**` |
| crossref-preview | Cross Referral preview. `src/pages/ipd/crossReferral/CrossReferralTimeline.jsx`, `ReferralInformationView.jsx`, `CancelCrossReferralConfirmationPopup.jsx`, `src/pages/ipd/assessmentForm/PrintPreviewCrossReferral.jsx` (drawer chrome only), `src/pages/ipd/v2/crossref/preview/**` |
| crossref-editor | Cross Referral request and consultant response forms. `src/pages/ipd/crossReferral/CrossReferral.jsx`, `ReferralInformation.jsx`, `CrossReferralConsultantNotes.jsx`, `src/pages/ipd/v2/crossref/editor/**` |
| lab-records-activity | Lab Results, Medical Records and Activity Logs. `src/pages/ipd/labResults/**`, `src/pages/ipd/medicalRecords/IPDMedicalRecords.jsx`, `src/pages/ipd/patientDetails/components/ActivityLogs.jsx`, `src/pages/ipd/v2/aux/**` |
| discharge-preview | Discharge Summary preview and drawers. `src/pages/ipd/dischargeSummary/DischargeSummaryReadonly.jsx`, `PreviewDischargeSummary.jsx` (drawer chrome only), `ConfigurePrintSettings.jsx`, `components/DischargeVersionPdfModal.jsx`, `DischargeConfirmationModal.jsx`, `DischargeConfirmationPopup.jsx`, `DayWiseDiagnosisComparison.jsx`, `DischargeSummaryLoading/**`, `CollapsibleSummaryTracker/**`, `PrintPreviewShimmer/**`, `src/pages/ipd/v2/discharge/preview/**` |
| discharge-editor | Discharge Summary editable form. `src/pages/ipd/dischargeSummary/DischargeSummary.jsx`, `utils/**`, `components/` (PatientInformation, PatientHistory, ProvisionalDiagnosis, FinalDiagnosis, DiagnosisAndSurgery, SurgeriesPerformed, CourseInHospital, DischargeAdvice, DischargeNotes, FollowUp, PreparedBy), `src/pages/ipd/v2/discharge/editor/**` |
| handwritten | Handwritten / Stylus viewer and editor chrome. `src/pages/ipd/tabRx/IpdTabRxEditor.jsx`, `IpdTabRxReview.jsx`, `WriteNotesGate.jsx`, `tabRx/components/` (TabRxEntryCard, TypedEntryCard, DigitizedContent, LegacyDigitalPreview, TabRxAuthorStrip, PeriodTitle, VersionChoiceMenu, TpMenu, EntryModeButton, WriteNotesEmptyState, DismissOnClickTooltip, DischargeSummaryActions, tabRxToast, useTabRxConfirm), `tabRx/review/**` chrome, `src/pages/ipd/v2/handwritten/**` |

Shared and architect-owned (ask the integrator, do not edit): `src/pages/ipd/v2/kit/**`,
`src/pages/ipd/v2/__tests__/**`, `src/pages/ipd/v2/__testenv__/**`, `src/App.js`,
`src/utils/constants.js`, `src/pages/ipd/presentation/**`, `docs/ipd-v2/SPEC.md`.
Per-area files you may create: `src/pages/ipd/v2/<area>/legacyBridges.md`,
`docs/ipd-v2/parity/<area>.md`, `docs/ipd-v2/restore/<area>.md`.

---

## 17. Gotchas

1. **The legacy global text rule.** `src/assets/scss/common.scss` applies
   `body table, p, div, span, tr, th, td { font-family: Poppins !important; color: #454551 !important }`.
   ScopeRoot neutralises it for UNCLASSED elements (they inherit) and forces the font to inherit
   on CLASSED ones. Therefore:
   - put the heading font on `h1`-`h6` (or `dt`, `label`, `legend`), never on a span or div;
   - on a classed `span` / `div` / `p` / `td` / `th` that needs a colour other than slate-700,
     write `color: ... !important` (one class outranks the global rule);
   - `h*`, `dt`, `dd`, `label`, `button`, `li` are not affected: normal colour declarations work.
2. **Portals** (Tooltip, OverflowMenu, Drawer, ConfirmDialog, DatePicker popover) render under
   `<body>`, outside your ScopeRoot. DrawerShell and OverflowMenu wrap their content in ScopeRoot
   already; build any other portal content inside a ScopeRoot.
3. **No DS Menu** in tesseract-ui 1.0.6 (types only). Use `OverflowMenu`.
4. **Icon names**: the Tesseract MCP `get_icons` manifest is a different build from the installed
   1.0.6 library and misses names that render fine (printer, note-2, info-circle). Validate with
   the MCP first; if it says no, check the installed list (the icon test does) and use the name
   only if it is installed. `chevron-down` is an alias that resolves to `arrow-down4`.
5. **MCP props vs installed props**: the MCP describes 1.1.0. Confirm each prop in the installed
   bundle (`node_modules/@dhspl-tatvacare/tesseract-ui/dist/tesseract-ui.js`, search the
   component's `displayName` and read its destructured props). Several MCP props (`shape`,
   `iconVariant`, `leftIcon` as a string) are Storybook-only; icon slots take NODES.
6. **DatePicker re-parses on value identity**: never pass a fresh `new Date()` each render; the
   kit's `DateField` memoises by timestamp. `TimeField` takes and returns `"HH:mm"`.
7. **SegmentedControl** without a value selects its first option. Pass `null` for "unanswered"
   (`YesNoField` does).
8. **Tesseract stylesheet** is loaded app-wide through the tabRx imports in App.js; do not import
   `@dhspl-tatvacare/tesseract-ui/styles.css` from v2 (the guard rejects package stylesheets).
9. **Lazy surfaces**: stubs are loaded with `lazyV2`; the first switch to a tab shows a
   LoadingSkeleton for one frame. Keep default exports.
10. **Floating toolbar clearance**: scroll bodies above `ToolbarActions` need bottom padding
    >= 96px so the last card is not hidden behind the glass toolbar.
11. **Shared working tree**: ~15 agents edit in parallel. Edit only your files, with Edit (not
    shell rewrites), and never reformat files.

## 18. Owner feedback, 07-Dec-2026 (binding, overrides earlier sections where they differ)

1. **Consistent insets.** Every surface uses one left/right content inset. The filled-by row, section cards and body content share the same inset, height rhythm and font sizes across previews and forms. No missing padding anywhere.
2. **Filled-by becomes a compact info strip.** Replace the big "Filled By / Being Filled By" card (avatar art, large name, separate chips) with one short strip attached under the header. It shows the doctor's name and role, plus the date, time and period controls in forms or "Created at" in previews. It uses 12/16 meta type, a name of 14/20 at weight 500, and a 36px row height. Every informative block (filled-by, created-at, lock reason, edit window) follows the same strip pattern rather than a big card.
3. **The written page viewer fills the available space.** It grows to the full width and height down to the bottom of the content area, keeping scroll clearance for the floating toolbar. No small framed box in a grey band.
4. **Floating toolbars scale down, design unchanged.** In v2 only, scope a size reduction for the glass ToolbarActions and similar floating toolbars under [data-ipd-v2]: smaller padding, control height and gaps, same look. Do not edit ToolbarActions.jsx itself, because legacy must stay as it is.
5. **Density on small screens.** At 1024 and below, show more data per screen: tighter vertical rhythm, compact headers, no oversized empty bands.
6. **Form side menu selected state.** The selected item in the form's left section menu uses the system's white/neutral selected pill (white surface, primary text and icon). No random blue or violet fill.
7. **Rename in UI copy only.** "Write notes" becomes "Stylus notes", and the typed path becomes "Type notes" (labels, buttons, empty states, menus, tooltips). Keys, flags, routes and API fields stay unchanged.
8. **Form header height.** The editor top header (back, title, Customise, Save or Add Referral) matches the compact patient workspace header height: 52px, title 16/24 at weight 600, actions on the same row.
9. **Section card shell.** Every form and preview section uses the system section card shell (v2 kit FormSection / PreviewCard on DS SectionCard): a header visually separated from the content, a right-aligned TONAL accordion toggle, and identical paddings. No legacy collapsible-wrapper header shadow overlays.
10. **The digital preview is rebuilt, not restyled.** "Label: value | Label: value" run-on paragraphs (tabrx-dg-inline) are not acceptable in v2. Render them as ValueGrid facts (label above value), tables for repeating rows, and rich text blocks.
11. **The rich-text editor stays remote (owner, 07-Dec-2026).** Every form keeps the remote RichTextEditWrapper / RichTextEditor, with its voice dictation and magic pen. v2 only wraps it in the kit Field / section shell; do not replace or restyle its internals. This and the Customization drawer are the documented exceptions to "100% Tesseract".

## 19. Form frame, owner feedback 07-Dec-2026 (binding)

1. **Every v2 form uses `kit/EditorShell`.**
   - DS Header 52px with an outline back arrow and divider, the title, and the patient line.
   - Header actions: secondary actions are tonal neutral sm; the primary (Save / Add Referral) comes last, solid primary sm. Overflow goes in `more`.
   - A white `ModuleRail` of sections on the left (scroll-spy), and one scroll owner.
2. **"Being filled by" is `kit/FilledByStrip`.**
   - A band pinned to the top of the form canvas, right of the rail. It never covers the rail.
   - No user icon. The role is a soft DS Badge tag.
   - Small (sm) date and time controls, and the period as a dropdown (only where legacy let you pick it).
   - On a narrow form the controls stay on top and "Being filled by" drops to a slim second row.
3. **Section cards follow the HMS shell.**
   - A neutral 1px stroke that is full at the top and bottom and fades on the left and right edges. No violet stroke.
   - A soft violet glow leaking from the header's top-left, and no header divider.
4. **The remote rich-text editor stays.**
   - Its wrapper is flat, so there is no box inside a box.
   - Template, Save and Clear are neutral tonal 32px icon-only squares (44px on touch), labels kept for screen readers.
   - The kebab is the Tesseract `3-dots-more` glyph.
   - In single-editor sections these tools sit on the section header row, as in VoiceRx. Multi-part sections keep a tools row per part, and sections with a collapse toggle keep their row.
5. **Section icons:** never the library `user` glyph (it is an org chart). Complaint uses `message-question`, basic/patient info `personalcard`, examination `stethoscope`.
6. **Global colour rule:** the legacy rule in `src/assets/scss/common.scss` (`body span { color: #454551 !important }`, and the same for div, p and table cells) now skips `[data-ipd-v2]` subtrees through `:not(:where(...))`, which keeps the same specificity for legacy. Tesseract components inside v2 keep their own colours, e.g. white icons on selected tiles.
7. **Form sections are the DS `RxPadSection`**, the same shell as the VoiceRx Rx pad sections (pr-4169: Symptoms, Examinations). The kit `FormSection` renders it with its default Repeat / Template / Save / Clear set turned off, because the remote editor owns those actions.
   - Header: a 24px violet-500 bulk icon in a 32px chip, title 16/24 semibold, and the collapse chevron on the left.
   - The v2 skin adds HMS compact padding, the faded neutral stroke and the violet header glow.
   - The remote editor's Template, Save and Clear images are repainted with the VoiceRx glyphs: `grid-5`, `ram` and `eraser`, linear, slate-600.
