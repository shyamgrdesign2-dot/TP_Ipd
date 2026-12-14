# NHCX changes: what we changed and why

Branch: `feat/nhcx-enhancement-dev`. Nothing here is committed yet.

All changes are under `src/pages/ipd/nhcx/`. Nothing was run in a browser. ESLint has 0 errors and the NHCX Jest suite passes (17 suites, 121 tests).

## Quick list

| # | Change | Main files |
|---|---|---|
| 1 | Package rules: enhancement only needs the **base** package to allow it | `NhcxCashlessWizard.jsx` |
| 2 | Plan flags fallback for packages already in the pre-auth | `NhcxCashlessWizard.jsx` |
| 3 | Beneficiary biometric: send same-day consent, let the backend decide | `nhcxAuthConsent.js`, `NhcxCashlessWizard.jsx` |
| 4 | Remove an approved package without a payer pre-auth | `nhcxService.js`, `nhcxEnhancement.js`, `NhcxCashlessWizard.jsx` |
| 5 | Patient search shows the current IPD admission and sends it to NHCX | `NhcxIpdPage.jsx` |
| 6 | Static `doctorIdsFilter` on every NHCX `/patients` call | `nhcxHelpers.js` + 3 callers |
| 7 | Admission step: detect "discharged in IPD" and sync it to NHCX | `NhcxCashlessWizard.jsx`, `nhcxService.js`, `nhcxDashboardMap.js`, `nhcxClaimDischarge.js` |

## 1. Package rules (enhancement)

**Before:** two checks could block adding a package on the pre-auth page.
- "Previous package does not allow enhancement" (the last package already in the cart must have `enhancement_allowed = Y`).
- "This package cannot be added as an enhancement" (the new package itself had `enhancement_allowed = N`).

**Now:** only the base (already approved) package must have `enhancement_allowed = Y`. The new package may be `N`.

- Removed the second check from `addEnhancementPackage` in `NhcxCashlessWizard.jsx`, plus its two unused imports.
- The first check still lives in `packageCombineError` in `integration/nhcxPackageRules.js`.
- Not changed: `enhancementHidden` still hides the "Raise enhancement" button when any selected package is `N`. Change it too if that button should depend only on the base package.

## 2. Plan flags fallback

**Problem:** the packages on the pre-auth page come from the status API (`package_statuses`). Those rows have no plan flags, so a missing `enhancement_allowed` was treated as "not Y" and the add failed even when the plan said `Y`.

**Fix:** in `addEnhancementPackage`, the flags for existing packages now come from, in order of priority:
1. `meta.packageConditions` (highest)
2. `meta.selectedPlanPackages` and the plan catalog, via `packageRuleSnapshot`
3. the status row itself

## 3. Beneficiary biometric (auth)

**Problem:** "Beneficiary authentication has expired" appeared even when the patient had done the biometric today. The picker came back, and the "Auth recorded" state flickered.

Changes:
- **`consentFromBiometric`** (`integration/nhcxAuthConsent.js`): returns the consent whenever `taken: true`, even if `reauth_required: true`. The backend decides on submit. Test updated.
- **Status load:** the old "reauth required" block was removed from the pre-auth resume. It used to clear the saved consent.
- **`rememberEnhancement`:** every status fetch now restores the consent from `biometric` (so it works after reloads and on the enhancement screen).
- **New effect:** when the Package step opens, the status is fetched again (`reloadEnhancement`), because the resume effect only runs while the pre-auth beat is open.
- **`reauthBlockedRef`:** if the backend answers `BIOMETRIC_REAUTH_REQUIRED` on submit, the stored consent is not restored from status until the user scans again. This stops the on/off flicker.

Known limit: if the backend rejects a consent with `token_valid: false` on submit, the user must scan again. The frontend cannot avoid that.

The discharge flow (`NhcxCashlessWizard.jsx`, `reauthRequired(dischargeBiometric)`) was left unchanged.

## 4. Remove an approved package

Reference doc: `Pm-Abha/docs/nhcx/NHCX_Remove_Approved_Package_Frontend.md`.

- `selectPackage` in `nhcxService.js` sends `remove_packages` when given.
- `packageRowRemovable` in `nhcxEnhancement.js`: an approved row shows **Remove** only when the server sends `approved_removable: true`. New helper `isApprovedPackageRow`.
- `NhcxCashlessWizard.jsx`:
  - `confirmRemovePackage` shows a confirm dialog for approved packages.
  - `removeEnhancementPackage(code, { approved })` sends the packages that stay plus `remove_packages: [code]`, then reloads the status. Rows with `package_status: "superseded"` are not sent.
  - Any removal (approved or not) marks the form dirty, so Resubmit is enabled. The backend returns `submit_type: pre_auth_resubmission` for it (an approved package left the selection).
