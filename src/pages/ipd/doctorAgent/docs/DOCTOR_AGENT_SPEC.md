# Doctor Agent: Complete Specification

> Single-source-of-truth handoff doc for the frontend dev (and their AI agent).
> Covers file tree, mount/routing, CSS architecture, ward view, patient view,
> every card, every threshold, backend endpoints, source forms, and migration path.

---

## 0. File Tree

```
src/pages/ipd/doctorAgent/
  index.js                    # barrel: re-exports DoctorAgentMount, DoctorAgentFab, DoctorAgentPanel
  DoctorAgentMount.jsx        # top-level orchestrator: route detection, patient context, body class
  DoctorAgentFab.jsx          # FAB button (right-edge, rotated SVG shell with animated gradient)
  DoctorAgentPanel.jsx        # main panel: WardView + PatientView + all inline helper components
  constants.js                # AI_GRADIENT, PANEL_WIDTH, ALERT_TIERS, TIER_COLORS, WORKSPACE enum

  cards/
    AgentCardShell.jsx         # shared card wrapper (icon, title, collapse, loading skeleton, tooltip)
    MiniLineChart.jsx          # Chart.js line chart wrapper (used by VitalTrends + CriticalLabTrends)
    VitalsCard.jsx             # latest vitals with per-vital thresholds
    MedicationCard.jsx         # MAR: drugs + infusions split tables
    FluidBalanceCard.jsx       # 24h intake/output/net with breakdown
    BloodSugarCard.jsx         # diabetic chart readings
    NursingNotesCard.jsx       # latest nursing daily note fields
    PainCard.jsx               # pain score with tier badge
    RiskScoresCard.jsx         # Braden, Morse, Pain, qSOFA
    FlaggedLabsCard.jsx        # abnormal lab values with flag arrows
    VitalTrendsCard.jsx        # Chart.js line trends per vital
    CriticalLabTrendsCard.jsx  # Chart.js line trends per lab parameter
    ProgressNotesCard.jsx      # dual export: NursingProgressNotesCard + MOProgressNotesCard
    BloodTransfusionCard.jsx   # transfusion records with observation vitals
    ChemoCard.jsx              # chemotherapy sessions with toxicity grading
    DialysisCard.jsx           # dialysis sessions with pre/post vitals
    InfectionControlCard.jsx   # isolation, screening, PPE, alerts

  engine/
    alertEngine.js             # getAlertTier(): maps section data to critical/warning/stable
    sectionMeta.js             # PATIENT_SECTIONS array (key, label, icon) -- reference only

  hooks/
    usePatientData.js          # per-section lazy fetcher with mock fallback
    useWardData.js             # Redux patient list + mock clinical overlay

  services/
    agentApi.js                # axios at localhost:4000, 7 fetch functions
    mockData.js                # MALE_MOCK + FEMALE_MOCK full patient profiles
    wardMockData.js            # 10 ward patient profiles + flag/chip builders

  stores/
    panelStore.js              # Zustand: isOpen, open(), close(), toggle()
    patientContext.js           # Zustand: current patient identity + setPatient/clearPatient
    workspaceStore.js          # Zustand: mode (ward/patient) + setMode()

  styles/
    doctorAgent.css            # all styling (3200+ lines), da- prefix, scoped via :where(.da-root)

  panel/
    AgentSpark.jsx             # simple spark SVG icon (legacy, not actively used)

  chat/
    PillBar.jsx                # early pill-bar prototype (legacy, superseded by inline chip bar in DoctorAgentPanel)

  docs/                        # documentation (this file + earlier drafts)
```

**Dependencies added to package.json:** `zustand: ^5.0.14` (state), `chart.js` + `react-chartjs-2` (trends charts). Everything else uses existing project deps (React 18, Redux, react-router-dom, axios, Ant Design).

---

## 1. Architecture Overview

### How It Mounts

In `src/App.js`, two lines were added:

```js
import { DoctorAgentMount } from "./pages/ipd/doctorAgent";
// in render:
{!isLoginPage && <DoctorAgentMount />}
```

`DoctorAgentMount.jsx` is the orchestrator. It:
1. Renders only on `/ipd/*` routes (`location.pathname.startsWith("/ipd")`)
2. Detects patient-detail route (`/ipd/patient-details`) vs ward route
3. Extracts patient info from `location.state.patientDetails` and writes it to `patientContext` Zustand store
4. Toggles `body.da-panel-docked` class when panel is open (pushes main app content left)
5. Renders `<DoctorAgentFab />` + `<DoctorAgentPanel />`

### Panel Layout

```
DoctorAgentPanel (fixed right side-panel, adaptive width)
  +-- Header bar ("Dr. Agent" brand + collapse button)
  +-- PatientChip (shown in patient mode: name, gender, age)
  +-- WardView (default mode: ward overview + grouped patient list)
  +-- PatientView (patient mode: snapshot card + on-demand cards via chip bar)
  +-- PrivacyBar (footer: "Data stays private. AI-assisted, you decide")
```

**Panel width is NOT fixed.** It uses CSS clamp for adaptive sizing:
- Desktop (>1024px): `clamp(350px, 28vw, 420px)` -- scales between 350-420px
- Tablet/narrow (<= 1024px): `clamp(330px, 40vw, 360px)` -- scales between 330-360px
- Stored in CSS variable `--da-panel-width`, used everywhere that needs the width

### FAB (Floating Action Button)

