# Parity: patient workspace shell (host chrome)

Surface: IPD patient workspace chrome. Legacy: remote shared-ui `PatientDetailsLayout`
(pm-storybook-ui src/components/PatientDetails/PatientDetails.jsx) driven by
`src/pages/ipd/patientDetails/patientDetails.jsx` at HEAD 69d3d75dc.
V2: `src/pages/ipd/v2/shell/*` rendered by the host only when `useIpdUiV2()` is true.

Entry: route /ipd/patient-details (router state patient_data, fromTab, activeTab); same host
state and handlers in both modes (no controller split needed: the chrome has no behaviour of
its own; every handler is the host's and is passed through unchanged).

Identity bar
- [x] Back button -> onRequestClose (aria-label "Back", Tooltip)
- [x] Name (patientDetails.details.name); ABHA mark when abha_address && abha_number
- [x] Gender, age: legacy "Female, 18y" -> v2 "(F, 18Y)" (formatPatient)
- [x] Ward / bed (`${ward.title} - ${room.title}`; v2 hides "undefined" parts) labelled "Ward:"
- [x] "Consultant:" doctor.name, "Admitted on:" formatDateToShortMonthYear(admittedOn)
- [x] Patient ID: v2 shows "UHID:" when the admission has one, else "Patient ID:" (task scope)

Rail (menu)
- [x] Every IPD.PATIENT_DETAILS_MENU item after the host filters (certificate gate, GenX billing gate), same order, label item.name
- [x] Initial active: first item with isActive, else first; remount by menuLayoutKey as legacy
- [x] Select -> onActiveItemChange(item) then onHandleSelect(id)
- [x] Dots: showDot (neo data) or isEditable -> Tesseract signal dot
- [x] One distinct Tesseract icon per tab (shellIcons.js), linear, active bulk (DS)

Hero strip
- [x] Title item.mainHeading || item.name
- [x] contentHeaderActions(): DS slot (version picker latest-first, status badge, primary CTA with loading/disabled, More actions with Revoke Approval / Cancel Discharge / Create New Version, all host handlers and conditions), Write Notes DischargeViewSwitch (slot only in Smart view), BillingHeaderActions (unchanged), EntryModeButton "Write Notes / Write Form" (unchanged props)
- [x] "Add <title>" CTA when showAddCTA (canShowAddCTA), onClick item.ctaClick

Content
- [x] renderContent(activeItem) when isDataPresent; loading state when isLoading (DS Skeleton replaces the antd Spin); Write Notes empty state when showWriteNotesEmptyCta; else empty state "Add <title>" + emptyStateText (or the remote default text) + Add CTA only when showAddOption
- [x] Record-locked notice: same condition (isOnlyViewMode / isDsLocked) and wording, em dash -> colon, DS Alert info
- [x] Every v2 tab wrapped in WorkspaceContentV2; ToolbarActions blocks verbatim (fixed glass toolbar unchanged); scroll region bottom padding 96px + safe area
- [x] Cases v2 does not own (opd, billing, certificate) fall through to the legacy switch
- [x] Drawers / modals (UploadDocument, DS reason modal, DischargeConfirmation*, DischargeVersionPdfModal) unchanged, same in both modes

Gates: isOnlyViewMode (Add option, CTA), isWriteNotesEnabled (header CTA / empty CTA), DS
permissions (primary / overflow) all computed by the host once, used by both modes.
Toasts: none in the chrome (DS action toasts live in the host handlers, unchanged).

Responsive: identity bar wraps under 600px, hero actions take their own row; rail is the DS
collapsed rail (80px); hero/actions wrap; one scroll owner. Viewport checks not run in a browser
(no servers allowed): 1024x768 [ ] 768x1024 [ ] 1366x900 [ ] 1842x1345 [ ] 480 [ ]
Copy: no em dash [x]  "-" empties [x]  Name (F, 18Y) [x]
Tests: src/pages/ipd/v2/shell/__tests__/shell.test.jsx (26 tests).
