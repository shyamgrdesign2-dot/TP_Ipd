# IPD mock patients (local design testing)

Two fictional, fully filled IPD patients for refining the patient workspace UI (legacy and v2).
Frontend only: requests for these patients are answered in the browser and edits live in memory
for the browser session (a reload restores the fixtures). Nothing about them is sent to a server.

## Turn it on / off

Only in a development build (`npm run start:dev`, `process.env.NODE_ENV === "development"`).
Production and test builds never load the interceptor (the install line is behind a
`NODE_ENV` check, so it is dropped from production bundles).

- On: open any IPD URL with `?ipdMock=1`, e.g. `http://localhost:3000/ipd/inPatients?ipdMock=1`.
  This stores `localStorage["ipd-mock"] = "1"`, so it stays on across reloads.
- Off: open any IPD URL with `?ipdMock=0` (or remove the localStorage key).
- When on, the console prints `[ipd-mock] IPD mock patients ON` on load and
  `[ipd-mock] ... answered locally` for each mocked call.

The two patients appear at the top of the **In Patients** list (active bucket only) next to the
real rows. Open them like any other patient. Written notes need the Write Notes feature flag
(`GB_IPD_ENABLE_WRITE_NOTES`) like real ones.

## The patients

| | Demo Stylus Patient | Demo Typed Patient |
|---|---|---|
| Patient id | `ipdmock-stylus-patient` | `ipdmock-typed-patient` |
| Admission id | `ipdmock-stylus-admission` | `ipdmock-typed-admission` |
| UHID / admission no | `DEMO-IPD-0001` / `IP-DEMO-0001` | `DEMO-IPD-0002` / `IP-DEMO-0002` |
| Mobile | 9000000001 | 9000000002 |
| Age, gender | 58, Male | 64, Female |
| Ward / bed | Surgical Ward / SW-12 | Female Surgical Ward / FSW-07 |
| Consultant | Dr. Arjun Mehta | Dr. Kavya Raghavan |
| Admitted | 1 Dec 2026, 9:40 AM | 30 Nov 2026, 6:15 PM |
| Story | Acute calculous cholecystitis with CBD stones, T2DM, HTN. ERCP (2 Dec), lap cholecystectomy (4 Dec), Cardiology pre-op referral | Left diabetic foot ulcer with plantar abscess, uncontrolled T2DM, hypothyroidism. Debridement (1 Dec), split skin graft (5 Dec), Endocrinology referral |

**Demo Stylus Patient**: every record is a handwritten (TabRx / Write Form) entry with page
images AND digitized values, so the Written and Digital views are both full: Admission
Assessment (2 pages), 9 Progress Notes (1 to 7 Dec, several periods), 4 Consultant Notes,
2 OT notes, 1 Cross Referral (page 2 is the cardiologist's reply), Discharge Summary (2 pages,
plus full smart sections and a v1 draft over an approved v0).

**Demo Typed Patient**: the same coverage through the typed forms, every section filled:
assessment (history, medication table, labs, examination, ICD diagnosis, treatment plan),
9 Progress Notes, 5 Consultant Notes (vitals, fluid balance, medication, lab investigations),
2 OT notes with a six-person surgery team and full operative / intra-op / post-op notes,
Cross Referral with two consultant replies, Discharge Summary (medications, follow-up, advice).

Both: pathology results (GenX lab list with PDF-style reports, and the pathology grid with
reference ranges and abnormal flags), scan reports, medical records, activity logs.

The demo consultants stand in for the signed-in doctor: their ids are swapped for your user id
in mocked responses, so author-only edit and the discharge summary approver actions are open.

## What is mocked

One interceptor, `ipdMockInterceptor.js`, installed on the shared axios instance
(`src/api/services/axiosService.js`) and the global axios. A request is a mock request when its
URL, params or body contains `ipdmock`, `DEMO-IPD-000n` or `IP-DEMO-000n`.

| Endpoint (IPD api unless noted) | Behaviour |
|---|---|
| `GET /patients` (active bucket) | real rows plus the two demo rows |
| `GET /patients/patient-unique-id`, `/patients/check-patient-admitted` | demo answer |
| `GET /activity-logs` | fixture |
| `GET, PUT, POST /assessments`, `GET /assessments/prescriptions/last-prescription(-date)` | fixture, edits kept in memory |
| `GET, PUT /progress-notes` | fixture (date filters applied), upsert in memory |
| `GET /consultant-notes`, `GET /genx2/consultant-notes`, `PUT /consultant-notes` | same |
| `GET, PUT, POST /ot-notes`, `POST /genx2/ot-requests` | same |
| `GET, PUT, POST /cross-referral`, `PUT /cross-referral/cancel` | same |
| `/discharged-summary` (GET, POST, PUT), `/versions`, `/history/:v`, `/draft-revision(/send)`, `/approve`, `/revoke`, `/cancel-discharge`, `PUT /patients/mark-discharged-approval`, `GET /genx2/mrd/legal-hold` | fixture with a small in-memory workflow |
| `/lab-results/pathology-results/available`, `GET, PUT /lab-results/pathology-results`, `GET /genx2/lab-results` | fixture |
| Zydus proxy `/ictApiProxy/emr/lab/result/list`, `/emr/serviceorder/radiology/orders` | fixture |
| `GET /docs` (scan_results, medical_records), `PUT /docs` (multipart), `DELETE /docs` | fixture, uploads become blob URLs |
| Presco (digitization api) `GET /presco/file-url` | `/ipd-mock/pages/<page>.png` for demo pages, blob URL for pages written in mock mode |
| Presco `POST /presco/upload-files` | answered locally while a demo patient's workspace is open |
| Presco `POST /presco/digitize` | canned values when every file is a demo or locally written page |
| Presco `GET /presco/templates` | real list, then the demo templates appended (never first) |
| Billing `GET /billing/ipd-bill/getByAdmissionIds` | demo admission ids removed, the rest passes through |
| Anything else carrying a demo id | answered locally: GET returns `[]`, writes return `{ success: true }` |

Everything else passes through to the real adapter untouched.

## Files

- `ipdMockInterceptor.js`: opt-in, routing, in-memory store.
- `fixtures/*.js`: one module per record type (`common.js` holds ids, dates, doctors, story).
- `public/ipd-mock/pages/*.png`: handwritten page images; `public/ipd-mock/docs/*.png`: scan and record images.
- `tools/`: regenerate the images after changing fixtures:
  `node src/pages/ipd/mock/tools/dump_manifest.js > /tmp/ipd-mock.json && python3 src/pages/ipd/mock/tools/render_assets.py /tmp/ipd-mock.json public/ipd-mock`
- `__tests__/`: `CI=true npm test -- --watchAll=false src/pages/ipd/mock`.

## Known gaps

- Lookups that carry no patient id (customization, masters, templates, print settings,
  doctor and ward filters, Diet / Activity options) come from the real server for your account.
- GenX procedure / surgeon searches call the GenX master service directly and are not mocked.
- Pages written in mock mode are kept as blob URLs for the session only.
- Typed custom modules show only if your customization has a matching module.
- Server-side 409 rules are relaxed (e.g. approving an unsent draft is allowed).