`DoctorAgentFab.jsx`: a custom SVG "pill" shape pinned to the right edge of the viewport, rotated 90 degrees to sit vertically. Animated gradient fill (pink -> purple -> indigo, 6s cycle). Z-index 1050. Slides off-screen when panel opens.

### CSS Architecture

- **Prefix:** All classes use `da-` prefix (Doctor Agent)
- **Scoping:** `:where(.da-root)` wrapper resets box-sizing and font for all children without leaking into the parent app
- **No Tailwind.** Plain CSS only. The project uses Ant Design globally.
- **Body class `da-panel-docked`:** When panel opens, `body` gets `padding-right: var(--da-panel-width) !important` to push the main IPD content left
- **Body class `da-panel-active`:** Toggled by `DoctorAgentPanel`, used by TalkativeWidget to shift its FAB position
- **Z-index stack:** FAB = 1050, Panel = 1040 (`--da-panel-z`), Chat widget = 1060, Talkative = 1055
- **Icon system:** `TpIcon` component uses CSS mask-image from the TP CDN (`pmdoctorportal.tatvacare.in/tp-icons/rounded/{variant}/{name}.svg`). Uses `currentColor` so icons inherit text color. Local SVGs in `public/icons/dr-agent/` for brand assets.
- **File:** Single CSS file at `styles/doctorAgent.css` (3200+ lines), imported by `DoctorAgentMount.jsx`

### AgentCardShell (Shared Card Wrapper)

Every card component is wrapped in `AgentCardShell`. It provides:
- Header with icon (from `SECTION_ICONS` map: activity, pill, droplet, chart, shield, clipboard, alert)
- Title text
- Optional info tooltip (hover/click "i" icon)
- Collapsible body (click header to collapse/expand)
- Loading skeleton (pulsing placeholder rows when `loading=true`)
- Error and empty states are handled by each card individually

### State Management (Zustand)

| Store | File | State |
|-------|------|-------|
| `panelStore` | `stores/panelStore.js` | `isOpen`, `open()`, `close()`, `toggle()` |
| `patientContext` | `stores/patientContext.js` | `patientId`, `admissionId`, `patientName`, `bed`, `ward`, `uhid`, `gender`, `age`, `consultant`, `diagnosis`, `admissionDate`, `setPatient()`, `clearPatient()` |
| `workspaceStore` | `stores/workspaceStore.js` | `mode` ("ward" or "patient"), `setMode()` |

### Patient Context Flow

```
User navigates to /ipd/patient-details (via ward card click or IPD sidebar)
  -> DoctorAgentMount detects route change
  -> extractPatientParams() reads location.state.patientDetails
  -> setPatient() writes to patientContext store
  -> setMode(WORKSPACE.PATIENT) switches workspace
  -> DoctorAgentPanel renders PatientView instead of WardView

User navigates away from /ipd/patient-details
  -> clearPatient() resets patientContext
  -> setMode(WORKSPACE.WARD) switches back
  -> DoctorAgentPanel renders WardView
```

### Data Layer

**API layer** (`services/agentApi.js`): Axios instance at `localhost:4000`, auto-authenticates with mock credentials (`doctor1/doctor123`). All endpoints live under `/admission-service/api/`. Every call goes through `authedGet()` which auto-authenticates on first request, then uses the cached token.

**Mock fallback** (`services/mockData.js`, `services/wardMockData.js`): Two complete patient profiles (male + female) with full clinical data for every card. Mock data serves as both dev demo and API-failure fallback.

**Hook: `usePatientData`** (`hooks/usePatientData.js`): Per-section lazy fetcher. Maps section keys to API calls via `FETCHERS` object. Sections without a fetcher (e.g., flaggedLabs, vitalTrends, criticalLabTrends, progressNotes, bloodTransfusion, chemo, dialysis, infectionControl) go straight to mock. On API failure, silently falls back to mock. Once a section is fetched, it is never re-fetched (deduped via `fetchedRef`).

**FETCHERS map (what has a real API vs mock-only):**

| Section key | Has API fetcher? | Fetcher function | Identifier used |
|-------------|-----------------|------------------|-----------------|
| `vitals` | Yes | `fetchVitals(patientId)` | Patient ID |
| `mar` | Yes | `fetchDrugAdmin(admissionId)` | Admission ID |
| `fluid` | Yes | `fetchFluidBalance(patientId)` | Patient ID |
| `bloodSugar` | Yes | `fetchDiabeticChart(patientId)` | Patient ID |
| `riskScores` | Yes | `fetchRiskScores(patientId)` | Patient ID |
| `nursingNotes` | Yes | `fetchNursingNotes(admissionId)` | Admission ID |
| `pain` | Yes | `fetchPainAssessment(patientId)` | Patient ID |
| `flaggedLabs` | No (mock) | -- | -- |
| `vitalTrends` | No (mock) | -- | -- |
| `criticalLabTrends` | No (mock) | -- | -- |
| `progressNotes` | No (mock) | -- | -- |
| `moNotes` | No (mock) | -- | -- |
| `bloodTransfusion` | No (mock) | -- | -- |
| `chemo` | No (mock) | -- | -- |
| `dialysis` | No (mock) | -- | -- |
| `infectionControl` | No (mock) | -- | -- |

**Hook: `useWardData`** (`hooks/useWardData.js`): Reads IPD patient list from Redux (`state.inPatients.patients.data`), normalizes each patient via `normalizePatient()`, overlays ward mock clinical data via `getWardMockData()`, computes overview stats and ward groupings. Capped at 10 patients.

### Chip-to-Card Rendering Lifecycle

When the user taps an on-demand chip in Patient View:

