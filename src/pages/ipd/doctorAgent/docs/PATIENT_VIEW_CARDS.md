# Patient Detail View: Card-by-Card Specification

> Dev handoff for the Doctor Agent side-panel patient view.
> Each section below covers one card: what data it needs, where the data comes from, every field mapping with fallback chains, empty/error states, conditional rendering rules, and alert thresholds.

---

## How cards are loaded

1. When a patient is selected from the ward list, the panel switches to patient view.
2. A **Rounds Snapshot** card loads automatically with all available data.
3. Below the snapshot, **suggestive chips** appear in a sticky bottom bar. The user taps a chip to request a detail card.
4. On chip click, a 3-second typing animation plays, then `fetchSection(chipId)` is called.
5. The card renders with `{ data, loading, error }` props.

### Data resolution order

For each chip, `usePatientData` hook decides where data comes from:

| Has API fetcher? | Backend reachable? | Result |
|---|---|---|
| Yes | Yes | Real API data |
| Yes | No (error/timeout) | Falls back to mock data silently |
| No | N/A | Mock data immediately |

**Chips with API fetchers** (attempt real backend first):
`vitals`, `mar`, `fluid`, `bloodSugar`, `riskScores`, `nursingNotes`, `pain`

**Chips always using mock data** (no API fetcher yet):
`flaggedLabs`, `moNotes`, `progressNotes`, `vitalTrends`, `criticalLabTrends`, `bloodTransfusion`, `chemo`, `dialysis`, `infectionControl`

---

## 1. Rounds Snapshot (auto-loaded)

**File:** `DoctorAgentPanel.jsx` (inline, line 566)

### Purpose
Aggregated overview of the patient's current state across all data sources, shown immediately when a patient is selected.

### Data sources
Pulls ALL sections from `getMockDataForPatient(gender)`:
- `vitals[0]`, `fluid[0]`, `mar[]`, `bloodSugar[]`, `riskScores[0]`, `snapshot.keyLabs[]`, `chemo[0]`
- Latest nursing progress note (`progressNotes.filter(type === "nursing")[0]`)
- Latest MO progress note (`progressNotes.filter(type === "mgo")[0]`)
- `dialysis[0]` (for source attribution)

### Sections rendered (each conditional)

| Section | Condition to show | Fields displayed |
|---|---|---|
| Red flags alert | SpO2 < 90% OR HR >= 130 | Text list of critical values |
| Vitals | `vitals` exists | BP, HR, SpO2, Temp, RR with flag arrows |
| Fluid Balance | `fluid` exists | Intake, Output, Net (computed) |
| Medications (MAR) | `mar` exists | Drug given/total, Infusion given/total |
| Blood Sugar (RBS) | Latest RBS reading exists | Reading type, value, range |
| Key Labs | `snapshot.keyLabs.length > 0` | Each lab param with value + flag arrow |
| Risk Scores | `riskScores` exists | Braden + risk label, Falls, Pain |
| Chemotherapy | `chemo[0]` exists | Regimen, Cycle |

### Alert tier computation
```
critical: SpO2 < 90 OR HR >= 130
warning:  BP >= 140 OR BP <= 90 OR HR >= 100 OR SpO2 < 95 OR Temp >= 38 OR RR > 22 OR flagged labs exist
stable:   everything else
```
Tier badge shows "Critical" (red), "Warning" (amber), or "Stable" (green).

### Empty state
If `vitals` is null, vitals section is hidden. Same for each section. No overall empty state since the snapshot card always renders.

### Integration notes for backend
- Vitals should come from the latest recorded set across all sources (nursing notes, MO notes, dialysis vitals). The frontend currently reads `vitals[0]` from mock; backend should return the single most-recent vitals record.
- Each section bar shows a timestamp via `recordedAt` or similar field; ensure backend returns this.
- The snapshot does NOT use AI to generate any narrative. All content is raw structured data.

---

## 2. Vitals Card

**File:** `cards/VitalsCard.jsx`
**Chip ID:** `vitals`
**API:** `GET /admission-service/api/vitals/{patientId}`

