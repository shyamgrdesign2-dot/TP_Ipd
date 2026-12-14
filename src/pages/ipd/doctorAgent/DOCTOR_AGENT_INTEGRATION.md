# Doctor Agent -- Integration & Technical Reference

> For backend and frontend developers. Covers features, APIs, data flow, and testing guidance.

---

## 1. What is Doctor Agent?

A right-docked side panel on every IPD page that gives doctors a clinical overview of their ward and individual patients. It has two views:

- **Ward View** -- shown on list pages (InPatients, NeoCaptures, etc.)
- **Patient View** -- shown on `/ipd/patient-details`

The panel auto-switches between views based on the current route.

---

## 2. Features

### 2.1 Ward View

| Feature | Description |
|---------|-------------|
| **Rounds Overview** | Total patients, ward count, new admissions today, flagged patients, referral count |
| **Ward Groups** | Patients grouped by ward name, collapsible sections |
| **Patient Cards** | Per-patient: name, bed, diagnosis, vital flags (SpO2, HR, BP, Temp, Pain), abnormal lab count, clinical chips (MAR drug/infusion counts, fluid balance net, RBS, GCS, fall risk, dialysis, transfusion), response to treatment, stay duration |

Ward data is fetched from the existing Redux `inPatients.patients.data` list, then enriched with clinical data from the GenX nursing APIs (see Section 3).

### 2.2 Patient View

| Feature | Description |
|---------|-------------|
| **Rounds Snapshot** | Auto-loaded summary: alert tier badge (Critical/Warning/Stable), red flags, vitals, fluid balance, MAR, blood sugar, key labs, risk scores, chemo |
| **On-Demand Cards** | Chip bar at the bottom; clicking a chip lazy-loads a detailed card |
| **Alert Engine** | Colors vitals/scores by tier (Critical = red, Warning = amber, Stable = green) |
| **Feedback** | Thumbs up/down on every card + "Source" tooltip showing which APIs contributed |

#### On-Demand Card Catalog

| Card | Data Source | What It Shows |
|------|-------------|---------------|
| Latest Vitals | `nursing_vitals_latest` | BP, HR, Temp, SpO2, RR with tier coloring |
| Vital Trends | `nursing_vitals_latest` | Line charts per vital (needs 2+ data points) |
| Flagged Labs | `lab_result_details` | Abnormal labs table with High/Low flags + reference ranges |
| Critical Lab Trends | `lab_result_details` | Line charts per lab parameter |
| MAR (Medications) | `summary_assessment` | Drug list with status (Given/Due/Missed), infusion list |
| Fluid Balance | `summary_assessment` | Intake, Output, Net; IV Fluids, Oral, Urine, Drain breakdown |
| Blood Sugar | `summary_assessment` | Up to 5 readings (FBS/PPBS/RBS), insulin given |
| Risk Scores | `summary_assessment` | Braden, Fall Risk (Morse), Pain, qSOFA with tier coloring |
| Blood Transfusion | `blood_transfusion_details` | Blood group, component, volume, reaction, observations |
| Chemo Therapies | `summary_assessment` | Regimen, cycle, drugs, toxicities, nadir, next cycle |
| Dialysis | `summary_assessment` | Modality, UF goal/achieved, pre/post comparison |
| Infection Control | `summary_assessment` | Isolation status, pathogens, PPE, screening results |
| Nursing Notes | `nursing_daily_progress` | Latest note: condition, consciousness, diet, mobility, plan |
| Nursing Progress Notes | `progress-notes` (type=nursing) | Timestamped notes with response, pain, vitals, observation |
| MO Progress Notes | `progress-notes` (type=mgo) | Timestamped notes with complaints, findings, vitals, remarks |

---

## 3. API Contracts

All APIs go through GenX. Auth: `genxaccesstoken` header from localStorage.

