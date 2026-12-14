# NHCX Breakdown drawer: document name + View, patient_unique_id fix, white banner text, cancelled case

Files: `NhcxBreakdownDrawer.jsx`, `NhcxIpdPage.jsx`, `integration/nhcxBreakdown.js`, `integration/nhcxDashboardMap.js`, `nhcx.css`.

## 1. Documents sent: name first, View button

- Name shown: `name` → `title` → `document_name` → `fileName` → `file_name` → `type` → "Document". The file name is used only when the document name is blank.
- Each document with a link gets a **View** button. It opens the link in a new tab (`window.open(url, "_blank", "noopener,noreferrer")`). No link, no button.
- The name is plain text now; it is no longer the link.
- `nhcx.css`: `.nhcx-bd-docs li` is a flex row so the button sits on the right.

### Where the documents come from (`documentRows`)
1. `POST /documents/list` (`listNhcxDocuments`, body `{ unique_id }`).
2. patientDetails: `progress.claim.data.values.documents`, `progress.pre_authorization.data.values.documents`, `values.documents`.

Both lists are merged and de-duplicated by link + name.

### View link
Taken in this order: `preview_url` → `previewUrl` → `url`. Only `http://` or `https://` links count. The de-dupe key also uses `preview_url`, so documents without `url` are no longer merged into one.

## 2. 400 `body must have required property 'patient_unique_id'`

`get-patient-claim-status` and `get-patient-payment-status` failed when the Breakdown opened, because only `unique_id` was sent.
- Both calls now send `patient_unique_id`.
- Source: `row.patientId` / `row.patient_unique_id` / `row.raw.patient_unique_id`. If the row has none, it is read from patientDetails, so the claim and payment calls then wait for patientDetails.
- `documents/list` and patientDetails still send only `unique_id`.

## 3. Banner text is white

The purple (and green/orange) banner at the top of the Breakdown showed dark text.
- Cause: antd v5 puts the Drawer `className` on `.ant-drawer-content`, not on `.ant-drawer`. The first fix used `.ant-drawer.nhcx-breakdown-drawer ...`, which never matched.
- Fix (`nhcx.css`): `.nhcx-bd .nhcx-bd-banner*` (title, text, amount) set to `#fff !important`.
- Side note: the older rule `.ant-drawer.nhcx-breakdown-drawer .ant-drawer-body` (padding, grey background) has the same wrong selector and is not applied. It was left as is.

## 4. Fully cancelled case

New helper `isCancelledEpisode(row)` in `integration/nhcxDashboardMap.js`. A case is cancelled when:
- dashboard `overall_status` contains "cancel", or
- every live package is cancelled (`superseded` packages are ignored), or
- there are no packages but the pre-auth status says cancelled, and no claim was filed.

Rejected is **not** cancelled: a rejected pre-auth can still be resubmitted.

Dashboard (`NhcxIpdPage.jsx`), for a cancelled row:
- No Resume / View button (only Breakdown stays).
- No Cancel button.
- No TAT tag in the Stage column.
- Status column shows a red **Cancelled** tag.

Breakdown (`nhcxBreakdown.js`, `NhcxBreakdownDrawer.jsx`, `nhcx.css`):
- `state: "cancelled"` takes priority over the other states.
- Red banner: "Case cancelled. All packages are cancelled. This case cannot be resumed or claimed."

Open point: if the dashboard list sends neither `overall_status: "cancelled"` nor packages, the dashboard row will not be detected as cancelled. The Breakdown still will, because patientDetails carries the packages.

## Not verified
- App was not run. Open a Breakdown and check: no 400 in the Network tab, document names, View opens a new tab, white banner text, cancelled case on the dashboard and in the Breakdown.
- Same file appearing several times (e.g. `Investigation-2.pdf`) comes from the backend list; it is not merged here.
