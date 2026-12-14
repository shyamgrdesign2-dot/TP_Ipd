# NHCX dashboard: Breakdown drawer, cancelled-policy fix, TAT time format

Branch: `feature/nhcx-extra-dev`. Nothing here is committed yet.

All changes are under `src/pages/ipd/nhcx/`. Checked with ESLint and the NHCX Jest suite. Nothing was run in a browser against real backend data.

## Quick list

| # | Change | Main files |
|---|---|---|
| 1 | **Breakdown** button + left drawer: one-page summary of a cashless case | `NhcxBreakdownDrawer.jsx`, `integration/nhcxBreakdown.js`, `NhcxIpdPage.jsx`, `nhcx.css` |
| 2 | Add-policy search no longer says "policy already exists" for cancelled / rejected cases | `NhcxIpdPage.jsx` |
| 3 | TAT time shows months / days / hours / min / sec | `integration/nhcxTat.js` |

## 1. Breakdown drawer

**Why:** once a patient's policy is finished (final payment in, no erroneous claim open), there was no single place to see everything about the case.

**What it is:** a **Breakdown** link next to Resume / View on every dashboard row. It opens a drawer from the **left** (720px).

**Data:** on open it calls four APIs together. A failed claim, payment or documents call does not block the drawer; those fields show "—".

| API | Used for |
|---|---|
| `patientDetails` (required) | patient, packages, financials, timeline |
| `get-patient-claim-status` | claim number, status, claimed / settled |
| `get-patient-payment-status` | payment amount, reference, erroneous claim |
| `documents/list` | documents sent |

**Sections:**
- **Banner:** Case closed / Payment received / Short paid / Erroneous claim in progress / Case in progress.
  - *Closed* = `financials.fully_received` (or payment acknowledged) **and** no erroneous claim can be raised or is pending.
- **4 tiles:** Pre-auth approved, Claimed, Claim approved, Payment received, each with its date. A note shows "Deducted by payer" and "Approved but not received" when non-zero.
- **Money flow:** bars for pre-auth approved, claimed, claim approved, received.
- **Patient:** name, **Admission ID** (replaced UHID), ABHA, mobile, age / gender, member ID, payer, admitted at, diagnosis.
- **Selected packages:** requested vs approved amount per package.
- **Documents sent:** name, type, stage, date, link when a URL exists.
- **Claim & payment:** claim number, claim decided, payment notice date, payment status and reference, acknowledged, erroneous claim status.
- **Timeline:** every event from `patientDetails.timeline`, oldest first.
- **Print** button in the drawer header.

**Admission ID** is read from the first present of `admissionId`, `admission_id`, `admissionNo`, `admission_no` on patientDetails, its `admission` object, or the dashboard row. If it shows "—", the backend field name differs; fix it in `buildBreakdown` in `nhcxBreakdown.js`.

**Guessed fields (not confirmed with the backend):** payment reference (`utr`, `referenceNumber`, `paymentReference`, `transactionId`) and document name / date fields. `received_amount`, `claim_approved_amount` and `timeline` are already used elsewhere in the code.

**Files:**
- `NhcxBreakdownDrawer.jsx` (new): the drawer UI.
- `integration/nhcxBreakdown.js` (new): pure mapper `buildBreakdown`, no React.
- `__tests__/nhcxBreakdown.test.js` (new): closed case, short-paid case, empty episode.
- `NhcxIpdPage.jsx`: Breakdown button, drawer mount, Actions column 200 → 260px.
- `nhcx.css`: `.nhcx-bd-*` styles.

## 2. Cancelled / rejected policy no longer blocks "Add new policy"

**Problem:** searching a patient in Add new policy showed "A policy already exists for this patient. It is at pre authorization. Please resume it." even when every package was cancelled or rejected. Only `closed` and `rejected` were treated as finished, and the dashboard row has no package statuses.

**Fix:** `isDeadPolicy` in `NhcxIpdPage.jsx`. An episode is no longer "open" when:
- `overall_status` is cancelled, rejected, declined, closed, etc., **or**
- every pre-auth package (ignoring `superseded`) is cancelled / rejected, **or**
- the pre-auth status is cancelled / rejected, there are no live packages, and no claim was submitted.

Then the warning and Resume button are skipped and Continue can open a new policy.

**Backend ask:** the dashboard row must carry this information. Simplest: when all packages are cancelled or rejected, return `overall_status: "cancelled"` (or `"rejected"`) on `/dashboard`. Not yet checked against episode `d14bf92d-c2a3-4ed5-8509-a6d364646c11`; send its dashboard row to confirm.

## 3. TAT time format

**Problem:** the dashboard showed "Claim submit · due in 21597 min".

**Rules** (`formatTatDuration` in `integration/nhcxTat.js`):
- 1 month = 30 days
- 1 day = 24 hours
- 1 hour = 60 min
- 1 min = 60 sec

The two largest non-zero units are shown, with "due in" or "overdue by".

| `remaining_minutes` | Shows |
|---|---|
| 21597 | due in 14 days 23 hours |
| 60 | due in 1 hour |
| 34 | due in 34 min |
| 0.75 | due in 45 sec |
| -90 | overdue by 1 hour 30 min |
| 0 | due now |

Seconds only appear when the backend sends decimal minutes.

`tatRemainingLabel` is the single source, so the dashboard badge and the two wizard TAT labels (`NhcxCashlessWizard.jsx`) all changed together. Tests added in `__tests__/nhcxTat.test.js`.
