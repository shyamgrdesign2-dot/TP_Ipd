import React, { Suspense, useCallback } from "react";
import "./styles.scss";
import MedicationsBox from "../../../components/MedicationsBox";
import { Button, Drawer } from "antd";
import InvestigationBox from "../../../components/InvestigationBox";
import Vitals from "../../ipd/consultantNotes/Vitals";
import ClinicalAssessment from "../../ipd/consultantNotes/ClinicalAssessment";
import AdditionalRemarks from "../../ipd/consultantNotes/AdditionalRemarks";
import dayjs from "dayjs";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import { resetConsultantNotes } from "../../../redux/ipd/consultantNotesSlice";
import { isMobile } from "react-device-detect";
import TabInvestigationBox from "../../../components/tab_design/TabInvestigationBox";
import { isGenxIntegratedIpdHospital } from "../../../utils/utils";
import ProgressSummary from "./ProgressSummary";
import AgentAlex from "./AgentAlex";
import GlobalVoiceAI from "../components/GlobalVoiceAI";
import AgentAlexVoicePanel from "../components/AgentAlexVoicePanel";
import AgentAlexSnapRxPanel from "../components/AgentAlexSnapRxPanel";
import FullPageLoader from "../../vaccination/components/Loader";
import MedicationBoxIpd from "../../../components/medicationBoxIpd";
import FluidBalanceSection from "../assessmentForm/FluidBalanceSection";
import CNExaminationSection from "../assessmentForm/CNExaminationSection";
import { DATE_FORMAT, TIME_FORMAT } from "./consultantNotesEditorHelpers";
import useConsultantNotesController from "./useConsultantNotesController";

const LayoutWithMenu = createRemoteComponent("LayoutWithMenu");
const Customization = createRemoteComponent("Customization");
const FilledByCard = createRemoteComponent("FilledByCard");

