# NHCX cashless — end-to-end flow and UAT coverage

Code review only. No product changes were made for this report.

| | |
|---|---|
| Compared against | NHA *UAT Manual Test Cases HMIS–PMJAY Integration v1.0* (22 June 2026) |
| Portal surface | Doctor Portal IPD → **NHCX Cashless** (`/ipd/nhcx`) |
| Source | `NhcxIpdPage.jsx`, `NhcxCashlessWizard.jsx`, `nhcxService.js`, `nhcxDashboardMap.js`, `nhcxEnhancement.js`, `nhcxUnspecified.js`, `nhcxAuthConsent.js` |
| Date | 13 October 2026 |

## Fix log

### Phase A — payer query text (TC-11, TC-12, TC-25)

Wizard steps are unchanged: Policy → Coverage → Package → Auth req → Pre-auth → Status → Admission → Claim → Payment.

What changed:

- Status and claim refresh also read `get-patient-communications`.
- A **Payer query** card shows each query line, reason, payer code, and raised time. If that call is empty, the status reason is shown instead.
- **Respond to query** on the status step still opens Pre-auth. It also stays available while a pre-auth communication is pending.
- On Payment, the same card appears for a claim query, and **Respond to query** opens the existing Claim step. The claim submit button reads **Submit query response** and still posts `claim-submission`.
- If claim status says `editable: false`, that submit is disabled and the payer reason is shown.
- The dashboard shows **Query pending** and files the row under Needs attention when `pending_communications` is greater than 0.
- The `n / 2` count is informational. This portal does not enforce the cap.

What this fixes:

- TC-11: the HMIS user can read the query, not only the label “Payer query raised”.
- TC-12: the response path is unchanged (pre-auth form, extra documents, Submit Query Response). The queried text is now on screen before they answer.
- TC-25: claim query is no longer status-only. There is a Respond to query action. There is still no line-item query checklist, so TC-25 stays Partial.

Not in this phase: payer search, newborn, package rules, discharge code fix, wallet, CRC, implants, cyclic sessions.

### Phase B — cancel pre-auth (TC-10)

Wizard steps are unchanged: Policy → Coverage → Package → Auth req → Pre-auth → Status → Admission → Claim → Payment.

What changed:

- On the status step, **Cancel pre-auth** is shown only when the outcome is pending, query, approved, or partial, a payer reference (`authReference`) is present, and no claim has been submitted.
- The dialog requires a reason. Remarks are optional and capped at 250 characters. The portal sends `reasonCode` and `reasonDisplay` with `intimationNumber` to `POST /cancel-preauthorization`.
- After the request, the status step shows **Cancellation requested** and keeps the button disabled until refresh returns cancelled.
- A cancelled outcome stays on the status step. It does not continue to admission or claim. **Start a new pre-auth** opens the existing pre-auth step on the same episode.
- Claim submit is disabled, with the message “Claim cannot be submitted: pre-auth was cancelled”.

What this fixes:

- TC-10: the hospital can cancel an open pre-auth with a reason, and a cancelled case cannot be claimed.
- Cross-user restriction and a post-discharge lock are still not in this portal. Registration cancel (TC-06) is unchanged.
- The reason codes are a local list (treatment not required, beneficiary opted out, duplicate, incorrect package). If the payer rejects a code, the API message is shown.

### Phase E — package rules (TC-07)

Wizard steps are unchanged: Policy → Coverage → Package → Auth req → Pre-auth → Status → Admission → Claim → Payment.

What changed:

- Adding a package is blocked when it is standalone and the cart already has another package, when a medical or conservative package is combined with a surgical one, or when a second medical package is added.
- Confirm packages runs the same check before `select-patient-package-plan`.
- A government-reserved package shows “Reserved package, may need state approval” and can still be confirmed.
- A package marked approval-not-required shows “No pre-auth approval needed”. Submit stays available.
- **Raise enhancement** is hidden when a selected package has `enhancement_allowed` N. Adding such a package from the pre-auth step is also blocked.
- Approved / non-editable packages keep their questionnaires and documents editable so the user can change answers and resubmit (including single-package and enhancement). Uploaded files show a View link when `preview_url` (or an https URL) is present.
- Pre-auth / claim questionnaires soft-prefill from Case Manager `medical_history` (priority) and IPD Admission Assessment vitals/exam (fallback). Empty answers only; Both/family edits stay manual.
- Dashboard resume ignores IPD HIS ward/bed/admissionId when choosing the wizard step. If NHCX pre-auth is still `not_started`, resume opens Pre-auth (not Claim), even when `steps.admission` is completed.
- The flags stay in case meta. They are not added to the pre-auth or select-package body.

What this fixes:

- TC-07: standalone, medical/surgical mix, and one-medical-package rules are stopped in the portal before the backend round trip.
- TC-07 stays Partial. Parent/child procedure trees and the wallet-limit block still need backend data.

### Phase H — discharge and claim checks (TC-17B, TC-18, TC-21, TC-24)

Wizard steps are unchanged: Policy → Coverage → Package → Auth req → Pre-auth → Status → Admission → Claim → Payment.

Checked against the current claim form before changing it. These were already in place, so they were left as they are:

