import React, { Suspense } from "react";
import "./styles.scss";
import { Button, Drawer } from "antd";
import BasicInfo from "./BasicInfo";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import PhysicalExamination from "./PhysicalExamination";
import FunctionalAssessment from "./FunctionalAssessment";
import TreatmentPlan from "./TreatmentPlan";
import NoteSection from "./NoteSection";
import useAssessmentsFormController from "./useAssessmentsFormController";
import BackConfirmationModal from "../../../components/BackConfirmationModal";
import ProvisionalDiagnosisWrapper from "./provisinalDiagnosisWrapper";
import dayjs from "dayjs";
import FullPageLoader from "../../vaccination/components/Loader";
import FilledByCards from "../otNotes/components/FilledByCards";
import GlobalVoiceAI from "../components/GlobalVoiceAI";
import AgentAlexVoicePanel from "../components/AgentAlexVoicePanel";
import AgentAlexSnapRxPanel from "../components/AgentAlexSnapRxPanel";
import IPDSnapRx from "../snapRx/SnapRx";


const LayoutWithMenu = createRemoteComponent("LayoutWithMenu");
const Customization = createRemoteComponent("Customization");
const FilledByCard = createRemoteComponent("FilledByCard");

const AssessmentsForm = (props) => {
  const {
    hasAnyData,
    patientDetails,
    isEditable,
    setShowCustomisationDrawer,
    showCustomisationDrawer,
    isLoading,
    isMainCtaSubmitting,
    open,
    assessments,
    profile,
    filledDate,
    setFilledDate,
    filledAtTime,
    setFilledAtTime,
    selectedTimePeriod,
    handleTimePeriodChange,
    modelData,
    setModelData,
    isCustomModuleSection,
    renderCustomModuleComponent,
    renderCustomModulesFooter,
    handleCustomModuleRenamed,
    handleCustomModuleDeleted,
    assessmentData,
    isBackModalOpen,
    setIsBackModalOpen,
    reqData,
    handleDefaultClick,
    handleSaveCustomization,
    handleMainCtaClick,
    handleBackConfirmation,
    activeAssistantPanel,
    setActiveAssistantPanel,
    handleAIRecordingComplete,
    handleCustomisationDrawerClose,
  } = useAssessmentsFormController();


  const renderSections = (data) => {
    if (isCustomModuleSection(data)) {
      return renderCustomModuleComponent(data);
    }

    switch (data?.id) {
      case "basicInfo":
        return (
          <BasicInfo
            {...props}
            sectionData={data}
            isEditable={isEditable}
            patientDetails={patientDetails}
          />
        );
      case "physicalExamination":
        return (
          <PhysicalExamination
            {...props}
            sectionData={data}
            patientDetails={patientDetails}
          />
        );
      case "functionalAssessment":
        return (
          <FunctionalAssessment
            {...props}
            sectionData={data}
            patientDetails={patientDetails}
          />
        );
      case "provisionalDiagnosis":
        return (
          <ProvisionalDiagnosisWrapper
            {...props}
            sectionData={data}
            patientDetails={patientDetails}
          />
        );
      case "treatmentPlan":
        return (
          <TreatmentPlan
            {...props}
            sectionData={data}
            patientDetails={patientDetails}
          />
        );
      case "additionalNotes":
        return (
          <NoteSection
            {...props}
            sectionData={data}
            patientDetails={patientDetails}
          />
        );
      default:
        return null;
    }
  };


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
    const { createdByName, createdByRole, createdAt, updates } =
      assessmentData?.assessmentsFilledByData || {};
    const normalizedUpdates = Array.isArray(updates) ? updates : [];
    if (!Array.isArray(updates)) {
      console.warn(
        "[AssessmentsForm] Expected updates to be an array but received:",
        updates,
        "Full assessmentsFilledByData:",
        assessmentData?.assessmentsFilledByData
      );
    }
    const latestUpdatedAt = assessmentData.assessmentsData?.date || new Date();
    const latestUpdatedAtTime =
      assessmentData.assessmentsData?.time || new Date();
    return (
      <div
        className={`ipd-generic-form-container ${
          !isEditable ? "ipd-assessments-readable-container" : ""
        }`}
      >
        {latestUpdatedAt && (
          <FilledByCard
            showBeing={!latestUpdatedAt}
            filledBy={
              assessmentData.assessmentsFilledByData?.createdByName || ""
            }
            filledOnText={"Created At:"}
            role={assessmentData.assessmentsFilledByData?.createdByRole || ""}
            showFilledOnDate={true}
            selectedDate={latestUpdatedAt}
            selectedTime={latestUpdatedAtTime}
          />
        )}
        {assessments.length > 0
          ? assessments.map((item) => {
              return (
                <React.Fragment key={item.id}>
                  {renderSections(item)}
                </React.Fragment>
              );
            })
          : null}
        <FilledByCards
          updates={
            normalizedUpdates.length
              ? [normalizedUpdates[normalizedUpdates.length - 1]]
              : []
          }
          createdByRole={createdByRole}
          createdByName={createdByName}
          createdAt={createdAt}
          containerClassName={"assessment-form-filled-by-cards-container"}
        />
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

  if (!isEditable && !hasAnyData) return null;

  return (
    <div className="afipd-generic-form-container">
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
          >
            {open && assessments && (
              <LayoutWithMenu
                onCustomiseClick={() => setShowCustomisationDrawer(true)}
                key="assessment"
                title={"Admission Assessment"}
                mainCta={{
                  handler: handleMainCtaClick,
                  title: isLoading ? "Saving..." : "Save",
                  disabled: isLoading || isMainCtaSubmitting,
                }}
                items={assessments}
                renderSection={renderSections}
                renderTopSection={renderFilledBySection}
                onRequestClose={() => {
                  setIsBackModalOpen(true);
                }}
                headerOffset={72}
                renderBottomSection={renderBottomSection}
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
          onClose={handleCustomisationDrawerClose}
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

export default AssessmentsForm;
