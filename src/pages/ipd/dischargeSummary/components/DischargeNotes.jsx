import React from "react";
import { createRemoteComponent } from "../../../../shared/remoteComponents";
import { defaultIcons as dischargeSummaryIcons } from "../../../../assets/images/indices";
import "./styles.scss";
import Vitals from "../../assessmentForm/Vitals";
import { isEmptyRichText } from "../../../../utils/utils";
import { setPatientCondition } from "../../../../redux/ipd/dischargeSummarySlice";
import CurrentMedications from "../../assessmentForm/CurrentMedications";
import useDischargeNotesController from "./useDischargeNotesController";
import { defaultIcons as defaultAssetIcons } from "../../../../assets/images/icons";

const CollapsibleWrapper = createRemoteComponent("CollapsibleWrapper");
const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

const DischargeNotes = (props) => {
  const {
    isEditable,
    sectionData,
    dischargeSummaryData,
    dispatch,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    EMPTY_RICH_TEXT_VALUE,
    resolvedPatientId,
    resolvedAdmissionId,
    getCurrentPatientConditionValue,
    normalizedPatientConditionTemplates,
    templatesLoading,
    handlePatientConditionTemplateSelected,
    handlePatientConditionAddTemplate,
    handlePatientConditionUpdateTemplate,
    handlePatientConditionDeleteTemplate,
    refreshPatientConditionTemplates,
    handleAIRecordingComplete,
    handlePatientConditionChange,
  } = useDischargeNotesController(props);

  const renderPatientCondition = (data) => {
    if (!isEditable && isEmptyRichText(dischargeSummaryData?.patientCondition))
      return null;

    return (
      <RichTextEditWrapper
        readOnly={!isEditable}
        showToolbar={isEditable}
        showActionBtns={isEditable}
        title={data?.title}
        width={isEditable ? "100%" : "fit-content"}
        icon={dischargeSummaryIcons[`${data?.id}Pc`]}
        showAutoFill={false}
        containerClass={` ${!isEditable ? "ipd-wrapper-class-readonly" : ""}`}
        opdDate="15 Jun 2025"
        showVoiceAI={isEditable && resolvedPatientId && resolvedAdmissionId}
        showMicrophone={true}
        voiceAiIcon={defaultAssetIcons.voiceAiIcon}
        onVoiceAIRecordingComplete={handleAIRecordingComplete}
        onChange={handlePatientConditionChange}
        initialValue={
          !isEmptyRichText(dischargeSummaryData?.patientCondition)
            ? dischargeSummaryData?.patientCondition
            : EMPTY_RICH_TEXT_VALUE
        }
        placeholder={data?.placeholder || "Enter Patient Condition"}
        templates={normalizedPatientConditionTemplates}
        templateType="entries"
        showTempButtons={true}
        onSave={() => {}}
        onTemplate={refreshPatientConditionTemplates}
        onTemplateSelected={handlePatientConditionTemplateSelected}
        addTemplate={handlePatientConditionAddTemplate}
        updateTemplate={handlePatientConditionUpdateTemplate}
        onDeleteTemplateClicked={handlePatientConditionDeleteTemplate}
        loading={templatesLoading}
        data={getCurrentPatientConditionValue()}
        onErase={() => {
          dispatch(setPatientCondition(EMPTY_RICH_TEXT_VALUE));
          setAutoFillTextToAppend(["clear"]);
        }}
        newAutoFillTextToAppend={autoFillTextToAppend}
        setNewAutoFillTextToAppend={setAutoFillTextToAppend}
        isDataPresent={!isEmptyRichText(dischargeSummaryData?.patientCondition)}
      />
    );
  };

  const renderSection = () => {
    return sectionData?.children?.map((item) => {
      return (
        <React.Fragment key={item.id}>
          {(() => {
            switch (item?.id) {
              case "dischargeVitals":
                return (
                  <Vitals
                    isEditable={true}
                    {...props}
                    formName="dischargeSummary"
                    sectionData={item}
                  />
                );
              case "patientCondition":
                return renderPatientCondition(item);
              case "dischargeMedications":
                return (
                  <CurrentMedications
                    isDischargeSummary={true}
                    {...props}
                    sectionData={item}
                  />
                );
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

export default DischargeNotes;
