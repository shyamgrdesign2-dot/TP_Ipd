/**
 * crossReferralGates: the add / edit / cancel / notice conditions of ONE typed cross referral, as
 * the legacy timeline evaluates them. Every expression is copied from the legacy JSX at git HEAD
 * 69d3d75dc (the controller keeps those JSX conditions inline, so they are mirrored here and
 * pinned by __tests__/CrossReferralLegacyParity.test.jsx, which renders the LEGACY timeline and
 * this view on the same fixtures and compares the visible actions):
 *
 *   isCurrentDoctorReferee  useCrossReferralTimelineController (CollapsibleContent):
 *                           user_id === referralInformation.referringTo?.id
 *   isCancelled             entry?.cancel
 *   referralIsEditable      ReferralInformationView `isEditable` prop:
 *                           !entry?.crossReferral["consultantNotes"]?.length > 0 && !isCancelled
 *   showReferralActions     ReferralInformationView.jsx:75-78 (Edit + Cancel on the referral):
 *                           isEditable && !isCurrentDoctorReferee && isCollapsible(true) && !isCancelled
 *                           (legacy does NOT check view-only here; kept as is)
 *   showResponseActions     renderConsultantNotes (Edit + Cancel on each consultant note):
 *                           isCurrentDoctorReferee && !isCancelled && !isOnlyViewMode
 *   showAddAfterNotes       consultantNotes case ("Add Consultant Notes" after the notes, only when
 *                           the consultantNotes key exists): same as showResponseActions
 *   showAwaitingNotice      !isCurrentDoctorReferee && !isCancelled ("Referred Doctor's
 *                           Consultation Notes yet to be filled"; legacy shows it even when notes
 *                           exist)
 *   showAddFirstNote        isCurrentDoctorReferee && !entry?.crossReferral["consultantNotes"] &&
 *                           !isCancelled && !isOnlyViewMode
 */
import { isEmptyRichText } from "../../../../../utils/utils";

export function crossReferralGates(entry, { userId, isOnlyViewMode }) {
  const crossReferral = entry?.crossReferral || {};
  const { referringTo } = crossReferral?.["referralInformation"] || {};
  const isCurrentDoctorReferee = userId === referringTo?.id;
  const isCancelled = entry?.cancel;
  const referralIsEditable =
    !crossReferral["consultantNotes"]?.length > 0 && !isCancelled;
  const isCollapsible = true;
  return {
    isCurrentDoctorReferee,
    isCancelled: !!isCancelled,
    referralIsEditable,
    showReferralActions: !!(referralIsEditable && !isCurrentDoctorReferee && isCollapsible && !isCancelled),
    showResponseActions: !!(isCurrentDoctorReferee && !isCancelled && !isOnlyViewMode),
    showAddAfterNotes: !!(isCurrentDoctorReferee && !isCancelled && !isOnlyViewMode),
    showAwaitingNotice: !!(!isCurrentDoctorReferee && !isCancelled),
    showAddFirstNote: !!(isCurrentDoctorReferee && !crossReferral["consultantNotes"] && !isCancelled && !isOnlyViewMode),
  };
}

/**
 * ReferralInformationView.jsx:53-60: the block renders nothing when the informing doctor, the
 * referred-to doctor, the department and the reason are all empty.
 */
export function isReferralInformationEmpty({ informedByDoctor, referringTo, referringDepartment, reasonForReferral }) {
  return !informedByDoctor?.name && !referringTo?.name && !referringDepartment && isEmptyRichText(reasonForReferral);
}

/**
 * renderConsultantNotes (useCrossReferralTimelineController): the fields of one consultant note,
 * in the legacy order of IPD.DEFAULT_CROSS_REFERRAL_FORM_STRUCTURE_VIEW_DETAILS (the first enabled
 * group that is not referralInformation). Returns [{ id, title, kind: "rich" | "text", value }]
 * with exactly the legacy emptiness rules:
 *   - a top-level field is skipped when its rich text is empty;
 *   - "additionalRemarksAndFollowUp" expands to its children: followUp is plain text shown when
 *     truthy; other children are rich text skipped when empty.
 */
export function consultantNoteFields(consultantNotes = {}, structure = []) {
  const group = structure?.find((item) => item.id !== "referralInformation" && item.enabled);
  const fields = [];
  (group?.children || []).forEach((item) => {
    if (item.id !== "additionalRemarksAndFollowUp" && isEmptyRichText(consultantNotes[item.id]) && item.enabled) {
      return;
    }
    const value = item.id === "additionalRemarksAndFollowUp" ? consultantNotes["additionalRemarks"] : consultantNotes[item.id];
    if (item.id === "additionalRemarksAndFollowUp") {
      item.children.forEach((child) => {
        if (child.id === "followUp" && consultantNotes[child.id]) {
          fields.push({ id: child.id, title: child.title, kind: "text", value: consultantNotes[child.id] });
          return;
        }
        if (isEmptyRichText(consultantNotes[child.id])) return;
        fields.push({ id: child.id, title: child.title, kind: "rich", value: consultantNotes[child.id] });
      });
      return;
    }
    if (isEmptyRichText(value)) return;
    fields.push({ id: item.id, title: item.title, kind: "rich", value });
  });
  return fields;
}
