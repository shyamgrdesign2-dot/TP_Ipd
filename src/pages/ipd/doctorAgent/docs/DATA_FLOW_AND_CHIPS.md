# Data Flow, API Contracts, and Suggestive Chip Logic

> Dev handoff covering the end-to-end data architecture, API endpoints, mock-to-live migration path, conditional chip visibility, and global widget behavior.

---

## Architecture overview

```
Redux (inPatients)
  |
  v
useWardData() --> ward cards (mock clinical overlay)
  |
  | (patient selected)
  v
usePatientContext (Zustand) --> patientId, admissionId, gender
  |
  v
usePatientData(patientId, admissionId, gender)
  |
  +--> fetchSection(key)
       |
       +--> FETCHERS[key] exists?
       |      YES --> call API --> success? use data : fallback to mock
       |      NO  --> getMockSection(gender, key) immediately
       |
       v
     sections[key] = { data, loading, error }
       |
       v
     CARD_MAP[key] component receives { data, loading, error }
```

---

## API endpoints (mock backend at localhost:4000)

**Base URL:** `http://localhost:4000`
**Auth:** `POST /auth-service/api/auth/login` with `{ userName: "doctor1", password: "doctor123" }` returns JWT.
**All GET requests:** Bearer token in `Authorization` header.
**Response unwrapping:** `res.data.data ?? res.data`

### Endpoints with API fetchers

| Section key | HTTP method | Endpoint | Parameter | Notes |
|---|---|---|---|---|
| `vitals` | GET | `/admission-service/api/vitals/{patientId}` | patientId | Returns array of vital records |
| `mar` | GET | `/admission-service/api/drug-admin/visit/{visitId}` | admissionId (used as visitId) | Returns array of medication records |
| `fluid` | GET | `/admission-service/api/fluid-balance/patient/{patientId}` | patientId | Returns array; card uses [0] |
| `bloodSugar` | GET | `/admission-service/api/diabetic-chart/{patientId}` | patientId | Returns array of readings |
| `riskScores` | GET | `/admission-service/api/risk-scores/patient/{patientId}` | patientId | Returns array; card uses [0] |
| `nursingNotes` | GET | `/admission-service/api/nursing-daily-notes/by-admission/{admissionId}` | admissionId | Returns array of note records |
| `pain` | GET | `/admission-service/api/pain-assessment/patient/{patientId}` | patientId | Returns array; card uses [0] |

### Sections without API fetchers (always mock, need backend)

| Section key | Mock data source | What backend needs to provide |
|---|---|---|
| `flaggedLabs` | `snapshot.keyLabs` | Lab results with abnormal flags + ref ranges |
| `moNotes` | `progressNotes.filter(type==="mgo")` | MO progress notes with vitals/findings/remarks |
| `progressNotes` | `progressNotes.filter(type==="nursing")` | Nursing progress notes with OIP format |
| `vitalTrends` | `vitalTrends` array | Time-series vitals from all sources (nursing, MO, dialysis) |
| `criticalLabTrends` | `criticalLabTrends` array | Lab params with multiple readings for charting |
| `bloodTransfusion` | `bloodTransfusion` array | Blood transfusion records with observations |
| `chemo` | `chemo` array | Chemo session data with drugs, toxicities |
| `dialysis` | `dialysis` array | Dialysis session with pre/post vitals |
| `infectionControl` | `infectionControl` object | Isolation, PPE, alerts, screening, hand hygiene |

---

## Suggestive chip visibility rules

### Always-visible chips (8 chips)
These chips always appear in the pill bar regardless of patient data:
- `moNotes` (MO progress notes)
- `progressNotes` (Nursing progress notes)
- `vitals` (Latest vitals)
- `flaggedLabs` (Flagged lab results)
- `vitalTrends` (Vital trends)
- `criticalLabTrends` (Critical lab trends)
- `mar` (MAR)
- `fluid` (Fluid balance)