- Unspecified discharge already sends Death as `DTM` and a live discharge as `DTH`.
- Discharge stage is already Before / During / After surgery.
- LAMA, DAMA, consent, and payer documents are already on the claim step.
- A disposition note is still sent. The backend has not confirmed whether that field should be removed.
- Mangal Kamna Patra and a post-treatment photo were not added. There is no document code or template, and mandatory documents already come from claim requirements.
- The 75% LAMA/DAMA estimate and the four death OT sub-stages were not added. Those codes are not confirmed.
- Iris, wallet, CRC, implants, and cyclic sessions stay out.

What changed:

- Death on a normal claim now submits `DTM`. Discharge to home stays `DTH`. An older Death save that used `DTH` still reopens as Death.
- Discharge and surgery dates cannot be in the future. Discharge cannot be before admission, and surgery has to fall between them.
- A claim with more than one package sends `packages[]` with `serviced_start` and `serviced_end`. A single-package claim is unchanged. `admissionDate` is no longer dropped from the claim body.
- If the final bill is above the approved total, the claim step warns and still allows submit. A payer flag `amountExceedsApproved` shows the same warning.
- A rejected claim shows the payer reason, including a reason on `packages[]`. There is still no CRC action.

What this fixes:

- TC-18: the future-date gap on discharge and surgery.
- TC-21: Death is no longer sent as a home discharge. The four OT sub-stages are still absent, so TC-21 stays Partial.
- TC-24: the rejection reason is on the claim alert. CRC is still absent, so TC-24 stays Partial.
- TC-17B stays Partial because the 75% and LM100 amounts are still not calculated here.

### Phase C and D — payer, policy dates, and newborn (TC-01, TC-02, TC-03, TC-04)

Wizard steps are unchanged: Policy → Coverage → Package → Auth req → Pre-auth → Status → Admission → Claim → Payment.

Checked first and left as they are:

- Policy search by PMJAY ID, ABHA, and mobile already works. There is no Aadhaar identifier on the backend, so Aadhaar search stays out.
- Coverage already blocks a policy that is not in force. An open episode on this dashboard is already blocked.
- Attendant, child under 6, Planned versus Emergency, and a dead-beneficiary block have no backend fields.
- The 75% discharge estimate, death sub-stages, and Mangal Kamna Patra stay out. Their codes are still not confirmed.
- DAMA feedback stays on the payer questionnaire. A required question is already marked on that form.

What changed:

- The policy step can load the payer list and filter the discovered cards. Discover still runs when no payer is chosen, and a payer-list failure does not stop it.
- **Use this** is disabled when the policy is not active, or when today is outside the benefit start and end. Those dates are shown when the policy sends them.
- Add new policy can mark a newborn case: child name, gender, date of birth, and child index. That is sent as `admission.newborn`. A known patient date of birth is sent as `dob`.
- The same child index on an open episode for that parent shows a warning and does not block Continue.
- A newborn episode shows a Newborn tag in the wizard. Pre-auth and claim require a birth proof (`BCF` or `DCB`) before draft or submit. The dashboard tag appears when the dashboard row itself says newborn.

What this fixes:

- TC-02: there is a payer list and a filter. TC-02 moves to Implemented. The discover call itself is still by member, ABHA, or mobile.
- TC-03: an inactive or out-of-period policy can no longer be selected. Admission at another hospital is still a backend check, so TC-03 stays Partial.
- TC-01 stays Partial. Date of birth is sent when the patient record has it. Aadhaar search is still absent.
- TC-04 stays Partial. Newborn registration and birth proof are in place. Attendant, under-6, and Planned versus Emergency are still absent.

### Sprint 3 — implant review and LAMA/DAMA estimate (TC-15, TC-16, TC-17B, TC-19)

Wizard steps are unchanged: Policy → Coverage → Package → Auth req → Pre-auth → Status → Admission → Claim → Payment.

Checked first and left as they are:

- Cyclic session save, list, and delete are not on the current backend. `updateAbhaNumber` is only a sandbox ABHA remap. No cyclic calls were added. TC-16 stays Missing.
- Implant count and unit cost are not fields on `selectedPackages`, the pre-auth body, or the claim body. Sending them could reject a valid pre-auth, so they are not submitted.
- Implant documents stay on the payer questionnaire. No extra invoice slot was hardcoded.
- Approved packages are not rewritten to LM100. That rate and its stratification are not available here.
- Death OT sub-stages, Mangal Kamna Patra, wallet, CRC, and the bearer token stay out.

What changed:

- When a package is marked `implant_applicable`, the package step asks for a count and a unit cost and shows a read-only total. Count must be a whole number of at least 1, and it cannot pass the package maximum. `multiple_implants_allowed` of N caps the count at 1. Confirm stores that review in case meta only.
- The pre-auth step repeats the review and says it is not sent.
- On the claim step, LAMA or DAMA before surgery notes that the payer uses the LM100 stage rate and this portal does not replace the packages. After surgery it shows 75% of the approved amount and says that figure is not sent. During surgery shows nothing. Discharge to home and death are unchanged.

What this fixes:

- TC-15 moves to Partial. The count, maximum, and total can be reviewed locally. The pre-auth body still has no implant numbers, so it is not Implemented.
- TC-16 stays Missing.
- TC-17B and TC-19 stay Partial. The 75% figure is shown and not sent. LM100 is not swapped onto the claim.

### After Sprint 3 — remaining plan items checked, none added

Wizard steps are unchanged. No request body was changed.

Checked against the current wizard and left as they are:

