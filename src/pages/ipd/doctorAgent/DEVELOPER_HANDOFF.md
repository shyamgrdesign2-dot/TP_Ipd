# Doctor Agent (IPD) -- Developer Handoff

## Branch

**[`doctor-agent-ipd_shyam`](https://github.com/DHSPL-Tatvacare/Pm-Doctor-Portal/tree/doctor-agent-ipd_shyam)**

Base: `ipd-prod`. This branch has the Dr. Agent side panel fully wired to GenX nursing APIs with ward view, patient view, clinical cards, and alert engine. Your job is to test the integrations end-to-end, verify data accuracy against actual patient records, and improve the UI as needed.

---

## What is Dr. Agent

A right-docked side panel (400px) that appears on all IPD pages. It has two modes:

1. **Ward View** (InPatients list page): shows all admitted patients grouped by ward. Each patient card displays vital flags, abnormal lab count, clinical chips (MAR, fluid balance, RBS), stay duration, and referral status.

2. **Patient View** (patient detail page): auto-loads a Rounds Snapshot summarizing the patient's clinical state (vitals, labs, MAR, fluid, risk scores, blood sugar, chemo). Below the snapshot, 11 module chips are pinned at the bottom of the panel. Clicking any chip loads a detailed card for that module. If no data exists for a module, the card shows an empty state.

---

## What's done

- Right-docked panel on all IPD pages, toggled via a floating "Dr. Agent" FAB
- Ward View with patient cards, vital flags, lab chips, clinical summary chips
- Patient View with auto-loaded Rounds Snapshot + on-demand card chips
- 11 module chips: MO Progress Notes, Nursing Progress Notes, Latest Vitals, Flagged Labs, Vital Trends, Critical Lab Trends, MAR, Blood Transfusion, Chemo, Dialysis, Infection Control
- Alert engine: color-codes values as Critical (red) / Warning (amber) / Stable (green)
- All GenX API integrations connected
- Tooltip and toast white-text CSS fix (body color no longer leaks into dark backgrounds)
- NeoCaptures: date filter pass-through to detail view, Assign button upgraded to Tesseract Button
- Voice sidebar: copyTrigger/refreshKey wiring across all 7 IPD form files (Assessments, Consultant Notes, Cross Referral, Cross Referral Consultant Notes, Discharge Summary, OT Notes, Progress Notes)

---

## APIs (all via GenX)

Auth: `genxaccesstoken` header from localStorage.

| Endpoint | What it returns |
|----------|-----------------|
| `GET /genx2/nursing-assessment/nursing_vitals_latest?admissionId=` | BP, HR, Temp, SpO2, RR |
| `GET /genx2/nursing-assessment/lab_result_details?admissionId=` | Lab parameters with High/Low flags |
| `GET /genx2/blood-transfusion/blood_transfusion_details?admissionId=` | Transfusion records + observations |
| `GET /genx2/nursing-assessment/summary_assessment?admissionId=` | Risk scores, blood sugar, fluid balance, MAR, chemo, dialysis, infection control |
| `GET /genx2/nursing-assessment/nursing_daily_progress?admissionId=` | Daily nursing notes |
| `GET /progress-notes?patientId=&admissionId=` | Nursing + MO progress notes (filtered by `type`) |

All API calls live in `src/pages/ipd/doctorAgent/services/nursingApi.js`.

### Current state

The APIs are connected and fire on patient view load. If a patient has no nursing data charted in GenX, the panel shows "No data available yet" with a Stable badge. Check the browser Network tab for 401/404/500 errors if data isn't appearing for patients that should have records.

### GenX auth

The GenX token is read from localStorage under the key defined by `PERSISTANT_STORAGE_KEY_GENX_TOKEN` in `src/utils/constants.js`. If this token is missing or expired, all nursing API calls will fail silently (errors are caught and swallowed to prevent the panel from crashing). Check localStorage in DevTools to verify the token exists.

---

## Testing checklist

1. Open `/ipd/inPatients`. The Dr. Agent FAB should appear on the right edge.
2. Click the FAB. Ward View should show patient cards grouped by ward.
3. Click "View Details" on any patient. The panel switches to Patient View.
4. Wait ~3 seconds. The Rounds Snapshot should appear with a tier badge (Stable/Warning/Critical).
5. Check the chip bar pinned at the bottom. Click any chip. After ~3 seconds, the card should load.
6. If all cards show empty states, verify:
   - GenX token exists in localStorage
   - APIs return data (check Network tab)
   - The patient actually has nursing data charted
7. Open any IPD form (Assessments, OT Notes, etc.). The voice sidebar refresh should work via the copyTrigger mechanism.

---

## What you can modify

### Cards
Each card is a standalone file in `src/pages/ipd/doctorAgent/cards/`. Cards receive `{ data, loading, error }` props. Change the UI freely.

### Add a new card
1. Create a component in `cards/` following the pattern in `VitalsCard.jsx`.
2. Add a fetcher in `hooks/usePatientData.js` (FETCHERS map).
3. Add a chip entry in `DoctorAgentPanel.jsx` (MODULE_CHIPS array + CARD_MAP object).

### API response handling
All data normalization is in `hooks/useSnapshotData.js` (snapshot) and `hooks/usePatientData.js` (on-demand cards). The code handles both camelCase and snake_case from APIs. If API field names change, update the normalization logic.

### Alert thresholds
Edit `engine/alertEngine.js`. Thresholds for Critical/Warning/Stable are defined per vital and score.

### Styles
All Dr. Agent styles are scoped in `styles/doctorAgent.css` using the `da-` prefix. This avoids conflicts with the rest of the app. Edit freely.

---

## Key files

```
src/pages/ipd/doctorAgent/
  DoctorAgentPanel.jsx         -- main panel (ward view + patient view + chip bar)
  DoctorAgentMount.jsx         -- route-level wrapper, auto-switches ward/patient mode
  DoctorAgentFab.jsx           -- floating "Dr. Agent" button

  cards/                       -- all clinical card components
  hooks/
    useWardData.js             -- ward-level data aggregation
    useSnapshotData.js         -- patient snapshot (fetches all APIs in parallel)
    usePatientData.js          -- lazy per-card data loading
  services/
    nursingApi.js              -- all GenX API calls
  engine/
    alertEngine.js             -- vital/score tier thresholds
  stores/
    panelStore.js              -- open/close panel state (Zustand)
    patientContext.js           -- current patient info + copyTrigger (Zustand)
    workspaceStore.js          -- ward vs patient mode (Zustand)
  styles/
    doctorAgent.css            -- all styles (da- prefix scoped)

src/hooks/
  useIpdVoiceSidebarDisplay.js -- voice sidebar hook (refreshKey param added)

src/pages/ipd/neoCaptures/
  NeoCaptures.jsx              -- dateFilter prop pass-through
  NeoCaptureDetail.jsx         -- dateFilter + Tesseract Assign button
```

---

## Tatva Pendant (separate team)

A separate team is building the **Tatva Pendant** feature on branch **[`tatva-pendant-desktop_shyam`](https://github.com/DHSPL-Tatvacare/Pm-Doctor-Portal/tree/tatva-pendant-desktop_shyam)**.

The Pendant will render inside this same Dr. Agent panel as a flip-back view. When both branches merge:
- **Front face**: Dr. Agent (ward view, patient view, nursing cards)
- **Back face**: Pendant Notes (voice transcript, digitized notes, copy-to-form)

Rules to avoid merge conflicts:
- Don't rename or restructure `DoctorAgentPanel.jsx` or `patientContext.js` without coordinating with the Pendant team.
- The `pendant/` folder, `PendantNotesCard.jsx`, and `usePendantData.js` exist only on the Pendant branch.
- Everything else (cards, hooks, services, engine) is yours to modify freely.

---

## Running locally

```bash
npm install --legacy-peer-deps
npm run start:dev
```

Open `http://localhost:3000/ipd/inPatients` and log in. The Dr. Agent FAB appears on the right edge of IPD pages.
