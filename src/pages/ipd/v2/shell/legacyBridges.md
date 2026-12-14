# Shell legacy bridges (owner: shell)

The v2 shell files import no legacy module. Everything legacy that appears inside the v2 shell
is rendered by the host (`src/pages/ipd/patientDetails/patientDetails.jsx`) and handed in as a
node or render function, unchanged:

| Node | Rendered by | Why it stays legacy |
|---|---|---|
| ToolbarActions blocks (`toolbar` prop of each preview) | host `renderContentV2` | Hard rule 3: never changed, rendered where legacy rendered it |
| EntryModeButton (Stylus / Type entry, hero strip) | host `contentHeaderActions` (via `contentHeaderActionsV2`) | Owned by the handwritten area; same props as legacy |
| WriteNotesEmptyState (Write Notes empty state) | host `renderWriteNotesEmpty` (layout `renderEmpty`) | Owned by the handwritten area |
| DischargeViewSwitch (Written / Smart switch) | host `contentHeaderActionsV2`, passed as `leading` to DischargeHeaderSlotV2 | Owned by the handwritten area |
| BillingHeaderActions | host `contentHeaderActions` | IPD Billing is out of scope |
| Cases v2 does not own (opd, billing, certificate) | host legacy `renderContent` switch | Out of scope; render unchanged inside the v2 content region |
| Host drawers and modals (UploadDocument, DS reason modal, DischargeConfirmation*, DischargeVersionPdfModal) | host return, outside the layout | Unchanged in both modes |
