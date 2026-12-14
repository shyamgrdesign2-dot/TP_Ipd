import React, { Suspense } from "react";
import "../assessmentForm/styles.scss";
import "./styles.scss";
import { Button, Drawer } from "antd";
import { createRemoteComponent } from "../../../shared/remoteComponents.js";
import BackConfirmationModal from "../../../components/BackConfirmationModal.js";
import ReferralInformation from "./ReferralInformation.jsx";
import dayjs from "dayjs";
import FullPageLoader from "../../vaccination/components/Loader.js";
import GlobalVoiceAI from "../components/GlobalVoiceAI.jsx";
import AgentAlexVoicePanel from "../components/AgentAlexVoicePanel.jsx";
import AgentAlexSnapRxPanel from "../components/AgentAlexSnapRxPanel.jsx";
import useCrossReferralController from "./useCrossReferralController";

const LayoutWithMenu = createRemoteComponent("LayoutWithMenu");
const Customization = createRemoteComponent("Customization");
const FilledByCard = createRemoteComponent("FilledByCard");

const CrossReferral = (props) => {
  // Behaviour (state, effects, customisation, Voice AI / Snap Rx, save, back confirmation)
  // lives in useCrossReferralController, shared with the v2 view. Presentation stays here.
  const {
    isEditable,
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
    patientDetails,
  } = useCrossReferralController(props);

  const renderSections = (data) => {
    // Don't render if data is undefined or doesn't have required properties
    if (!data) {
      return null;
    }

    return (
      <div className="ipd-otnotes-editable-section-container">
        {(() => {
          switch (data.id) {
            case "referralInformation":
              return <ReferralInformation {...props} sectionData={data} />;
            default:
              return null;
          }
        })()}
      </div>
    );
  };

  const renderHeaderSection = () => {
    return (
      <div className="ipd-filled-by-card-container">
        {crossReferralState.currentCrossReferralFilledByDetails
          ?.createdByName ? (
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
        ) : (
          <FilledByCard
            filledBy={profile?.um_name}
            role="Doctor"
            selectedDate={dayjs(filledDate)}
            selectedTime={dayjs(filledAtTime)}
            // showRole={false}
            dateFormat="DD MMM YYYY"
            timeFormat="hh:mm A"
            selectedTimePeriod={selectedTimePeriod}
            timePeriodOptions={[
              { label: "Morning", value: "Morning" },
              { label: "Afternoon", value: "Afternoon" },
              { label: "Evening", value: "Evening" },
              { label: "Night", value: "Night" },
            ]}
            onDateChange={(date) => setFilledDate(date)}
            onTimeChange={(time) => setFilledAtTime(time)}
            onTimePeriodChange={handleTimePeriodChange}
            editable
            showTimePeriod={true}
          />
        )}
        {/* TODO: INTEL - SHOW EDITABLE ONE INSTEAD OF THIS */}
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

  const renderBottomSection = () => (
    <>
      {activeAssistantPanel && <div className="agent-alex-voice-overlay" />}
      <div className="global-voice-ai-wrapper">
        {activeAssistantPanel === "voice" ? (
          <AgentAlexVoicePanel
            onSubmit={handleAIRecordingComplete}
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
    </>
  );

  // Early return if essential data is missing to prevent undefined errors
  if (!patientDetails && isEditable) {
    return (
      <>
        <FullPageLoader />
      </>
    );
  }

  return (
    <div
      className={`afipd-otnotes-form-container ${
        isEditable ? "" : "ipd-otnotes-form-container-readonly"
      }`}
    >
      <Suspense
        fallback={
          <>
            <FullPageLoader />
          </>
        }
      >
        {!isEditable ? (
          <div>{renderAllSections()}</div>
        ) : (
          <div
            className={`ipd-generic-form-container cross-referral ${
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
                  title: isMainCtaSubmitting ? "Saving..." : "Add Referral",
                  disabled: isMainCtaSubmitting,
                }}
                items={modelData}
                renderSection={renderSections}
                onRequestClose={() => {
                  setIsBackModalOpen(true);
                }}
                renderHeaderSection={renderHeaderSection}
                renderBottomSection={renderBottomSection}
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
                customModel={[modelData?.[0]]}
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

export default CrossReferral;
