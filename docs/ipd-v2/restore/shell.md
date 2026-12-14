# Restore: shell (src/pages/ipd/patientDetails/patientDetails.jsx)

Reverted to HEAD (presentation hunks of the pre-run in-place restyle; identical to the
ipd-inplace-restyle-snapshot diff):
- imports of presentation/IpdAdmissionPreview, IpdPatientAuxPreviews, IpdAssessment module styles and IpdPatientIdentity
- assessment wrapper className (assessmentStyles.preview, admissionPreviewStyles.scope)
- AssessmentsForm `workspacePreview` prop (class-only prop)
- data-ipd-clinical-data on labResults / records / certificate wrappers
- root `auxiliaryPreviewStyles.scope` class
- IpdPatientIdentity strip above the layout
- EntryModeButton label back to `Write ${entryNounFor(activeMenuItem)}` with `noun`

Kept (not HEAD):
- Architect switch points: useIpdUiV2, lazy v2 surfaces, renderContentV2, the 4-line prelude in renderContent.
- Shell v2 branch: lazy PatientWorkspaceLayoutV2 / DischargeHeaderSlotV2 / RecordLockedNoticeV2,
  renderDischargeSummarySharedHeaderSlotV2, contentHeaderActionsV2, ipdUiV2Uhid / ipdUiV2Identifier,
  and the `isIpdUiV2` / `!isIpdUiV2` conditions on the two layout elements (legacy element text unchanged).
- (Resolved in review) `entryNounFor` is imported from ../tabRx/constants again, exactly as HEAD:
  tabRx/constants.js now exports it at HEAD content, so the temporary local copy was removed.

No behaviour hunks existed in the working tree for this file (the snapshot diff equals the
reverted list above). `npx eslint` reports the same 11 warnings as HEAD.