- Length of stay on an enhancement is already the pre-auth length-of-stay field, and it is sent as `expectedLengthOfStayDays`.
- A DAMA or LAMA feedback form is already required when the payer questionnaire marks it required. No extra badge was added.
- `form_status`, `editable`, `values`, `can_submit`, `submit_type`, and `blocked_reason` are already read from status. `values_source` is not a separate lock.
- Document list and delete were not added. Uploads already replace a file, and no UAT row asks for a delete call.
- Package quantity (`quantity_allowed`) was not added. `selectedPackages` has no quantity field, so a count entered here would not reach the payer.
- The bearer token, disposition note, death OT sub-stages, Mangal Kamna Patra, cyclic sessions, wallet, CRC, copay, and recovery stay out. TAT claim gate + badges use `/tat/status` and dashboard `tat[]` only (no client day math; summary/bell later).

Nothing in this pass moves a verdict.

### Backend update — policy, wallet, cancel, implants, death questionnaire

The updated backend note does not include cyclic session APIs. Those stay out.

Wizard steps are unchanged.

What changed:

- Coverage uses `policy_active`, the payer message, scheme, and start and end dates. An inactive policy hides Continue. A 404 while the payer callback is still pending stays on Refresh. An empty policy list says the beneficiary is not eligible under any active scheme.
- Auth requirements treat `sum_insured` as the package rate and show `wallet_balance` separately. `packages_within_wallet === false` shows `wallet_message` and blocks Continue and pre-auth submit. `null` does not.
- Cancel sends the latest `requests[].pre_auth_number` as `intimationNumber`. The dashboard has a Cancelled filter for `overall_status: cancelled`.
- When a package lists implants, the package step sends `{ code, quantity }` on the pre-auth. The cost stays read-only. Packages with no implant price list do not show the section.
- Choosing a discharge type reloads `get-claim-requirements`. Death, LAMA, and DAMA required answers are checked before submit. A death-stage answer suggests the claim stage, and the stage can still be changed. The final bill note includes implant cost when implants were sent.

What this fixes:

- TC-03: inactive and expired policies are stopped on the coverage step. Admission at another hospital is still a payer response, so TC-03 stays Partial.
- TC-05: an over-wallet package selection is stopped before pre-auth. There is still no wallet ledger, so TC-05 stays Missing.
- TC-15: implant code and quantity are now on the pre-auth when the plan lists an implant. Packages with an empty implant list still cannot send a cost, so TC-15 stays Partial.
- TC-21: the death questionnaire is required before a death claim. The four OT stage codes are the questionnaire answers, and the claim stage is only suggested, so TC-21 stays Partial.

### Iris authentication

Wizard steps are unchanged.

What changed:

- Pre-auth and discharge Iris use the same `auth/init` and `auth/verify` routes as fingerprint, with `authMode: "IRIS"` and the captured PID in `irisAuthPid`.
- The iris RD service is the port whose device info contains Iris. Capture uses one iris (`iCount="1"`) and WADH `2.5IYYNN`. A device error can be captured again on the same session. A failed verify starts a new session.
- A successful iris scan is sent as `authentication_consent` with `method: "IRIS"` on pre-auth and on the claim. Face and fingerprint discharge scans are sent the same way.

What this fixes:

- TC-04 and TC-17B no longer treat iris as unavailable. Both stay Partial: bio-auth is still not at registration, and the LM100 package is still not swapped onto the claim.

### Cyclic visits (TC-16)

Pre-auth and the claim request are unchanged. Visits sit on a **Cycles** step after admission (after Status when dummy payer skips admission).

What changed:

- A package with `condition.cyclic_procedure = "Y"` adds a Cycles step. Non-cyclic episodes skip it.
- Face, Fingerprint, or Iris (`process: Discharge`, per NHCX FAQ section 26 Q9) is required for today. After the scan, the portal refreshes `patientDetails` and copies `data.bio_auth` onto `cyclic/session/save`.
- End time may be added later with `session_date`. An optional report is uploaded first (`stage=claim`), then attached. Claim uses `steps.cyclic_session.claim_ready` / `blockers` when present.
- The claim body still has no cycle field.

What this fixes:

- TC-16 now has a dedicated Cycles step with a real biometric scan per visit day. It stays Partial until a dedicated `Cyclic` biometric process replaces Preauth for that visit.

## Score

| Verdict | Count | Meaning |
|---|---:|---|
| Implemented | 13 | Primary path exists in this portal |
| Partial | 13 | Some steps exist; material UAT rules are missing |
| Missing | 9 | No UI or API wired for the case |
| **Total rows** | **35** | TC-17 is duplicated in the NHA pack (unspecified + discharge modes). TC-33 and TC-34 have no steps |

The NHA pack is a full HMIS–PMJAY product (wallet, CRC, TAT, implants, child registration). This portal is the **NHCX cashless corridor plus IPD admission**. A cyclic package is handled here: the pre-auth stays one request, and each visit is recorded on the claim. Missing items below are product gaps, not necessarily bugs.

---

## What this flow is

A provider-initiated NHCX episode.

1. The hospital dashboard lists episodes (`GET /dashboard`).
2. **Add new policy** searches an IPD patient and opens `POST /admission` (`unique_id`).
3. **Resume** loads `patientDetails` and opens the wizard on the current stage.
4. Payer decisions are not taken here. The portal submits, polls status, and in sandbox can simulate Approve / Query / Reject.
5. Bio-auth is ABHA **face** (QR), **fingerprint**, and **iris** (RD service), plus Medical Superintendent exemption.

