# Restore: Discharge Summary editor (discharge-editor)

All owned legacy files were rebuilt from git HEAD (69d3d75dc), then only the controller
extraction was applied. No behaviour hunk from the pre-run working tree was kept.

Reverted (presentation, from the pre-run restyle):
- DischargeSummary.jsx: `IpdDischargeForm.module.scss` import, `data-ipd-editor` attribute, preview class.
- components/FollowUp.jsx: `ipdPickerAlignment` import and `popupAlign`, aria-labels on the interval /
  date / doctor / add / remove controls, the clear "x" span turned into a button.
- components/PatientInformation.jsx: aria-label on the discharge DatePicker.
- components/PreparedBy.jsx: aria-label and the `followup-prepared-by-select` class (file is now exactly HEAD).

Kept: none.

Controller extraction (behaviour moved verbatim, views destructure the same names):
- DischargeSummary.jsx lines 74-354, 493-625, 673-675 -> useDischargeSummaryController.js. The inline
  Drawer onClose (765-776) and BackConfirmationModal onConfirm (817-830) bodies became
  handleCustomisationDrawerClose / handleBackConfirm, called by both views.
- PatientInformation.jsx 23-27 -> usePatientInformationController.js (+ inline date onChange ->
  handleDischargeDateChange); normalizeDate / dateDisplayFormat (38-56) -> utils/dischargeEditorHelpers.js.
- PatientHistory.jsx 17-32, FinalDiagnosis.jsx 13-51, ProvisionalDiagnosis.jsx 15-56,
  SurgeriesPerformed.jsx 9-11, CourseInHospital.jsx 34-258 (+ getInitialValue 275-305),
  DischargeNotes.jsx 18-107, DischargeAdvice.jsx 33-480 (React.useRef -> useRef), FollowUp.jsx 28-241 and
  294-309 -> components/use<X>Controller.js.