### Field mapping

| Display label | Field chain (try in order) | Unit |
|---|---|---|
| Blood Pressure | `systolicBP` >> `systolic_bp` >> `systolic` / `diastolicBP` >> `diastolic_bp` >> `diastolic` | mmHg |
| Heart Rate | `heartRate` >> `heart_rate` >> `pulse` | bpm |
| Temperature | `temperature` >> `temp` | degrees C |
| SpO2 | `spO2` >> `spo2` | % |
| Respiratory Rate | `respiratoryRate` >> `respiratory_rate` >> `rr` | /min |

**Metadata fields:**
- Timestamp: `recordedAt` >> `recorded_at` >> `createdAt` >> `timestamp`
- Recorded by: `recordedBy` >> `recorded_by` >> `nurse`

### Alert thresholds (per-vital color coding)

| Vital | Critical | Warning | Stable |
|---|---|---|---|
| BP (systolic) | > 180 or < 90 | > 140 or < 100 | else |
| Heart Rate | > 120 or < 50 | > 100 or < 60 | else |
| Temperature | > 39 | > 38 | else |
| SpO2 | < 90 | < 94 | else |
| Respiratory Rate | (none) | (none) | always stable |

### Data shape expected
```json
[
  {
    "systolicBP": 152,
    "diastolicBP": 96,
    "heartRate": 82,
    "temperature": 37.4,
    "spO2": 96,
    "respiratoryRate": 18,
    "recordedAt": "2026-07-17T07:45:00.000Z",
    "recordedBy": "Nurse Priya Nair"
  }
]
```
Array of records, newest first. Card uses `records[0]` only.

### Empty state
`"No vitals recorded"` when array is empty or data is null.

### Conditional rendering
- Each vital row is skipped if its extracted value is `null`
- Footer (timestamp + recorder) shown only if at least one is truthy

---

## 3. MAR (Medication Administration Record)

**File:** `cards/MedicationCard.jsx`
**Chip ID:** `mar`
**API:** `GET /admission-service/api/drug-admin/visit/{admissionId}`

### Field mapping

| Display | Field chain | Notes |
|---|---|---|
| Medication name | `drugName` >> `drug_name` >> `medication` >> `name` >> `"Unknown"` | |
| Status | `status` (string) | Normalized via STATUS_MAP |
| Time | `administeredAt` or `administeredTime` (preferred) >> `scheduledAt` or `scheduledTime` | Falls back to scheduled if not administered |
| Is infusion? | `isInfusion` boolean OR (`route === "IV"` AND `frequency in ["Continuous", "PRN"]`) | Determines table grouping |

### Status normalization

| Raw value | Display label | Color |
|---|---|---|
| `administered`, `given` | Given | Green |
| `due`, `pending` | Due | Orange |
| `missed`, `skipped` | Missed | Red |
| anything else | Raw text | Grey |

### Table layout
Two separate tables rendered:
1. **Medications** (non-infusion drugs)
2. **Infusions** (IV continuous/PRN) with "IV" badge

Each table has columns: Medication, Status (chip), Time.

### Time format
ISO string converted to: `h:MM AM/PM, DD Mon` (12-hour format)

### Data shape expected
```json
[
  {
    "id": "m1",
    "drugName": "Ceftriaxone 1g",
    "dose": "1g",
    "route": "IV",
    "status": "administered",
    "frequency": "BD",
    "scheduledTime": "2026-07-16T08:00:00",
    "administeredTime": "2026-07-16T08:15:00",
    "isInfusion": false
  }
]
```

### Empty state
`"No medication records"` when `meds.length === 0`.

### Integration notes
- Backend field names: prefer `scheduledTime`/`administeredTime` (the actual GenX field names). `scheduledAt`/`administeredAt` are also accepted via fallback.
- The `isInfusion` flag is the cleanest way to split drug/infusion. If not available, route + frequency logic is used.

---

## 4. Fluid Balance