### Spine

```mermaid
flowchart LR
  D[Dashboard] --> N[New policy or Resume]
  N --> P[1 Policy]
  P --> C[2 Coverage]
  C --> K[3 Package]
  K --> A[4 Auth requirements]
  A --> PR[5 Pre-auth]
  PR --> S[6 Status]
  S --> AD[7 Admission]
  AD --> CY[8 Cycles]
  CY --> CL[9 Claim]
  CL --> PY[10 Payment]
```

Admission is skipped when dummy payer is on. The wizard then goes Status → Cycles (when cyclic) → Claim. The Cycles step is omitted for non-cyclic packages.

### API spine

`admission` → `get-policies` (or Branch A: `participants-list` → `discovery-coverage-eligibility` → poll discovery) → `select-policies` → `validate-coverage-eligibility` → poll validation → `get-patient-insurance-plan` (Branch B: on pending 404 → `insurance-plan` then poll) → `select-patient-package-plan` → `coverage-eligibility` (purpose `auth-requirements`) → `documents/upload` → `save-draft-pre-authorization` / `pre-authorization` → `get-patient-preauth-status` → hospital admission (live only) → `get-claim-requirements` → `cyclic/session/list|save|delete` (only when a selected package has `cyclic_procedure = Y`) → `save-draft-claim` / `claim-submission` → `get-patient-claim-status` → `get-patient-payment-status` → `payment-acknowledgment` → `claim-arbitration`.

---

## Step-by-step flow

### 0. Dashboard

```mermaid
flowchart TD
  A[Open /ipd/nhcx] --> B[GET /dashboard]
  B --> C[Episode table]
  C --> D{Action}
  D -->|Resume or View| E[POST patientDetails]
  E --> F[Wizard opens at current stage]
  D -->|Add new policy| G[searchPatient by name, mobile, or id]
  G --> H{Open episode already on this dashboard?}
  H -->|Yes| I[Warning: resume it. Continue hidden]
  H -->|No| J[Fetch ABHA, else sandbox ABHA]
  J --> K[POST /admission returns unique_id]
```

- Filters: All / Not started / In progress / Approved or settled / Needs attention.
- Search: name, mobile, UHID, ABHA, episode id.
- An open episode **on this dashboard** blocks a second new policy. This is not an “already admitted at another hospital” check.

### 1. Policy — discover and select

```mermaid
flowchart TD
  A[Choose identifier] --> B{Type}
  B -->|PMJAY ID| C[MemberId]
  B -->|ABHA| D[AbhaNumber]
  B -->|Mobile| E[MobileNo]
  C --> F[Discover: get-policies]
  D --> F
  E --> F
  F --> G{Any policies?}
  G -->|No| H[Discovery: pick payer then poll]
  H --> I[Policy cards with status]
  G -->|Yes| I
  I --> J[Use this: select-policies]
  J --> K[Coverage]
```

Aadhaar is not an identifier. An inactive card can still be selected. Coverage is the real gate. `policyNumber` on later calls is `productid` from get-policies (or discovery `policy_number`).

### 2. Coverage — in-force check

```mermaid
flowchart TD
  A[Verify eligibility] --> B[Wait for payer callback]
  B --> C[Refresh coverage result]
  C --> D{In force?}
  D -->|Yes| E[Sum insured, utilised, balance]
  E --> F[Continue to Package]
  D -->|No| G[Blocked. Pick another policy]
```

### 3. Package — HBP cart

```mermaid
flowchart TD
  A[get-patient-insurance-plan] --> A2{Pending 404?}
  A2 -->|Yes| A3[insurance-plan then poll]
  A3 --> B[Category]
  A2 -->|No| B[Category]
  B --> C[Package]
  C --> D{Unspecified XXU100?}
  D -->|Yes| E[Add alone. Amount entered later on pre-auth]
  D -->|No| F{Stratification Y?}
  F -->|Yes| G[Pick rate tier]
  F -->|No| H[Fixed rate]
  G --> I[Add to cart]
  H --> I
  E --> I
  I --> J[Confirm packages]
  J --> K[Auth requirements]
```

- `US001A` is filtered out of the catalogue.
- Mixing an unspecified package with any other package is blocked.
- Standalone-vs-bundle and parent/child HBP rules are not in this UI.
- A package with `condition.cyclic_procedure = Y` shows that each visit is recorded later, on the claim. `max_cycles_allowed` is kept with the package. Nothing is sent to `cyclic/session` from this step.

### 4. Auth requirements

```mermaid
flowchart TD
  A[Query auth requirements] --> B[Refresh result]
  B --> C[Mandatory documents and questionnaires]
  C --> D[Continue to Pre-auth]
```

For unspecified packages, empty payer amounts show as **Hospital proposed amount**. Fallback docs: clinical notes and Patient Payment Consent.

### 5. Pre-authorisation