```
1. handleChipClick(chip) called
2. chip.id added to activatedChips state (chip disappears from bar)
3. TypingLoader renders ("Loading {label}...")  -- 3 second delay
4. After 3s: fetchSection(chip.id) called on usePatientData hook
5. chip.id added to loadedChips state
6. CARD_MAP[chip.id] resolves to the card component (e.g., VitalsCard)
7. Card renders with data={section.data}, loading={section.loading}, error={section.error}
8. 80ms later: auto-scrolls the card into view
9. FeedbackRow renders below the card (thumbs up/down + Source button)
```

---

## 2. Ward View

Ward View is the default when the panel opens. It shows a greeting, a rounds overview card, and patients grouped by ward.

### 2.1 Rounds Overview Card

**What it shows:**
- Today's date (e.g., "Thu, 17 Jul 25")
- Total patients count
- Ward count
- New today count
- Flagged patients count (if > 0, shown in red badge)
- Referrals count (if > 0, shown with transfer arrow icon)

**Data source:** Computed from the ward patient list via `getOverviewStats()`:
- `total` = number of patients
- `wardCount` = unique ward names
- `newToday` = patients whose `admittedOn` == today
- `flagged` = patients with any out-of-range vital or abnormal lab
- `referrals` = patients with `isReferral: true`

**Backend dependency (production):**
- IPD patient list: comes from Redux `state.inPatients.patients.data`, populated by the existing IPD admission flow (GraphQL query to GenX admission service)
- Currently: mock clinical overlay from `wardMockData.js` on top of real patient identities

### 2.2 Ward Patient Card

Each patient is rendered as a card within a collapsible ward group.

**Card anatomy:**

| Section | What it shows | Source |
|---------|---------------|--------|
| **Avatar** | 2-letter initials from patient name | Patient name |
| **Name row** | Full name + "REFERRAL" badge (if applicable) | Admission data |
| **Meta row** | Gender initial / Age | Bed number | Admission data |
| **Diagnosis** | "Dx: {diagnosis text}" | `diagnosis` field |
| **Flag chips** | Out-of-range vitals (red triangles + values) | Vital signs |
| **Lab chip** | "{N} abnormal labs" with tooltip listing each | Lab results |
| **Clinical chips** | MAR, Fluid, RBS, Pain, GCS, Fall Risk, Dialysis, Transfusion | Various nursing forms |
| **Referral line** | "Referral: {reason}" with transfer icon | Referral data |
| **Footer left** | "Response: {Improving/Stable/Deteriorating/No Change}" | Nursing assessment |
| **Footer right** | "Stayed: {N}d" badge | Computed from `admittedOn` |

**On tap:** Navigates to `/ipd/patient-details` with the patient's admission state object, which triggers the existing IPD patient detail view + sets patient context in the Dr. Agent panel.

### 2.3 Vital Flag Logic (Ward Cards)

Thresholds used by `checkVitalFlags()` in `wardMockData.js`:

| Vital | Flag condition | Chip direction |
|-------|---------------|---------------|
| SpO2 | < 92% | low |
| HR | > 120 bpm | high |
| HR | < 50 bpm | low |
| Systolic BP | > 180 mmHg | high |
| Systolic BP | < 90 mmHg | low |
| Temp | > 38.5 C | high |
| Pain | >= 7/10 | high |

### 2.4 Clinical Chip Logic (Ward Cards)

Built by `buildClinicalChips()` in `wardMockData.js`. Each chip type has a visibility condition:

| Chip | When shown | Color logic | Tooltip |
|------|-----------|-------------|---------|
| **Fluid** | Net balance > +500 or < -300 mL | Amber if net > 1000, else blue | Intake, output, net |
| **RBS** | Patient has diabetic chart data | Red if RBS > 250 or < 70, else blue | Latest RBS, insulin given, recorded time |
| **Pain** | Pain score 4-6 (below flag threshold but still notable) | Amber | None |
| **GCS** | GCS <= 14 | Red if GCS <= 8, amber if <= 14 | None |
| **Fall Risk (Morse)** | Score >= 45 | Red if >= 51, amber if >= 45 | None |
| **Dialysis** | Patient has active dialysis status | Blue | None |
| **Transfusion** | Patient has active transfusion status | Blue | None |
| **MAR** | Patient has MAR data (always, if data exists) | N/A (custom render) | Drugs given/total, held, infusions running/total |

### 2.5 Ward Data Pipeline (Production Migration)

Currently, the ward view works like this:

```
Redux IPD patient list (real patient identity)
    |
    v
normalizePatient() -- extracts id, name, bed, ward, gender, age, etc.
    |
    v
getWardMockData() -- overlays mock clinical data (vitals, labs, chips)
    |
    v
Rendered in WardPatientCard
```

**To go live**, replace the mock overlay with real API calls:

| Data point | Backend endpoint (production) | Form/module that captures it |
|------------|------------------------------|------------------------------|
| Vitals | `/admission-service/api/vitals/{patientId}` | Nursing vital signs form |
| Labs | LIMS integration or lab results API | Lab information system |
| Fluid balance | `/admission-service/api/fluid-balance/patient/{patientId}` | Nursing I/O chart |
| Diabetic chart | `/admission-service/api/diabetic-chart/{patientId}` | Diabetic monitoring form |
| MAR | `/admission-service/api/drug-admin/visit/{visitId}` | Pharmacy/drug admin module |
| Nursing notes | `/admission-service/api/nursing-daily-notes/by-admission/{admissionId}` | Nursing daily notes form |
| Risk scores | `/admission-service/api/risk-scores/patient/{patientId}` | Nursing assessment form (Braden, Morse, Pain) |
| Pain assessment | `/admission-service/api/pain-assessment/patient/{patientId}` | Pain assessment form |
| Diagnosis | Already in admission data | Admission form / doctor's order |
| GCS | Nursing assessment | Glasgow Coma Scale form |
| Referral status | Admission / referral module | Referral request form |
| Dialysis status | Dialysis unit system | Dialysis session form |
| Transfusion status | Blood bank system | Transfusion record form |