**File:** `cards/FluidBalanceCard.jsx`
**Chip ID:** `fluid`
**API:** `GET /admission-service/api/fluid-balance/patient/{patientId}`

### Field mapping

| Display | Field chain | Notes |
|---|---|---|
| Total Intake | `totalIntake` >> `total_intake` | Converted to Number, NaN becomes 0 |
| Total Output | `totalOutput` >> `total_output` | Same |
| Net Balance | Computed: `totalIntake - totalOutput` | |
| IV Fluids | `ivFluids` >> `iv_fluids` >> `iv` | Breakdown item |
| Oral | `oral` >> `oralIntake` >> `oral_intake` | Breakdown item |
| Urine | `urine` >> `urineOutput` >> `urine_output` | Breakdown item |
| Drain | `drain` >> `drainOutput` >> `drain_output` | Breakdown item |
| Timestamp | `recordedAt` >> `recorded_at` >> `timestamp` | |

### Data shape expected
```json
[
  {
    "totalIntake": 2400,
    "totalOutput": 1850,
    "ivFluids": 1500,
    "oral": 900,
    "urine": 1600,
    "drain": 250,
    "recordedAt": "2026-07-17T10:00:00.000Z"
  }
]
```
Array; card uses `data[0]` only.

### Alert logic
Net balance with `|net| > 500` gets alert styling (red text).

### Period label
Shows "Last 24h" with timestamp: `as of {DD Mon, h:MM AM/PM}`.

### Empty state
`"No fluid balance data"` when `!record`.

### Conditional rendering
- Period label shown only when `timestamp` is truthy
- Breakdown section shown only when at least one of ivFluids/oral/urine/drain is non-null
- Each breakdown line shown per non-null value

---

## 5. Flagged Labs

**File:** `cards/FlaggedLabsCard.jsx`
**Chip ID:** `flaggedLabs`
**API:** None (mock only; maps to `snapshot.keyLabs`)

### Field mapping

| Display | Field | Notes |
|---|---|---|
| Parameter name | `name` | |
| Value | `value` + `unit` | |
| Flag | `flag` ("high" or "low") | Arrow indicator |
| Ref range | `refRange` (string) | Shown in hover tooltip |
| Date | `date` | Formatted as DD Mon |

### Data shape expected
```json
[
  {
    "name": "HbA1c",
    "value": "8.2",
    "unit": "%",
    "flag": "high",
    "refRange": "<7%",
    "date": "2026-07-17"
  }
]
```

### Empty state
`"No flagged lab results"` when array is empty.

### Integration notes
- Backend should return only lab parameters with abnormal values (flagged high or low vs reference range).
- The `flag` field must be one of: `"high"`, `"low"`, or null/absent for normal.
- `refRange` is a display string; the card parses it for tooltip display only.

---

## 6. Nursing Progress Notes

**File:** `cards/ProgressNotesCard.jsx` (exported as `NursingProgressNotesCard`)
**Chip ID:** `progressNotes`
**API:** None (mock only; filtered from `progressNotes` where `type === "nursing"`)

### Field mapping (per note)

| Display | Field | Notes |
|---|---|---|
| Time | `time` (HH:MM string) | Converted to 12h AM/PM |
| Date | `date` (YYYY-MM-DD string) | Formatted as DD Mon |
| Author | `author` | |
| Shift | `shift` ("Morning", "Evening", "Night") | Colored chip |
| Response | `response` ("Improving", "Stable", "Worsening") | Color-coded dot |
| Pain | `pain.score` + `pain.location` | e.g. "4/10 (Right lower limb)" |
| Vitals | `vitals.bp`, `.hr`, `.spo2`, `.temp`, `.rr` | Inline text |
| Observation | `clinicalNotes.observation` | |
| Intervention | `clinicalNotes.intervention` | |
| Plan | `clinicalNotes.plan` | |

