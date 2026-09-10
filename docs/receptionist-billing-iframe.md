# Billing inside the Kea receptionist iframe

Why the billing screens need special handling when this portal is embedded in Kea's
receptionist dashboard, and what each change here is for.

## The one fact behind most of these bugs

Kea opens the portal at `/ipd/inPatients?receptionist=dashboard&authToken=…&…`.

IPD then navigates with `NavLink`, which **drops the query string on the first click**.
So any code doing this is `false` everywhere inside IPD:

```js
const isReceptionist = new URLSearchParams(window.location.search).has("receptionist");
```

That check is fine for OPD Billing — a single page whose URL never changes — but inside
IPD it silently reports "this is a doctor" and every receptionist branch takes the wrong
path. `isReceptionistDashboard()` (latched into `sessionStorage` at boot) is the reliable
signal.

A second consequence: `um_id` / `um_name`, which Kea puts on the **OPD** iframe URL, are
absent inside IPD and unavailable after the first navigation regardless.

> Existing `isReceptionist` checks were deliberately left alone. Flipping them wholesale
> is what regressed #4052 — the flag became `true` while its URL-derived companions
> (`receptionistId`, `receptionistName`, `clinicName`) stayed `null`, so branches ran on
> `undefined`. Only the specific decisions below use the latched flag.

---

## 1. Doctor ids — `useBillingDoctorIds`

The billing dashboard **rejects a request that names no doctor**, so this is what makes
the tables load at all. One hook, three sources in order:

1. **Kea's entry URL** (`um_id` / `um_name`) — present on the OPD iframe, absent on IPD's.
2. **`/api/v1/patients/doctors-departments-roles`** — for a receptionist.
3. **The doctor's own list** — `doctorList`, else their `userId`. Unchanged behaviour.

`/api/v1/doctor` (`listDoctor`) answers **404** for a receptionist token, so it cannot be
the fallback; it is now skipped entirely for receptionists.

A receptionist must never fall back to `[userId]`: their own um_id owns no bills, so the
query returns *empty* rather than erroring — which hides bills instead of reporting a
problem.

`doctorDepartmentRolesSettled` was added to `ipdSlice` to tell "not fetched yet" apart
from "fetched and empty". Fetches wait for it; otherwise the first request goes out with
no doctor ids, is rejected, and reads as "no bills".

## 2. IPD Billing tab missing

The tab was gated on the GrowthBook flags `GB_NEW_IPD` / `GB_NEW_IPD_HOS_BUSINESS_ID`,
which whitelist doctor user-ids and two hospital business-ids — **a receptionist token can
never satisfy them**. So the tab never rendered and bills were unreachable.

Inside the Kea iframe IPD is enabled by definition (Kea only renders the IPD touchpoint
for clinics that have it), so the tab is shown there regardless of the flags.

`showOpdBillingTab` / `showIpdBillingTab` are now computed once and used by the tab strip,
the default-tab logic **and** the count fetch, so those three cannot disagree.

## 3. No tab selected by default

`useState(isIpdBillingHistory ? 2 : 1)` selected key `2`, which often wasn't rendered —
nothing highlighted, empty panel below. An effect now falls back to a tab that actually
exists (IPD → OPD → Advance Deposit, which always renders).

## 4. "No data" instead of a loader

`loadData` had its loading calls commented out, so the empty state painted while the
request was still in flight — indistinguishable from "this clinic has no bills". Real
loading state restored, starting `true`, and passed to antd's `<Table loading>` (which
also suppresses the empty state).

## 5. Wrong doctor name on a bill

The Doctor Name field's last fallback is `profile?.um_name` — the **logged-in profile**,
not the bill's doctor. With `doctorsList` built only from the absent `um_id` params, the
lookup of `editBillData.doctorId` always missed and fell through to that profile, showing
a doctor unrelated to the bill.

`doctorsList` now comes from `useBillingDoctorIds`, so the bill's own `doctorId` resolves.
In the receptionist iframe the `profile.um_name` fallback is removed — showing an
arbitrary doctor's name on someone else's bill is worse than showing nothing.

## 6. `+91 undefined`, and the preview that never loaded

Both had the same cause, and it was **not** missing data — the API returns
`patient.phone` correctly and `PreviewBill` received it.

`PreviewBill` refetches every IPD bill on mount:

```js
useEffect(() => {
  if (billDetails && Object.keys(billDetails).length > 0 && isIpdBill) {
    handleRefundSuccess();          // refetch by bill number, then setBillDetails(response)
  }
}, []);
```

`fetchBillDetailsByBillNumber` starts with `let res = {}` and swallows errors, so a failed
call returns `{}` — and `setBillDetails({})` **wiped the good bill**. Observed directly:

```
render 1: propPhone 9291510219, statePhone 9291510219   ← correct
render 2: propPhone 9291510219, statePhone 9291510219   ← correct
render 3: propPhone 9291510219, stateKeys 0             ← wiped
```

That is the number appearing and then vanishing a moment later.

Three things had to line up to fix it:

| # | Fix | Where |
|---|---|---|
| 1 | `ipd-bill/getByBillNumber` whitelisted for receptionist tokens | backend (done) |
| 2 | Never replace good state with an empty refetch result | `handleRefundSuccess` |
| 3 | Print settings keyed on the bill's doctor, not the logged-in user | `printSettingsDoctorId` |

On (3): `printSetting` was called with the receptionist's `user_id`, which is not a
doctor:

| query | result |
|---|---|
| `um_id=<bill doctor>` | 200 |
| `um_id=<bill doctor>&billType=ipdBill` | 200 |
| `um_id=<receptionist>&billType=ipdBill` | **404 Doctor Not Found** |

The endpoint is correct — the app was asking the wrong question. No backend change needed
there.

The PDF gate is `settings && isIpdBill && billDetails?.admission`. `admission` comes only
from `getByBillNumber`, and settings only resolve with a real doctor id — so any one of
the three alone still left the spinner running.

Defensive extras: the render guard was `patientData !== undefined`, but `patientData` is
always an object literal, so it never caught a missing number and printed the literal
string `undefined`; and **Send to WhatsApp** was firing with `mobile_number: undefined`.
Both now check the number itself. `withKnownPatientDetails` merges the save response over
what we already knew, since that response does not echo back every patient field.

## 7. `config/webpack.config.js`

`REACT_APP_ENV=uat` pointed the module-federation remote at `http://localhost:3001`, so
the app **did not boot at all** on uat unless the shared-ui remote happened to be running
locally. `uat` now resolves to the hosted `/shared-ui/assets/remoteEntry.js`, like the
other environments.

Safe because `nginx.conf` proxies `/shared-ui/` to `pm-storybook-ui-prod.tatvacare.in` in
every deployed container. Inert for this branch: `ipd-prod` builds with
`REACT_APP_ENV=prod`, which was already prod-like. It does change the `uat` branch's
`pm-uat-doctor-portal` build if this ever merges there — from an unreachable localhost URL
to a working one.

---

## Endpoint notes for receptionist tokens

| Endpoint | Receptionist |
|---|---|
| `patients/doctors-departments-roles` | 200 — the usable doctor list |
| `billing/ipd-bill/dashboard` | 200, requires `doctorIds` |
| `billing/advancedDeposit/dashboard` | 200, ignores `doctorIds` entirely |
| `billing/printSetting` | 200 with a real doctor id, 404 with a receptionist id |
| `billing/ipd-bill/getByBillNumber` | 200 since being whitelisted |
| `/api/v1/doctor` | **404** |