---

## 3. Patient View

Shown when a patient is selected. Has two sections: an auto-loaded **Rounds Snapshot Card**, and **on-demand cards** activated via chip bar.

### 3.1 Rounds Snapshot Card (Auto-loaded)

The snapshot is the first thing a doctor sees. It aggregates key clinical data into a single glanceable card.

**Tier badge logic (header):**

| Tier | Condition | Badge color |
|------|-----------|-------------|
| Critical | SpO2 < 90% OR HR >= 130 | Red |
| Warning | BP >= 140 or <= 90 OR HR >= 100 OR SpO2 < 95 OR Temp >= 38 OR RR > 22 OR any flagged labs | Amber |
| Stable | None of the above | Green |

**Sections within the snapshot:**

| Section | Icon | Data shown | Flag logic |
|---------|------|-----------|------------|
| **Red Flags** | Warning triangle | SpO2 < 90%, Tachycardia (HR >= 130) | Always shown if present |
| **Vitals** | heart-rate | BP, HR, SpO2, Temp, RR with units | BP >= 140 or <= 90, HR >= 100, SpO2 < 95, Temp >= 38, RR > 22 |
| **Fluid Balance** | drop | Intake, Output, Net (mL) | None (informational) |
| **Medications (MAR)** | tablets | Drugs: {given} of {total}, Infusions: {given} of {total} | Flagged if given < total |
| **Blood Sugar (RBS)** | health | Reading type + value, range | RBS outside type-specific range (see table below) |
| **Key Labs** | lab | Lab name, value, unit for each flagged lab | high/low flags from lab data |
| **Risk Scores** | shield-tick | Braden score + risk label, Falls score, Pain score | Braden <= 12 = "High risk", <= 18 = "At risk" |
| **Chemotherapy** | microscope | Regimen, Cycle | Only shown if active chemo exists |

**RBS Reference Ranges:**

| Reading type | Low | High |
|-------------|-----|------|
| FBS | 70 | 110 |
| PPBS | 70 | 140 |
| RBS | 70 | 140 |
| Pre-Dinner | 70 | 140 |

**Source attribution:** Each snapshot has a "Source" button showing where data was compiled from (nursing progress note timestamp, MO progress note timestamp, lab results, MAR, chemotherapy, dialysis).

### 3.2 On-Demand Card System

Below the snapshot is a sticky chip bar. Tapping a chip triggers:
1. Chip moves from the bar to the card list
2. 3-second typing animation ("Loading {card name}...")
3. Data fetch (API with mock fallback)
4. Card renders and auto-scrolls into view

**Chip visibility rules:**

| Chip | Always visible? | Condition to show |
|------|----------------|-------------------|
| MO progress notes | Yes | Always |
| Nursing progress notes | Yes | Always |
| Latest vitals | Yes | Always |
| Flagged lab results | Yes | Always |
| Vital trends | Yes | Always |
| Critical lab trends | Yes | Always |
| MAR | Yes | Always |
| Fluid balance | Yes | Always |
| Blood transfusion | **Conditional** | `mockData.bloodTransfusion.length > 0` |
| Chemo therapies | **Conditional** | `mockData.chemo.length > 0` |
| Dialysis | **Conditional** | `mockData.dialysis.length > 0` |
| Infection control | **Conditional** | Isolation "Active" OR alerts array non-empty |

---

## 4. Card-by-Card Specification

### 4.1 VitalsCard

**Title:** Latest Vitals
**Shell icon:** activity
**Alert tier:** Yes (drives card header badge color)

**Data shape:**

```js
{
  systolicBP | systolic_bp,
  diastolicBP | diastolic_bp,
  heartRate | heart_rate | pulse,
  temperature | temp,
  spO2 | spo2,
  respiratoryRate | respiratory_rate | rr,
  recordedAt | recorded_at | timestamp,
  recordedBy | recorded_by
}
```

**Per-vital thresholds:**

| Vital | Critical | Warning | Display |
|-------|----------|---------|---------|
| BP | sys > 180 or < 90 | sys > 140 or < 100 | "{sys}/{dia} mmHg" |
| HR | > 120 or < 50 | > 100 or < 60 | "{hr} bpm" |
| Temp | > 39 | > 38 | "{temp} C" |
| SpO2 | < 90 | < 94 | "{spo2}%" |
| RR | (none) | (none) | "{rr}/min" |

**Footer:** Timestamp in "DD Mon h:mm AM/PM" + "Recorded by {name}"

**Backend:** `/admission-service/api/vitals/{patientId}`
**Form:** Nursing vital signs form (charted per shift by nursing staff)

---

### 4.2 MedicationCard (MAR)

**Title:** MAR (Medication Administration Record)
**Shell icon:** pill

**Data shape:**

```js
// Array of medication orders, resolved from:
// data | data.orders | data.medications | data.drugs
[{
  drug | name | medication | medicationName,
  dose,
  route,
  frequency | freq,
  status,                    // "administered"|"given"|"due"|"pending"|"missed"|"skipped"
  administeredAt | administered_at | givenAt,
  scheduledAt | scheduled_at,
  isInfusion                 // boolean flag
}]
```