### Data shape expected
```json
[
  {
    "id": "pn1",
    "type": "nursing",
    "shift": "Night",
    "date": "2026-07-16",
    "time": "03:15",
    "author": "Nurse Priya Nair",
    "response": "Improving",
    "pain": { "score": 4, "location": "Right lower limb" },
    "vitals": { "bp": "148/92", "hr": 80, "spo2": 96, "temp": 37.2, "rr": 18 },
    "clinicalNotes": {
      "observation": "...",
      "intervention": "...",
      "plan": "..."
    }
  }
]
```

### Empty state
`"No nursing progress notes"` when array is empty.

### Rendering
- Accordion: first note expanded by default.
- Each field section has a left-bar icon (loaded from TP icon CDN).
- Header has violet gradient background.
- Each field section is rendered only if the data field exists.

---

## 7. MO Progress Notes

**File:** `cards/ProgressNotesCard.jsx` (exported as `MOProgressNotesCard`)
**Chip ID:** `moNotes`
**API:** None (mock only; filtered from `progressNotes` where `type === "mgo"`)

### Field mapping (per note)

Same header fields as nursing notes (time, date, author, shift), plus:

| Display | Field |
|---|---|
| Chief Complaints | `chiefComplaints` |
| Findings | `findings` |
| Vitals | `vitals` (same as nursing) |
| Additional Remarks | `additionalRemarks` |

### Empty state
`"No MO progress notes"` when array is empty.

---

## 8. Vital Trends

**File:** `cards/VitalTrendsCard.jsx`
**Chip ID:** `vitalTrends`
**API:** None (mock only)

### Vitals tracked (6 parameters)

| Tab label | Data field | Color | Ref low | Ref high |
|---|---|---|---|---|
| BP (systolic) | `parseInt(v.bp)` (parses "152/96" to 152) | #6366f1 | 90 | 140 |
| BP (diastolic) | Second part of `v.bp` split by "/" | #8b5cf6 | 60 | 90 |
| Heart Rate | `v.hr` | #f59e0b | 60 | 100 |
| SpO2 | `v.spo2` | #10b981 | 95 | (none) |
| Temperature | `v.temp` | #ef4444 | (none) | 38 |
| Resp. Rate | `v.rr` | #06b6d4 | 12 | 20 |

### Visibility rule
A vital gets a tab ONLY if it has >= 2 non-null, non-NaN data points in the trend array.

### Data shape expected
```json
[
  {
    "date": "2026-07-16",
    "time": "06:00",
    "bp": "152/96",
    "hr": 82,
    "spo2": 96,
    "temp": 37.4,
    "rr": 18,
    "source": "Nursing notes"
  }
]
```
Array newest-first. Chart reverses it to oldest-first for display.

### Empty state
`"No trend data"` when no vital has >= 2 data points.

### Integration notes
- Data should be aggregated from ALL sources: nursing progress notes, MO notes, dialysis vitals, etc. The `source` field indicates origin.
- Time is shown in 12h AM/PM format on the x-axis.

---

## 9. Critical Lab Trends

**File:** `cards/CriticalLabTrendsCard.jsx`
**Chip ID:** `criticalLabTrends`
**API:** None (mock only)

### Field mapping (per lab parameter)

| Field | Description |
|---|---|
| `name` | Lab parameter name (e.g. "Creatinine") |
| `readings` | Array of `{ date, value }` objects |
| `unit` | Display unit |
| `refRange` | Reference range string (parsed for chart lines) |

### Visibility rule
Backend should return only lab parameters that have multiple readings (>= 2) AND are clinically significant (abnormal values or trend-worthy).

### Data shape expected
```json
[
  {
    "name": "Creatinine",
    "readings": [
      { "date": "2026-07-16", "value": "1.4" },
      { "date": "2026-07-10", "value": "1.3" },
      { "date": "2026-07-01", "value": "1.2" }
    ],
    "unit": "mg/dL",
    "refRange": "0.7-1.2"
  }
]
```

### refRange parsing
- `"<7%"` -> refHigh = 7, no refLow
- `">10"` -> refLow = 10, no refHigh
- `"0.7-1.2"` -> refLow = 0.7, refHigh = 1.2

### Empty state
`"No trend data"` when `labs.length === 0`.

