import React from "react";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import { defaultIcons as assessmentsIcons } from "../../../assets/images/assessmentIcons/index";
import { isEmptyRichText } from "../../../utils/utils";
import { defaultIcons } from "../../../assets/images/icons";
import useTreatmentPlanController from "./useTreatmentPlanController";

const CollapsibleWrapper = createRemoteComponent("CollapsibleWrapper");
const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

const TreatmentPlan = (props) => {
  const {
    isEditable,
    sectionData,
    treatmentPlanData,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    autoFillTextToAppendPreventiveActions,
    setAutoFillTextToAppendPreventiveActions,
    autoFillTextToAppendDesiredOutcome,
    setAutoFillTextToAppendDesiredOutcome,
    handleOthersChange,
    immediateManagementTemplate,
    desiredOutcomeTemplate,
    preventiveActionsTemplate,
    handleAIRecordingCompleteImmediateManagement,
    handleAIRecordingCompletePreventiveActions,
    handleAIRecordingCompleteDesiredOutcome,
  } = useTreatmentPlanController(props);

  const renderChildren = () => {
    return sectionData?.children?.map((item) => {
      return (
        <React.Fragment key={item.id}>
          {(() => {
            switch (item?.id) {
              case "immediateManagement":
                return renderImmediateManagement(item);
              case "desiredOutcome":
                return renderDesiredOutcome(item);
              case "preventiveActions":
                return renderPreventiveActions(item);
              default:
                return null;
            }
          })()}
        </React.Fragment>
      );
    });
  };
  const renderImmediateManagement = (data) => {
    if (!isEditable && isEmptyRichText(treatmentPlanData?.immediateManagement))
      return null;

    return (
      <RichTextEditWrapper
        readOnly={!isEditable}
        showToolbar={isEditable}
        showActionBtns={isEditable}
        showVoiceAI={true}
        showMicrophone={true}
        showMagicPenGif={true}
        voiceAiIcon={defaultIcons.voiceAiIcon}
        onVoiceAIRecordingComplete={
          handleAIRecordingCompleteImmediateManagement
        }
        title={data?.title}
        width={isEditable ? "100%" : "fit-content"}
        icon={assessmentsIcons[`${data?.id}Pc`]}
        showAutoFill={false}
        containerClass={`wrapper-class ${
          !isEditable ? "ipd-wrapper-class-readonly" : ""
        }`}
        opdDate="15 Jun 2025"
        templates={immediateManagementTemplate.templates}
        templateType="entries"
        showTempButtons={true}
        onTemplate={immediateManagementTemplate.refreshTemplates}
        onTemplateSelected={immediateManagementTemplate.handleTemplateSelected}
        addTemplate={immediateManagementTemplate.handleAddTemplate}
        updateTemplate={immediateManagementTemplate.handleUpdateTemplate}
        onDeleteTemplateClicked={
          immediateManagementTemplate.handleDeleteTemplate
        }
        loading={immediateManagementTemplate.templatesLoading}
        onChange={(data) => handleOthersChange(data, "immediateManagement")}
        initialValue={
          treatmentPlanData?.immediateManagement
            ? treatmentPlanData?.immediateManagement
            : [
                {
                  type: "paragraph",
                  children: [{ text: "" }],
                },
              ]
        }
        placeholder={
          "Enter immediate management like emergency interventions or initial treatment" // TODO: INTEL - PLACEHOLDERS CAN ALSO BECOME DYNAMIC
        }
        onSave={() => {}}
        onErase={() => {
          handleOthersChange(
            [
              {
                type: "paragraph",
                children: [{ text: "" }],
              },
            ],
            "immediateManagement"
          );
          setAutoFillTextToAppend(["clear"]);
        }}
        newAutoFillTextToAppend={autoFillTextToAppend}
        setNewAutoFillTextToAppend={setAutoFillTextToAppend}
        isDataPresent={!isEmptyRichText(treatmentPlanData?.immediateManagement)}
      />
    );
  };
  const renderPreventiveActions = (data) => {
    if (!isEditable && isEmptyRichText(treatmentPlanData?.preventiveActions))
      return null;
    return (
      <RichTextEditWrapper
        readOnly={!isEditable}
        showToolbar={isEditable}
        showActionBtns={isEditable}
        showVoiceAI={true}
        showMicrophone={true}
        showMagicPenGif={true}
        voiceAiIcon={defaultIcons.voiceAiIcon}
        onVoiceAIRecordingComplete={handleAIRecordingCompletePreventiveActions}
        title={data?.title}
        width={isEditable ? "100%" : "fit-content"}
        icon={assessmentsIcons[`${data?.id}Pc`]}
        showAutoFill={false}
        containerClass={`wrapper-class ${
          !isEditable ? "ipd-wrapper-class-readonly" : ""
        }`}
        opdDate="15 Jun 2025"
        templates={preventiveActionsTemplate.templates}
        templateType="entries"
        showTempButtons={true}
        onTemplate={preventiveActionsTemplate.refreshTemplates}
        onTemplateSelected={preventiveActionsTemplate.handleTemplateSelected}
        addTemplate={preventiveActionsTemplate.handleAddTemplate}
        updateTemplate={preventiveActionsTemplate.handleUpdateTemplate}
        onDeleteTemplateClicked={preventiveActionsTemplate.handleDeleteTemplate}
        loading={preventiveActionsTemplate.templatesLoading}
        onChange={(data) => handleOthersChange(data, "preventiveActions")}
        initialValue={
          treatmentPlanData?.preventiveActions
            ? treatmentPlanData?.preventiveActions
            : [
                {
                  type: "paragraph",
                  children: [{ text: "" }],
                },
              ]
        }
        placeholder={
          "Enter preventive actions like medications, interventions, or follow-up plans"
        }
        onSave={() => {}}
        onErase={() => {
          handleOthersChange(
            [
              {
                type: "paragraph",
                children: [{ text: "" }],
              },
            ],
            "preventiveActions"
          );
          setAutoFillTextToAppendPreventiveActions(["clear"]);
        }}
        newAutoFillTextToAppend={autoFillTextToAppendPreventiveActions}
        setNewAutoFillTextToAppend={setAutoFillTextToAppendPreventiveActions}
        isDataPresent={!isEmptyRichText(treatmentPlanData?.preventiveActions)}
      />
    );
  };

  const renderDesiredOutcome = (data) => {
    if (!isEditable && isEmptyRichText(treatmentPlanData?.desiredOutcome))
      return null;
    return (
      <RichTextEditWrapper
        readOnly={!isEditable}
        showToolbar={isEditable}
        showActionBtns={isEditable}
        showVoiceAI={true}
        showMicrophone={true}
        showMagicPenGif={true}
        voiceAiIcon={defaultIcons.voiceAiIcon}
        onVoiceAIRecordingComplete={handleAIRecordingCompleteDesiredOutcome}
        title={data?.title}
        width={isEditable ? "100%" : "fit-content"}
        icon={assessmentsIcons[`${data?.id}Pc`]}
        showAutoFill={false}
        containerClass={`wrapper-class ${
          !isEditable ? "ipd-wrapper-class-readonly" : ""
        }`}
        opdDate="15 Jun 2025"
        templates={desiredOutcomeTemplate.templates}
        templateType="entries"
        showTempButtons={true}
        onTemplate={desiredOutcomeTemplate.refreshTemplates}
        onTemplateSelected={desiredOutcomeTemplate.handleTemplateSelected}
        addTemplate={desiredOutcomeTemplate.handleAddTemplate}
        updateTemplate={desiredOutcomeTemplate.handleUpdateTemplate}
        onDeleteTemplateClicked={desiredOutcomeTemplate.handleDeleteTemplate}
        loading={desiredOutcomeTemplate.templatesLoading}
        onChange={(data) => handleOthersChange(data, "desiredOutcome")}
        initialValue={
          treatmentPlanData?.desiredOutcome
            ? treatmentPlanData?.desiredOutcome
            : [
                {
                  type: "paragraph",
                  children: [{ text: "" }],
                },
              ]
        }
        placeholder={
          "Enter desired outcome like expected recovery, complications, or follow-up plans"
        }
        onSave={() => {}}
        onErase={() => {
          handleOthersChange(
            [
              {
                type: "paragraph",
                children: [{ text: "" }],
              },
            ],
            "desiredOutcome"
          );
          setAutoFillTextToAppendDesiredOutcome(["clear"]);
        }}
        newAutoFillTextToAppend={autoFillTextToAppendDesiredOutcome}
        setNewAutoFillTextToAppend={setAutoFillTextToAppendDesiredOutcome}
        isDataPresent={!isEmptyRichText(treatmentPlanData?.desiredOutcome)}
      />
    );
  };

  if (
    !isEditable &&
    isEmptyRichText(treatmentPlanData?.desiredOutcome) &&
    isEmptyRichText(treatmentPlanData?.preventiveActions) &&
    isEmptyRichText(treatmentPlanData?.immediateManagement)
  )
    return null;

  return (
    <>
      <CollapsibleWrapper
        title={sectionData?.title}
        data-testid={sectionData?.id}
        icon={assessmentsIcons[`${sectionData?.id}PcDark`]}
        collapsible={isEditable}
        width={"100%"}
        className={`collapsible-wrapper-class ${
          isEditable ? "" : "collapsible-wrapper-class-readonly"
        }`}
        defaultOpen
      >
        {renderChildren()}
      </CollapsibleWrapper>
    </>
  );
};

export default TreatmentPlan;