```mermaid
flowchart TD
  A[Admission date, LOS, ICD] --> B{Unspecified?}
  B -->|Yes| C[Procedure name and proposed amount required]
  B -->|No| D[Package docs]
  C --> D
  D --> E[Questionnaires]
  E --> F{Authentication}
  F -->|Face| G[QR face auth]
  F -->|Fingerprint| H[RD fingerprint]
  F -->|Iris| I[RD iris]
  F -->|MS exemption| J[Upload 100024 plus remarks]
  G --> K{Draft or Submit}
  H --> K
  I --> K
  J --> K
  K -->|Submit ok| L[correlation id then Status]
  K -->|Blocked| M[Missing diagnosis, LOS, docs, or consent]
```

Button label follows `submit_type`: Submit Pre-Auth / Resubmit Pre-Auth / Submit Query Response / Submit Enhancement.

An expired biometric token (`BIOMETRIC_REAUTH_REQUIRED`) clears consent. Scan again before submit.

A cyclic package is still one pre-auth. Visits are not entered here, and the pre-auth quantity stays 1.

### 6. Adjudication status — every payer case

```mermaid
flowchart TD
  A[Submitted] --> B[Refresh get-patient-preauth-status]
  B --> C{Outcome}
  C -->|Approved| D[Continue]
  C -->|Partially approved| E[Sanctioned amount shown]
  E --> D
  C -->|Query| F[Respond to query on pre-auth]
  F --> A
  C -->|Rejected| G[Reason shown]
  G --> H[Revise and resubmit on same unique_id]
  H --> A
  D --> I{Dummy payer?}
  I -->|Yes| J[Skip admission. Go to Cycles or Claim]
  I -->|No| K[Hospital admission]
  D --> L[Raise enhancement until a claim is filed]
```

Sandbox buttons: Approve / Raise query / Reject.

Enhancement: add or remove packages, optional reason, `submit_type` enhancement. Claim stays blocked while the latest pre-auth or enhancement request is pending or queried. Multiple enhancements are allowed.

Cancel pre-auth (reason required, remarks optional) posts `cancel-preauthorization` and stays on this step until the payer confirms. A cancelled outcome does not continue to admission or claim. Auto-approve and forced TAT approval are still payer-side.

### 7. Hospital admission (live only)

```mermaid
flowchart TD
  A[checkPatientAdmitted] --> B{Already admitted?}
  B -->|Yes| C[Skip form. Continue NHCX or Open in IPD]
  B -->|No| D[Create Admission seeded as PMJAY]
  D --> E[Admitted]
  E --> F[Continue to Cycles or Claim]
  C --> F
```

Dummy payer omits this step. Cyclic packages open Cycles next; otherwise Claim.

### 8. Claim / discharge — every discharge type

```mermaid
flowchart TD
  A[Final bill seeded from approved amount] --> B[LOS, discharge date, surgery date]
  B --> C[Discharge stage: Before / During / After surgery]
  C --> D{Disposition}
  D -->|Normal| E[DischargeToHome]
  D -->|LAMA| F[LAMA]
  D -->|DAMA| G[DAMA]
  D -->|Death| H[Death]
  D -->|DTM| I[Death during treatment or OT]
  E --> J[Docs, questionnaires, discharge consent]
  F --> J
  G --> J
  H --> J
  I --> J
  J --> K{Discharge auth}
  K -->|Face, fingerprint, or iris| L[Recorded]
  K -->|MS exemption| M[Unspecified cases hide this path]
  L --> N{Blocked?}
  N -->|Enhancement still open or claim already sent| O[Cannot submit]
  N -->|No| P[Submit claim then Payment]
```

Unspecified claim: discharge type is required. `get-claim-requirements` reloads documents per type. Final bill cannot exceed `rules.max_claim_amount`. Surgery date is required when `rules.surgery_date_required`.

LAMA or DAMA before surgery shows that the payer uses the LM100 stage rate. After surgery the claim step shows 75% of the approved amount. Neither figure is sent, and approved packages are not replaced.

Cyclic visits are recorded on the Cycles step before this form. Claim submit stays blocked when `claim_ready` is false (or when local sessions still need an end time). The claim request body has no cycle field.

For Normal (`DTH`) and DAMA, the Feedback Form question shows **Download Mangal Kamna Patra** (`documents/mangal-kamna-patra`). The signed scan uploads into that questionnaire attachment slot. LAMA and Death do not show the download. On resubmit, `documents/list` can pre-select the earlier file.

### 8b. Cycles (cyclic packages only)

```mermaid
flowchart TD
  A[Admission done] --> B[Cycles step]
  B --> C[Face Fingerprint or Iris for today]
  C --> D[Refresh patientDetails bio_auth]
  D --> E[Save start_time plus bio_auth]
  E --> F[Optional end_time and report later]
  F --> G{claim_ready?}
  G -->|No| B
  G -->|Yes| H[Continue to Claim]
```

### 9. Payment — last step

```mermaid
flowchart TD
  A[Refresh claim status] --> B{Claim outcome}
  B -->|Settled| C[Fetch payment status]
  B -->|Partial| C
  B -->|Rejected| D[Reason shown. No CRC button]
  B -->|Query| E[Status shown. No dedicated Respond to Query]
  C --> F{Cleared?}
  F -->|Yes| G[Amount, date, bank transfer number, TDS, gross]
  G --> H{can_acknowledge?}
  H -->|Yes| I[Acknowledge payment]
  C --> J{erroneous.eligible?}
  J -->|Yes| K[Raise erroneous claim: amount, remarks, document]
  K --> L[Arbitration pending]
```

Not in this step: CRC for deductions over 20% or SAFU, copay, recovery, wallet update.