### Chart behavior
- One tab per lab parameter (chip-style tabs, not traditional tabs)
- Active tab: light blue bg with blue text
- Chart shows value line with reference range dashed lines
- Points exceeding reference range are colored red

---

## 10. Blood Transfusion

**File:** `cards/BloodTransfusionCard.jsx`
**Chip ID:** `bloodTransfusion`
**API:** None (mock only)

### Field mapping (per record)

| Display | Field | Notes |
|---|---|---|
| Status | `status` | "Completed" = green chip, else orange |
| Blood Group | `bloodGroup` | Red chip |
| Component | `component` | e.g. "Packed RBC" |
| Pack number | `packNumber` | |
| Volume | `volumeTransfused`/`volume` mL | |
| Reaction | `reaction` | "None" = green, else red |
| Recorded by | `recordedBy` | |

### Observation table (conditional)

| Column | Field |
|---|---|
| Time | `obs.time` (HH:MM, displayed as 12h AM/PM) |
| Temp | `obs.temp` |
| HR | `obs.hr` |
| BP | `obs.bp` |
| SpO2 | `obs.spo2` + "%" |

Shown only when `rec.observations?.length > 0`.

### Data shape expected
```json
[
  {
    "id": 201,
    "status": "Completed",
    "bloodGroup": "A+",
    "component": "Packed RBC",
    "packNumber": "BT-2026-4401",
    "volume": 350,
    "volumeTransfused": 350,
    "reaction": "None",
    "observations": [
      { "time": "09:15", "temp": 98.6, "hr": 84, "bp": "150/94", "spo2": 96 }
    ],
    "recordedBy": "Nurse Priya Nair"
  }
]
```

### Empty state
No explicit empty text. If array is empty, nothing renders inside the card shell.

---

## 11. Chemotherapy

**File:** `cards/ChemoCard.jsx`
**Chip ID:** `chemo`
**API:** None (mock only)

### Field mapping (per session)

| Display | Field | Notes |
|---|---|---|
| Regimen | `regimen` | e.g. "FOLFOX" |
| Cycle | `cycle` | e.g. "C3D1", shown as blue chip |
| Drugs | `drugs[]` (array of `{ name, status }`) | Status colors: Completed=green, Running=orange, Pending=grey |
| Toxicities | `toxicities[]` (`{ symptom, grade }`) | Table; grade >= 3 gets flagged styling |
| Nadir expected | `nadirExpectedDays` | Shown as "Day {n}" |
| Next cycle | `nextCycleDate` | Shown only if truthy |
| Recorded by | `recordedBy` | |

### Data shape expected
```json
[
  {
    "id": 301,
    "regimen": "FOLFOX",
    "cycle": "C3D1",
    "drugs": [
      { "name": "Oxaliplatin 150mg IV", "status": "Completed" },
      { "name": "5-FU 2400mg IV (46h pump)", "status": "Running" }
    ],
    "toxicities": [
      { "symptom": "Nausea", "grade": 2 },
      { "symptom": "Peripheral neuropathy", "grade": 1 }
    ],
    "nadirExpectedDays": 10,
    "nextCycleDate": "2026-07-30",
    "recordedBy": "Nurse Priya Nair"
  }
]
```

### Conditional rendering
- Toxicities table: only shown when `s.toxicities?.length > 0`
- Next cycle date row: only shown when `s.nextCycleDate` is truthy

### Empty state
No explicit empty text. Empty array renders nothing inside card shell.

---

## 12. Dialysis

**File:** `cards/DialysisCard.jsx`
**Chip ID:** `dialysis`
**API:** None (mock only)

### Field mapping (per session)

| Display | Field |
|---|---|
| Modality | `modality` (e.g. "Haemodialysis", "Peritoneal Dialysis") |
| Status | `status` ("Completed" = green, else orange) |
| Access | `access` (e.g. "AV Fistula (Left arm)") |
| Duration | `duration` (e.g. "4h") |
| UF goal/achieved | `ufAchieved`/`ufGoal` mL |
| Dry weight | `dryWeight` kg |
| Pre/post vitals | `preBP`, `postBP`, `preHR`, `postHR`, `preWeight`, `postWeight` |
| Post SpO2 | `postSpo2` (shown only if truthy) |
| Complication | `complication` (red if truthy, green "None" if falsy) |
| Recorded by | `recordedBy` |

