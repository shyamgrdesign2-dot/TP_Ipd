# Pm-Doctor-Portal

Doctor portal website built with React + Ant Design.

## Build tweaks
- Production builds ship without source maps to speed up webpack; set `GENERATE_SOURCEMAP=true` if you need them.
- The ESLint webpack plugin is disabled for all builds to speed up dev/prod (`DISABLE_ESLINT_PLUGIN=true` is set in env, scripts, and Dockerfile); set `DISABLE_ESLINT_PLUGIN=false` when you explicitly want linting.
- For a private map (not referenced in bundle) use `npm run build:release`, which sets `PROD_SOURCEMAP_MODE=hidden` so you can upload maps to Sentry without exposing them publicly.

## Debugging production issues without source maps
- By default prod builds skip source maps; if you need them for a one-off investigation run `npm run build:debug` (enables maps and linting) or set `GENERATE_SOURCEMAP=true` before `npm run build`.
- Keep debuggable bundles off the public CDN once you're done; they expose original source. Prefer downloading the debug build locally or uploading maps to your error tracker (e.g., sentry-cli in `npm run eject`).
- In production, browser stack traces will point to minified files; reproduce locally with the same env vars, run the debug build, and map stack traces there.
- For Module Federation/remote errors, enable hidden source maps and upload them for both the host and each remote build; otherwise stack traces will only show runtime shims like `__federation__` chunks. Hidden maps keep the public bundle small yet let Sentry symbolize the stacks by release.

---

## Branch: `ipd_dr.agent_shyam_final`

**Base:** `ipd-prod` | **Date:** July 2026 | **Status:** Frontend prototype with mock data, ready for backend integration

### What changed

This branch adds the **Doctor Agent** side-panel to the IPD module. It is an AI-assisted clinical intelligence panel that surfaces patient data, alerts, and ward overviews for doctors during inpatient rounds.

**Stack:** React + plain CSS (3200+ line stylesheet), Zustand stores, own Axios instance to `:4000` mock backend

### Architecture

```
src/pages/ipd/doctorAgent/
  DoctorAgentFab.jsx       -- floating trigger button (spark icon)
  DoctorAgentMount.jsx     -- mounts panel inside IPD layout
  DoctorAgentPanel.jsx     -- main panel: ward view + patient view, tab switching
  cards/                   -- 15 clinical cards (AgentCardShell + individual cards)
  engine/                  -- alertEngine.js (threshold-based clinical alerts)
  hooks/                   -- usePatientData, useWardData
  services/                -- agentApi.js (real API), mockData.js, wardMockData.js
  stores/                  -- panelStore, patientContext, workspaceStore (Zustand)
  styles/                  -- doctorAgent.css (all styling)
  chat/                    -- PillBar.jsx
  docs/                    -- specification documents
```

### Clinical cards (15 total)

| Card | Category | Description |
|------|----------|-------------|
| VitalsCard | Data | Current vitals with threshold alerts |
| VitalTrendsCard | Data | Vital parameter trends with mini charts |
| BloodSugarCard | Data | Blood sugar readings and trends |
| FlaggedLabsCard | Data | Lab values outside normal range |
| CriticalLabTrendsCard | Data | Critical lab parameter trend charts |
| FluidBalanceCard | Data | Intake/output fluid balance tracking |
| MedicationCard | Data | Active medications and schedule |
| ProgressNotesCard | Data | Doctor progress notes with SBAR format |
| NursingNotesCard | Data | Latest nursing observations |
| PainCard | Data | Pain assessment scores |
| RiskScoresCard | Analysis | Clinical risk scoring (falls, pressure injury) |
| InfectionControlCard | Analysis | Infection markers and isolation status |
| BloodTransfusionCard | Action | Transfusion orders and reactions |
| ChemoCard | Action | Chemotherapy protocol and cycle tracking |
| DialysisCard | Action | Dialysis schedule and parameters |

### Key features

- **Ward view:** task feed showing all admitted patients with alert counts, quick-glance status
- **Patient view:** auto-cards (Snapshot, Notes, Vitals) load on patient select, additional cards on demand
- **Card shell:** consistent anatomy with header, severity stripe (normal/caution/warning/critical), expand/collapse
- **Alert engine:** threshold-based clinical alerts with tiered severity levels
- **Mock data layer:** complete mock patient data for development without backend
- **Own Axios instance:** separate API client hitting `:4000` for Doctor Agent endpoints

### Mock backend (port 4000)

| Endpoint | Purpose |
|----------|---------|
| Auth endpoints | Token exchange for agent context |
| Admission GraphQL | Patient admission data queries |
| Nursing REST streams | Vitals, notes, medications, labs |

### UI details

- Slide-out panel from right side of IPD view
- Gradient spark icon FAB as trigger
- Purple/violet gradient headers on section cards
- Mini line charts (MiniLineChart.jsx) for trends
- Responsive: targets desktop and iPad
- 3200+ lines of custom CSS (no component library for the panel)

### Specification docs

- `DESIGN_BRIEF.md` -- canonical UX spec: ward task feed, patient auto-cards, card shell anatomy, threshold tiers, build phases
- `WARD_OVERVIEW_SPEC.md` -- ward view layout and interaction spec
- `docs/DOCTOR_AGENT_SPEC.md` -- comprehensive technical specification
- `docs/PATIENT_VIEW_CARDS.md` -- card catalog with data shapes and rendering rules
- `docs/DATA_FLOW_AND_CHIPS.md` -- data flow architecture and chip/filter system
- `docs/WARD_VIEW_SPEC.md` -- ward view technical spec

### Commits on this branch

| Commit | Description |
|--------|-------------|
| `7975635e6` | Doctor Agent side-panel for IPD rounds |
| `9940dc45f` | Add comprehensive Doctor Agent specification doc |
| `57d51bd96` | Update spec: file tree, mount/routing, CSS arch, card lifecycle |
| `1bb5ebee8` | WIP: pre-switch snapshot |