Base URL: `config.ipd_api_url` (the app's standard IPD API base).

### 3.1 Nursing Vitals (Latest)

```
GET /genx2/nursing-assessment/nursing_vitals_latest?admissionId={admissionId}
```

**Expected response shape:**
```json
{
  "data": {
    "vitals": [
      {
        "systolic": 120,
        "diastolic": 80,
        "heart_rate": 78,
        "temperature": 98.6,
        "spo2": 97,
        "respiratory_rate": 18,
        "createdAt": "2026-07-23T10:00:00Z",
        "recordedByNurse": "Nurse Name"
      }
    ]
  }
}
```

**Used by:** Ward View (vital flags), Patient View (snapshot + vitals card + trends)

**Why data might not show:** If `vitals` array is empty or missing, the card shows "No vitals charted yet." The frontend also tries `heartRate` / `heart_rate`, `bloodPressure.systolic` / `systolic` -- both camelCase and snake_case are handled.

---

### 3.2 Lab Results

```
GET /genx2/nursing-assessment/lab_result_details?admissionId={admissionId}
```

**Expected response shape:**
```json
{
  "data": {
    "labResults": [
      {
        "testName": "CBC",
        "parameters": [
          {
            "name": "Hemoglobin",
            "value": "10.2",
            "unit": "g/dL",
            "normalRange": "12-16",
            "flag": "L",
            "date": "2026-07-23"
          }
        ]
      }
    ]
  }
}
```

**Used by:** Ward View (abnormal lab count chip), Patient View (flagged labs card + lab trends)

**Frontend normalization:** Accepts `labResults` or `lab_results`. Each parameter is checked for `flag` field ("H"/"L"/"high"/"low"/truthy). If `flag` is absent, the frontend compares `value` against `normalRange` to derive it.

**Why data might not show:** If `labResults` is empty or no parameters have flags, shows "No flagged labs. All results within normal range."

---

### 3.3 Blood Transfusion

```
GET /genx2/blood-transfusion/blood_transfusion_details?admissionId={admissionId}
```

**Expected response shape:**
```json
{
  "data": {
    "transfusions": [
      {
        "status": "Completed",
        "bloodGroup": "A+",
        "component": "PRBC",
        "packNumber": "12345",
        "volumeTransfused": 300,
        "volumeOrdered": 350,
        "reaction": false,
        "recordedBy": "Nurse Name",
        "observations": [
          { "time": "10:00", "temp": 98.6, "hr": 80, "bp": "120/80", "spo2": 98 }
        ]
      }
    ]
  }
}
```

**Used by:** Ward View (transfusion chip), Patient View (blood transfusion card)

---

### 3.4 Summary Assessment

```
GET /genx2/nursing-assessment/summary_assessment?admissionId={admissionId}
```

This is the most critical endpoint. Returns multiple clinical domains in a single call.

**Expected response shape:**
```json
{
  "data": {
    "riskScores": {
      "braden": 14,
      "fallRisk": 35,
      "painScore": 3,
      "qsofa": 1
    },
    "bloodSugar": {
      "readings": [
        { "type": "FBS", "value": 110, "insulinGiven": "4U Actrapid", "time": "06:00" }
      ]
    },
    "fluid": {
      "totalIntake": 2500,
      "totalOutput": 2100,
      "netBalance": 400,
      "ivFluids": 1500,
      "oral": 1000,
      "urine": 1800,
      "drain": 300,
      "timestamp": "2026-07-23T10:00:00Z"
    },
    "mar": {
      "drugs": [
        { "name": "Paracetamol 500mg", "status": "administered", "time": "08:00" }
      ],
      "infusions": [
        { "name": "NS 0.9%", "status": "running", "rate": "100ml/hr" }
      ],
      "drugsGiven": 5,
      "drugsTotal": 6,
      "drugsMissed": 0,
      "infusionsActive": 1,
      "drugsHeld": 1
    },
    "chemo": {
      "sessions": [
        {
          "regimen": "FOLFOX",
          "cycle": 3,
          "drugs": [{ "name": "Oxaliplatin", "status": "administered" }],
          "toxicities": [{ "symptom": "Nausea", "grade": 2 }],
          "nadirDay": 10,
          "nextCycleDate": "2026-08-06",
          "recordedBy": "Dr. Smith"
        }
      ]
    },
    "dialysis": {
      "sessions": [
        {
          "modality": "Hemodialysis",
          "status": "Completed",
          "accessType": "AV Fistula",
          "duration": "4 hours",
          "ufGoal": 2000,
          "ufAchieved": 1900,
          "dryWeight": 70,
          "preBP": "150/90",
          "postBP": "130/80",
          "complication": null,
          "recordedBy": "Nurse Name"
        }
      ]
    },
    "infectionControl": {
      "isolationStatus": "Active",
      "isolationType": "Contact",
      "riskLevel": "High",
      "ppeRequired": ["Gloves", "Gown", "N95"],
      "pathogens": [{ "name": "MRSA", "status": "Confirmed" }],
      "symptoms": ["Fever", "Wound discharge"],
      "screening": {
        "mrsa": { "result": "Positive", "date": "2026-07-20" },
        "covid": { "result": "Negative", "date": "2026-07-22" }
      },
      "handHygieneCompliance": 92
    }
  }
}
```

**Used by:** Patient View snapshot (all domains) + individual cards (MAR, Fluid, Blood Sugar, Risk Scores, Chemo, Dialysis, Infection Control)

**Why data might not show:** Each sub-domain is independently optional. If `mar` is null/undefined, the MAR card shows "No active medications." The snapshot omits the entire section. All fields within a domain can be null/missing; the frontend gracefully falls back.

---

### 3.5 Nursing Daily Progress

```
GET /genx2/nursing-assessment/nursing_daily_progress?admissionId={admissionId}
```

**Expected response shape:**
```json
{
  "data": {
    "notes": [
      {
        "generalCondition": "Stable",
        "consciousness": "Alert",
        "diet": "Soft diet",
        "mobility": "Ambulatory with support",
        "painScore": 3,
        "nursingPlan": "Continue monitoring vitals q4h",
        "shift": "Morning",
        "recordedBy": "Nurse Name",
        "createdAt": "2026-07-23T08:00:00Z"
      }
    ]
  }
}
```

**Used by:** Ward View (nursing progress extraction), Patient View (nursing notes card)

---

### 3.6 Progress Notes

```
GET {config.ipd_api_url}/progress-notes?patientId={patientId}&admissionId={admissionId}
```

This is the existing IPD progress notes API (not GenX).

**Expected response shape:**
```json
{
  "data": [
    {
      "type": "nursing",
      "response": "Improving",
      "pain": "Mild",
      "vitals": "BP 120/80, HR 78",
      "observation": "Patient comfortable",
      "intervention": "IV antibiotics continued",
      "plan": "Monitor overnight",
      "createdAt": "2026-07-23T14:00:00Z",
      "createdByName": "Nurse Name",
      "shift": "evening"
    },
    {
      "type": "mgo",
      "chiefComplaints": "Fever resolved",
      "findings": "Lungs clear",
      "vitals": "Afebrile",
      "additionalRemarks": "Plan discharge in 48h",
      "createdAt": "2026-07-23T10:00:00Z",
      "createdByName": "Dr. Smith"
    }
  ]
}
```

**Used by:** Patient View (Nursing Progress Notes card, MO Progress Notes card). Frontend filters by `type` field ("nursing" vs "mgo").

---

## 4. Data Flow

```
                    +-----------------------+
                    |  Redux Store          |
                    |  inPatients.patients  |
                    +----------+------------+
                               |
                  +------------v-----------+
                  |    useWardData()        |
                  |  For each patient:      |
                  |    fetchVitals          |
                  |    fetchLabs            |
                  |    fetchTransfusion     |
                  |    fetchNursingProgress |
                  |    fetchProgressNotes   |
                  +------------+-----------+
                               |
                     +---------v---------+
                     |    Ward View       |
                     |  WardGroupCard     |
                     |  WardPatientCard   |
                     +-------------------+

---

  Route: /ipd/patient-details
  location.state.patientDetails --> patientContext store

                  +------------+-----------+
                  |  useSnapshotData()     |   <-- auto-fetches ALL 7 APIs in parallel
                  |  usePatientData()      |   <-- lazy per-section on chip click
                  +------------+-----------+
                               |
                     +---------v---------+
                     |   Patient View     |
                     |  RoundsSnapshot    |
                     |  On-demand cards   |
                     +-------------------+
```

### Key points:

1. **Ward View caps at 10 patients** -- `all.slice(0, 10)` in `useWardData`. This is a frontend limit.
2. **Snapshot fetches everything in parallel** -- 7 concurrent API calls on patient detail load.
3. **On-demand cards reuse snapshot data** -- they don't re-fetch; the data is cached in hook state.
4. **No polling** -- data is fetched once on mount. Navigating away and back re-fetches.

---

## 5. Alert Engine (Tier Thresholds)

The alert engine classifies clinical values into three tiers:

### Vitals

| Vital | Critical | Warning | Stable |
|-------|----------|---------|--------|
| Systolic BP | >180 or <90 | >140 or <100 | 100--140 |
| Heart Rate | >120 or <50 | >100 or <60 | 60--100 |
| Temperature (C) | >39 | >38 | <=38 |
| SpO2 (%) | <90 | <94 | >=94 |

### Other Scores

| Score | Critical | Warning | Stable |
|-------|----------|---------|--------|
| Blood Sugar (mg/dL) | >300 or <70 | >200 | 70--200 |
| Pain Score (/10) | >=7 | >=4 | <4 |
| Braden Scale | <=12 | <=15 | >15 |
| Fall Risk (Morse) | >=45 | >=25 | <25 |

---

## 6. Why Data Might Not Show

Common reasons the panel shows empty states:

| Symptom | Likely Cause | How to Fix |
|---------|-------------|------------|
| "No vitals charted yet" | `nursing_vitals_latest` returns empty `vitals` array | Ensure nursing staff has charted vitals for the admission |
| "No flagged labs" | `lab_result_details` returns no results with `flag` field | Ensure lab results are linked to the admission and have flag/reference range data |
| "No active medications" | `summary_assessment` returns null `mar` object | Ensure MAR data is populated in the nursing assessment |
| Ward View shows 0 patients | Redux `inPatients.patients.data` is empty | The existing InPatients list API must return data |
| All cards empty for a patient | GenX token expired or missing | Check `localStorage` for the `genxaccesstoken` key; re-login if expired |
| "No data available yet" (snapshot) | All 7 API calls returned empty/null | Verify at least one data source has data for the admission |
| API 401/403 errors | GenX auth token invalid | The token is read from `localStorage[PERSISTANT_STORAGE_KEY_GENX_TOKEN]`; verify it's current |

### Silent error handling

All API errors are caught silently (`.catch(() => {})`). The frontend does not show error messages to the user. If an API fails, that section simply shows its empty state. Check browser DevTools Network tab to see if calls are failing.

---

## 7. Authentication

The Doctor Agent uses **two auth mechanisms**:

1. **Main app token** -- standard JWT from the app login (used for `progress-notes` API)
2. **GenX token** -- stored in `localStorage` under `PERSISTANT_STORAGE_KEY_GENX_TOKEN` (used for all `/genx2/*` APIs via the `genxaccesstoken` header)

If the GenX token is missing or expired, ALL nursing APIs will fail silently and every card will show its empty state.

---

## 8. Testing Checklist

### For Backend Developers

- [ ] Verify `nursing_vitals_latest` returns data for test admissions
- [ ] Verify `lab_result_details` returns parameters with `flag` field ("H"/"L") and `normalRange`
- [ ] Verify `summary_assessment` returns all sub-domains (`riskScores`, `bloodSugar`, `fluid`, `mar`, `chemo`, `dialysis`, `infectionControl`)
- [ ] Verify `blood_transfusion_details` returns transfusion records
- [ ] Verify `nursing_daily_progress` returns at least one note
- [ ] Verify `progress-notes` returns notes with `type` field ("nursing" / "mgo")
- [ ] Verify GenX token auth works (check `genxaccesstoken` header)
- [ ] Verify CORS allows requests from `localhost:3000` (local dev) and production origins

### For Frontend Developers

- [ ] Open IPD InPatients page -- Dr. Agent FAB should appear on the right edge
- [ ] Click FAB -- panel should open with Ward View showing patient cards
- [ ] Verify ward cards show vital flags, lab chips, clinical chips
- [ ] Click a patient card -- should navigate to patient details
- [ ] On patient details -- panel should switch to Patient View
- [ ] Verify Rounds Snapshot loads with alert tier badge
- [ ] Click module chips at the bottom -- cards should lazy-load with animation
- [ ] Verify each card renders data or shows its empty state (not blank/broken)
- [ ] Check browser console for any React errors
- [ ] Check Network tab for failing API calls (look for 401, 404, 500)
- [ ] Verify the GenX token is in localStorage

---

## 9. File Map

```
src/pages/ipd/doctorAgent/
  index.js                        -- barrel exports
  DoctorAgentMount.jsx            -- route-level wrapper, mode switching
  DoctorAgentFab.jsx              -- floating "Dr. Agent" tab button
  DoctorAgentPanel.jsx            -- main panel (Ward View + Patient View)
  constants.js                    -- colors, tiers, panel width

  stores/
    panelStore.js                 -- open/close/toggle panel
    patientContext.js             -- current patient info + copy signals
    workspaceStore.js             -- ward vs patient mode

  hooks/
    useWardData.js                -- ward-level clinical data aggregation
    useSnapshotData.js            -- patient snapshot (all APIs in parallel)
    usePatientData.js             -- lazy per-section data loading
    usePendantData.js             -- pendant capture data (separate feature)

  services/
    nursingApi.js                 -- GenX API calls (active, production)
    agentApi.js                   -- mock backend at :4000 (NOT in use)
    mockData.js                   -- mock patient data (dev only, NOT in use)
    wardMockData.js               -- ward mock profiles (groupByWard/getOverviewStats used)

  engine/
    alertEngine.js                -- vital/score tier classification
    sectionMeta.js                -- section key/label/icon metadata

  cards/
    AgentCardShell.jsx            -- generic card wrapper with loading/collapse
    VitalsCard.jsx                -- latest vitals display
    VitalTrendsCard.jsx           -- vital trend line charts
    FlaggedLabsCard.jsx           -- abnormal lab results table
    CriticalLabTrendsCard.jsx     -- lab trend line charts
    MedicationCard.jsx            -- MAR drugs and infusions
    FluidBalanceCard.jsx          -- intake/output/net balance
    BloodSugarCard.jsx            -- blood sugar readings
    RiskScoresCard.jsx            -- Braden, Fall Risk, Pain, qSOFA
    BloodTransfusionCard.jsx      -- transfusion records
    ChemoCard.jsx                 -- chemotherapy sessions
    DialysisCard.jsx              -- dialysis sessions
    InfectionControlCard.jsx      -- isolation, pathogens, PPE
    NursingNotesCard.jsx          -- latest nursing daily note
    ProgressNotesCard.jsx         -- nursing + MO progress notes
    PainCard.jsx                  -- pain assessment
    PendantNotesCard.jsx          -- pendant capture notification
    MiniLineChart.jsx             -- Chart.js line chart component

  styles/
    doctorAgent.css               -- all Doctor Agent styles (~4100 lines)
```

---

## 10. Configuration

| Config | Source | Description |
|--------|--------|-------------|
| `config.ipd_api_url` | App config | Base URL for GenX and progress-notes APIs |
| `PERSISTANT_STORAGE_KEY_GENX_TOKEN` | localStorage | Key for GenX auth token |
| `PANEL_WIDTH` | constants.js | Panel width: 400px |
| Ward patient cap | useWardData.js | Hardcoded to 10 patients max |

No feature flags. The Doctor Agent renders on all IPD routes when logged in.

---

## 11. Known Limitations

1. **Ward View caps at 10 patients** -- frontend limit in `useWardData`. Larger wards are truncated.
2. **No real-time updates** -- data fetched once on mount; no WebSocket/polling.
3. **Silent API failures** -- all errors caught silently; user sees empty states, not error messages.
4. **GenX token dependency** -- if token is missing/expired, everything appears empty with no error indicator.
5. **camelCase/snake_case inconsistency** -- the frontend normalizes both, but new API fields should be documented with their exact casing.
6. **Mock backend (:4000) is unused** -- `agentApi.js` exists but no active code imports it. All data flows through `nursingApi.js` (GenX).
