# NHCX Claim — "LAMA, Before surgery" use case: frontend status & backend asks

**Repo:** Pm-Doctor-Portal (doctor portal frontend) · **Branch:** `feat/nhcx-enhancement-dev`
**Scope:** claim/discharge flow in `src/pages/ipd/nhcx/` · **Date:** 2026-10-20
**Audience:** Pm-Abha backend team

Use case being added: on LAMA with stage "Before surgery", the claim should carry only the
**LM100** item (not the approved package items like SG017B), with **quantity = admitted days** and a
**stratification** rate per day (STRAT006a Routine Ward 1800 / 006b HDU 2700 / 006c ICU 3600 /
006d ICU+Ventilator 4500).

This document records what the frontend already does today (verified in code, line refs included)
and exactly which new backend fields the frontend needs to finish the use case.

---

## Status table

| # | Point | Status | Missing / what the frontend needs from backend |
|---|---|---|---|
| 1 | LAMA fields: `dischargeDispositionCode`, `dischargeStage`, surgery date | **Already handled** | A standalone LAMA-date field is **missing**. Either ship `103044` as an item in `get-claim-requirements` (works today with no FE change), or, if a top-level `lamaDate` is wanted, FE needs a new field + a new passthrough key. |
| 2 | `dischargeStage` goes as one of exactly 3 strings | **Already handled** | If `rules.discharge_stages` is returned, send exactly `["Before surgery","During surgery","After surgery"]` — whatever is sent becomes the wire value verbatim. |
| 3 | Before surgery → LM100 only / stratification / days / drop package items | **Partial** (info alert only) | `rules.lama_before_surgery: { replace_packages: true, lm100: { package_code: "LM100", stratification_options: [{code:"STRAT006a",name:"Routine Ward",amount:1800},{code:"STRAT006b",name:"HDU",amount:2700},{code:"STRAT006c",name:"ICU",amount:3600},{code:"STRAT006d",name:"ICU + Ventilator",amount:4500}], quantity_source: "admitted_days" } }` — and accept a new claim block: `lm100: { package_code, stratification: {code,name,amount,currency}, days, amount }`. |
| 4 | Pre-auth approved packages disable/hide + final amount calculation | **Missing** | `rules.lama_before_surgery.hide_preauth_packages: true` (or per-package `claimable: false`). Decide who computes the amount: if backend owns it, return `computed_final_bill` (= days × stratification amount) so FE can show it read-only. Also send `max_claim_amount` for the normal (non-unspecified) case — FE currently enforces it only for unspecified. |
| 5 | LAMA questionnaire `100136` (5 items) + required validation | **Partial** — rendering/validation are fully generic, nothing is hardcoded | Return `100136` for `discharge_type: "LAMA"` with items `100115` (choice + `options`), `101403` (attachment), `100101` (date), `103044` (date), `103119` (choice Yes/No) and a per-item `required` flag. To make `100101` optional on Before surgery, either set that item's `required: false` or send `rules.lama_before_surgery.optional_links: ["100101"]` — FE does not toggle required by stage today. Nice to have: `rules.stage_answer_map: {"Before surgery": "Before Surgery/Treatment"}` so `100115` can auto-sync with `dischargeStage` the way the death flow already does. |
| 6 | `get-claim-requirements` response usage; docs list for LAMA + Before surgery | **Partial** (per discharge type: yes; per stage: no) | Either accept `discharge_stage` in the request (FE will refetch on stage change), or return everything in one response as `stages: { "Before surgery": { documents, questionnaires, rules }, "During surgery": {...}, "After surgery": {...} }`. |
| 7 | Claim submit payload | **Partial** | `dischargeStage`, `dischargeDispositionCode`, dates and questionnaire answers already go. LM100 + stratification + days do **not**. Any new key (e.g. `lm100`) must be agreed with FE — unknown keys are dropped by the FE whitelist before the request is sent. |
| 8 | Date validation `admission ≤ surgery ≤ LAMA date = discharge` | **Partial** | `admission ≤ surgery ≤ discharge` is enforced. The LAMA date is not in any date validation, so neither the ordering nor the `LAMA date == discharge date` equality is checked. Needs `rules.lama_date_link_id: "103044"`, `rules.lama_date_equals_discharge: true`, and `rules.stay_days_from_dates: true` (so days are derived from admission→discharge instead of being typed in). |

---

## Supporting detail (frontend, as of today)

### What the claim step sends