---

## UAT mapping

**Implemented** = the primary path exists. **Partial** = some steps exist and material rules are missing. **Missing** = nothing to execute in this portal.

| Case | Title | Verdict | In this portal | Gap vs NHA UAT |
|---|---|---|---|---|
| TC-01 | Search Beneficiary | Partial | IPD search by name / mobile / id. Policy search by PMJAY ID, ABHA, or mobile. Patient date of birth is sent on admission when the record has it. | No Aadhaar search. No auto-fill of address or scheme. |
| TC-02 | Search Payer | Implemented | Optional payer filter on get-policies results. Empty get-policies opens Discovery: pick payer (`payerid` + `payername`), run `discovery-coverage-eligibility`, poll `purpose: discovery`, then select `policy_number`. | Discovery `productid`/`processingid` still uses `policy_number` as both product fields (sandbox E2E). |
| TC-03 | Active Policy Validation | Partial | Coverage uses `policy_active`. Verify initiates; Refresh loads the result (no auto-poll). `policyNumber` is `productid` from get-policies (discovery uses `policy_number`). Package load: get-plan first; pending 404 triggers `insurance-plan` then poll. | No “admitted at another EHCP”. |
| TC-04 | Registration | Partial | Add new policy creates `unique_id`. Newborn child name, gender, date of birth, and index. Birth proof required on pre-auth and claim. Face, fingerprint, and iris at pre-auth and discharge. MS exemption (100024). | Bio-auth is not at registration. No attendant, child under 6, Planned/Emergency, dead-beneficiary block, or other-hospital block. |
| TC-05 | Wallet Update | Missing | Coverage shows sum insured, utilised, balance. Auth requirements block Continue when `packages_within_wallet` is false. | No wallet ledger, deduction on approval, or copay consent. |
| TC-06 | Registration Cancel / Delete | Missing | Restart steps only resets the local wizard. | No cancel, reason, audit, or post-discharge lock. |
| TC-07 | Preauth Submission | Partial | Plan packages, ICD, LOS, payer docs, bio or exemption, draft and submit. Unspecified cannot mix. Standalone, medical/surgical mix, and a second medical package are blocked before confirm. Reserved warning. Approval-not-required note. Enhancement hidden when disallowed. | Parent/child HBP and the wallet-limit block still need backend data. |
| TC-08 | Preauth Approval | Implemented | Refresh status. Approved and partial with sanctioned amount. Continues to admission (live) or claim (dummy). | Auto-approve and forced TAT approval are payer-side. |
| TC-09 | Preauth Rejection | Implemented | Rejected status and reason. Revise and resubmit on the same episode. | CRC is not offered. The UAT pack also says CRC is not for preauth reject. |
| TC-10 | Preauth Cancel / Delete | Implemented | Cancel pre-auth on the status step when a payer reference exists and no claim is filed. Reason required. Cancelled stays on status, blocks claim, and offers Start a new pre-auth. | Cross-user restriction and post-discharge lock are not in this portal. Reason codes are a local list. |
| TC-11 | Preauth Query | Implemented | Query outcome, query lines from communications, Respond to query. `submit_type` `pre_auth_query_response`. Optional `query_response` remarks/files (`purpose=query_response`). | 2-query count is shown only. The 2-hour TAT clock is not enforced here. |
| TC-12 | Preauth Query Response | Implemented | Payer query card, then the same pre-auth form. Optional remarks + free-form files on draft/submit via `query_response`. List rehydrate with `purpose=query_response`. | “Address every queried line” and queried-packages-only filter stay later. Local file remove only (no docs delete API). |
| TC-13 | Preauth Enhancement | Implemented | After approve or partial: add/remove packages, reason, Submit Enhancement. Claim blocked while pending. Multiple requests listed. | No LOS-elapsed lock or consumable quantity editor. |
| TC-14 | Preauth Resubmission | Implemented | After reject: Revise and resubmit. Same `unique_id`. `pre_auth_resubmission`. | No “no changes detected” confirm. Approved cases are not offered Resubmit. |
| TC-15 | Preauth with Implant | Partial | When the plan lists implants, the package step picks a code and quantity, shows unit cost times quantity, and sends `{ code, quantity }` on the pre-auth. Documents still come from the package questionnaire. | About two thirds of implant-applicable packages have an empty implant list, so those still have nothing to send. |
| TC-16 | Preauth with Cyclic Procedure | Partial | `cyclic_procedure = Y` opens a Cycles step after admission. Face / Fingerprint / Iris for today is required; `bio_auth` from patientDetails is sent on save. End time and report can follow. Claim uses `claim_ready` / `blockers`. | Visit biometric uses `process: Discharge` (NHCX FAQ section 26 Q9). |
| TC-17 | Unspecified Preauth | Implemented | XXU100 solo package. Procedure name and proposed amount required. Cannot club. Specialty code sent, not `US`. | Adding the same code replaces the cart row rather than warning as a duplicate. |
| TC-17B | Discharge modes and amount | Partial | Normal (`DTH`), LAMA, DAMA, Death (`DTM`). Stage Before/During/After surgery. Face, fingerprint, iris, MS exemption. LAMA/DAMA before surgery notes the LM100 rate. After surgery shows 75% of the approved amount and does not send it. | LM100 is not swapped onto the claim. |
| TC-18 | Discharge — Normal | Partial | DischargeToHome (`DTH`), dates, stage, consent, discharge bio-auth. Download Mangal Kamna Patra next to Feedback Form; upload the signed scan into that questionnaire slot. Discharge and surgery cannot be in the future, and discharge cannot precede admission. | No hardcoded post-treatment photo. |
| TC-19 | Discharge — LAMA | Partial | LAMA code, stage, note, documents from requirements or auth-req. Before surgery notes the LM100 rate without replacing packages. After surgery shows 75% of the approved amount and does not send it. | The claim still carries the approved packages. The 75% figure is an estimate only. |
| TC-20 | Discharge — DAMA | Partial | Same claim fields with DAMA code. Download Mangal Kamna Patra + Feedback Form upload when requirements include it. Resubmit reuses the listed file when present. | Backend still enforces the required questionnaire item. |
| TC-21 | Discharge — Death | Partial | Death submits `DTM`. `get-claim-requirements` loads questionnaire 100025. Death stage, date, certificate, clinical note, and mortality audit are required before submit. The death-stage answer suggests the claim stage. | The claim stage is still Before/During/After surgery. The on-table mapping is a suggestion, not a separate code. |
| TC-22 | Claim Submission | Implemented | Final bill, LOS, dates, disposition, docs, discharge bio, draft and submit. Package questionnaires from pre-auth plus mandatory docs; package docs re-uploadable. Duplicate and open enhancement blocked. | Dummy payer skips hospital admission. Claim is not hard-gated on a HIS discharge summary. View uses `preview_url` when the API returns it. |
| TC-23 | Claim Approval | Implemented | Refresh claim status. Settled and partial with amounts. Sandbox Approve. | Payer-side zero or over-claim rules are not in this UI. |
| TC-24 | Claim Rejection | Partial | Rejected status, claim reason, and any `packages[].reason`. | No CRC / appeal within 30 days. |
| TC-25 | Claim Query | Partial | Query outcome and query lines. Payment Respond opens Claim. Optional `query_response` remarks/files on claim draft/submit; list rehydrate. Locked when `editable` is false. | No line-item checklist or queried-packages-only filter. The 15-day TAT clock is not here. |
| TC-26 | Claim Paid / bank txn | Implemented | Payment status. Cleared panel: amount, date, bank transfer number, TDS, gross. Acknowledge when allowed. | Wallet is not updated. “Mark as Paid” is outside this portal. |
| TC-27 | Erroneous claim ≤ 20% | Implemented | Erroneous card when backend sends `eligible`. Amount capped at `max_amount`. Remarks and document. `claim-arbitration`. | The 20% math is backend. The portal does not compute the percent. |
| TC-28 | CRC / SAFU / > 20% | Missing | None. | Normal rejection CRC, SAFU CRC, >20% CRC, and the 30-day window are absent. |
| TC-29 | Co-payment by beneficiary | Missing | None. | No copay amount, mode, receipt, or mandatory gate. |
| TC-30 | Recovery on claim | Missing | None. | No recovery form or net payable. |
| TC-31 | TAT for query and claim | Partial | `POST /tat/status` on Status/Claim. Claim submit gated from `claim_submission`. Late justification (+ optional doc). Query/claim timer Tags. Dashboard `tat[0]`. NHCX page bell polls unread-count, lists TAT + payer-decision notifications, mark-read, opens episode by `unique_id` (progress resume). Insurance-plan rows mark-read only. | FE does not compute tiers. `/tat/summary` / `/tat/list` chips, plan-wait via `INSURANCE_PLAN_*`, and exact step deep-link stay later. CRC TAT windows stay out. |
| TC-32 | Wallet replenishment | Missing | None. | Reject, cancel, CPD, and CRC replenishment are not shown. |
| TC-33 | Incorrect death revocation | Missing | NHA pack has no steps. Portal has no revocation action. | Cannot test. |
| TC-34 | Beneficiary notification | Missing | NHA pack has no steps. Portal has no SMS/app notification surface. | Cannot test. |

