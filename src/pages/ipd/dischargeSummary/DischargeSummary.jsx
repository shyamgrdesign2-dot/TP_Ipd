import React, { Suspense } from "react";
import "../assessmentForm/styles.scss";
import "./styles.scss";
import { Button, Drawer } from "antd";
import { createRemoteComponent } from "../../../shared/remoteComponents.js";
import BackConfirmationModal from "../../../components/BackConfirmationModal.js";
import FullPageLoader from "../../vaccination/components/Loader.js";
import PatientInformation from "./components/PatientInformation.jsx";
import DiagnosisAndSurgery from "./components/DiagnosisAndSurgery.jsx";
import PatientHistory from "./components/PatientHistory.jsx";
import PhysicalExamination from "../assessmentForm/PhysicalExamination.jsx";
import FunctionalAssessment from "../assessmentForm/FunctionalAssessment.jsx";
import CourseInHospital from "./components/CourseInHospital.jsx";
import DischargeNotes from "./components/DischargeNotes.jsx";
import DischargeAdvice from "./components/DischargeAdvice.jsx";
import FollowUp from "./components/FollowUp.jsx";
import { defaultIcons } from "../../../assets/images/icons/index.js";
import DrawerWrapper from "../components/DrawerWrapper/DrawerWrapper.jsx";
import OtNotesTimeline from "../otNotes/OtNotesTimeline.jsx";
import { otNotesIcons } from "../../../assets/images/indices/index.js";
import GlobalVoiceAI from "../components/GlobalVoiceAI.jsx";
import AgentAlexVoicePanel from "../components/AgentAlexVoicePanel.jsx";
import AgentAlexSnapRxPanel from "../components/AgentAlexSnapRxPanel.jsx";
import useDischargeSummaryController from "./useDischargeSummaryController";

const LayoutWithMenu = createRemoteComponent("LayoutWithMenu");
const Customization = createRemoteComponent("Customization");
const FilledByCard = createRemoteComponent("FilledByCard");
const GenericCard = createRemoteComponent("GenericCard");
const CollapsibleWrapper = createRemoteComponent("CollapsibleWrapper");