### Pre/Post table

| Row | Pre column | Post column |
|---|---|---|
| BP | `preBP` | `postBP` |
| HR | `preHR` | `postHR` |
| Weight | `preWeight` kg | `postWeight` kg |
| SpO2 | "-" | `postSpo2`% (row shown only if `postSpo2` truthy) |

### Data shape expected
```json
[
  {
    "id": 101,
    "status": "Completed",
    "modality": "Haemodialysis",
    "access": "AV Fistula (Left arm)",
    "ufGoal": 2000,
    "ufAchieved": 1850,
    "duration": "4h",
    "preBP": "158/98",
    "preHR": 88,
    "preWeight": 74.5,
    "postBP": "118/76",
    "postHR": 82,
    "postSpo2": 97,
    "postWeight": 72.3,
    "dryWeight": 72,
    "complication": null,
    "recordedBy": "Nurse Kavitha Menon"
  }
]
```

### Empty state
No explicit empty text. Empty array renders nothing.

---

## 13. Infection Control

**File:** `cards/InfectionControlCard.jsx`
**Chip ID:** `infectionControl`
**API:** None (mock only)

### Field mapping (single object, NOT an array)

| Section | Fields | Condition to show |
|---|---|---|
| Isolation | `isolationStatus`, `isolationType` | Always shown; type only if truthy |
| Risk level | `screeningRisk` | Always shown (fallback: "Not assessed") |
| PPE required | `ppe.gloves`, `.gown`, `.n95`, `.eyeProtection` | Only if `ppe` object exists |
| Active alerts | `alerts[]` (`{ pathogen, status, detectedAt }`) | Only if `alerts?.length > 0` |
| Positive symptoms | `symptoms[]` (string array) | Only if `symptoms?.length > 0` |
| Screening | `screening.date`, `.mrsa`, `.cpre`, `.covid` | Only if `screening` object exists |
| Hand hygiene | `handHygiene.compliance`, `.totalOpportunities`, `.observed` | Only if `handHygiene` exists |

### Color coding

| Field | Red condition | Green condition | Amber condition |
|---|---|---|---|
| Isolation status | "Active" | Everything else | - |
| Screening risk | "High" | "Low" | Everything else |
| MRSA/CPre/COVID | "Positive" | Anything else | - |

### Data shape expected
```json
{
  "isolationStatus": "Active",
  "isolationType": "Droplet + Contact",
  "ppe": { "gloves": true, "gown": true, "n95": true, "eyeProtection": false },
  "alerts": [{ "pathogen": "MRSA", "status": "Confirmed", "detectedAt": "2026-07-14" }],
  "screeningRisk": "High",
  "symptoms": ["Fever >38C for >48h", "Purulent wound drainage"],
  "screening": { "mrsa": "Positive", "cpre": "Negative", "covid": "Negative", "date": "2026-07-14" },
  "handHygiene": { "compliance": 92, "totalOpportunities": 150, "observed": 138 }
}
```

### Empty state
No explicit empty message. Fields show "None"/"Not assessed" as default text.

---

## Cards NOT exposed as chips (embedded in snapshot or unused)

These card files exist but are not available as on-demand chips. They are used only inside the Rounds Snapshot inline rendering or reserved for future use.

| Card | File | Status |
|---|---|---|
| BloodSugarCard | `cards/BloodSugarCard.jsx` | Used in snapshot inline; readings shown via RBS section |
| PainCard | `cards/PainCard.jsx` | Data available via `pain` API; not exposed as chip |
| RiskScoresCard | `cards/RiskScoresCard.jsx` | Data available via `riskScores` API; shown in snapshot |
| NursingNotesCard | `cards/NursingNotesCard.jsx` | Older card; replaced by ProgressNotesCard for chip rendering |
