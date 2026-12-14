import React, { Suspense } from "react";
import "../assessmentForm/styles.scss";
import "./styles.scss";
import { Button, DatePicker, Drawer } from "antd";
import { createRemoteComponent } from "../../../shared/remoteComponents.js";
import BackConfirmationModal from "../../../components/BackConfirmationModal.js";
import ReferralInformationView from "./ReferralInformationView.jsx";
import { defaultIcons as newIcons } from "../../../assets/images/indices";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { defaultIcons } from "../../../assets/images/icons/index.js";
import GlobalVoiceAI from "../components/GlobalVoiceAI.jsx";
import AgentAlexVoicePanel from "../components/AgentAlexVoicePanel.jsx";
import AgentAlexSnapRxPanel from "../components/AgentAlexSnapRxPanel.jsx";
import useCrossReferralConsultantNotesController from "./useCrossReferralConsultantNotesController";
import { normalizeFollowUpDate } from "./crossReferralFormHelpers";

const LayoutWithMenu = createRemoteComponent("LayoutWithMenu");
const Customization = createRemoteComponent("Customization");
const FilledByCard = createRemoteComponent("FilledByCard");
const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

dayjs.extend(customParseFormat);

const CrossReferralConsultantNotes = (props) => {
  // Behaviour (state, effects, custom modules, Voice AI / Snap Rx, save, follow-up date, back
  // confirmation) lives in useCrossReferralConsultantNotesController, shared with the v2 view.
  // Presentation stays here.
  const {
    patientDetails,
    isEditable,
    referralInformationData,
    id,
    isBackModalOpen,
    setIsBackModalOpen,
    open,
    showCustomisationDrawer,
    setShowCustomisationDrawer,
    activeAssistantPanel,
    setActiveAssistantPanel,
    isMainCtaSubmitting,
    crossReferralState,
    crossReferralFormDetails,
    initialValue,
    crossReferral,
    modelData,
    setModelData,
    isCustomModuleSection,
    renderCustomModuleComponent,
    renderCustomModulesFooter,
    handleCustomModuleRenamed,
    handleCustomModuleDeleted,
    reqData,
    handleAIRecordingComplete,
    handleChange,
    handleDefaultClick,
    handleFollowUpChange,
    handleSaveCustomization,
    handleDigitizationSuccess,
    handleMainCtaClick,
    handleAIRecordingCompleteAgent,
    onMenuItemClick,
    handleBackConfirm,
  } = useCrossReferralConsultantNotesController(props);

  const renderRichTextEditorSection = (data, showOnlyEditorToolbar = false) => {
    if (!isEditable && !crossReferralFormDetails?.[data?.id]) return null;
    if (showOnlyEditorToolbar) {
      return (
        <RichTextEditWrapper
          readOnly={!isEditable}
          showToolbar={isEditable}
          showActionBtns={isEditable}
          title={data?.title}
          width="100%"
          icon={newIcons[`${data?.id}Pc`]}
          showAutoFill={false}
          showVoiceAI={
            isEditable &&
            patientDetails?.details?.id &&
            patientDetails?.admissionId
          }
          showMicrophone={
            isEditable &&
            patientDetails?.details?.id &&
            patientDetails?.admissionId
          }
          voiceAiIcon={defaultIcons.voiceAiIcon}
          onVoiceAIRecordingComplete={(payload, callback) =>
            handleAIRecordingComplete(data?.id, payload, callback)
          }
          containerClass={
            !isEditable
              ? "ipd-wrapper-class-readonly rich-text-editor-container-readonly ipdot-on-extraMargin"
              : "rich-text-editor-wrapper-bg"
          }
          onErase={() =>
            handleChange(
              [
                {
                  type: "paragraph",
                  children: [{ text: "" }],
                },
              ],
              data?.id
            )
          }
          onChange={(val) => handleChange(val, data?.id)}
          initialValue={
            initialValue?.[data?.id]
              ? initialValue?.[data?.id]
              : [
                  {
                    type: "paragraph",
                    children: [{ text: "" }],
                  },
                ]
          }
          placeholder={data?.placeholder}
        />
      );
    }
    return (
      <RichTextEditWrapper
        readOnly={!isEditable}
        showToolbar={isEditable}
        showActionBtns={isEditable}
        title={data?.title}
        width="100%"
        icon={newIcons[`${data?.id}Pc`]}
        showAutoFill={false}
        containerClass={` ${
          !isEditable
            ? "ipd-wrapper-class-readonly rich-text-editor-container-readonly ipdot-on-extraMargin"
            : "rich-text-editor-wrapper-bg"
        }`}
        showVoiceAI={
          isEditable &&
          patientDetails?.details?.id &&
          patientDetails?.admissionId
        }
        showMicrophone={true}
        voiceAiIcon={defaultIcons.voiceAiIcon}
        onVoiceAIRecordingComplete={(payload, callback) =>
          handleAIRecordingComplete(data?.id, payload, callback)
        }
        onErase={() => {
          handleChange(
            [
              {
                type: "paragraph",
                children: [{ text: "" }],
              },
            ],
            data?.id
          );
        }}
        onChange={(val) => handleChange(val, data?.id)}
        initialValue={
          initialValue?.[data?.id]
            ? initialValue?.[data?.id]
            : [
                {
                  type: "paragraph",
                  children: [{ text: "" }],
                },
              ]
        }
        placeholder={data?.placeholder}
      />
    );
  };

  const renderSections = (data) => {
    if (!data || !data.id) {
      return null;
    }

    return (
      <div className="ipd-otnotes-editable-section-container">
        {(() => {
          if (isCustomModuleSection(data)) {
            return renderCustomModuleComponent(data);
          }
          switch (data.id) {
            case "referralInformation":
              return (
                <ReferralInformationView
                  data={referralInformationData}
                  uniqueId={id}
                  isCollapsible={false}
                />
              );
            case "clinicalAssessment":
              return renderRichTextEditorSection(data, false);
            case "additionalRemarksAndFollowUp":
              return (
                <div className="ipd-crosref-consult-addremarks-container">
                  {data?.children.map((grandChildItem) => {
                    switch (grandChildItem?.id) {
                      case "additionalRemarks":
                        return renderRichTextEditorSection(
                          grandChildItem,
                          true
                        );
                      case "followUp":
                        const dateDisplayFormat = "D MMM YYYY";
                        const normalizedFollowUp = normalizeFollowUpDate(
                          initialValue?.[grandChildItem?.id]
                        );
                        return (
                          <div className="cross-consult-add-follow-up">
                            <div className="otNotes-label">
                              {grandChildItem?.title}
                            </div>
                            <DatePicker
                              className="w-25 popinput inputheight41"
                              format={{
                                format: dateDisplayFormat,
                                type: "mask",
                              }}
                              value={
                                normalizedFollowUp
                                  ? dayjs(normalizedFollowUp, dateDisplayFormat)
                                  : null
                              }
                              placeholder={"dd/mm/yyyy"}
                              onChange={(date) =>
                                handleFollowUpChange(grandChildItem?.id, date)
                              }
                              suffixIcon={
                                <img
                                  src={defaultIcons.calendarPlainIcon}
                                  alt="calendar"
                                />
                              }
                              prefix={null}
                              allowClear
                              inputReadOnly
                            />
                          </div>
                        );
                      default:
                        return null;
                    }
                  })}
                </div>
              );
            case "impression":
              return renderRichTextEditorSection(data, false);
            default:
              return null;
          }
        })()}
      </div>
    );
  };

  const renderBottomSection = () => {
    return (
      <>
        {activeAssistantPanel && <div className="agent-alex-voice-overlay" />}
        <div className="global-voice-ai-wrapper">
          {activeAssistantPanel === "voice" ? (
            <AgentAlexVoicePanel
              onSubmit={(payload, cb) =>
                handleAIRecordingCompleteAgent(payload, cb)
              }
              onClose={() => setActiveAssistantPanel(null)}
            />
          ) : activeAssistantPanel === "snaprx" ? (
            <AgentAlexSnapRxPanel
              onClose={() => setActiveAssistantPanel(null)}
              previousOutput={reqData}
              schemaKey="CROSS_REFERRAL"
              onSuccess={handleDigitizationSuccess}
            />
          ) : (
            <GlobalVoiceAI
              onVoiceClick={() => setActiveAssistantPanel("voice")}
              onSnapRxClick={() => setActiveAssistantPanel("snaprx")}
            />
          )}
        </div>
        {renderCustomModulesFooter()}
      </>
    );
  };

  const renderHeaderSection = () => {
    return (
      <div className="ipd-filled-by-card-container">
        {crossReferralState.currentCrossReferralFilledByDetails
          ?.createdByName && (
          <FilledByCard
            showBeing={
              !crossReferralState.currentCrossReferralFilledByDetails?.createdAt
            }
            filledBy={
              crossReferralState.currentCrossReferralFilledByDetails
                ?.createdByName || ""
            }
            role={
              crossReferralState.currentCrossReferralFilledByDetails
                ?.createdByRole || ""
            }
            showFilledOnDate={true}
            selectedDate={
              crossReferralState.currentCrossReferralFilledByDetails
                ?.createdAt || ""
            }
          />
        )}
      </div>
    );
  };

  const renderAllSections = () => {
    return (
      <div
        className={`ipd-generic-form-container ipd-otnotes-form-container ${
          !isEditable ? "ipd-assessments-readable-container" : ""
        }`}
      >
        {crossReferral.length > 0
          ? crossReferral.map((item) => {
              return renderSections(item);
            })
          : null}
      </div>
    );
  };

  // Early return if essential data is missing to prevent undefined errors
  if (!patientDetails && isEditable) {
    return <div>Loading patient details...</div>;
  }

  return (
    <div
      className={`afipd-otnotes-form-container ${
        isEditable ? "" : "ipd-otnotes-form-container-readonly"
      }`}
    >
      <Suspense fallback={<>Loading ...</>}>
        {!isEditable ? (
          <div>{renderAllSections()}</div>
        ) : (
          <div
            className={`ipd-cross-ref-consult-form-container ${
              !isEditable ? "ipd-assessments-readable-container" : ""
            }`}
          >
            {open && modelData && (
              <LayoutWithMenu
                onCustomiseClick={() => setShowCustomisationDrawer(true)}
                key="crossReferral"
                title={"Cross Referral"}
                mainCta={{
                  handler: handleMainCtaClick,
                  title: "Add Referral",
                  disabled: isMainCtaSubmitting,
                }}
                items={modelData}
                renderBottomSection={renderBottomSection}
                renderSection={renderSections}
                onRequestClose={() => {
                  setIsBackModalOpen(true);
                }}
                renderHeaderSection={renderHeaderSection}
                headerOffset={72}
                onMenuItemClick={onMenuItemClick}
                isAuxPanelOpen={false}
                auxPanel={null}
              />
            )}
          </div>
        )}
      </Suspense>
      {showCustomisationDrawer && (
        <Drawer
          closeIcon={true}
          width={"70%"}
          placement="right"
          className="customise-form-ipd-container"
          title="Customise Your Form"
          open={showCustomisationDrawer}
          onClose={() => setShowCustomisationDrawer(false)}
          extra={
            <>
              <Button
                type="button"
                onClick={handleDefaultClick}
                className="btn-41 btn text-underline"
                loading={false}
                disabled={false}
              >
                Default Settings
              </Button>
              <Button
                type="button"
                onClick={handleSaveCustomization}
                className="btn-41 btn px-4 btn-primary3"
                loading={false}
                disabled={false}
              >
                Save
              </Button>
            </>
          }
        >
          <Suspense fallback={<>Loading ...</>}>
            <div className="customise-form-ipd-container-inner">
              <Customization
                onModelChange={(e) => {
                  setModelData(e);
                }}
                customModel={modelData}
                onUpdateCustomModuleName={handleCustomModuleRenamed}
                onDeleteCustomModule={handleCustomModuleDeleted}
              />
            </div>
          </Suspense>
        </Drawer>
      )}
      <BackConfirmationModal
        isModalOpen={isBackModalOpen}
        onCancel={() => setIsBackModalOpen(false)}
        onConfirm={handleBackConfirm}
      />
    </div>
  );
};

export default CrossReferralConsultantNotes;
