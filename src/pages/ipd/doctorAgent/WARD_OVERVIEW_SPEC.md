# Ward Overview (WOD) View: API and Data Specification

> Defines what the Ward Overview card shows per patient, which IPD modules supply the data, the API contracts, time-window logic, and conditional display rules.

---

## 1. Overview

The Ward Overview is the doctor's first screen in the Dr. Agent side-panel. It shows all admitted patients grouped by ward, with a compact card per patient surfacing the **latest clinical snapshot** since the doctor's last rounds.

**Time window:** From the doctor's last completed round (typically yesterday's round timestamp) to the current moment. All "latest" values are the most recent recorded entry within this window. If no round timestamp is available, default to the last 24 hours.

---

## 2. IPD Modules Used (11 of 24)

| # | Module | Purpose in Ward Card | Required? |
|---|--------|---------------------|-----------|
| 1 | **Admission / Patient List** | Demographics, bed, ward, admission date, diagnosis, doctor assignment | Yes |
| 2 | **Vitals** | Latest vital signs, flagged out-of-range values (SpO2, HR, BP, Temp, Pain) | Yes |
| 3 | **Lab Results (LIMS)** | Abnormal lab results with direction (high/low) vs. reference range | Yes |
| 4 | **MAR (Medication Administration Record)** | Drug given/total, held count, infusion running/total | Yes |
| 5 | **Fluid Balance (I/O)** | Net balance, total intake, total output | Conditional |
| 6 | **Diabetic Chart** | Latest RBS, insulin dosage, reading time | Conditional |
| 7 | **Nursing Progress Notes** | Latest response to treatment, nurse name, shift, timestamp | Yes |
| 8 | **Risk Scores** | GCS (Glasgow Coma Scale), Morse Fall Risk Score | Conditional |
| 9 | **Referral** | Active referral flag, referral reason/department | Conditional |
| 10 | **Dialysis** | Current dialysis status (running/completed/scheduled) | Conditional |
| 11 | **Blood Transfusion** | Current transfusion status (in progress/completed/scheduled) | Conditional |

### Modules NOT used in Ward Card (13 of 24)

These remain available for the Patient Detail view (on-demand cards) but are not pulled for the ward-level summary:

12. Clinical Notes / Doctor Notes
13. Discharge Summary
14. Consent Forms
15. Pre-anesthesia Assessment
16. OT Notes
17. Wound Care
18. Infection Control
19. ICU Assessment
20. Physiotherapy
21. Diet / Nutrition
22. Chemo Protocol
23. Billing
24. Activity Logs

---

## 3. API Calls Per Module

### 3.1 Admission / Patient List (Module 1)

**Endpoint:** GraphQL `listAdmissions` or REST `GET /api/v1/ipd/admissions`

**When:** On panel open, and every 5 minutes thereafter.

**Params:**
- `doctorId` (from auth context)
- `status: "admitted"` (active admissions only)
- `facilityId` (current facility)

**Response fields used:**
| Field | Maps to | Card element |
|-------|---------|-------------|
| `patientId` | Patient identifier | Internal routing |
| `patientName` | Display name | Card header: name |
| `gender`, `age` | Demographics | Card header: "F/45" |
| `bedNumber`, `ward.title` | Location | Card header: "Bed Gen-002" |
| `admittedOn` | Admission date | Card header: "Day 3" (calculated) |
| `diagnosis` | Primary diagnosis | Content: "Dx: Acute Gastritis" |
| `admissionId` | Admission record ID | Internal routing, API calls |
| `mrno` / `uhid` | UHID | Internal routing |

---

### 3.2 Vitals (Module 2)

**Endpoint:** REST `GET /api/v1/ipd/vitals/latest`

**When:** On panel open, polled every 2 minutes.

**Params:**
- `admissionId`
- `from` (last round timestamp or 24h ago)

**Response fields used:**
| Field | Maps to | Card element | Flag threshold |
|-------|---------|-------------|----------------|
| `spo2` | SpO2 percentage | Flag chip: "SpO2: 88%" | < 92 |
| `hr` | Heart rate | Flag chip: "HR: 132" | > 120 or < 50 |
| `systolic`, `diastolic` | Blood pressure | Flag chip: "BP: 88/52" | systolic > 180 or < 90 |
| `temp` | Temperature (Celsius) | Flag chip: "Temp: 39.2C" | > 38.5 |
| `pain` | Pain score (0-10) | Flag chip (if >= 7): "Pain: 8/10", or clinical chip (if 4-6): "Pain: 5/10" | >= 7 (flag), >= 4 (chip) |
| `observed_at` | Timestamp | Internal (time-window filter) | - |

