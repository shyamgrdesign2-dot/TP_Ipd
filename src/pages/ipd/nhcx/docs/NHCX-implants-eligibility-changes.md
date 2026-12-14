# NHCX: implants in the eligibility call, package + implant price in the cart

Files: `NhcxCashlessWizard.jsx`, `integration/nhcxPackageRules.js`.

## 1. Implants go in the coverage-eligibility (auth-requirements) call

`POST /api/v1/abdm/nhcx/transactionsNhcx/coverage-eligibility` with `purpose: "auth-requirements"` now sends the implants inside each `selectedPackages` row:

```json
"selectedPackages": [
  { "package_code": "SG050A", "category_code": "SG", "stratification_allowed": "N",
    "implants": [{ "code": "IMP0036", "quantity": 1 }] }
]
```

- No implant on a package: the `implants` key is not sent.
- New helper `withImplantLines(packages, reviews)` in `integration/nhcxPackageRules.js`. Lines come from `meta.implantReviews[package_code]`, else from the package's own `implants`. Only `{ code, quantity }` is kept; catalog rows without a quantity are dropped.

Where it is used (`NhcxCashlessWizard.jsx`):
| Call site | Before | Now |
|---|---|---|
| `queryAuthReq` (after Confirm packages) | `meta.selectedPackages` | `withImplantLines(meta.selectedPackages, meta.implantReviews)` |
| `refreshClaimAuth` (claim step refresh) | `meta.selectedPackages` | same |
| `addEnhancementPackage` (add package on an existing pre-auth) | `[nextPkg]` (no implants) | `[storedPkg]` (`nextPkg` + implants) |

Not changed: `select-patient-package-plan` and `pre-authorization` payloads (the pre-auth already sent implants).

## 2. Cart shows package price + implant price

`cartPriceText(row)` in the package step. The cart line is now:

`1. Inguinal - Open (SG050A) — ₹20,000 + ₹2,000 = ₹22,000`

- Implant total is the same number as "Implant total" in the implant picker (`implantLiveTotal`).
- No implant: the line stays `— ₹20,000`.
- `meta.packageEstimate` is still the sum of package rates only; implants are not added to it.

## Not verified
- App was not run. Test: pick a package with an implant, Confirm packages, open Network, check `coverage-eligibility` body has `selectedPackages[0].implants`.
- ESLint passes (no errors; existing warnings only).