Built in `buildClaimPayload` (`src/pages/ipd/nhcx/NhcxCashlessWizard.jsx:3305-3400`), then filtered by the
whitelist `CLAIM_PASSTHROUGH` (`src/pages/ipd/nhcx/api/nhcxService.js:767-785`) and shaped by
`buildClaimBody` (`nhcxService.js:788-811`). Any key not in that whitelist never reaches the API.

| UI field | Code | Wire key |
|---|---|---|
| Final bill (INR) | `NhcxCashlessWizard.jsx:5405-5427` | `finalBillAmount` |
| Actual length of stay (days) | `:5438-5441` | `actualLengthOfStayDays` |
| Discharge date | `:5443-5461` | `dischargeDate` |
| Surgery / treatment start | `:5463-5482` | `surgeryDate` |
| Discharge stage | `:5484-5494` | `dischargeStage` |
| Disposition (LAMA/DAMA/Death/Home) | `:5495-5520` | `dischargeDispositionCode`, `dischargeDispositionDisplay` |
| Disposition note | `:5523-5530` | `dischargeDispositionNote` |

Stage values come from `DISCHARGE_STAGES` (`:200`) or, when present, from `rules.discharge_stages`
(`:5487-5490`); value and label are the same string, and it is sent unchanged (`:3378`).

### What "Before surgery" does today

Only an informational alert, from `dischargeSettlementEstimate`
(`src/pages/ipd/nhcx/integration/nhcxPackageRules.js:160-176`, rendered at `NhcxCashlessWizard.jsx:5588-5596`):

> "Before surgery, the payer settles at the LM100 stage rate. This portal does not replace the
> approved packages, and that rate is not calculated here."

No LM100 injection, no stratification control on the claim step, no per-item days/quantity, no removal
of package items. `LM100` exists only in the mock insurance plan (`nhcxService.js:477`) and in a pre-auth
draft test. `STRAT006*` codes and the 1800/2700/3600/4500 rates are not present anywhere in the frontend —
stratification codes are read from `pkg.rates` filtered on the `STRAT` prefix (`NhcxCashlessWizard.jsx:255-259`),
and the stratification UI exists only on the select/pre-auth steps (`:4525-4560`, `:4825-4890`).

### Packages and amounts on the claim

- Pre-auth packages are prefilled read-only (`:1696-1732`, rendered at `:5608-5630`); nothing is hidden or
  disabled for any stage.
- On the wire: `package_code` is the first selected package (`:3303-3304`, `:3366`); a `packages[]` array is
  sent only when there are 2+ packages, and it carries only `serviced_start` / `serviced_end`
  (`src/pages/ipd/nhcx/integration/nhcxHelpers.js:88-100`) — no amount, no quantity.
- `finalBillAmount` is the number typed by the user. It is only seeded (billed → `totalApprovedAmount` →
  sanctioned, `:1205-1210`, `:1697`); nothing recalculates it. Above-approved is a warning only (`:5420-5426`),
  and `max_claim_amount` is enforced only in the unspecified-package case (`:3419-3421`).

### Questionnaires

- `get-claim-requirements` is called with `{ unique_id, discharge_type }` only — **no stage**
  (`nhcxService.js:814-831`), triggered on disposition change (`NhcxCashlessWizard.jsx:5500-5514`) and on
  claim-step resume (`:1673`).
- The response is normalized in `normalizeClaimRequirements`
  (`src/pages/ipd/nhcx/integration/nhcxUnspecified.js:202-227`) and rendered generically (`:5533-5583`):
  `attachment` items become uploads, everything else goes through `QuestionnaireAnswerField`
  (date / choice / string). So all five `100136` items will render with no frontend change.
- Required validation: `claimQuestionnaireError`
  (`src/pages/ipd/nhcx/integration/nhcxUnspecified.js:156-195`) — for LAMA/DAMA/DTM every item is mandatory
  unless `required: false`, and `choice` answers are checked against `options`. Messages are generic
  (`"<question> is mandatory."`). Submit gate at `NhcxCashlessWizard.jsx:3795-3806`.
- Auto-fill: the surgery date is pushed into any item whose question matches `/surgery|treatment start/`
  (`:1435-1446`), so `100101` gets filled automatically. The discharge date matches
  `/discharge date|date of discharge/` (`:1448-1459`), which `103044` "LAMA Date" does **not** match — it stays manual.
- Date format on the wire: ISO with `+05:30` in the normal case; `DD-MM-YYYY` only for the unspecified-package
  case (`:3348-3351`, `:348-355`).
