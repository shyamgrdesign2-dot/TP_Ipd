# NHCX frontend changes of this session (Pm-Doctor-Portal)

Date: 2026-10-28 · Branch: `feature/nhcx-extra-dev` · Status: **uncommitted, not pushed**
Backend side: `Pm-Abha/local-docs/NHCX_WARD_ENHANCEMENT_BACKEND_PLAN.md`, `NHCX_ITEM_ENHANCEMENT_BACKEND_README.md`, `NHCX_LIVE_DISCHARGE_BACKEND.md`.
Plan this follows: `Pm-Abha/local-docs/NHCX_WARD_ENHANCEMENT_FRONTEND_PLAN.md` (F1 to F8).

Files touched (git diff against HEAD, 7 files):
`NhcxCashlessWizard.jsx`, `integration/nhcxEnhancement.js`, `integration/nhcxClaimDischarge.js`, `integration/NhcxCyclicSessions.jsx`,
`__tests__/nhcxEnhancement.test.js`, `__tests__/nhcxClaimDischarge.test.js`, `src/EnvironmentConfig.js` (local only, see section 5).

Cyclic claim changes made earlier in the session are already in commits `e4a2a658e` (NHCX cyclic package changes) and `043c9dabe` (claim amount condition); they are not repeated here.

## 1. Ward-change / stays enhancement
Rule shown on screen: a ward is billed **one rate per stay, quantity always 1**. The page only previews; the backend decides.

| # | Change | Where |
|---|---|---|
| 1 | Stay helpers: `staysOf`, `hasStays`, `canChangeWard`, `canExtendStay`, `stayRemovable`, `addCalendarDays`, `defaultStayStart`, `daysBetween`, `stayOnDate`, `itemMaxDays`, `normalizeItemDays`, `stayWire`, `staysPayload`, `stayAmount` | `integration/nhcxEnhancement.js` |
| 2 | `wardChangeOptions(options, row, from)`: all wards except the one active on the from date (return to an earlier ward and downgrade are possible); `findWardOption` | same |
| 3 | `planWardChange`: a from date inside a stay shortens that stay (NHCX Case 1) and adds the new ward; a from date at or after the stay end only adds the new stay (Case 2) | same |
| 4 | `planExtend`: same ward, more days = a NEW stay of that ward from the current end (the payer wants a new item); last stay only | same |
| 5 | **Change ward** modal: Ward, From date, To date, live preview with the estimate total (`renderItemFormModal`, `openItemForm`, `itemDraft`, `itemDraftPlan`, `addEnhancementItem`) | `NhcxCashlessWizard.jsx` |
| 6 | **New end date** button on a stay (same ward extension) | same |
| 7 | Stay rows (`renderStays`): ward, dates, days, **amount**, status, `approved_days` ("was ..."), Remove for open stays (`removeOpenStay`) | same |
| 8 | Max days per enhancement request comes from the backend `max_days` and counts only new days; nothing hardcoded | same |
| 9 | Admission date and LOS are read-only in an enhancement (`admissionLocked`) | same |
| 10 | Package amount on the page is the backend's stay amounts (eligibility rate), never plan rate x days | same |

## 2. Edit stays of an approved package (resubmission)
- Package panel buttons: **Change ward**, **Edit stays** (when `can_edit_stays`), **Remove**.
- **Edit stays** modal (`renderEditStaysModal`, `openEditStays`, `editDraft`): list of stays (ward, from, to), Add stay / Remove, preview with one rate per ward, same checks as the backend (no overlap, not before admission).
- Save (`saveEditedStays`, `sendPackageStays(row, stays, {replace:true})`) sends the full list with `replace_stays: true`.
- Tag "Edited - resubmit the pre-auth to send it"; the submit button becomes **Resubmit Pre-Auth** (backend sets `pre_auth_resubmission`). With several stays the resubmission carries only the first; the others show as `new` and go as an enhancement after approval.
- Helpers: `canEditStays`, `editRowsFromStays`, `planEditStays`.

## 3. Live discharge from patientDetails
Backend now returns the live IPD `is_discharged` / `dischargedAt` in `patientDetails`.
- `integration/nhcxClaimDischarge.js`: `dischargeFromProgress(progress)` returns `{known, isDischarged, dateOfDischarge, dischargedAt}`, or null when the response has no flag.
- **Admission step** (`NhcxCashlessWizard.jsx`): decides from `patientDetails` on every open, no IPD list search. Discharged: posts `update-admission` once (starts the claim TAT) and shows "Patient is discharged in IPD". Not discharged: a stale saved card (`ipdDischargeSynced`) is dropped and the existing `checkPatientAdmitted` shows the admission gate. Already sent: only the shown time is refreshed.
- **Claim step**: discharge flag and the discharge date prefill come from `patientDetails`. Flag 0 keeps the "Patient must be discharged before submitting the claim" block. No flag in the response: unknown, no block (as before).
- Admitted On (a date bound of the claim form) still comes from one best-effort IPD list lookup; a failure never blocks. The `limit=100` IPD list call seen in the network tab is the old admission-date prefill (`findIpdAdmissionRow`), unchanged.

## 4. Cyclic biometric
`integration/NhcxCyclicSessions.jsx`: when the cycles screen opens and the cached biometric is not from today, it reads `patientDetails` once and uses today's biometric if there is one. With the backend change (Cyclic, Preauth or **Discharge** biometric of today counts) the screen shows "Today's biometric recorded" and does not ask to scan again.

## 5. Before committing
- `src/EnvironmentConfig.js`: uat block `nhcx_base_url` and `abha_por_url` point to `http://localhost:3031`. Put back `https://pm-abha-uat.tatvacare.in`. Do not commit this file as it is.
- The backend branch `feature/nhcx-live-discharge` must be deployed for sections 3 and 4.

## 6. Tests
- `__tests__/nhcxEnhancement.test.js`: +247 lines (stays helpers, ward change Case 1 and 2, extend, edit stays, max days).
- `__tests__/nhcxClaimDischarge.test.js`: 3 cases for `dischargeFromProgress`.
- All 18 nhcx suites (152 tests) pass; `eslint` has no errors on the changed wizard files.

## 7. Not changed
First pre-auth, query response, cyclic sessions save, LM100, remove-approved-package, claim and payment screens, biometric screens, TAT and notifications work as before. A response without `stays` renders as before.
