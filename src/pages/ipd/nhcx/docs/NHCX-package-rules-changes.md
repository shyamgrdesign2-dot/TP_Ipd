# NHCX: package remove rules, inactive packages, breakdown removed packages

## Submit type rules (backend decides, frontend follows)

The frontend does not choose the submit type. It sends `submit_type` from `get-patient-preauth-status`. The backend rules:

| Situation | `submit_type` |
|---|---|
| Any change to the selection (remove, replace, edit) while a package is approved | `pre_auth_resubmission` |
| Approved package stays, nothing removed, a new package is added | `enhancement` |
| No package approved, last request rejected | `pre_auth_resubmission` |
| First time, or fresh after cancelled/superseded | `pre_auth` |

If the frontend has no `submit_type` but the form is dirty and pre-auth was already done, it sends `pre_auth_resubmission`.

APIs (all under `/api/v1/abdm/nhcx/transactionsNhcx`):
- Add package: `select-patient-package-plan` (old + new packages in `selectedPackages`), then `coverage-eligibility` (`purpose: auth-requirements`, new package only), then `get-coverage-eligibility-result`.
- Remove package: `select-patient-package-plan` with the packages that stay. For an approved package it also sends `remove_packages: [code]`.
- Submit / resubmit / enhancement: `pre-authorization`. Only `submit_type` (and `reason` for enhancement) differ.

No API change was made in the frontend.

## 1. Removing an approved package now means resubmission

File: `NhcxCashlessWizard.jsx` (`removeEnhancementPackage`, `confirmRemovePackage`).
- Every removal, approved or not, now marks the form dirty, so **Resubmit** is enabled.
- Before, an approved removal did not mark the form dirty.
- Confirm dialog text changed to say a resubmission is needed for the packages that stay.

Backend to check: `remove_packages` for an approved package must give `pre_auth_resubmission`, not a claim-only drop. Approved removed plus a new package added must also give `pre_auth_resubmission`, not `enhancement`.

## 2. Superseded / cancelled packages are history

Files: `integration/nhcxEnhancement.js`, `NhcxCashlessWizard.jsx`.
- New helper `isInactivePackageRow(row)`: true for `superseded` and `cancelled`.
- `packageRowRemovable`: no Remove button on those rows. Rejected rows are unchanged.
- `renderEnhancementPackageFields`: no "Refresh auth requirements" button and no docs/questionnaires on those rows.
- `missingPreAuthDocuments`: skips those rows, so their documents can no longer block submit.

Cause of the old behaviour: the earlier change "allow pre-auth package edits" made every non-approved row removable and ignored its status.

## 3. Breakdown drawer shows removed packages

Files: `integration/nhcxBreakdown.js`, `NhcxBreakdownDrawer.jsx`.
- Packages found in `steps.pre_authorization.packages` but not in the current selection are added to the list with `removed: true`.
- They show dimmed with a **Removed** tag, plus their status and approved amount.
- The title count (`Selected packages (N)`) does not count removed ones.

Assumption: the backend keeps removed packages in `steps.pre_authorization.packages` with their `package_status`. If it drops them from that list, they will not show.

## Not verified

- App was not run. It needs a live NHCX backend and an approved case.
- Jest could not start (`setupFilesAfterEnv` config error in `package.json`, present before these changes).
- Manual test: remove an approved package, click Resubmit, check the request has `submit_type: "pre_auth_resubmission"`.
