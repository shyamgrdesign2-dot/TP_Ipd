import React, { Suspense } from "react";
import "../assessmentForm/styles.scss";
import "./styles.scss";
import { Button, Drawer } from "antd";
import { createRemoteComponent } from "../../../shared/remoteComponents.js";
import SurgeryDetails from "./SurgeryDetails";
import SurgeryTeam from "./SurgeryTeam";
import OperativeNotes from "./OperativeNotes";
import IntraOperativeNotes from "./IntraOperativeNotes";
import PostOperativeNotes from "./PostOperativeNotes";
import BackConfirmationModal from "../../../components/BackConfirmationModal.js";
import FullPageLoader from "../../vaccination/components/Loader.js";
import dayjs from "dayjs";
import GlobalVoiceAI from "../components/GlobalVoiceAI.jsx";
import AgentAlexVoicePanel from "../components/AgentAlexVoicePanel.jsx";
import AgentAlexSnapRxPanel from "../components/AgentAlexSnapRxPanel.jsx";
import useOtNotesController from "./useOtNotesController";
import { getOtAutoFillTitle } from "./otNotesHelpers";

const LayoutWithMenu = createRemoteComponent("LayoutWithMenu");
const Customization = createRemoteComponent("Customization");
const FilledByCard = createRemoteComponent("FilledByCard");

const OtNotes = (props) => {
  // Behaviour (state, effects, save, customisation, Voice AI) lives in useOtNotesController.
  const {
    hideLayoutWithMenu,
    isEditable,
    isNew,
    patientDetails,
    isBackModalOpen,
    setIsBackModalOpen,
    isLoading,
    open,
    showCustomisationDrawer,
    setShowCustomisationDrawer,
    activeAssistantPanel,
    setActiveAssistantPanel,
    isMainCtaSubmitting,
    otNotes,
    modelData,
    setModelData,
    profile,
    filledDate,
    setFilledDate,
    filledAtTime,
    setFilledAtTime,
    selectedTimePeriod,
    isCustomModuleSection,
    renderCustomModuleComponent,
    renderCustomModulesFooter,
    handleCustomModuleRenamed,
    handleCustomModuleDeleted,
    reqData,
    handleTimePeriodChange,
    autofillOtSource,
    handleDefaultClick,
    handleSaveCustomization,
    getMissingRequiredFields,
    handleMainCtaClick,
    handleDigitizationSuccess,
    handleAIRecordingComplete,
    handleAutoFill,
    handleBackConfirm,
    onMenuItemClick,
  } = useOtNotesController(props);

  const renderSections = (data) => {
    // Don't render if data is undefined or doesn't have required properties
    if (!data || !data.id) {
      return null;
    }

    if (isCustomModuleSection(data)) {
      return renderCustomModuleComponent(data);
    }

    return (
      <div className="ipd-otnotes-editable-section-container">
        {(() => {
          switch (data.id) {
            case "surgeryDetails":
              return (
                <SurgeryDetails
                  {...props}
                  sectionData={data}
                  patientDetails={patientDetails}
                />
              );
            case "surgeryTeam":
              return <SurgeryTeam {...props} sectionData={data} />;
            case "operativeNotes":
              return (
                <OperativeNotes
                  {...props}
                  sectionData={data}
                  patientDetails={patientDetails}
                />
              );
            case "intraOperativeNotes":
              return (
                <IntraOperativeNotes
                  {...props}
                  sectionData={data}
                  patientDetails={patientDetails}
                />
              );
            case "postOperativeNotes":
              return (
                <PostOperativeNotes
                  {...props}
                  sectionData={data}
                  patientDetails={patientDetails}
                />
              );
            default:
              return null;
          }
        })()}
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
            schemaKey="OT_NOTES"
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

  const renderFilledBySection = () => {
    return (
      <div style={{ margin: "16px 24px 0" }}>
        <FilledByCard
          filledBy={profile?.um_name}
          role="Doctor"
          selectedDate={dayjs(filledDate)}
          selectedTime={dayjs(filledAtTime)}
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
        {otNotes.length > 0
          ? otNotes.map((item) => {
              return renderSections(item);
            })
          : null}
      </div>
    );
  };

  if (isLoading) {
    return <FullPageLoader />;
  }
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
            className={`ipd-generic-form-container ${
              !isEditable ? "ipd-assessments-readable-container" : ""
            }`}
            style={{ "--backgroundColor": isEditable ? "#fff" : "#FFFFFF80" }}
          >
            {open &&
              modelData &&
              (!hideLayoutWithMenu ? (
                <LayoutWithMenu
                  onCustomiseClick={() => setShowCustomisationDrawer(true)}
                  key="otNotes"
                  title={"OT Notes"}
                  mainCta={{
                    handler: handleMainCtaClick,
                    title: "Save",
                    // Save stays unclickable until every required field is filled.
                    disabled:
                      isMainCtaSubmitting ||
                      getMissingRequiredFields().length > 0,
                  }}
                  showAutoFill={!!autofillOtSource && isNew}
                  autoFillTitle={getOtAutoFillTitle(autofillOtSource)}
                  onAutoFill={handleAutoFill}
                  items={modelData}
                  renderSection={renderSections}
                  renderTopSection={renderFilledBySection}
                  onRequestClose={() => {
                    setIsBackModalOpen(true);
                  }}
                  headerOffset={72}
                  onMenuItemClick={onMenuItemClick}
                  renderBottomSection={renderBottomSection}
                  isAuxPanelOpen={false}
                  auxPanel={null}
                />
              ) : otNotes.length > 0 ? (
                otNotes.map((item) => {
                  return renderSections(item);
                })
              ) : null)}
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

export default OtNotes;