const DischargeSummary = (props) => {
  const {
    patientDetails,
    isBackModalOpen,
    setIsBackModalOpen,
    open,
    showCustomisationDrawer,
    setShowCustomisationDrawer,
    activeAssistantPanel,
    setActiveAssistantPanel,
    isMainCtaSubmitting,
    isEditable,
    dischargeSummaryState,
    assessmentData,
    modelData,
    setModelData,
    showPhysicalExaminationDrawer,
    showFunctionalAssessmentDrawer,
    sectionData,
    isCustomModuleSection,
    renderCustomModuleComponent,
    renderCustomModulesFooter,
    handleCustomModuleRenamed,
    handleCustomModuleDeleted,
    reqData,
    handleDefaultClick,
    handleAddEditPhysicalExamination,
    handleAddEditFunctionalAssessment,
    handleAddEditOtNotes,
    handleDigitizationSuccess,
    handleAIRecordingComplete,
    handleSaveCustomization,
    handleMainCtaClick,
    onMenuItemClick,
    handleCustomisationDrawerClose,
    handleBackConfirm,
  } = useDischargeSummaryController();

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
            case "patientInformation":
              return <PatientInformation {...props} sectionData={data} />;
            case "diagnosisAndSurgery":
              return <DiagnosisAndSurgery {...props} sectionData={data} />;
            case "patientHistory":
              return <PatientHistory {...props} sectionData={data} />;
            case "physicalExamination":
              return (
                <div
                  className="flex-column-gap-16"
                  key={`${JSON.stringify(
                    assessmentData?.physicalExaminationOthersData
                  )}-${JSON.stringify(
                    assessmentData?.physicalExaminationBasicData
                  )}-${JSON.stringify(assessmentData?.vitalsData)}`}
                >
                  <PhysicalExamination
                    isEditable={false}
                    {...props}
                    sectionData={data}
                    isDischargeSummary={true}
                    isCollapsible={true}
                  >
                    <div onClick={() => handleAddEditPhysicalExamination(data)}>
                      <GenericCard
                        icon={defaultIcons.editIcon}
                        title={"Add/Edit Physical Examination"}
                      />
                    </div>
                  </PhysicalExamination>
                </div>
              );
            case "functionalAssessment":
              return (
                <div
                  className="flex-column-gap-16"
                  key={JSON.stringify(assessmentData?.functionalAssessmentData)}
                >
                  <FunctionalAssessment
                    isEditable={false}
                    isCollapsible={true}
                    {...props}
                    sectionData={data}
                    hideBorder={true}
                    showAddEditButton={true}
                    onAddEditClick={() =>
                      handleAddEditFunctionalAssessment(data)
                    }
                  />
                </div>
              );
            case "courseInHospital":
              return (
                <CourseInHospital
                  {...props}
                  sectionData={data}
                  patientId={patientDetails?.details?.id}
                  admissionId={patientDetails?.admissionId}
                />
              );
            case "otNotes":
              return (
                <div className="flex-column-gap-16">
                  <CollapsibleWrapper
                    title={data?.title}
                    data-testid={data?.id}
                    icon={otNotesIcons[`${data?.id}PcDark`]}
                    collapsible={isEditable}
                    width={"100%"}
                    className={`collapsible-wrapper-class ${
                      isEditable ? "" : "collapsible-wrapper-class-readonly"
                    }`}
                    defaultOpen
                  >
                    <div className="flex-column-gap-16">
                      <OtNotesTimeline isLiteMode={true} />
                      <div onClick={handleAddEditOtNotes}>
                        <GenericCard
                          icon={defaultIcons.editIcon}
                          title={"Add New OT Notes"}
                        />
                      </div>
                    </div>
                  </CollapsibleWrapper>
                </div>
              );
            case "dischargeNotes":
              return (
                <DischargeNotes
                  {...props}
                  sectionData={data}
                  patientId={patientDetails?.details?.id}
                  admissionId={patientDetails?.admissionId}
                />
              );
            case "dischargeAdvice":
              return (
                <DischargeAdvice
                  {...props}
                  sectionData={data}
                  patientId={patientDetails?.details?.id}
                  admissionId={patientDetails?.admissionId}
                />
              );
            case "followUp":
              return (
                <FollowUp
                  {...props}
                  sectionData={data}
                  patientId={patientDetails?.details?.id}
                  admissionId={patientDetails?.admissionId}
                />
              );
            // case "preparedBy":
            //   return <PreparedBy {...props} sectionData={data} />;
            default:
              return <></>;
          }
        })()}
      </div>
    );
  };


  const renderHeaderSection = () => {
    return (
      <div className="ipd-filled-by-card-container">
        {dischargeSummaryState.currentDischargeSummaryFilledByDetails
          ?.createdByName && (
          <FilledByCard
            showBeing={
              !dischargeSummaryState.currentDischargeSummaryFilledByDetails
                ?.createdAt
            }
            filledBy={
              dischargeSummaryState.currentDischargeSummaryFilledByDetails
                ?.createdByName || ""
            }
            role={
              dischargeSummaryState.currentDischargeSummaryFilledByDetails
                ?.createdByRole || ""
            }
            showFilledOnDate={true}
            selectedDate={
              dischargeSummaryState.currentDischargeSummaryFilledByDetails
                ?.createdAt || ""
            }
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
        {modelData?.length > 0
          ? modelData.map((item) => {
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
            schemaKey="DISCHARGED_SUMMARY"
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

  if (
    !Object.keys(dischargeSummaryState?.actualDischargeSummaryData || {})
      ?.length
  ) {
    return <FullPageLoader />;
  }
  // Early return if essential data is missing to prevent undefined errors
  if (!patientDetails && isEditable) {
    return <FullPageLoader />;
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
            className={`ipd-generic-form-container ipd-editable-discharge-summary-with-readonly-elements ${
              !isEditable ? "ipd-assessments-readable-container" : ""
            }`}
            style={{ "--backgroundColor": isEditable ? "#fff" : "#FFFFFF80" }}
          >
            {open && modelData?.length > 0 && (
              <LayoutWithMenu
                onCustomiseClick={() => setShowCustomisationDrawer(true)}
                key="dischargeSummary"
                title={"Discharge Summary"}
                mainCta={{
                  handler: handleMainCtaClick,
                  title: isMainCtaSubmitting ? "Saving..." : "Save",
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
        onConfirm={handleBackConfirm}
      />
      {showPhysicalExaminationDrawer && (
        <DrawerWrapper
          width={"100%"}
          open={showPhysicalExaminationDrawer}
          onClose={handleAddEditPhysicalExamination}
          title="Physical Examination"
          saveButtonText="Save"
          onSave={handleAddEditPhysicalExamination}
        >
          <PhysicalExamination
            {...props}
            isEditable={true}
            sectionData={sectionData}
            showCollapsibleWrapper={false}
          />
        </DrawerWrapper>
      )}
      {showFunctionalAssessmentDrawer && (
        <DrawerWrapper
          width={"100%"}
          open={showFunctionalAssessmentDrawer}
          onClose={handleAddEditFunctionalAssessment}
          title="Functional Assessment"
          saveButtonText="Save"
          onSave={handleAddEditFunctionalAssessment}
        >
          <FunctionalAssessment
            showCollapsibleWrapper={false}
            {...props}
            isEditable={true}
            sectionData={sectionData}
          />
        </DrawerWrapper>
      )}
    </div>
  );
};

export default DischargeSummary;