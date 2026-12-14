# NHCX live discharge from patientDetails (frontend)

Date: 2026-10-28 · Branch: `feature/nhcx-extra-dev` · Status: coded, **not committed**. Needs the backend branch `feature/nhcx-live-discharge`.

The backend now returns the live IPD discharge in `patientDetails` (`is_discharged`, `dischargedAt`). The wizard reads it through `getPatientProgress`.

## Changes
- `integration/nhcxClaimDischarge.js`: `dischargeFromProgress(progress)` returns `{known, isDischarged, dateOfDischarge, dischargedAt}`, or null when the response has no `is_discharged` (old backend).
- **Admission step** (`NhcxCashlessWizard.jsx`): discharge is decided from `patientDetails` on every open, no IPD list search. Discharged: posts `update-admission` once (starts the claim TAT) and shows "Patient is discharged in IPD". Not discharged: a stale saved "discharged" card is dropped, and the existing `checkPatientAdmitted` shows the admission gate.
- **Claim step**: the discharge flag and the discharge date prefill come from `patientDetails`. A flag of 0 keeps the "must be discharged" submit block. If the response has no flag, the discharge stays unknown and does not block (as before).
- Admitted On (a date bound of the claim form) still comes from one best-effort IPD list lookup; a failure never blocks.

## Tests
`__tests__/nhcxClaimDischarge.test.js`: 3 new cases for `dischargeFromProgress`. All 18 nhcx suites pass.

## Before committing
`src/EnvironmentConfig.js` points the uat block to `http://localhost:3031`; restore the UAT URLs.
