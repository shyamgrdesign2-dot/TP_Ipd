import React from "react";
import { message } from "antd";
import { createRemoteComponent } from "../../../../shared/remoteComponents";
import { defaultIcons as dischargeSummaryIcons } from "../../../../assets/images/indices";
import "./styles.scss";
import {
  formatDateToShortMonthYear,
  isEmptyRichText,
} from "../../../../utils/utils";
import {
  setCourseInHospital,
  setChronologicalSummary,
} from "../../../../redux/ipd/dischargeSummarySlice";
import TreatmentGiven from "../../../../components/DynamicPickerTable/TreatmentGiven";
import { greenTick } from "../../../../assets/images/dischargeSummaryIcons";
import useCourseInHospitalController from "./useCourseInHospitalController";
import { defaultIcons as defaultAssetIcons } from "../../../../assets/images/icons";

const CollapsibleWrapper = createRemoteComponent("CollapsibleWrapper");
const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

const CourseInHospital = (props) => {
  const {
    isEditable,
    sectionData,
    chronologicalSummary,
    actualDischargeSummaryData,
    resolvedPatientId,
    resolvedAdmissionId,
    dispatch,
    courseInHospital,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    handleOthersChange,
    getCurrentChronologicalValue,
    handleAIRecordingComplete,
    normalizedChronologicalTemplates,
    templatesLoading,
    handleChronologicalTemplateSelected,
    handleChronologicalAddTemplate,
    handleChronologicalUpdateTemplate,
    handleChronologicalDeleteTemplate,
    refreshChronologicalTemplates,
    getInitialValue,
  } = useCourseInHospitalController(props);

  const showLastUpdatedAt = () => {
    if (!actualDischargeSummaryData?.date) return null;
    return (
      <div className="success-gradient-pill">
        <img src={greenTick} alt="." />
        {`Last Updated on ${formatDateToShortMonthYear(
          actualDischargeSummaryData?.date
        )}`}
      </div>
    );
  };

  const renderChronologicalSummary = (data) => {
    if (!isEditable && isEmptyRichText(chronologicalSummary)) return null;

    return (
      <div className="chronological-summary-wrapper">
        <RichTextEditWrapper
          key={`chronological-summary-${
            Object.keys(chronologicalSummary || {}).length
          }`}
          readOnly={!isEditable}
          showToolbar={isEditable}
          showActionBtns={isEditable}
          title={data?.title}
          width={isEditable ? "100%" : "fit-content"}
          icon={dischargeSummaryIcons[`${data?.id}Pc`]}
          showAutoFill={false}
          containerClass={`wrapper-class ${
            !isEditable ? "ipd-wrapper-class-readonly" : ""
          }`}
          opdDate="15 Jun 2025"
          showVoiceAI={isEditable && resolvedPatientId && resolvedAdmissionId}
          showMicrophone={true}
          voiceAiIcon={defaultAssetIcons.voiceAiIcon}
          onVoiceAIRecordingComplete={handleAIRecordingComplete}
          onChange={(data) => handleOthersChange(data, "chronologicalSummary")}
          initialValue={getInitialValue()}
          placeholder={
            data?.placeholder ||
            "Click 'Generate Chronological Summary' to auto-populate or enter details manually"
          }
          templates={normalizedChronologicalTemplates}
          templateType="entries"
          onSave={() => {}}
          onTemplate={refreshChronologicalTemplates}
          onTemplateSelected={handleChronologicalTemplateSelected}
          addTemplate={handleChronologicalAddTemplate}
          updateTemplate={handleChronologicalUpdateTemplate}
          onDeleteTemplateClicked={handleChronologicalDeleteTemplate}
          loading={templatesLoading}
          data={getCurrentChronologicalValue()}
          showTempButtons={true}
          onErase={() => {
            // Clear the Redux state for chronologicalSummary
            dispatch(setChronologicalSummary([]));
            dispatch(
              setCourseInHospital({
                ...courseInHospital,
                chronologicalSummary: [],
              })
            );
            // Also clear the autoFillTextToAppend for the editor
            setAutoFillTextToAppend(["clear"]);
          }}
          newAutoFillTextToAppend={autoFillTextToAppend}
          setNewAutoFillTextToAppend={setAutoFillTextToAppend}
          headerComponent={showLastUpdatedAt}
        />
      </div>
    );
  };

  const renderTreatmentsGiven = (data) => {
    return <TreatmentGiven sectionData={data} />;
  };

  const renderSection = () => {
    return sectionData?.children?.map((item) => {
      return (
        <React.Fragment key={item.id}>
          {(() => {
            switch (item?.id) {
              case "chronologicalSummary":
                return renderChronologicalSummary(item);
              case "treatmentsGiven":
                return renderTreatmentsGiven(item);
              default:
                return null;
            }
          })()}
        </React.Fragment>
      );
    });
  };

  return (
    <>
      <CollapsibleWrapper
        title={sectionData?.title}
        data-testid={sectionData?.id}
        icon={
          sectionData?.id
            ? dischargeSummaryIcons[`${sectionData.id}Dark`]
            : null
        }
        collapsible={isEditable}
        width={"100%"}
        className={`collapsible-wrapper-class ${
          isEditable ? "" : "collapsible-wrapper-class-readonly"
        }`}
        defaultOpen
      >
        {renderSection()}
      </CollapsibleWrapper>
    </>
  );
};

export default CourseInHospital;