**Display rules:**
- Only show vital flag chips for values OUTSIDE the normal range
- Direction arrow: up for high, down for low
- If no vitals recorded in window, omit the vitals section entirely

---

### 3.3 Lab Results / LIMS (Module 3)

**Endpoint:** REST `GET /api/v1/ipd/labs/abnormal` or `GET /api/v1/lims/results`

**When:** On panel open, polled every 5 minutes.

**Params:**
- `admissionId`
- `from` (last round timestamp or 24h ago)
- `abnormalOnly: true`

**Response fields used:**
| Field | Maps to | Card element |
|-------|---------|-------------|
| `testName` | Lab test name | Tooltip row: "BNP" |
| `value` | Result value with unit | Tooltip row: "850 pg/mL" |
| `referenceRange` | Normal range | Direction calculation |
| `direction` | "high" or "low" | Tooltip arrow icon |

**Display rules:**
- Show count chip: "3 abnormal labs" with info icon
- Tooltip on hover shows each abnormal lab with name, value, and direction arrow
- If no abnormal labs, omit the chip entirely
- Only show labs received AFTER the last round timestamp

---

### 3.4 MAR (Module 4)

**Endpoint:** REST `GET /api/v1/ipd/mar/summary`

**When:** On panel open, polled every 2 minutes.

