import React, {
  Suspense,
  useCallback,
} from "react";
import "../assessmentForm/styles.scss";
import "./styles.scss";
import { Button, Drawer } from "antd";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import dayjs from "dayjs";

import Findings from "./Findings.jsx";
import AdditionalRemarks from "./AdditionalRemarks.jsx";
import ChiefComplaint from "./ChiefComplaint.jsx";
import Vitals from "./Vitals.jsx";
import BackConfirmationModal from "../../../components/BackConfirmationModal.js";
import FullPageLoader from "../../vaccination/components/Loader.js";
import { formatDateWithTime } from "../../../utils/utils.js";
import PNExaminationSection from "../assessmentForm/PNExaminationSection.jsx";
import GlobalVoiceAI from "../components/GlobalVoiceAI";
import AgentAlexVoicePanel from "../components/AgentAlexVoicePanel";
import AgentAlexSnapRxPanel from "../components/AgentAlexSnapRxPanel";
import useProgressNotesController from "./useProgressNotesController";

const LayoutWithMenu = createRemoteComponent("LayoutWithMenu");
const Customization = createRemoteComponent("Customization");
const FilledByCard = createRemoteComponent("FilledByCard");

const ProgressNotes = (props) => {
  // Behaviour (state, effects, handlers, save) lives in useProgressNotesController.
  const {
    dispatch,
    isEditable,
    isBackModalOpen,
    setIsBackModalOpen,
    open,
    showCustomisationDrawer,
    setShowCustomisationDrawer,
    filledDate,
    filledAtTime,
    shouldAutofill,
    activeAssistantPanel,
    setActiveAssistantPanel,
    handleFilledDateChange,
    handleFilledTimeChange,
    isUpdating,
    lastTypedProgress,
    profile,
    modelData,
    setModelData,
    isCustomModuleSection,
    renderCustomModuleComponent,
    renderCustomModulesFooter,
    handleCustomModuleRenamed,
    handleCustomModuleDeleted,
    isDataPresent,
    progressNotesRequestData,
    handleDigitizationSuccess,
    handleAIRecordingComplete,
    handleMainCtaClick,
    handleAutofillAll,
    selectedTimePeriod,
    handleTimePeriodChange,
    handleDefaultClick,
    handleSaveCustomization,
    handleBackConfirmation,
    isMainCtaSubmitting,
  } = useProgressNotesController();

  const renderSections = useCallback(
    (data) => {
      if (isCustomModuleSection(data)) {
        return renderCustomModuleComponent(data);
      }

      switch (data?.id) {
        case "chiefComplaint":
          return (
            <div className="ipd-pn-section-container">
              <ChiefComplaint
                {...props}
                sectionData={data}
                shouldAutofill={shouldAutofill}
              />
            </div>
          );
        case "findings":
          return (
            <div className="ipd-pn-section-container">
              <Findings
                {...props}
                sectionData={data}
                shouldAutofill={shouldAutofill}
              />
            </div>
          );
        case "vitals":
          return (
            <div className="ipd-pn-section-container">
              <Vitals
                {...props}
                sectionData={data}
                shouldAutofill={shouldAutofill}
              />
            </div>
          );
        case "examinations":
          return <PNExaminationSection {...props} sectionData={data} />;
        case "additionalRemarks":
          return (
            <div className="ipd-pn-section-container">
              <AdditionalRemarks
                {...props}
                sectionData={data}
                shouldAutofill={shouldAutofill}
              />
            </div>
          );
        default:
          return null;
      }
    },
    [
      props,
      shouldAutofill,
      isEditable,
      dispatch,
      isCustomModuleSection,
      renderCustomModuleComponent,
    ]
  );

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
            previousOutput={progressNotesRequestData}
            schemaKey="PROGRESS_NOTES"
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
          selectedDate={filledDate ? dayjs(filledDate) : ""}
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
          onDateChange={handleFilledDateChange}
          onTimeChange={handleFilledTimeChange}
          onTimePeriodChange={handleTimePeriodChange}
          editable
          showTimePeriod={true}
        />
      </div>
    );
  };

  // const renderAllSections = () => {
  //   return (
  //     <div
  //       className={`ipd-generic-form-container ${
  //         !isEditable ? "ipd-assessments-readable-container" : ""
  //       }`}
  //       style={{ "--backgroundColor": isEditable ? "#fff" : "#FFFFFF80" }}
  //     >
  //       {progressNotes.length > 0
  //         ? progressNotes.map((item) => {
  //             return renderSections(item);
  //           })
  //         : null}
  //     </div>
  //   );
  // };

  return (
    <div className="afipd-assessments-form-container afipd-progress-notes-form-container">
      <Suspense
        fallback={
          <>
            <FullPageLoader />
          </>
        }
      >
        <div
          className={`ipd-assessments-form-container ${
            !isEditable ? "ipd-assessments-readable-container" : ""
          }`}
          style={{ "--backgroundColor": isEditable ? "#fff" : "#FFFFFF80" }}
        >
          {open && modelData && (
            <LayoutWithMenu
              onCustomiseClick={() => setShowCustomisationDrawer(true)}
              key="progressNotes"
              title={"Progress Notes"}
              mainCta={{
                title: isUpdating ? "Saving..." : "Save",
                handler: handleMainCtaClick,
                disabled: isUpdating || isMainCtaSubmitting || !isDataPresent,
              }}
              items={modelData}
              renderSection={renderSections}
              // onRequestClose={() => {
              //   dispatch(resetProgressNotes());
              //   navigate(-1);
              //   return setOpen(false);
              // }}
              onRequestClose={() => {
                setIsBackModalOpen(true);
              }}
              headerOffset={72}
              renderTopSection={renderFilledBySection}
              renderBottomSection={renderBottomSection}
              showAutoFill={!!lastTypedProgress}
              autoFillTitle={
                lastTypedProgress
                  ? `Autofill From Prev. Progress Notes (${formatDateWithTime(
                      lastTypedProgress.createdAt
                    )})`
                  : "No previous progress notes available"
              }
              onAutoFill={handleAutofillAll}
              isAuxPanelOpen={false}
              auxPanel={null}
            />
          )}
        </div>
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
        onConfirm={handleBackConfirmation}
      />
    </div>
  );
};

export default ProgressNotes;
