# IPD redesign: handoff and prompt for a Codex multi-agent run

Written 3 December 2026. The user confirmed that the Claude agents stopped before Codex resumed work in this checkout.

## 1. Where things are
- Repo `/Users/shyamsundar/Documents/work-tp/Pm-Doctor-Portal`, branch `codex/ui-enhancement`, live baseline `origin/ipd-dev` (`69d3d75dc`). All work is uncommitted. Never reset, stash, clean, switch or commit.
- Preview `http://127.0.0.1:3000/ipd/inPatients`. Start only if it is not running: `REACT_APP_ENV=ipd PORT=3000 HOST=127.0.0.1 BROWSER=none npm start`. The user signs in; agents never type, print or store a token.
- Read in this order: `docs/IPD-TESSERACT-CLAUDE-HANDOFF.md` (contracts), `docs/ipd-screen-plan.md` (every screen), `docs/ipd-agent-brief.md` (rules for each agent, contrast script).
- Design rules: `~/.claude/skills/hims-ui-godbook/` and `/Users/shyamsundar/Documents/gen-hims-v3-uat-feedback/HIMS-Frontend/docs/HIMS-UI-GUIDEBOOK.md` (sections 1, 4, 14, 16, 17). Read only: never edit a `gen-hims-v3*` folder.
- Order when rules differ: the user's latest words, then the IPD handoff, then the Godbook.

## 2. Shared layer built in this pass (`src/pages/ipd/presentation/`)
| File | Job |
|---|---|
| `IpdGeometry.module.scss` | 52px top bars, 60px title strip, card overlaps the hero by 40px, bolder patient name |
| `IpdContrast.module.scss` | Undoes the legacy `body span { color: #454551 !important }` inside IPD; white split button in the patient hero |
| `IpdSectionCards.module.scss` + `IpdFormLayout.*` | Each `.patient-section` is the one card; inner groups flat; sections fold with fields kept mounted |
| `ipdSectionIcons.js`, `IpdSidebarIcons.jsx` | One icon table for the patient and form rails; names checked on the icon server |
| `IpdResponsiveRails.module.scss`, `ipdScrollEdges.js` | Phone rails as one sideways row; shades where a row or menu continues |
| `IpdPageHeader.*` | Info icon with the page purpose |
| `IpdEmptyState.*`, `ipdNames.js` | One empty state; `withDr()` for display only |
| `src/pages/add-patient/**`, `src/hooks/useKeyboardAwareDrawer.js`, `src/pages/appointment-listing/data/viewPreferences.js` | Copied verbatim from `origin/prod`. Keep byte-identical |

Behaviour notes: Create Admission opens the new Add Patient sidebar, except for Parent Link hospitals, which keep the routed form. CTAs say "Stylus", the menu says "Stylus" and "Type", and the Written / Digital switch stays. The floating toolbar keeps its live glass style: do not restyle it.