- `rules.*` keys the frontend currently reads: `discharge_stages`, `discharge_types`, `death_stages`,
  `max_claim_amount`, `surgery_date_required`. Everything else in `rules` is ignored.

### Date validation in place

`claimDateError` (`nhcxHelpers.js:67-85`, called via `claimScheduleError` at `NhcxCashlessWizard.jsx:3406-3414`,
gated on submit at `:3789-3793`) plus picker-level `disabledDate` (`:5450-5459`, `:5473-5481`):
discharge not in the future, surgery not in the future, discharge ≥ admission, surgery ≥ admission,
surgery ≤ discharge. The questionnaire date chain is checked only for DTM
(`nhcxUnspecified.js:186-194`), so the LAMA date is unvalidated. `actualLengthOfStayDays` is typed by the
user and not derived from admission→discharge.

---

## Current payload example (LAMA + Before surgery, what actually goes today)

`POST {NHCX_TX_ROOT}/claim-submission`

```json
{
  "patient_unique_id": "165611",
  "unique_id": "d6310416-4ead-43ff-98ac-362da56fd395",
  "abhanumber": "91706624745370",
  "providerId": "SBX_000497",
  "participant_code": "SBX_000497",
  "policyNumber": "PMJAY/HP/S/G",
  "package_code": "SG017B",
  "useCase": "claim",
  "finalBillAmount": 5400,
  "admissionDate": "2026-10-14T10:30:00.000+05:30",
  "actualLengthOfStayDays": 3,
  "dischargeDate": "2026-10-17T11:00:00.000+05:30",
  "surgeryDate": "2026-10-15T09:00:00.000+05:30",
  "dischargeDispositionCode": "LAMA",
  "dischargeDispositionDisplay": "Leave Against Medical Advice",
  "dischargeStage": "Before surgery",
  "dischargeDispositionNote": "Patient left before surgery",
  "discharge_consent": [
    {
      "questionnaire_id": "100466",
      "questionnaire_url": "https://payer.gov.in/policy/questionnaire/100466",
      "answers": [
        {
          "link_id": "135477",
          "url": "53cd5182-a4c0-4c1f-bb85-939cc4fae7ba.pdf",
          "contentType": "application/pdf",
          "title": "declaration.pdf",
          "fileName": "declaration.pdf"
        }
      ]
    }
  ],
  "documents": [
    {
      "code": "MAND1045",
      "name": "Clinical notes",
      "contentType": "application/pdf",
      "fileName": "notes.pdf",
      "url": "azure-name.pdf",
      "package_code": "SG017B"
    }
  ],
  "questionnaire_answers": [
    {
      "questionnaire_id": "100136",
      "questionnaire_url": "https://payer.gov.in/policy/questionnaire/100136",
      "answers": [
        { "link_id": "100115", "value": "Before Surgery/Treatment" },
        { "link_id": "101403", "file": { "contentType": "image/jpeg", "fileName": "patient.jpg", "url": "uuid.jpg" } },
        { "link_id": "100101", "value": "2026-10-15T09:00:00.000+05:30" },
        { "link_id": "103044", "value": "2026-10-17T11:00:00.000+05:30" },
        { "link_id": "103119", "value": "Yes" }
      ]
    }
  ],
  "authentication_consent": {
    "verified": true,
    "method": "IRIS",
    "verified_at": "2026-10-17T11:00:00.000+05:30",
    "reference_id": "txn-iris"
  }
}
```

Note: `packages[]` is absent above because it is only built for 2+ packages, and even then it carries only
`{ package_code, serviced_start, serviced_end }`. LM100, stratification and per-item days/quantity are not
sent anywhere today. Also, `100115`'s value is whatever string the backend lists in `options` — it is
independent of `dischargeStage` and the frontend does not sync the two (that sync exists only for the
death questionnaire's `100011`).

---

## Open questions for backend

1. Who computes the Before-surgery amount — backend (`computed_final_bill`) or frontend (`days × rate`)?
2. Should the approved pre-auth packages be dropped from the claim payload entirely, or sent alongside LM100
   with a zero/ignored amount?
3. Is `100115` ("Before Surgery/Treatment") meant to be the same source of truth as `dischargeStage`, or do
   both need to be sent independently?
4. Must the LAMA date equal the discharge date exactly (date + time, or calendar day only)?
5. Will stratification be selectable by the user at claim time, or fixed from the admission's ward type?