- Not changed: if the backend still returns `can_submit: true` and `submit_type: pre_auth_resubmission`, the submit button follows it. Change the backend to hide it.

## 5. Patient search: show current IPD admission

In `NhcxIpdPage.jsx`, when a patient is picked in "Add new policy":
- `loadAdmission` calls `IpdService.getPatients` with `patientId = patient_unique_id`, `isDischarged=false`, `sentForApproval=false`, `isIntimateDischarged=false`.
- If a row is found, the card shows `Admitted · <admissionId> · Ward · Room`. Ward and bed come from `ward.title` and `room.title`.
- On Continue, `POST transactionsNhcx/admission` also receives `admissionId` and `admitted: 1`, only when an admission was found.
- Not done: the search dropdown list itself does not show ward or room (it would need one call per result).
- Open point: the flag name `admitted` is our guess. Rename it if the backend expects another name.

Note: `patientId=PAT0406` (the `pm_pid`) returned an empty list, so `patient_unique_id` is used.

## 6. Static doctor filter

`NHCX_IPD_DOCTOR_IDS = "992,790,796,793,806,794,1016,797,918"` in `integration/nhcxHelpers.js`. It is temporary and used by:
- `NhcxIpdPage.jsx` (admission lookup)
- `NhcxCashlessWizard.jsx` (discharged / admitted check on load, and the discharge sync)
- `integration/nhcxClinicalPrefillFetch.js` (PreAuth clinical prefill)

Not changed: `PreviewDischargeSummary`, the neo patient picker, and `inPatientsSlice` keep their own filters.

## 7. Admission step: discharged in IPD

Rules on the Admission step:

| NHCX `is_admit` | `check-patient-admitted` | Result |
|---|---|---|
| 1 | `alreadyAdmitted: true` | "Patient is already admitted" card |
| 1 | `alreadyAdmitted: false` | Treated as discharged in IPD. **The admission form does not open.** |
| 0 | `alreadyAdmitted: false` | Admission form opens (unchanged) |

When treated as discharged:
1. `GET /patients?...&patientId=<patient_unique_id>&isDischarged=true&doctorIdsFilter=<static list>`.
2. `POST transactionsNhcx/updateAdmission` with `{ unique_id, is_discharged: 1, dischargedAt }`. `dischargedAt` is the row's `dischargedAt` exactly as the API returns it (date and time). It falls back to `dateOfDischarge` only when `dischargedAt` is missing.
3. Meta gets `ipdDischargeSynced` and `ipdDischargedAt`, so the call is not repeated. The card says "Patient is discharged in IPD" and has a **Continue NHCX** button.
4. If the discharged list has no matching patient, an error and **Try again** are shown. The form is not opened.

Files:
- `NhcxCashlessWizard.jsx`: discharge-sync effect (placed after `ids` is defined; an earlier version crashed with "Cannot access 'ids' before initialization"), and the new cards.
- `nhcxDashboardMap.js`: `metaFromProgress` saves `nhcxIsAdmit` from `progress.is_admit`. Resume from the dashboard sets the admission beat to in-progress, so the beat alone is not enough.
- `nhcxService.js`: `updateNhcxAdmission` sends the discharge-only body when `is_discharged` is set. The normal body (`admissionId`, `ward`, `bed`, `unique_id`) is unchanged.
- `nhcxClaimDischarge.js`: `resolveIpdDischargeFromList` also returns `dischargedAt`. Test updated.

Open point: resume does **not** read `is_discharged` from the patient progress API. A discharged case still opens on the Admission step. It can be changed so that `is_discharged: 1` opens Claim (or Cycles) directly, in `resumeBeatFromProgress`.

## Answers we gave (no code change)

- **"Claim cannot be submitted: pre-auth request N is still pending"** comes from `claimEnhancementBlock` in `nhcxEnhancement.js`. The latest request in `requests[]` has status `pending` or `queried`. It clears when the payer answers (use Refresh claim status).
- **"Previous package does not allow enhancement"** is `packageCombineError`, which reads the last cart package's `enhancement_allowed`.

## Not part of our work

`src/EnvironmentConfig.js` was already modified before this work (UAT `nhcx_base_url` and `abha_por_url` point to `http://192.168.1.4:3031`). Do not commit that by mistake.