---

## Manual tests to run

Run **A** once, then **B–F**. Mark the N/A list on the NHA sheet instead of looking for screens that are not built.

### Episode set

| Episode | What it covers | UAT ids |
|---|---|---|
| A — normal cashless through payment ack | Happy path | 01, 03, 07, 08, 18, 22, 23, 26 |
| B — query then enhancement, then claim | Query response and enhancement | 11, 12, 13 |
| C — reject then resubmit, same `unique_id` | Rejection and resubmission | 09, 14 |
| D — unspecified XXU100 | Solo package, name, amount, discharge-type docs | 17, 17B |
| E — LAMA, DAMA, Death/DTM as separate claims | Discharge types | 19, 20, 21 |
| F — partial settle, then erroneous if the card appears | Partial pay and arbitration | 23, 27 |

### Happy path

- [ ] Open IPD → NHCX Cashless. Dashboard loads. Filter chips and search work.
- [ ] Add new policy. Search by name, then mobile, then UHID. Empty search and unknown patient show errors.
- [ ] Continue opens admission. `unique_id` appears. ABHA fallback note is acceptable for UAT.
- [ ] Policy: search by PMJAY ID, then ABHA, then mobile. Select an Active policy.
- [ ] Coverage: Verify, then Refresh. Confirm sum insured / utilised / balance. Continue only when in force.
- [ ] Package: load plan, pick category + package + stratification if Y, add to cart, confirm.
- [ ] Auth requirements: Query, then Refresh. Documents and questionnaires are listed.
- [ ] Pre-auth: date, LOS, ICD, mandatory docs. Face or fingerprint, or MS exemption. Save draft, then Submit.
- [ ] Status: Refresh until Approved (or sandbox Approve). Sanctioned amount is visible.
- [ ] Live: hospital admission via Create Admission, then Continue NHCX. Dummy payer: admission is skipped.
- [ ] Claim: Normal discharge, dates, stage, consent, discharge bio, docs. Submit. Claim id / correlation is shown.
- [ ] Payment: Fetch status. When cleared, UTR / date / amount. Acknowledge.