### Conditional chips (4 chips)
These appear ONLY when the patient has relevant data:

| Chip ID | Condition | Logic |
|---|---|---|
| `bloodTransfusion` | `mockData.bloodTransfusion?.length > 0` | Show only if patient has transfusion records |
| `chemo` | `mockData.chemo?.length > 0` | Show only if patient has chemotherapy sessions |
| `dialysis` | `mockData.dialysis?.length > 0` | Show only if patient has dialysis sessions |
| `infectionControl` | `mockData.infectionControl?.isolationStatus === "Active"` OR `mockData.infectionControl?.alerts?.length > 0` | Show only if active isolation or infection alerts |

### Migration note
Currently the conditional check reads from mock data (`getMockDataForPatient(gender)`). When backend integration is complete, this should check the actual backend response or a lightweight summary endpoint that indicates which sections have data.

### Implementation location
`DoctorAgentPanel.jsx`, lines 1048-1057:
```js
const CONDITIONAL_CHIPS = {
  bloodTransfusion: mockData.bloodTransfusion?.length > 0,
  chemo: mockData.chemo?.length > 0,
  dialysis: mockData.dialysis?.length > 0,
  infectionControl: mockData.infectionControl?.isolationStatus === "Active" || mockData.infectionControl?.alerts?.length > 0,
};
const availableChips = MODULE_CHIPS.filter((c) => {
  if (CONDITIONAL_CHIPS.hasOwnProperty(c.id)) return CONDITIONAL_CHIPS[c.id];
  return true;
});
```

---

## Mock data layer

### Two patient profiles

| Profile | Gender match | Clinical scenario |
|---|---|---|
| `MALE_MOCK` | Male / default | 45yo DM + cellulitis, uncontrolled sugar, elevated creatinine, MRSA isolation |
| `FEMALE_MOCK` | Female | 32yo severe anemia + hypothyroid, IV iron course, no isolation |

### Section routing

`getMockSection(gender, sectionKey)`:
- `"flaggedLabs"` -> returns `data.snapshot.keyLabs`
- `"moNotes"` -> returns `data.progressNotes.filter(n => n.type === "mgo")`
- `"progressNotes"` -> returns `data.progressNotes.filter(n => n.type === "nursing")`
- All others -> returns `data[sectionKey]`

### Ward mock data
10 pre-built profiles in `wardMockData.js` assigned via deterministic hash. Each profile defines vitals, labs, fluid, MAR, diagnosis, scores, and procedure statuses.

---

## Alert tier system

### Tier definitions
```js
ALERT_TIERS = {
  CRITICAL: "critical",  // Immediate attention
  WARNING: "warning",     // Monitor closely
  STABLE: "stable",       // Normal
};

TIER_COLORS = {
  critical: { bg: "rgba(239,68,68,0.12)", text: "#ef4444", border: "#ef4444" },
  warning:  { bg: "rgba(245,158,11,0.12)", text: "#d97706", border: "#f59e0b" },
  stable:   { bg: "rgba(34,197,94,0.12)",  text: "#16a34a", border: "#22c55e" },
};
```

### Per-section alert rules (alertEngine.js)

| Section | Critical | Warning | Stable |
|---|---|---|---|
| vitals | SpO2 < 90, HR > 130 or < 40 | BP > 160 or < 85, HR > 110, SpO2 < 94, Temp > 39 | else |
| bloodSugar | BS > 400 or < 50 | BS > 300 or < 70 | else |
| pain | Score >= 8 | Score >= 5 | else |
| riskScores | Braden <= 12, Falls >= 55, qSOFA >= 2 | Braden <= 15, Falls >= 25, qSOFA >= 1 | else |
| all others | (none) | (none) | always stable |

---

## Global widgets (Chat + Talkative)

These two FAB widgets are global (rendered in App.js), not specific to the Doctor Agent panel. They stack vertically in the bottom-right corner.

### Stacking order (bottom to top)

