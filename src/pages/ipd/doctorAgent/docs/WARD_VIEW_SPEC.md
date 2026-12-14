# Ward Overview View: Specification

> Dev handoff for the Doctor Agent ward list view.
> Covers the ward card anatomy, data sources, clinical chip logic, sorting, and overview stats.

---

## Overview

When the Doctor Agent panel opens and no patient is selected, it shows the **Ward View**:
1. A **Rounds Overview** stats card (total patients, wards, new today, flagged, referrals)
2. Patient cards grouped by ward, sorted by bed number

Clicking a patient card navigates to `/ipd/patient-details` with patient data in router state and opens the patient detail view in the panel.

---

## Data flow

### Source
`useWardData()` hook:
1. Reads patient list from Redux: `state.inPatients.patients.data`
2. Normalizes each patient via `normalizePatient(raw, index)` (extracts id, name, bed, ward, gender, age, etc.)
3. Merges with mock clinical data from `getWardMockData(patientId, index)` which overlays vitals, flags, clinical chips, MAR, diagnosis, etc.
4. Groups by ward via `groupByWard()`, sorts by bed number within each ward

### Patient normalization (field mapping)

| Output field | Source chain |
|---|---|
| `id` | `raw.patientId` >> `raw.id` >> `raw._id` >> `"mock-{index}"` |
| `name` | `raw.patientName` >> `raw.details?.name` >> `raw.name` >> `"Unknown"` |
| `bed` | `raw.bedNumber` >> `raw.room?.title` >> `raw.bed` >> `""` |
| `ward` | `raw.ward?.title` >> `raw.ward` >> `""` |
| `gender` | `raw.gender` >> `raw.details?.gender` >> `""` |
| `age` | `raw.age` >> `raw.details?.age` >> `""` |
| `admissionId` | `raw.admissionId` >> `raw.id` >> `raw._id` >> `""` |
| `doctorName` | `raw.doctorName` >> `raw.doctor?.name` >> `""` |
| `admittedOn` | `raw.admittedOn` >> `""` |
| `uhid` | `raw.mrno` >> `raw.details?.pm_pid` >> `""` |
| `diagnosis` | `raw.diagnosis` >> `""` |

---

## Rounds Overview Stats Card

**File:** `DoctorAgentPanel.jsx`, `RoundsOverviewCard` component (line 108)

Shows today's date and aggregate stats:

| Stat | Computation |
|---|---|
| Patients | Total count of normalized patients |
| Wards | Count of unique ward names |
| New today | Count where `admittedOn === today` |

Footer badges (shown only if > 0):
- **Flagged**: Count where `hasFlaggedValues === true` (any abnormal vital or lab)
- **Referrals**: Count where `isReferral === true`

---

## Ward Patient Card anatomy

Each card in the ward list shows:

### Header row
- **Patient name** (bold, truncated)
- **Gender/Age** badge (e.g. "M, 45")
- **Bed number** (right-aligned)

### Diagnosis line
- Primary diagnosis text

### Flagged vitals row (conditional)
Red flag chips for out-of-range vitals. Shown only when `flags.length > 0`.

**Flag thresholds:**

| Vital | Flag condition | Direction |
|---|---|---|
| SpO2 | < 92% | low |
| HR | > 120 | high |
| HR | < 50 | low |
| Systolic BP | > 180 | high |
| Systolic BP | < 90 | low |
| Temperature | > 38.5 | high |
| Pain | >= 7 | high |

Each flag chip shows: arrow icon, vital label, value.

### Abnormal labs chip (conditional)
Shown when `abnormalLabCount > 0`. Displays count + lab names as tooltip.

### Clinical chips row (conditional)
Built by `buildClinicalChips(profile)`. Each chip is a small colored badge.

| Chip type | Condition to show | Display | Color |
|---|---|---|---|
| Fluid | `|netMl| > 500 or netMl < -300` | "Net: +890 mL" | amber if > 1000, else blue |
| RBS | Diabetic chart exists | "RBS: 242 mg/dL" | red if out of range, else blue |
| Pain | Pain score 4-6 (below critical threshold) | "Pain: 5/10" | amber |
| GCS | GCS <= 14 | "GCS: 12" | red if <= 8, else amber |
| Fall risk | Morse >= 45 | "Fall risk: 55" | red if >= 51, else amber |
| Dialysis | `dialysisStatus` exists | "Dialysis: running" | blue |
| Transfusion | `transfusionStatus` exists | "Transfusion: in progress" | blue |
| MAR | Always (if MAR data exists) | Drug: given/total, Infusion: running/total | custom MAR styling |

