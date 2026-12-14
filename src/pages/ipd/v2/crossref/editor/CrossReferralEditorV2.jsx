/**
 * CrossReferralEditorV2 (owner: crossref-editor). The v2 Cross Referral REQUEST form, route element
 * for /ipd/patient-details/cross-referral (App.js: IpdUiSwitch legacy={<CrossReferral/>}
 * v2={<CrossReferralEditorV2/>}).
 *
 * Behaviour is NOT here: every state, effect, handler, toast, save payload and navigation comes
 * from useCrossReferralController (shared with legacy CrossReferral.jsx); the Referral
 * Information section calls useReferralInformationController (shared with legacy
 * ReferralInformation.jsx). This file is presentation only.
 *
 * Legacy -> v2 map (legacy remote LayoutWithMenu and friends):
 *   no patientDetails while editable (FullPageLoader)     LoadingSkeleton with the real section titles
 *   !isEditable (renderAllSections of the saved           ReadOnlyPageV2: same sections, no chrome
 *     customisation, no layout)
 *   back (onRequestClose -> BackConfirmationModal)         header back -> V2ConfirmDialog, same copy,
 *                                                          Yes Leave = handleBackConfirm
 *   title "Cross Referral", Customise, section rail        CrossrefEditorPage (kit EditorShell): DS
 *                                                          Header; the rail lists only sections the
 *                                                          request draws (owner, 09-Dec-2026), so with
 *                                                          Referral Information alone there is no rail
 *   renderHeaderSection (FilledByCard, two shapes)         FilledByReadOnlyV2 / FilledBySectionV2,
 *                                                          both the kit FilledByStrip (`strip` slot)
 *   renderSection: referralInformation                     ReferralInformationSectionV2 ({...props} forwarded)
 *   renderSection: every other id                          an empty section anchor (legacy rendered an
 *                                                          empty block for them in the request form)
 *   renderBottomSection (Voice AI / Snap Rx)               VoiceAssistV2 dock
 *   mainCta "Add Referral" / "Saving..." disabled while    header primary (last, solid), same label,
 *     submitting                                           rule and handler (handleMainCtaClick)
 *   Customise Your Form drawer (customModel [modelData[0]]) CustomiseFormDrawerV2, same customModel
 *
 * Props contract: none from the route; any props given are forwarded to ReferralInformation, as
 * the legacy renderSections forwarded `props`.
 */
import React from "react";
import { LoadingSkeleton, ScopeRoot } from "../../kit";
import useCrossReferralController from "../../../crossReferral/useCrossReferralController";
import CrossrefEditorPage from "./CrossrefEditorPage";
import CustomiseFormDrawerV2 from "./CustomiseFormDrawerV2";
import FilledBySectionV2, { FilledByReadOnlyV2 } from "./FilledBySectionV2";
import ReferralInformationSectionV2 from "./ReferralInformationSectionV2";
import VoiceAssistV2 from "./VoiceAssistV2";
import { SectionAnchor } from "./EditorSection";
import { BackDialogV2, ReadOnlyPageV2, patientLineOf } from "./editorShared";
import { visibleSections } from "./editorSections";

export const SURFACE = "crossref-editor";
export const ADD_REFERRAL_LABEL = "Add Referral";
export const SAVING_LABEL = "Saving...";

/** Same switch as the legacy renderSections. */
function RequestSectionV2({ data, props }) {
  if (!data) return null;
  switch (data.id) {
    case "referralInformation":
      return <ReferralInformationSectionV2 {...props} sectionData={data} />;
    default:
      return <SectionAnchor id={data.id} data-cr-empty="" />;
  }
}

export default function CrossReferralEditorV2(props) {
  const c = useCrossReferralController(props);
  const {
    isEditable,
    patientDetails,
    patient_data,
    isBackModalOpen,
    setIsBackModalOpen,
    open,
    showCustomisationDrawer,
    setShowCustomisationDrawer,
    isMainCtaSubmitting,
    filledDate,
    setFilledDate,
    filledAtTime,
    setFilledAtTime,
    selectedTimePeriod,
    activeAssistantPanel,
    setActiveAssistantPanel,
    crossReferralState,
    profile,
    crossReferral,
    modelData,
    setModelData,
    handleCustomModuleRenamed,
    handleCustomModuleDeleted,
    reqData,
    handleDefaultClick,
    handleSaveCustomization,
    handleDigitizationSuccess,
    handleAIRecordingComplete,
    handleMainCtaClick,
    handleTimePeriodChange,
    onMenuItemClick,
    handleBackConfirm,
  } = c;

  const sections = visibleSections(modelData);

  if (!patientDetails && isEditable) {
    return (
      <ScopeRoot surface={SURFACE} fill>
        <LoadingSkeleton layout="form" sections={sections.map((s) => s.title)} label="Loading Cross Referral" />
      </ScopeRoot>
    );
  }

  const overlays = (
    <>
      <CustomiseFormDrawerV2
        open={showCustomisationDrawer}
        onClose={() => setShowCustomisationDrawer(false)}
        customModel={[modelData?.[0]]}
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
        {crossReferral.length > 0 ? crossReferral.map((item, index) => <RequestSectionV2 key={item?.id || index} data={item} props={props} />) : null}
      </ReadOnlyPageV2>
    );
  }

  const filledBy = crossReferralState.currentCrossReferralFilledByDetails;
  const strip = filledBy?.createdByName ? (
    <FilledByReadOnlyV2 details={filledBy} />
  ) : (
    <FilledBySectionV2
      filledBy={profile?.um_name}
      filledDate={filledDate}
      filledAtTime={filledAtTime}
      setFilledDate={setFilledDate}
      setFilledAtTime={setFilledAtTime}
      selectedTimePeriod={selectedTimePeriod}
      onTimePeriodChange={handleTimePeriodChange}
    />
  );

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
          strip={strip}
          primary={{
            label: isMainCtaSubmitting ? SAVING_LABEL : ADD_REFERRAL_LABEL,
            onClick: handleMainCtaClick,
            disabled: isMainCtaSubmitting,
          }}
          dock={
            <VoiceAssistV2
              activeAssistantPanel={activeAssistantPanel}
              setActiveAssistantPanel={setActiveAssistantPanel}
              onVoiceSubmit={handleAIRecordingComplete}
              reqData={reqData}
              handleDigitizationSuccess={handleDigitizationSuccess}
            />
          }
        >
          {sections.map((section) => (
            <RequestSectionV2 key={section.id} data={section} props={props} />
          ))}
        </CrossrefEditorPage>
      ) : (
        <ScopeRoot surface={SURFACE} fill />
      )}
      {overlays}
    </>
  );
}