const ConsultantNotes = (props) => {
  // Behaviour (state, effects, handlers, save, autofill, AI) lives in the shared controller;
  // this view keeps the legacy markup byte-identical (docs/ipd-v2/SPEC.md 10).
  const {
    patientDetails,
    isEditable,
    dispatch,
    medicationData,
    profile,
    navigate,
    open,
    setOpen,
    showCustomisationDrawer,
    setShowCustomisationDrawer,
    isMainCtaSubmitting,
    filledDate,
    setFilledDate,
    filledAtTime,
    setFilledAtTime,
    investigationData,
    shouldAutofill,
    showAgentAlex,
    activeAssistantPanel,
    setActiveAssistantPanel,
    selectedTimePeriod,
    modelData,
    setModelData,
    isCustomModuleSection,
    renderCustomModuleComponent,
    renderCustomModulesFooter,
    handleCustomModuleRenamed,
    handleCustomModuleDeleted,
    handleInvestigationDataChange,
    isDataPresent,
    isUpdating,
    consultantNotesRequestData,
    handleMainCtaClick,
    latestNote,
    handleAutofillVitals,
    handleAutofillLabInvestigation,
    handleAutofillAll,
    handleTimePeriodChange,
    handleDefaultClick,
    handleSaveCustomization,
    handleProgressSummaryClick,
    handleAgentAlexClose,
    showProgressSummary,
    handleDigitizationSuccess,
    handleAIRecordingComplete,
    autoFillTitle,
  } = useConsultantNotesController(props);

  const renderSections = useCallback(
    (data) => {
      if (isCustomModuleSection(data)) {
        return renderCustomModuleComponent(data);
      }

      switch (data?.id) {
        case "clinicalAssessmentPlan":
          return (
            <ClinicalAssessment
              {...props}
              sectionData={data}
              shouldAutofill={shouldAutofill}
              patientDetails={patientDetails}
            />
          );
        case "vitals":
          return (
            <Vitals
              {...props}
              sectionData={data}
              onAutofill={handleAutofillVitals}
            />
          );
        case "examinations":
          return (
            <CNExaminationSection
              isConsultantNotes={true}
              {...props}
              sectionData={data}
              patientDetails={patientDetails}
            />
          );
        case "fluidBalance":
          return <FluidBalanceSection {...props} sectionData={data} />;
        case "medication":
          return (
            <div className="ipdaf-box-container">
              {isMobile ? (
                <MedicationBoxIpd isEditable={isEditable} isIpd={isGenxIntegratedIpdHospital()} />
              ) : (
                <MedicationsBox isEditable={isEditable} isIpd={isGenxIntegratedIpdHospital()} />
              )}
            </div>
          );
        case "labInvestigation":
          return (
            <div className="ipdaf-box-container">
              {isMobile ? (
                <TabInvestigationBox
                  investigationData={investigationData || []}
                  setInvestigationData={handleInvestigationDataChange}
                  diagnosisData={[]}
                  isIpd={isGenxIntegratedIpdHospital()}
                />
              ) : (
                <InvestigationBox
                  onAutofill={handleAutofillLabInvestigation}
                  investigationData={investigationData || []}
                  setInvestigationData={handleInvestigationDataChange}
                  diagnosisData={[]}
                  isIpd={isGenxIntegratedIpdHospital()}
                />
              )}
            </div>
          );
        case "additionalRemarks":
          return (
            <AdditionalRemarks
              {...props}
              sectionData={data}
              shouldAutofill={shouldAutofill}
              patientDetails={patientDetails}
            />
          );
        default:
          return null;
      }
    },
    [
      props,
      shouldAutofill,
      handleAutofillVitals,
      handleAutofillLabInvestigation,
      handleInvestigationDataChange,
      isEditable,
      medicationData,
      investigationData,
      dispatch,
      isCustomModuleSection,
      renderCustomModuleComponent,
    ]
  );

  const renderFilledBySection = () => {
    return (
      <div style={{ margin: "16px 24px 0" }}>
        <FilledByCard
          filledBy={profile?.um_name}
          role="Doctor"
          selectedDate={filledDate ? dayjs(filledDate, DATE_FORMAT) : ""}
          selectedTime={dayjs(filledAtTime, TIME_FORMAT)}
          dateFormat={DATE_FORMAT}
          timeFormat={TIME_FORMAT}
          selectedTimePeriod={selectedTimePeriod}
          timePeriodOptions={[
            { label: "Morning", value: "Morning" },
            { label: "Afternoon", value: "Afternoon" },
            { label: "Evening", value: "Evening" },
            { label: "Night", value: "Night" },
          ]}
          onDateChange={(date) => setFilledDate(date)}
          onTimeChange={(time) => {
            setFilledAtTime(time);
          }}
          onTimePeriodChange={handleTimePeriodChange}
          editable
          showTimePeriod={false}
        />
      </div>
    );
  };

  const renderBottomSection = () => (
    <>
      {activeAssistantPanel && <div className="agent-alex-voice-overlay" />}
      {showProgressSummary ? (
        <div className="floating-bottom-row">
          <div className="global-voice-ai-wrapper">
            {activeAssistantPanel === "voice" ? (
              <AgentAlexVoicePanel
                onSubmit={handleAIRecordingComplete}
                onClose={() => setActiveAssistantPanel(null)}
              />
            ) : activeAssistantPanel === "snaprx" ? (
              <AgentAlexSnapRxPanel
                onClose={() => setActiveAssistantPanel(null)}
                previousOutput={consultantNotesRequestData}
                schemaKey="CONSULTANT_NOTES"
                onSuccess={handleDigitizationSuccess}
              />
            ) : (
              <GlobalVoiceAI
                onVoiceClick={() => setActiveAssistantPanel("voice")}
                onSnapRxClick={() => setActiveAssistantPanel("snaprx")}
              />
            )}
          </div>
          <div className="progress-summary-wrapper">
            <ProgressSummary onClick={handleProgressSummaryClick} />
          </div>
        </div>
      ) : (
        <div className="global-voice-ai-wrapper">
          {activeAssistantPanel === "voice" ? (
            <AgentAlexVoicePanel
              onSubmit={handleAIRecordingComplete}
              onClose={() => setActiveAssistantPanel(null)}
            />
          ) : activeAssistantPanel === "snaprx" ? (
            <AgentAlexSnapRxPanel
              onClose={() => setActiveAssistantPanel(null)}
              previousOutput={consultantNotesRequestData}
              schemaKey="CONSULTANT_NOTES"
              onSuccess={handleDigitizationSuccess}
            />
          ) : (
            <GlobalVoiceAI
              onVoiceClick={() => setActiveAssistantPanel("voice")}
              onSnapRxClick={() => setActiveAssistantPanel("snaprx")}
            />
          )}
        </div>
      )}
      {renderCustomModulesFooter()}
    </>
  );

  return (
    <div className="afipd-assessments-form-container">
      <Suspense
        fallback={
          <>
            <FullPageLoader />
          </>
        }
      >
        <div className="ipd-assessments-form-container">
          {open && modelData && (
            <LayoutWithMenu
              onCustomiseClick={() => setShowCustomisationDrawer(true)}
              key="consult"
              items={modelData}
              onRequestClose={() => {
                dispatch(resetConsultantNotes());
                navigate(-1);
                return setOpen(false);
              }}
              headerOffset={72}
              title="Consultant Notes"
              renderSection={renderSections}
              renderTopSection={renderFilledBySection}
              renderBottomSection={renderBottomSection}
              showAutoFill={!!latestNote}
              autoFillTitle={autoFillTitle}
              onAutoFill={handleAutofillAll}
              mainCta={{
                title: isUpdating ? "Saving..." : "Save",
                handler: handleMainCtaClick,
                disabled: isUpdating || isMainCtaSubmitting || !isDataPresent,
              }}
              isAuxPanelOpen={showAgentAlex || false}
              auxPanel={
                showAgentAlex ? (
                  <AgentAlex onClose={handleAgentAlexClose} />
                ) : null
              }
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
    </div>
  );
};

export default React.memo(ConsultantNotes);