**Status normalization:**
- "administered" / "given" -> "Given" (green chip)
- "due" / "pending" -> "Due" (orange chip)
- "missed" / "skipped" -> "Missed" (red chip)

**Layout:** Two separate tables:
1. **Medications** (non-infusion): Drug, Status chip, Time (12h AM/PM)
2. **Infusions** (where `isInfusion` is true, or `route === "IV"` and frequency is "Continuous" or "PRN"): same columns

**Backend:** `/admission-service/api/drug-admin/visit/{visitId}`
**Form:** Pharmacy module / drug administration form. Nurses mark each dose as given/held/missed at scheduled times.

---

### 4.3 FluidBalanceCard

**Title:** Fluid Balance
**Shell icon:** droplet

**Data shape:**

```js
{
  totalIntake | total_intake,
  totalOutput | total_output,
  ivFluids | iv_fluids | iv,
  oral | oralIntake | oral_intake,
  urine | urineOutput | urine_output,
  drain | drainOutput | drain_output,
  recordedAt | recorded_at | timestamp
}
```

**Display:**
- Summary row: Total Intake (mL), Total Output (mL), Net Balance (mL)
- Net Balance alert: red text if |net| > 500 mL
- Breakdown section (conditional): IV Fluids, Oral, Urine, Drain (each shown only if non-null)
- Header: "Last 24h as of {DD Mon, h:mm AM/PM}"

**Backend:** `/admission-service/api/fluid-balance/patient/{patientId}`
**Form:** Nursing intake/output chart. Nurses record each intake (IV, oral) and output (urine, drain) event. The backend aggregates over the last 24 hours.

---

### 4.4 BloodSugarCard

**Title:** Diabetic Chart
**Shell icon:** chart
**Alert tier:** Yes

**Data shape:**

```js
// Array of readings
[{
  readingType | reading_type | type,   // "FBS"|"PPBS"|"RBS"|"Pre-Dinner" (default "RBS")
  bloodSugar | blood_sugar | value,
  insulinGiven | insulin_given | insulin,
  recordedAt | recorded_at | timestamp
}]
```

**Per-value thresholds (inline):**
- > 300 or < 70: Critical (red)
- > 200: Warning (amber)
- Else: Stable

Shows up to 5 readings, each with type label, colored value in mg/dL, and optional insulin note.

**Backend:** `/admission-service/api/diabetic-chart/{patientId}`
**Form:** Diabetic monitoring chart. Nursing records RBS readings at prescribed times (pre-meal, post-meal, bedtime) along with insulin dosage given.

---

### 4.5 NursingNotesCard

**Title:** Nursing Assessment
**Shell icon:** clipboard

**Data shape:**

```js
// Array of notes, shows latest
[{
  generalCondition | general_condition,
  consciousness,
  diet,
  mobility,
  painScore | pain_score,
  nursingPlan | nursing_plan,
  shiftType | shift_type,          // "MORNING"|"EVENING"|"NIGHT"
  recordedBy | recorded_by,
  recordedAt | recorded_at
}]
```

Shows key-value field pairs for each non-null field. Shift type shown as colored chip. "Recorded by" in footer.

**Backend:** `/admission-service/api/nursing-daily-notes/by-admission/{admissionId}`
**Form:** Nursing daily notes form. Filled once per shift by the assigned nurse.

---

### 4.6 PainCard

**Title:** Pain Assessment
**Shell icon:** activity
**Alert tier:** Yes

**Data shape:**

```js
{
  painScore | pain_score | score,        // 0-10
  painLocation | pain_location | location,
  severity | painSeverity,
  scaleType | scale_type | scale
}
```

**Thresholds:**
- >= 7: Critical (red)
- >= 4: Warning (amber)
- < 4: Stable (green)

Displays large score "/10" with tier-colored text, plus location, severity, and scale type details.

**Backend:** `/admission-service/api/pain-assessment/patient/{patientId}`
**Form:** Pain assessment form. Nursing assesses pain using the chosen scale (NRS, VAS, Wong-Baker, FLACC).

---

### 4.7 RiskScoresCard

**Title:** Risk Scores
**Shell icon:** shield
**Alert tier:** Yes

**Data shape:**

```js
{
  bradenScore | braden_score | braden,     // 6-23 (lower = higher risk)
  fallScore | fall_score | fall,           // 0-125 Morse scale (higher = higher risk)
  painScore | pain_score,                  // 0-10
  qsofaScore | qsofa_score | qsofa        // 0-3
}
```

**Score definitions and thresholds:**

| Score | Scale range | Critical | Warning | Risk direction |
|-------|------------|----------|---------|----------------|
| Braden | 6-23 | <= 12 | <= 15 | Lower = higher risk |
| Fall Risk (Morse) | 0-125 | >= 45 | >= 25 | Higher = higher risk |
| Pain | 0-10 | >= 7 | >= 4 | Higher = higher risk |
| qSOFA | 0-3 | >= 2 | >= 1 | Higher = higher risk |

**Backend:** `/admission-service/api/risk-scores/patient/{patientId}`
**Form:** Nursing risk assessment form. Each scale (Braden pressure ulcer, Morse fall risk, pain, qSOFA sepsis screening) is filled during nursing assessment, typically once per shift.

---

### 4.8 FlaggedLabsCard

**Title:** Flagged Lab Results
**Shell icon:** chart
**Info tooltip:** "Shows the latest value for each critical lab parameter across all available lab results."