## 3. Verified and not verified
See [screen plan results](ipd-screen-plan.md#results) for measured browser checks and automated test status. The resumed pass verified five viewport sizes on the main lists and selected forms, opened the Add New Patient drawer from the keyboard, and checked that Stylus keeps an explicitly chosen zoom across reopen. The earlier progress timeline check at 1366×900 confirmed the date trigger and floating glass toolbar.

IPD navigation stays compact. The wide rail, hover and touch expansion, pin control and saved expanded state are no longer used. Saving with a folded section, printed output and role-gated screens remain unverified. The approved production Add New Patient drawer and legacy route differ in name validation and initial gender. The screen plan records that difference and the read-only test limits.

Known gaps carried over include the iPad canvas landscape preference, patient switching and login-dependent logo rules.

## 4. Agent results
The user confirmed the Claude agents stopped. Codex captured a private local backup at `/private/tmp/ipd-ui-handoff-bv64jggc` before editing. See the screen plan for the Codex verification results.

## 5. Prompt to paste into Codex

```text
You are the lead of a multi-agent UI refinement of the IPD module in
/Users/shyamsundar/Documents/work-tp/Pm-Doctor-Portal (branch codex/ui-enhancement,
everything uncommitted and precious).

READ FIRST, fully: docs/IPD-CODEX-HANDOFF.md, docs/IPD-TESSERACT-CLAUDE-HANDOFF.md,
docs/ipd-screen-plan.md, docs/ipd-agent-brief.md. Then git status and git diff.

GOAL: make every IPD screen compact, readable, aligned and calm on desktop, iPad and phone.
Nothing oversized, congested or floating in white space. Frontend presentation only.

NEVER: change a service, API, payload, route, permission, validation, Redux flow, print or PDF.
Remove or add an option, field, column or action. Touch OPD looks. Change package versions.
Run git add, commit, stash, checkout, restore, reset, clean, switch or push. Click Save,
Confirm, Submit, Discharge, Approve, Delete, Digitize, Print or Download on real data.
Type, print or store a token. If you see /login, ask the user to sign in.

STEP 0, you alone: copy `git diff --binary` and the untracked files to a folder outside the
repo. Confirm port 3000 serves this app. Close section 3 "Not verified yet" of the Codex
handoff and fix shared-layer bugs BEFORE any agent starts. Only you edit the shared files.

STEP 1: run one agent per group, at most THREE at a time (this Mac has 8 cores and 16 GB and
swaps badly above that). No two agents own the same file. Use the file lists below.
  A Lists: src/pages/ipd/inPatients/**, components/DateRangeFilter.js,
    presentation/{IpdTable,IpdFilters}.module.scss, IpdActiveFilterBar.jsx, IpdSortIcon.jsx
  B Ward, billing, config, pendant, research: wardAndBedManagement/**, billing/**,
    admissionBilling/**, dischargeSummary/DischargeLookupConfig.jsx, neoCaptures/**,
    researchDashboard/ResearchDashboard.jsx, IPD-gated branches of opdBilling billingDashboard,
    presentation/{IpdAuxiliary,IpdAuxiliaryTables,IpdAuxiliaryFilters,IpdPolish,IpdDischargeConfig}.module.scss
  C Admission: createAdmission/**, patientAdmission/**, addNewPatient/**,
    presentation/IpdAdmission.module.scss
  D Timelines and read-only tabs: progressNotes/progressNotesView/**, the *Timeline.jsx files,
    ConsultantNotesPreview.*, tabRx/components/{TabRxEntryCard,TypedEntryCard,DigitizedContent,
    AssessmentDigitalPreview,WriteNotesEmptyState}.*, labResults/**, patientDetails/components/**,
    dischargeSummary/DischargeSummaryReadonly.*, presentation/{IpdProgressPreview,
    IpdAdmissionPreview,IpdReadOnly,IpdPatientAuxPreviews,IpdTimelines}.module.scss
  E Editable forms: assessmentForm, progressNotes/{Vitals,progressNotes}.jsx,
    consultantNotes/ConsultantNotes.jsx, otNotes, crossReferral, dischargeSummary/DischargeSummary.jsx
    and its components (not timelines, previews or DischargeLookupConfig), presentation/{IpdAssessment,
    IpdProgressForm,IpdConsultantForm,IpdOtNotes,IpdCrossReferral,IpdDischargeForm,IpdFormFields}.module.scss
  F Print preview pages, print settings, Stylus editor chrome: preview*/PrintPreview*/PrintSettings,
    tabRx editor, review, Toolbar.js, TemplateSidebar.js (look only), presentation/IpdPreviews.module.scss.
    Never CanvasEngine.js, pointer, zoom, stroke, export or draft logic.

EACH AGENT loops: read its plan rows and diff; look at the live screen; list the five worst
problems with measurements (px, contrast ratio); fix; look again at 375x812, 768x1024,
1024x768, 1366x900 and 1920x1080; run the contrast script; criticise its own result as a
doctor on a busy round; fix once more; report files, checks and what is left. No servers,
builds or suites inside agents.

CHECK ON EVERY SCREEN: one card level and no repeated title; one padding owner; headings and
controls on one baseline; type scale from the brief; white text and icon on solid blue;
disabled readable; tabs scroll sideways, no More tab; pinned last table column that never
covers the name; square icon buttons with tooltip and label; bold close-square; red asterisk
on mandatory fields; helper text in info tips; six-dot grip only where dragging already
exists; loading, empty, error, one row, long names; keyboard order and Escape; menus inside
the viewport; no em dash, en dash or emoji in on-screen text.

STEP 2: one separate reviewer agent, read only, compares the whole diff with origin/ipd-dev
and lists any changed handler, condition, option, payload, request, route or print code.
Fix or revert each by hand edit.

STEP 3, you: walk every screen at all five sizes; run the applied-filter test, then
the production build (one heavy job at a time, into a folder that does not replace build/);
check one OPD screen before and after IPD. Update docs/ipd-screen-plan.md "Results" with
measured facts. Static checks are not visual sign-off. List failures and untested parts plainly.
```