| Widget | Position | z-index |
|---|---|---|
| Talkative widget | `fixed; bottom: 16px; right: 16px` | 1055 (shimmer) / Talkative's own z-index |
| Chat FAB | `fixed; bottom: 88px; right: 16px` | 1060 |
| Dr Agent FAB | `fixed; bottom: 16px; right: 16px` | 1050 |
| Dr Agent panel | Side panel | 1040 |

### Panel-aware positioning
When the Dr Agent panel is open (`body.da-panel-active`), both Talkative and Chat widgets shift right by `calc(var(--da-panel-width, 400px) + 8px)` to avoid overlap.

### Talkative shimmer
While the Talkative script loads (2-3 seconds), a pulsing shimmer placeholder FAB is shown:
- Same size (56x56), shape (border-radius 16px), gradient, and position as the real widget
- Opacity pulses between 0.35 and 0.6 via CSS animation
- Removed when `talkative-engage` element appears in DOM
- `pointerEvents: none` so clicks pass through

### Chat widget
- FAB: 56x56px, rounded-square (16px radius), deep indigo gradient
- Panel: 340-370px wide, up to 780px tall, gradient border card
- Badge: red circle for unread count

---

## State management (Zustand stores)

| Store | Purpose | Key state |
|---|---|---|
| `panelStore` | Panel open/close | `isOpen`, `open()`, `close()`, `toggle()` |
| `patientContext` | Selected patient demographics | `patientId`, `admissionId`, `patientName`, `bed`, `ward`, `uhid`, `gender`, `age`, `consultant`, `diagnosis`, `admissionDate` |
| `workspaceStore` | Current view mode | `mode` ("ward" or "patient"), `setMode()` |

---

## Critical rules

1. **No AI-generated content.** All card data is raw structured data from backend. No summaries, no interpretations, no generated text. The `snapshot.patientNarrative` in mock data is a placeholder for what will be a backend-provided narrative (NOT generated by frontend).

2. **No em dashes** in any user-facing text. Use periods, commas, or colons instead.

3. **Empty state handling.** Every card must handle the case where its data section is null/empty:
   - Cards with explicit empty text: VitalsCard, MedicationCard, FluidBalanceCard, FlaggedLabsCard, VitalTrendsCard, CriticalLabTrendsCard, PainCard, RiskScoresCard, NursingNotesCard, ProgressNotesCard
   - Cards without explicit empty text (render nothing): BloodTransfusionCard, ChemoCard, DialysisCard
   - InfectionControlCard shows "None"/"Not assessed" defaults

4. **12-hour time format.** All times must display in `h:MM AM/PM` format, never 24-hour.

5. **Conditional section rendering.** Within every card, each sub-section is rendered ONLY when its specific data field is non-null. This ensures no empty labels or "undefined" values appear.

6. **Field fallback chains.** Every card supports both camelCase and snake_case field names to accommodate different backend serialization. Always check the chain order listed in each card's spec.

---

## Migration checklist: mock to live

For each section that currently uses mock data, the migration steps are:

1. **Add API endpoint** to mock backend (`gen-mock-backend`) or real backend
2. **Add fetcher function** to `agentApi.js` (following existing pattern)
3. **Add key to FETCHERS** in `usePatientData.js`
4. **Verify field names** match the card's fallback chain (camelCase preferred)
5. **Update conditional chip logic** to use lightweight summary endpoint instead of mock data
6. **Test empty state** by returning empty data from backend
7. **Test error state** by stopping the backend and verifying mock fallback works

### Priority order for backend integration

1. `vitalTrends` - aggregated vitals from all sources (nursing, MO, dialysis)
2. `flaggedLabs` - abnormal lab results with reference ranges
3. `criticalLabTrends` - lab parameters with time-series readings
4. `progressNotes` / `moNotes` - progress notes from nursing and MO
5. `bloodTransfusion` - transfusion records
6. `chemo` - chemotherapy sessions
7. `dialysis` - dialysis sessions
8. `infectionControl` - infection control status
