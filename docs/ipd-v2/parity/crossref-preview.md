# Parity: Cross Referral preview (crossref-preview)

```
Surface: Cross Referral workspace tab (timeline)
Legacy files (git HEAD 69d3d75dc): src/pages/ipd/crossReferral/CrossReferralTimeline.jsx,
  ReferralInformationView.jsx, CancelCrossReferralConfirmationPopup.jsx,
  src/pages/ipd/assessmentForm/PrintPreviewCrossReferral.jsx (print route chrome, legacy only)
Shared behaviour: crossReferral/useCrossReferralTimelineController.js,
  crossReferral/useReferralInformationViewController.js, crossReferral/crossReferralTimelineHelpers.js
V2 files: src/pages/ipd/v2/crossref/preview/** (CrossReferralPreviewV2, ReferralRecordV2,
  CancelReferralDialogV2, RecordActions, ChoiceMenu, DateRangeFilterV2, crossReferralGates,
  crossReferralDisplay)
Entry points: patientDetails renderContentV2 case "crossReferral"; router state
  { patient_data, patientDetails, fromTab } read by both controllers.
Data: state.crossReferral.crossReferralData (+ loading), state.ipd.customization,
  state.printSettings.printSettings; getCustomization({ doctorId }) on mount;
  cancelCrossReferralData({ patientId, admissionId, _id }) then getCrossReferralData({ patientId, admissionId }).
```

Sections (order, title):
- [x] Day groups by legacy groupBy (createdAt day for typed, entryDate day for written), newest first (sortGroups). V2: DayGroup "04 Dec'26" + count.
- [x] Typed referral header: "Referred To: <name>", Cancelled tag, referral date, informed-on time. V2: per-card header (legacy showed the FIRST entry's values in the day header; v2 shows each referral's own).
- [x] Written header: "Cross Referral" + date. V2: written card title "Cross Referral"; date is the DayGroup title.
- [x] Card body sections in Object.keys(entry.crossReferral) order: referralInformation, consultantNotes, customModules.

Fields:
- [x] Referral Information: Referred By (informedByDoctor name + speciality), Referred To (name + speciality), Referring Department (MemberChip hid empties; v2 shows "-"), Reason for Referral (read-only rich text, hidden when empty), relatives sentence "{doctor} informed patient’s {informedTo || visitors} regarding the cross reference[ on {date}][ at {time}]." (only when informedByDoctor.name).
- [x] Whole Referral Information block hidden when informing doctor, referred-to name, department and reason are all empty (and its Edit / Cancel with it).
- [x] Consultant Notes per note: Clinical Assessment, Impression & Advise, Additional Remarks (rich text, hidden when empty), Follow up (plain text, when truthy), legacy order from IPD.DEFAULT_CROSS_REFERRAL_FORM_STRUCTURE_VIEW_DETAILS. Empty note: heading + "-".
- [x] Custom modules: grouped by moduleId, read-only, hidden when empty (IpdCustomModule rule), title fallback "Custom Module".

Record / row actions (label, condition, order):
- [x] Referral Edit "Edit this date's cross referral": referral editable (no consultant notes, not cancelled) && not referee && not cancelled. (Legacy does NOT check view-only; kept.) Navigates /ipd/patient-details/cross-referral with { patient_data, patientDetails, isEditable: true, fromTab, activeCrossReferralId } after setCurrentCrossReferralId + setSingleCrossReferralData.
- [x] Referral Cancel "Cancel this cross referral": same condition; last, red; confirmed.
- [x] Consultant note Edit (label "Edit this date's cross referral", per note, passes note index) and Cancel: referee && !cancelled && !viewOnly.
- [x] "Add Consultant Notes" after notes (consultantNotes key present, passes notes.length) and first note (key absent, passes 0): referee && !cancelled && !viewOnly.
- [x] Awaiting notice "Referred Doctor's Consultation Notes yet to be filled": !referee && !cancelled (legacy shows it even with notes; kept).
- [x] Day Print "Print this date's cross referral" / Download "Download this date's cross referral": handleGroupHeaderAction(action, groupKey, groupData, choice); Written | Digital choice (headings "Print" / "Download PDF") only when Write Notes is on.
- [x] Written entry card: legacy TabRxEntryCard via the controller's renderStepItem (Edit / Edit digital / Digitize, 24-hour lock reason "Cross referral notes can be edited within 24 hours", toast "No written pages to digitize").

Header / toolbar:
- [x] `toolbar` node rendered unchanged, once, after the content, outside ScopeRoot.

Filters:
- [x] "Filter by date" range (Today, Yesterday, Last 7 Days, Last Month, Custom range, future days disabled, Clear Filter); stepper label "All dates" / "Filtered: DD-MM-YYYY - DD-MM-YYYY".

Gates:
- [x] view-only (useOnlyViewMode), cancelled, referee, Write Notes flag (written entries + choices), record locked notice (host lockedBanner, lockState fallback re-punctuated).

Empty / loading / error:
- [x] Loading (crossReferral.loading, no rows): skeleton with "Referral Information", "Consultant Notes".
- [ ] Empty after filter: legacy stepper's own empty UI (remote, text unknown). V2: "No cross referrals for the selected dates" (+ "Clear the date filter to see every cross referral." when filtered). NEW COPY, owner review.
- [ ] Read error: the slice stores no error (rejected read empties the list), so neither legacy nor v2 shows one.

Print / download:
- [x] printModule / downloadModule("crossReferral", printSettings, patientDetails, entries, [], [], options) from the shared controller; options { mode } only for written / digital.
- [x] Group with no entries: toast.info("No cross referrals found for the selected group.") (controller).
- [ ] PrintPreviewCrossReferral route: legacy only (not switched in App.js; see open questions).

Toasts (exact): "Cross referral cancelled successfully", error?.message || "Failed to cancel cross referral", `Could not ${action} cross referral.`, "No cross referrals found for the selected group.", "No written pages to digitize".

Dialog: "Confirm Cancel Cross Referral"; "Are you sure you want to cancel this cross referral? This action will mark the referral as cancelled and cannot be undone."; "No, Go Back"; "Yes, Cancel Cross Referral". Stays open on a failed cancel (legacy).

Tests: v2/crossref/preview/__tests__/CrossReferralPreviewV2.test.jsx (34), CrossReferralLegacyParity.test.jsx (14: legacy vs v2 on 10 gate scenarios + legacy smoke).

Responsive (container based, not checked in a browser in this run): 1024x768 [ ] 768x1024 [ ] 1366x900 [ ] 1842x1345 [ ] 480 [ ]
Copy: no em dash [x] 12-hour time [x] "-" empties [x] Name (F, 18Y) [n/a]