### Branches that exist in this portal

- [ ] Resume an in-progress dashboard row. Wizard lands on the current stage, not step 1.
- [ ] Add new policy for a patient who already has an open episode → warning and Resume only.
- [ ] Inactive or expired policy: discover, select, coverage Refresh → blocked, no Continue. Use this is disabled on an inactive card, and on a card whose benefit dates do not include today.
- [ ] Newborn case: child name, gender, date of birth, and index are required. Pre-auth and claim stay blocked until a BCF or DCB birth proof is uploaded.
- [ ] Submit pre-auth with a mandatory document missing → blocked with the document name.
- [ ] Sandbox or payer Query on pre-auth → Respond to query, upload an extra document, Submit Query Response.
- [ ] Reject pre-auth → reason visible, Revise and resubmit, same `unique_id`, new submit.
- [ ] Approved or pending pre-auth with a payer reference → Cancel pre-auth, pick a reason, refresh until Cancelled. Continue is not offered. Claim submit stays blocked. Start a new pre-auth opens the pre-auth step.
- [ ] Partial pre-auth approval → requested vs sanctioned visible. Continue is still allowed.
- [ ] Standalone package cannot sit beside another package. A medical package cannot sit beside a surgical one, and a second medical package is blocked. A reserved package warns and can still be confirmed. Approval-not-required shows a note and submit stays available.
- [ ] After approve: Raise enhancement, add a package, optional reason, Submit Enhancement. Claim stays blocked until decided. If the package says enhancement is not allowed, Raise enhancement is hidden.
- [ ] Second enhancement on the same approved case.
- [ ] Unspecified XXU100: cannot add a second package. Procedure name and amount required. Submit and adjudicate.
- [ ] Claim LAMA + Before surgery, and LAMA + After surgery. Confirm stage and documents.
- [ ] Claim DAMA with stage and uploads.
- [ ] Claim Death submits `DTM`. Discharge to home submits `DTH`. A future discharge or surgery date is blocked, and discharge cannot be before admission.
- [ ] A final bill above the approved total shows a warning and can still be submitted. A rejected claim shows the payer reason.
- [ ] Claim query (sandbox Query), then refresh. Add documents and resubmit if the form still allows it.
- [ ] Claim reject and reason visible. Confirm there is no CRC button.
- [ ] Claim partial settle. If the erroneous card appears with eligible, raise within `max_amount`.
- [ ] Iris, face, and fingerprint each succeed on their own at pre-auth and at discharge. A failed iris verify starts a new session. A failed capture can be tried again on the same session.
- [ ] A cyclic package opens Cycles after admission. Scan Face / Fingerprint / Iris for today, add a visit, then Continue when claim_ready. The claim request has no cycle field.
- [ ] Close the drawer and reopen from the dashboard. Progress and amounts still match.

### Negatives that exist in this portal

- [ ] Discover with a blank or unknown identifier → no policies / error, no crash.
- [ ] Uploads accept PDF, JPG, PNG only, and reject files over 10 MB.
- [ ] Unspecified proposed amount of 0 or above 9,999,999 is blocked.
- [ ] Submit pre-auth without bio-auth or exemption is blocked.
- [ ] Expired face token forces a new scan.
- [ ] Submit the same claim twice → already submitted (or the equivalent message).
- [ ] Erroneous amount of 0 or above `max_amount` is blocked.

### Mark N/A on the NHA sheet

These pointers are not implemented. Do not spend a test cycle looking for them.

- [ ] Aadhaar beneficiary search, attendant, child under 6, Planned vs Emergency, dead-patient block, other-EHCP admission (TC-01, TC-04).
- [ ] Cancel registration (TC-06). Cross-user cancel and post-discharge lock (part of TC-10).
- [ ] Wallet ledger, copay, replenishment (TC-05, TC-29, TC-32).
- [ ] Parent/child HBP rules and wallet-limit block (part of TC-07).
- [ ] Implant count and cost are review-only and are not on the pre-auth (part of TC-15).
- [ ] Normal or DAMA: Download Mangal Kamna Patra, sign/scan, upload Feedback Form, submit. LAMA / Death: no download button.
- [ ] LM100 package swap, four death OT stages (TC-17B–TC-21). The 75% LAMA/DAMA figure is shown on the claim step and is not sent.
- [ ] CRC / SAFU, recovery, death revocation, beneficiary SMS (TC-28, TC-30, TC-33, TC-34). TAT summary chips and plan-wait via notification still later (TC-31 Partial; inbox bell is on the NHCX page).

---

This file is an internal gap analysis, not a UAT sign-off. The NHA source document is classified Confidential – Internal Use Only.