### MAR chip (special)
The MAR chip is more complex than other clinical chips. It shows:
- Drug count: `given/total`
- Infusion count: `running/total` (only if infusionTotal > 0)
- Info icon with tooltip showing breakdown (drugs given, held, infusions running)

### Referral badge (conditional)
Shown when `isReferral === true`. Displays referral reason on hover/tooltip.

### Response to treatment
Shown as text with color coding:
- "Improving" = green
- "Stable" = blue
- "Deteriorating" / "Worsening" = red
- "No Change" = grey

### Stay duration badge
Shows "Stayed: **{n}d**" where `n = dayCount` (days since admission).
- `dayCount` computed as: `floor((now - admittedOn) / 86400000) + 1`
- Duration text is semi-bold

### New today badge
If `admittedOn === today`, shows a "New" badge.

### MLC badge (conditional)
If `isMlc === true`, shows "MLC" badge (medico-legal case).

### Last nursing note
Shows author, shift, and "X min/h/d ago" relative time. Shown only when `lastNursingNote` exists.

---

## Ward mock data profiles

`wardMockData.js` contains 10 pre-built patient profiles. Each profile is deterministically assigned to a real patient via `simpleHash(patientId) % 10`.

Profile fields:
- `vitals`: systolic, diastolic, hr, spo2, temp, rr, pain, observed_at
- `labs`: array of `{ name, value, direction }` for abnormal labs
- `nursingNote`: author, shift, recordedAt
- `fluidBalance`: netMl, intake, output, signal
- `diabeticChart`: rbs, insulin, readingAt (or null)
- `mar`: drugTotal, drugGiven, drugHeld, infusionTotal, infusionRunning
- `medsDue`: number of pending medications
- `admittedOn`: date string
- `diagnosis`: primary diagnosis
- `gcs`, `morseFallRisk`: risk scores (or null)
- `responseToTreatment`: "Improving"/"Stable"/"Deteriorating"/"No Change"
- `isReferral`, `referralReason`: referral state
- `dialysisStatus`, `transfusionStatus`: active procedure states (or null)

---

## Integration notes for backend

### What the ward view needs from backend

For each admitted patient, the ward view needs a lightweight summary (not full card data). This avoids N+1 calls:

```json
{
  "patientId": "abc123",
  "patientName": "Rajesh Kumar",
  "gender": "M",
  "age": 45,
  "bedNumber": "B-204",
  "ward": "General Ward A",
  "admissionId": "adm-456",
  "admittedOn": "2026-07-15",
  "diagnosis": "Acute Gastritis",
  "doctorName": "Dr. Sharma",
  "mrno": "UHID12345",
  "latestVitals": {
    "systolic": 152,
    "diastolic": 96,
    "hr": 82,
    "spo2": 96,
    "temp": 37.4,
    "rr": 18,
    "pain": 4,
    "observedAt": "2026-07-17T07:45:00"
  },
  "abnormalLabs": [
    { "name": "K+", "value": "6.2 mEq/L", "direction": "high" }
  ],
  "fluidBalance": {
    "netMl": 890,
    "intake": 2100,
    "output": 1210
  },
  "diabeticChart": {
    "rbs": 242,
    "insulin": "6U Actrapid"
  },
  "mar": {
    "drugTotal": 5,
    "drugGiven": 3,
    "drugHeld": 0,
    "infusionTotal": 1,
    "infusionRunning": 1
  },
  "gcs": null,
  "morseFallRisk": null,
  "responseToTreatment": "Stable",
  "isReferral": false,
  "referralReason": null,
  "dialysisStatus": null,
  "transfusionStatus": null,
  "isMlc": false,
  "lastNursingNote": {
    "author": "Priya Nair",
    "shift": "MORNING",
    "recordedAt": "2026-07-17T07:45:00"
  }
}
```

This is a denormalized summary optimized for the ward card. Ideally a single API call returns the list for the doctor's assigned patients/ward.