**Data shape:**

```js
// Array (or data.keyLabs fallback)
[{
  name,          // Lab parameter name, e.g., "Creatinine"
  value,         // Numeric value with unit, e.g., "3.8"
  unit,          // e.g., "mg/dL"
  flag,          // "high" | "low"
  refRange,      // e.g., "0.7-1.3" or "<1.0" or ">10"
  date           // ISO date string
}]
```

**Display:**
- Each lab: name, value (red text), flag arrow (up for high, down for low), reference range tooltip, date ("DD Mon" format)
- Reference range parsing handles `<N`, `>N`, and `lo-hi` formats

**Backend:** Currently mock only. Production will need a LIMS (Lab Information Management System) integration endpoint that returns flagged/abnormal lab values.
**Form:** Lab results are entered by the lab system, not a nursing form. The LIMS sends results which the backend filters for out-of-range values.

---

### 4.9 VitalTrendsCard

**Title:** Vital Trends
**Shell icon:** chart
**Info tooltip:** "Displays trend lines for abnormal vitals and critical lab parameters that have more than one data point."

**Data shape:**

```js
// Array of vital readings over time
[{
  systolicBP | systolic_bp,
  diastolicBP | diastolic_bp,
  heartRate | heart_rate | pulse,
  spO2 | spo2,
  temperature | temp,
  respiratoryRate | respiratory_rate | rr,
  recordedAt | recorded_at | timestamp
}]
```

**Vital definitions (tab chips):**

| Vital | Extract field | Color | Ref Low | Ref High |
|-------|--------------|-------|---------|----------|
| BP (Systolic) | systolicBP | #6366f1 (indigo) | 90 | 140 |
| BP (Diastolic) | diastolicBP | #8b5cf6 (violet) | 60 | 90 |
| Heart Rate | heartRate | #f59e0b (amber) | 60 | 100 |
| SpO2 | spO2 | #10b981 (emerald) | 95 | -- |
| Temperature | temperature | #ef4444 (red) | -- | 38 |
| Resp Rate | respiratoryRate | #06b6d4 (cyan) | 12 | 20 |