**Params:**
- `admissionId`
- `date` (today's date)
- `shift` (current shift or "ALL")

**Response fields used:**
| Field | Maps to | Card element |
|-------|---------|-------------|
| `drugTotal` | Total drugs scheduled | MAR chip: "/8" denominator |
| `drugGiven` | Drugs administered | MAR chip: "5/" numerator |
| `drugHeld` | Drugs held/withheld | Tooltip row: "Held: 1" |
| `infusionTotal` | Total infusions | MAR chip: "Infusion: 1/2" |
| `infusionRunning` | Active infusions | MAR chip: "1/" numerator |

**Display rules:**
- Always show MAR chip if patient has active medication orders
- Format: "MAR Drug: 5/8, Infusion: 1/2"
- Info icon tooltip shows: Drugs given, Held (if any), Infusions running
- Omit Infusion section if `infusionTotal === 0`

---

### 3.5 Fluid Balance / I/O (Module 5)

**Endpoint:** REST `GET /api/v1/ipd/fluid-balance/summary`

**When:** On panel open, polled every 5 minutes.

**Params:**
- `admissionId`
- `date` (today's date)

**Response fields used:**
| Field | Maps to | Card element |
|-------|---------|-------------|
| `netMl` | Net fluid balance | Chip: "Net: +890 mL" |
| `totalIntake` | Total intake volume | Tooltip row: "Total intake: 2100 mL" |
| `totalOutput` | Total output volume | Tooltip row: "Total output: 1210 mL" |
| `signal` | "Positive" or "Negative" | Internal (color logic) |

**Display rules:**
- Only show if `netMl > 500` or `netMl < -300` (clinically significant)
- Color: amber if net > 1000 mL, blue otherwise
- Info icon tooltip shows: Total intake, Total output, Net balance
- If no fluid balance data recorded, omit chip entirely

---

### 3.6 Diabetic Chart (Module 6)

**Endpoint:** REST `GET /api/v1/ipd/diabetic-chart/latest`

**When:** On panel open, polled every 5 minutes.

**Params:**
- `admissionId`
- `date` (today's date)

**Response fields used:**
| Field | Maps to | Card element |
|-------|---------|-------------|
| `rbs` | Random blood sugar (mg/dL) | Chip: "RBS: 242 mg/dL" |
| `insulin` | Insulin dosage given | Tooltip row: "Insulin: 6U Actrapid" |
| `readingAt` | Timestamp of reading | Tooltip row: "Recorded at: 08:30 AM" |

**Display rules:**
- Only show if patient has active diabetic chart orders
- Color: red if RBS > 250 or < 70, blue otherwise
- Info icon tooltip shows: Latest RBS, Insulin (if given), Recorded at time
- If no diabetic chart, omit chip entirely

---

### 3.7 Nursing Progress Notes (Module 7)

**Endpoint:** REST `GET /api/v1/ipd/nursing-notes/latest`

**When:** On panel open, polled every 5 minutes.

**Params:**
- `admissionId`
- `from` (last round timestamp or 24h ago)

**Response fields used:**
| Field | Maps to | Card element |
|-------|---------|-------------|
| `responseToTreatment` | Treatment response | Footer: "Response: Improving" |
| `author` | Nurse name | Internal |
| `shift` | Shift (MORNING/EVENING/NIGHT) | Internal |
| `recordedAt` | Timestamp | Footer: "Nurse: 21h ago" |

**Display rules:**
- Response shows in footer with color coding:
  - Improving / Stable: green
  - No Change: amber
  - Deteriorating: red
- "Nurse: Xh ago" shows relative time from the latest nursing note
- If no nursing notes, omit footer response line

---

### 3.8 Risk Scores (Module 8)

**Endpoint:** REST `GET /api/v1/ipd/risk-scores/latest`

**When:** On panel open, polled every 5 minutes.

**Params:**
- `admissionId`

**Response fields used:**
| Field | Maps to | Card element |
|-------|---------|-------------|
| `gcs` | Glasgow Coma Scale (3-15) | Chip: "GCS: 14" |
| `morseFallRisk` | Morse Fall Risk Score (0-125) | Chip: "Fall risk: 55" |

**Display rules:**
- GCS chip: only show if GCS <= 14 (abnormal)
  - Color: red if GCS <= 8, amber if 9-14
- Fall risk chip: only show if score >= 45 (high risk)
  - Color: red if >= 51, amber if 45-50
- If scores are normal or not recorded, omit chips

---

### 3.9 Referral (Module 9)

**Endpoint:** REST `GET /api/v1/ipd/referrals/active`

**When:** On panel open.

**Params:**
- `admissionId`
- `status: "active"`

**Response fields used:**
| Field | Maps to | Card element |
|-------|---------|-------------|
| `isActive` | Referral exists | REFERRAL badge in header |
| `reason` | Referral description | Footer row: "Referral: Cardiology consult for intervention" |
| `department` | Target department | Part of reason text |

**Display rules:**
- Show REFERRAL badge next to patient name if active referral exists
- Show referral detail row at bottom of card
- If no active referral, omit both badge and row

---

### 3.10 Dialysis (Module 10)

**Endpoint:** REST `GET /api/v1/ipd/dialysis/status`

**When:** On panel open, polled every 5 minutes.

**Params:**
- `admissionId`
- `date` (today's date)

**Response fields used:**
| Field | Maps to | Card element |
|-------|---------|-------------|
| `status` | Current status (running/completed/scheduled) | Chip: "Dialysis: running" |

**Display rules:**
- Only show if patient has active dialysis orders
- Color: blue
- If no dialysis, omit chip

---

### 3.11 Blood Transfusion (Module 11)

**Endpoint:** REST `GET /api/v1/ipd/transfusion/status`

**When:** On panel open, polled every 5 minutes.

**Params:**
- `admissionId`
- `date` (today's date)

**Response fields used:**
| Field | Maps to | Card element |
|-------|---------|-------------|
| `status` | Current status (in progress/completed/scheduled/reaction) | Chip: "Transfusion: in progress" |

**Display rules:**
- Only show if patient has active transfusion
- Color: blue
- If no transfusion, omit chip

---

## 4. Card Anatomy: Minimum Data Per Patient

```
+----------------------------------------------------------+
| [Avatar] Patient Name  REFERRAL          [>]             |  <- Header
|          Bed B10 | M/45 | Day 3                         |
+----------------------------------------------------------+
| Dx: Acute Myocardial Infarction                          |  <- Diagnosis
|                                                          |
| [v SpO2: 91%] [^ HR: 132] [v BP: 88/52] [^ Temp: 39.2] |  <- Vital flags (conditional)
| [3 abnormal labs (i)] [Net: +1450 mL (i)] [Pain: 5/10]  |  <- Clinical chips (conditional)
| [GCS: 14] [Fall risk: 55] [Transfusion: in progress]    |  <- Risk/procedure chips (conditional)
| [MAR Drug: 5/8, Infusion: 1/2 (i)]                      |  <- MAR chip (always if orders exist)
+----------------------------------------------------------+
| Response: Deteriorating                  Nurse: 21h ago  |  <- Footer
+----------------------------------------------------------+
| > Referral: Cardiology consult for intervention          |  <- Referral (conditional)
+----------------------------------------------------------+
```

### Always shown (if data exists)
- Patient name, bed, gender/age, day count
- Diagnosis
- MAR status
- Response to treatment
- Nurse last-note time

### Conditionally shown (only when clinically relevant)
- Vital flags: only for out-of-range values
- Abnormal labs: only if any exist since last round
- Fluid balance (Net): only if |net| > 500 mL
- RBS: only if patient has diabetic chart orders
- GCS: only if <= 14
- Fall risk: only if >= 45
- Dialysis: only if patient has active dialysis
- Transfusion: only if patient has active transfusion
- Referral: only if active referral exists

### Removed from card (not shown)
- Meds due count (removed from footer, covered by MAR chip)
- NEW admission tag (removed)
- Flagged card differentiation (all cards use same style)

---

## 5. Ideal API Strategy

### Option A: Per-Module Individual Calls (Current mock approach)

Call each module's API separately per patient. Simple but high call volume.

- **Calls per patient:** 11 APIs
- **For 10 patients:** 110 API calls
- **Pros:** Clean separation, easy to debug
- **Cons:** High latency, many round-trips

### Option B: Bulk Ward Summary API (Recommended)

Single aggregated endpoint that returns the ward card data for all the doctor's patients in one call.

**Endpoint:** `POST /api/v1/ipd/dr-agent/ward-summary`

**Request:**
```json
{
  "doctorId": "dr-123",
  "facilityId": "fac-456",
  "fromTimestamp": "2026-07-15T09:00:00Z",
  "modules": [
    "vitals", "labs", "mar", "fluidBalance",
    "diabeticChart", "nursingNotes", "riskScores",
    "referral", "dialysis", "transfusion"
  ]
}
```

**Response:**
```json
{
  "patients": [
    {
      "admissionId": "adm-001",
      "patientId": "pat-001",
      "patientName": "Anusha",
      "gender": "F",
      "age": 45,
      "bed": "Gen-002",
      "ward": "General Ward",
      "admittedOn": "2026-07-13",
      "diagnosis": "Acute Gastritis",
      "vitals": {
        "spo2": 88, "hr": 132, "systolic": 88, "diastolic": 52,
        "temp": 39.2, "pain": 4, "observedAt": "2026-07-16T07:45:00Z"
      },
      "abnormalLabs": [
        { "name": "K+", "value": "6.2 mEq/L", "direction": "high" }
      ],
      "mar": {
        "drugTotal": 5, "drugGiven": 3, "drugHeld": 0,
        "infusionTotal": 1, "infusionRunning": 1
      },
      "fluidBalance": {
        "netMl": 890, "intake": 2100, "output": 1210
      },
      "diabeticChart": null,
      "nursingNote": {
        "responseToTreatment": "Stable",
        "recordedAt": "2026-07-16T07:45:00Z"
      },
      "riskScores": { "gcs": null, "morseFallRisk": null },
      "referral": null,
      "dialysis": null,
      "transfusion": null
    }
  ]
}
```

- **Calls:** 1 API call for all patients
- **Pros:** Low latency, single round-trip, backend optimizes joins
- **Cons:** More complex backend, heavier response payload

### Polling Strategy

| Data type | Refresh interval | Rationale |
|-----------|-----------------|-----------|
| Patient list | 5 min | Admissions don't change frequently |
| Vitals | 2 min | Nurses record vitals every 1-4 hours, but readings can be critical |
| Labs | 5 min | Lab results arrive in batches |
| MAR | 2 min | Medication administration is time-sensitive |
| Nursing notes | 5 min | Written at shift boundaries |
| Fluid/Diabetic/Risk | 5 min | Recorded periodically |
| Referral/Dialysis/Transfusion | 5 min | Status changes are infrequent |

---

## 6. Data Flow Diagram

```
Doctor opens panel
       |
       v
[1] Fetch patient list (admission API)
       |
       v
[2] For each patient, fetch latest data from 11 modules
    (or single bulk ward-summary call)
       |
       v
[3] Frontend processes:
    - checkVitalFlags() -> vital flag chips
    - buildClinicalChips() -> fluid, RBS, pain, GCS, fall risk, dialysis, transfusion, MAR
    - abnormalLabCount -> lab chip with tooltip
    - nursingNote -> footer response + nurse time
    - referral -> badge + referral row
       |
       v
[4] Group patients by ward
       |
       v
[5] Render:
    - Agent message 1: "Here's your today's IPD rounds overview."
    - Overview card (total patients, wards, new today, flagged, referrals)
    - Agent message 2: "X patients across Y wards."
    - Collapsible ward sections with patient cards
```

---

## 7. Edge Cases

| Scenario | Behavior |
|----------|----------|
| No vitals recorded today | Omit vital flags section |
| No abnormal labs | Omit lab chip |
| No fluid balance data | Omit Net chip |
| No diabetic chart orders | Omit RBS chip |
| GCS = 15 (normal) | Omit GCS chip |
| Fall risk < 45 (low) | Omit fall risk chip |
| No active dialysis | Omit dialysis chip |
| No active transfusion | Omit transfusion chip |
| No nursing notes | Omit footer response line |
| No active referral | Omit REFERRAL badge and referral row |
| Patient has zero clinical data | Show header + diagnosis only (minimal card) |
| Pain between 4-6 | Show as clinical chip (amber), not as vital flag |
| Pain >= 7 | Show as vital flag (red) |
