/**
 * CrossReferralResponseEditorV2 (owner: crossref-editor). The v2 Cross Referral CONSULTANT
 * RESPONSE form, route element for /ipd/patient-details/cross-referral/consultant-notes (App.js:
 * IpdUiSwitch legacy={<CrossReferralConsultantNotes/>} v2={<CrossReferralResponseEditorV2/>}).
 *
 * Behaviour is NOT here: every state, effect, handler, toast, save payload and navigation comes
 * from useCrossReferralConsultantNotesController (shared with legacy
 * CrossReferralConsultantNotes.jsx). This file is presentation only.
 *
 * Legacy -> v2 map:
 *   no patientDetails while editable ("Loading patient details...")   LoadingSkeleton, same label
 *   !isEditable (renderAllSections of the saved customisation)          ReadOnlyPageV2, same sections
 *   back (BackConfirmationModal)                                        header back -> V2ConfirmDialog, same copy
 *   title "Cross Referral", Customise, section rail                     CrossrefEditorPage (EditorShell header + rail)
 *   renderHeaderSection (FilledByCard only when createdByName)          FilledByReadOnlyV2 strip (else nothing)
 *   renderSection: custom module                                        renderCustomModuleComponent (bridge)
 *   renderSection: referralInformation (ReferralInformationView)        ReferralSummaryV2 (read-only)
 *   renderSection: clinicalAssessment, impression                       RichTextResponseSectionV2
 *   renderSection: additionalRemarksAndFollowUp                         RemarksFollowUpSectionV2
 *   renderBottomSection: Voice AI / Snap Rx + custom modules footer      VoiceAssistV2 dock + `bottom`
 *   mainCta "Add Referral", disabled while submitting                   header primary (last, solid), same
 *   Customise Your Form drawer (customModel = modelData)                CustomiseFormDrawerV2
 */
import React from "react";
import { LoadingSkeleton, ScopeRoot } from "../../kit";
import useCrossReferralConsultantNotesController from "../../../crossReferral/useCrossReferralConsultantNotesController";
import CrossrefEditorPage from "./CrossrefEditorPage";
import CustomiseFormDrawerV2 from "./CustomiseFormDrawerV2";
import { FilledByReadOnlyV2 } from "./FilledBySectionV2";
import ReferralSummaryV2 from "./ReferralSummaryV2";
import { RemarksFollowUpSectionV2, RichTextResponseSectionV2 } from "./ResponseSectionsV2";
import VoiceAssistV2 from "./VoiceAssistV2";
import { SectionAnchor } from "./EditorSection";
import { BackDialogV2, ReadOnlyPageV2, patientLineOf } from "./editorShared";
import { visibleSections } from "./editorSections";

export const SURFACE = "crossref-response-editor";
export const ADD_REFERRAL_LABEL = "Add Referral";
export const LOADING_LABEL = "Loading patient details...";

/** Same switch as the legacy renderSections. */
function ResponseSectionV2({ data, c }) {
  if (!data || !data.id) return null;
  if (c.isCustomModuleSection(data)) {
    const body = c.renderCustomModuleComponent(data);
    return body ? (
      <SectionAnchor id={data.id} data-field-flow="off" data-cr-bridge="custom-module">
        {body}
      </SectionAnchor>
    ) : null;
  }
  switch (data.id) {
    case "referralInformation":
      return <ReferralSummaryV2 sectionData={data} data={c.referralInformationData} uniqueId={c.id} />;
    case "clinicalAssessment":
    case "impression":
      return <RichTextResponseSectionV2 data={data} c={c} />;
    case "additionalRemarksAndFollowUp":
      return <RemarksFollowUpSectionV2 data={data} c={c} />;
    default:
      return null;
  }
}

export default function CrossReferralResponseEditorV2(props) {
  const c = useCrossReferralConsultantNotesController(props);
  const {
    isEditable,
    patientDetails,
    patient_data,
    isBackModalOpen,
    setIsBackModalOpen,
    open,
    showCustomisationDrawer,
    setShowCustomisationDrawer,
    activeAssistantPanel,
    setActiveAssistantPanel,
    isMainCtaSubmitting,
    crossReferralState,
    crossReferral,
    modelData,
    setModelData,
    renderCustomModulesFooter,
    handleCustomModuleRenamed,
    handleCustomModuleDeleted,
    reqData,
    handleDefaultClick,
    handleSaveCustomization,
    handleDigitizationSuccess,
    handleMainCtaClick,
    handleAIRecordingCompleteAgent,
    onMenuItemClick,
    handleBackConfirm,
  } = c;

  const sections = visibleSections(modelData);

  if (!patientDetails && isEditable) {
    return (
      <ScopeRoot surface={SURFACE} fill>
        <LoadingSkeleton layout="form" sections={sections.map((s) => s.title)} label={LOADING_LABEL} />
      </ScopeRoot>
    );
  }

  const overlays = (
    <>
      <CustomiseFormDrawerV2
        open={showCustomisationDrawer}
        onClose={() => setShowCustomisationDrawer(false)}
        customModel={modelData}
        setModelData={setModelData}
        onDefault={handleDefaultClick}
        onSave={handleSaveCustomization}
        onRenameCustomModule={handleCustomModuleRenamed}
        onDeleteCustomModule={handleCustomModuleDeleted}
      />
      <BackDialogV2 open={isBackModalOpen} setOpen={setIsBackModalOpen} onConfirm={handleBackConfirm} />
    </>
  );

  if (!isEditable) {
    return (
      <ReadOnlyPageV2 surface={SURFACE} after={overlays}>
        {crossReferral.length > 0 ? crossReferral.map((item, index) => <ResponseSectionV2 key={item?.id || index} data={item} c={c} />) : null}
      </ReadOnlyPageV2>
    );
  }

  const filledBy = crossReferralState.currentCrossReferralFilledByDetails;

  return (
    <>
      {open && modelData ? (
        <CrossrefEditorPage
          surface={SURFACE}
          patientLine={patientLineOf(patientDetails, patient_data)}
          onBack={() => setIsBackModalOpen(true)}
          onCustomise={() => setShowCustomisationDrawer(true)}
          onMenuItemClick={onMenuItemClick}
          sections={sections}
          strip={filledBy?.createdByName ? <FilledByReadOnlyV2 details={filledBy} /> : null}
          bottom={renderCustomModulesFooter()}
          primary={{ label: ADD_REFERRAL_LABEL, onClick: handleMainCtaClick, disabled: isMainCtaSubmitting }}
          dock={
            <VoiceAssistV2
              activeAssistantPanel={activeAssistantPanel}
              setActiveAssistantPanel={setActiveAssistantPanel}
              onVoiceSubmit={(payload, cb) => handleAIRecordingCompleteAgent(payload, cb)}
              reqData={reqData}
              handleDigitizationSuccess={handleDigitizationSuccess}
            />
          }
        >
          {sections.map((section) => (
            <ResponseSectionV2 key={section.id} data={section} c={c} />
          ))}
        </CrossrefEditorPage>
      ) : (
        <ScopeRoot surface={SURFACE} fill />
      )}
      {overlays}
    </>
  );
}