**Rendering rules:**
- Only vitals with >= 2 data points show as tab chips
- Chart.js line chart with dashed red reference lines at thresholds
- Points outside reference range are colored red (#dc2626)
- X-axis: 12h AM/PM time labels

**Backend:** Same as vitals: `/admission-service/api/vitals/{patientId}` (needs historical array, not just latest)
**Form:** Same nursing vital signs form. Historical readings are the time series.

---

### 4.10 CriticalLabTrendsCard

**Title:** Critical Lab Trends
**Shell icon:** chart

**Data shape:**

```js
// Array of lab trend objects
[{
  name,            // e.g., "Creatinine"
  unit,            // e.g., "mg/dL"
  refRange,        // e.g., "0.7-1.3"
  readings: [{
    date,          // ISO date string or date label
    value          // numeric
  }]
}]
```

**Rendering:**
- Tab chips toggle between different labs
- Chart.js line chart with ref range lines (same as vital trends)
- 7-color palette for line colors
- Legend: lab name (unit) + reference range

**Backend:** Currently mock only. Production needs LIMS integration returning historical values per lab parameter.
**Form:** Lab system. Lab technicians enter results; the system tracks historical values per parameter.

---

### 4.11 ProgressNotesCard (Nursing + MO)

**Two variants exported from same file:**
- `NursingProgressNotesCard` (noteType="nursing") -- chip label "Nursing progress notes"
- `MOProgressNotesCard` (noteType="mo") -- chip label "MO progress notes"

**Title:** Progress Notes (with violet gradient header)
**Shell icon:** Uses TP CDN icons via CSS mask

**Data shape:**

```js
// Array of progress notes
[{
  type,              // "nursing" | "mgo" (Medical/General Officer)
  shift,             // "Night" | "Morning" | "Evening"
  time,              // "HH:MM" 24h
  date,              // "YYYY-MM-DD"
  author,

  // Nursing note fields:
  response,          // "Improving" | "Stable" | "Worsening"
  painScore,
  painLocation,
  vitals: { bp, hr, spo2, temp, rr },
  clinicalNotes: { observation, intervention, plan },

  // MO note fields:
  chiefComplaints,
  findings,
  vitals: { bp, hr, spo2, temp, rr },
  additionalRemarks
}]
```

**Nursing note rendering:**
- Response dot: green (Improving), blue (Stable), red (Worsening)
- Pain score + location
- Vitals inline (BP, HR, SpO2, Temp, RR)
- Clinical notes: Observation, Intervention, Plan sections

**MO note rendering:**
- Chief complaints
- Findings
- Vitals inline
- Additional remarks

**Accordion:** Each note is expandable. Shows shift (color-coded: Night=indigo, Morning=amber, Evening=violet), time, date, author.

**Backend:** `/admission-service/api/nursing-daily-notes/by-admission/{admissionId}` (for nursing notes). MO progress notes will need a separate endpoint from the doctor's progress note module.
**Form:** Nursing progress note form (per shift) / MO (RMO/Medical Officer) progress note form (written by the resident doctor during rounds).

---

### 4.12 BloodTransfusionCard

**Title:** Blood Transfusion
**Shell icon:** droplet
**Conditional:** Only shown if patient has transfusion records.

**Data shape:**

```js
[{
  status,                 // "Completed" | other
  bloodGroup,
  component,              // e.g., "Packed RBCs"
  packNumber,
  volumeTransfused | volume,
  reaction,               // "None" | description
  recordedBy,
  observations: [{        // Optional sub-table
    time,                 // "HH:MM" -> formatted to 12h AM/PM
    temp,
    hr,
    bp,
    spo2
  }]
}]
```

**Color logic:**
- Status chip: green if "Completed", orange otherwise
- Reaction: green if "None", red otherwise

**Backend:** Currently mock only. Production needs blood bank system integration.
**Form:** Blood transfusion record form. Nursing documents each transfusion event with pre/post vitals, reaction monitoring.

---

### 4.13 ChemoCard

**Title:** Chemotherapy
**Shell icon:** pill
**Conditional:** Only shown if patient has chemo sessions.

**Data shape:**

```js
[{
  regimen,
  cycle,                  // e.g., "Cycle 3 of 6"
  drugs: [{ name, status }],
  toxicities: [{ symptom, grade }],    // CTCAE grading
  nadirExpectedDays,
  nextCycleDate,
  recordedBy
}]
```

**Status colors:** Completed=green, Running=orange, Pending=grey
**Toxicity:** Grade >= 3 gets flagged styling

**Backend:** Currently mock only. Production needs oncology system integration.
**Form:** Chemotherapy administration form. Oncology department records regimen, cycle, drug status, and toxicity monitoring.

---

### 4.14 DialysisCard

**Title:** Dialysis
**Shell icon:** droplet
**Conditional:** Only shown if patient has dialysis sessions.

**Data shape:**

```js
[{
  modality,               // e.g., "Hemodialysis"
  status,                 // "Completed" | other
  access,                 // e.g., "AV Fistula"
  duration,               // e.g., "4 hours"
  ufAchieved,             // Ultrafiltration achieved (mL)
  ufGoal,                 // Target (mL)
  dryWeight,
  complication,           // text or null
  pre: { bp, hr, weight, spo2 },
  post: { bp, hr, weight, spo2 }
}]
```

**Color logic:**
- Status chip: green if "Completed", orange otherwise
- Complication: red if truthy, green "None" otherwise

**Backend:** Currently mock only. Production needs dialysis unit system integration.
**Form:** Dialysis session form. Dialysis technicians record session parameters, pre/post vitals, and complications.

---

### 4.15 InfectionControlCard

**Title:** Infection Control
**Shell icon:** shield

**Data shape:**

```js
{
  isolationStatus,            // "Active" | "Resolved"
  isolationType,              // e.g., "Contact + Droplet"
  riskLevel,                  // "High" | "Low" | "Medium"
  ppeRequired: {
    gloves, gown, n95, eyeProtection    // booleans
  },
  alerts: [{
    pathogen,
    status,
    detectedAt
  }],
  positiveSymptoms: [],       // string array
  screening: {
    date,
    mrsa,                     // "Positive" | "Negative"
    cre,
    covid
  },
  handHygieneCompliance: {
    percentage,
    observed,
    total
  }
}
```

**Conditional visibility:** Only shown if isolation is "Active" OR alerts array is non-empty.

**Color logic:**
- Isolation status: red if "Active", green otherwise
- Risk level: red if "High", green if "Low", amber otherwise
- PPE items: chips shown only for required items
- Screening results: red if "Positive", green otherwise

**Backend:** Currently mock only. Production needs infection control module integration.
**Form:** Infection control screening form. Infection control team records isolation orders, screening results, and compliance audits.

---

## 5. Alert Engine

File: `engine/alertEngine.js`

Centralized tier computation used by cards that show a header badge. Maps section data to "critical", "warning", or "stable".

| Section | Critical | Warning | Stable |
|---------|----------|---------|--------|
| **vitals** | sys > 180 or < 90, HR > 120 or < 50, temp > 39, SpO2 < 90 | sys > 140 or < 100, HR > 100 or < 60, temp > 38, SpO2 < 94 | All else |
| **bloodSugar** | RBS > 300 or < 70 | RBS > 200 | All else |
| **pain** | Score >= 7 | Score >= 4 | < 4 |
| **riskScores** | Braden <= 12 or Morse >= 45 | Braden <= 15 or Morse >= 25 | All else |
| **mar** | (always stable) | -- | -- |
| **fluid** | (always stable) | -- | -- |
| **nursingNotes** | (always stable) | -- | -- |

---

## 6. Backend Endpoints Summary

### Currently wired (via `agentApi.js` at `localhost:4000`)

| Endpoint | Method | Used by | Identifier |
|----------|--------|---------|------------|
| `/admission-service/api/vitals/{patientId}` | GET | VitalsCard, VitalTrendsCard, Snapshot | Patient ID |
| `/admission-service/api/nursing-daily-notes/by-admission/{admissionId}` | GET | NursingNotesCard, ProgressNotesCard | Admission ID |
| `/admission-service/api/fluid-balance/patient/{patientId}` | GET | FluidBalanceCard, Snapshot | Patient ID |
| `/admission-service/api/drug-admin/visit/{visitId}` | GET | MedicationCard (MAR), Snapshot | Visit/Admission ID |
| `/admission-service/api/diabetic-chart/{patientId}` | GET | BloodSugarCard, Snapshot | Patient ID |
| `/admission-service/api/risk-scores/patient/{patientId}` | GET | RiskScoresCard, Snapshot | Patient ID |
| `/admission-service/api/pain-assessment/patient/{patientId}` | GET | PainCard | Patient ID |

### Not yet wired (mock only, need backend endpoints)

| Data | Required for | Suggested endpoint pattern | Source system |
|------|-------------|---------------------------|---------------|
| Flagged/abnormal labs | FlaggedLabsCard, CriticalLabTrendsCard, Snapshot key labs | `/lims-service/api/labs/flagged/{patientId}` | LIMS |
| Lab historical values | CriticalLabTrendsCard | `/lims-service/api/labs/trends/{patientId}` | LIMS |
| Blood transfusion records | BloodTransfusionCard | `/admission-service/api/transfusion/{patientId}` | Blood bank |
| Chemotherapy sessions | ChemoCard | `/admission-service/api/chemo/{patientId}` | Oncology module |
| Dialysis sessions | DialysisCard | `/admission-service/api/dialysis/{patientId}` | Dialysis unit |
| Infection control data | InfectionControlCard | `/admission-service/api/infection-control/{patientId}` | IC module |
| MO progress notes | MOProgressNotesCard | `/admission-service/api/mo-progress-notes/{admissionId}` | Doctor progress note form |
| GCS score | Ward card chips | Part of nursing assessment or vitals | Nursing GCS form |

---

## 7. Forms / Modules That Feed Each Card

This maps each card to the hospital form or module where the data originates. This is critical for understanding which nursing/doctor workflows must be digitized for the card to have real data.

| Card | Hospital form / module | Who fills it | Frequency |
|------|----------------------|-------------|-----------|
| VitalsCard | Nursing vital signs chart | Nurse | Every 4-6h or per shift |
| MedicationCard (MAR) | Drug administration form | Nurse (marks given/missed) | Per scheduled dose |
| FluidBalanceCard | I/O (intake/output) chart | Nurse | Per event (each IV bag, each void) |
| BloodSugarCard | Diabetic monitoring chart | Nurse | Per prescribed time (pre/post meal) |
| NursingNotesCard | Nursing daily notes | Nurse | Once per shift |
| PainCard | Pain assessment form | Nurse | Per shift or on demand |
| RiskScoresCard | Nursing risk assessment | Nurse | Per shift (Braden, Morse, Pain, qSOFA) |
| FlaggedLabsCard | Lab information system (LIMS) | Lab technician | Per lab order |
| VitalTrendsCard | Same as VitalsCard (historical) | Nurse | Same as vitals |
| CriticalLabTrendsCard | Same as FlaggedLabsCard (historical) | Lab technician | Same as labs |
| ProgressNotesCard (Nursing) | Nursing progress note form | Nurse | Per shift |
| ProgressNotesCard (MO) | MO / RMO progress note form | Doctor (Resident Medical Officer) | Per rounds |
| BloodTransfusionCard | Blood transfusion record | Nurse + blood bank | Per transfusion event |
| ChemoCard | Chemo administration form | Oncology nurse/doctor | Per cycle/session |
| DialysisCard | Dialysis session form | Dialysis technician/nurse | Per session |
| InfectionControlCard | IC screening + isolation order form | Infection control team | On admission + per event |

---

## 8. Mock Data Layer

### Patient-level mocks (`mockData.js`)

Two complete profiles: `MALE_MOCK` and `FEMALE_MOCK`. Each has:
- `vitals` - array of vital readings
- `mar` - array of medication orders
- `fluid` - array of fluid balance records
- `bloodSugar` - array of RBS readings
- `riskScores` - array of risk assessment scores
- `nursingNotes` - array of nursing daily notes
- `pain` - array of pain assessments
- `snapshot` - object with `keyLabs` array and `labsRecordedAt`
- `progressNotes` - array of nursing + MO progress notes
- `vitalTrends` - array of historical vital readings
- `criticalLabTrends` - array of lab trend objects with readings
- `bloodTransfusion` - array of transfusion records
- `chemo` - array of chemo sessions
- `dialysis` - array of dialysis sessions
- `infectionControl` - object with isolation, screening, alerts
- `flaggedLabs` - array of flagged lab results

Gender selection: based on patient's gender field, falls back to male.

### Ward-level mocks (`wardMockData.js`)

10 patient clinical profiles with:
- Vitals (systolic, diastolic, HR, SpO2, temp, RR, pain)
- Labs (abnormal lab list with name, value, direction)
- Nursing note metadata (author, shift, time)
- Fluid balance (net, intake, output)
- Diabetic chart (RBS, insulin)
- MAR summary (drug counts, infusion counts)
- Clinical metadata (GCS, Morse fall risk, diagnosis, response to treatment)
- Special statuses (referral, dialysis, transfusion)

Assignment: deterministic hash of patient ID maps to a profile index. This ensures the same patient always gets the same mock clinical data.

---

## 9. Production Migration Checklist

1. **Ward patient list**: Already live (Redux IPD patients). No change needed.
2. **Vitals, Nursing Notes, Fluid Balance, MAR, Diabetic Chart, Risk Scores, Pain**: API endpoints exist in mock backend. Wire to real GenX admission service.
3. **Lab data (Flagged + Trends)**: Need LIMS integration endpoint. Currently pure mock.
4. **Blood transfusion, Chemo, Dialysis, Infection Control**: Need new backend endpoints or integration with respective hospital systems.
5. **MO Progress Notes**: Need separate doctor progress note endpoint (currently shares nursing endpoint mock).
6. **GCS, Morse Fall Risk**: Need to be included in the vitals or nursing assessment API response.
7. **Referral status**: Need to be sourced from admission/referral module.
8. **Remove mock fallback**: Once all APIs are live, remove the `getMockSection` fallback from `usePatientData.js` and the `getWardMockData` overlay from `useWardData.js`.
