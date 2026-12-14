# PR 4480: IPD v2 patient workspace (Tesseract UI)

PR: https://github.com/DHSPL-Tatvacare/Pm-Doctor-Portal/pull/4480
Branch `feat/ipd-v2-tesseract-ui-dev` into `ipd-dev`. One commit, 662 files. Frontend only.

## What it does
- Adds a redesigned IPD patient workspace built on `@dhspl-tatvacare/tesseract-ui`, in `src/pages/ipd/v2`.
- Legacy IPD is still the default. v2 renders only when one of these is true:
  1. The URL has `?ipdUi=v2`. This is saved to localStorage `ipd-ui`; `?ipdUi=legacy` switches back.
  2. The GrowthBook feature `ipd-tesseract-ui` is on (`GB_IPD_TESSERACT_UI` in `src/utils/constants.js`).
- The flag logic is in `src/pages/ipd/v2/kit/useIpdUiV2.js` and `kit/IpdUiSwitch.jsx`.
- v2 routes are lazy-loaded in `src/App.js`, so legacy mode never loads v2 code.
- No backend or API changes. Request payloads are the same as legacy.

## v2 folder layout (`src/pages/ipd/v2`)
| Folder | What it holds |
|---|---|
| `kit/` | Shared v2 pieces: PageHero, PreviewCard, CardRail, HeroTools (date filter in the banner), DateRangeFilter, InfoStrip, Glyphs, EditorHeaderTools (Autofill, Customise) |
| `shell/` | `PatientWorkspaceLayoutV2` (header, section nav, banner) and the Discharge banner slot (version picker and status tag) |
| `assessment/` | Admission Assessment preview and editor |
| `progress/` | Progress Notes preview and editor |
| `consultant/` | Consultant Notes preview and editor |
| `ot/` | OT Notes preview and editor |
| `crossref/` | Cross Referral preview and editor |
| `discharge/` | Discharge Summary editor and drawers. The print preview is the exact legacy one. |
| `handwritten/` | Stylus (TabRx) editor header and strip, Written/Digital entry cards, written page viewer |
| `aux/` | Lab Results, Activity Logs, Medical Records |
| `theme/` | Tesseract fonts and tokens, scoped to `[data-ipd-v2]` |
| `__tests__`, `__testenv__` | Jest tests (37 suites, 599 tests) and a jsdom environment without canvas |

## Changes outside v2
- **Legacy IPD screens** (`assessmentForm/`, `consultantNotes/`, `dischargeSummary/` and others): logic moved into `use*Controller.js` hooks and `*Helpers.js` files, so legacy and v2 share one source of behaviour. Legacy UI and payloads are unchanged.
- **`src/pages/ipd/presentation/`**: shared SCSS modules and small components (filter bar, empty state, form layout, page header).
- **`src/assets/scss/common.scss`**: the legacy global font and colour override now skips the `[data-ipd-v2]` subtree and Tesseract buttons. Other screens are unchanged.
- **`VisitMedicalRecords.js` and the OPD billing dashboard**: optional IPD-only props (`IpdActiveFilterBar`, `ipdFilterPresentation`). These default off.
- **`src/pages/add-patient/*`, `src/hooks/useKeyboardAwareDrawer.js`, `appointment-listing/data/viewPreferences.js`**: copied byte for byte from `prod`. IPD Create Admission uses the add-patient drawer.

## Deliberately not in the PR
- Local mock patients (`src/pages/ipd/mock`, `public/ipd-mock`) and their dev-only loader in `axiosService.js`.
- Local notes and handoffs (`docs/`, `context.md`), and editor and agent config (`.claude`, `.impeccable`).

## House rules for anyone continuing
- Use Tesseract tokens only. The `v2KitRules` test blocks raw hex, rgb and odd px values.
- In UI copy: no em dashes, labels end with a colon, tags are tonal.
- Don't change payloads or backend contracts, and never add or remove form options.
- Don't touch the Doctor Agent panel, the IPD sidebar, `Toolbar.js` or `CanvasEngine.js`.
- Don't change the Discharge print preview.

## Verified
- v2 tests: 599 of 599 passed. (Jest exited with code 1 after reporting all passed.)
- `REACT_APP_ENV=ipd npm run build` passed, with warnings only.
- The commit applies to `ipd-dev` with no conflicts.

## Before merge
- Create the GrowthBook feature `ipd-tesseract-ui`, default off.
- Decide whether `?ipdUi=v2` should work outside dev and UAT.

## Run locally
- `npm run start:dev` (needs `.env.dev`), then open `/ipd/inPatients?ipdUi=v2`.
- Tests: `CI=true node scripts/test.js --runInBand --watchAll=false --testTimeout=60000 src/pages/ipd/v2`
