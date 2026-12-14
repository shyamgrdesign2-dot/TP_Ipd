import React from "react";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import { defaultIcons as assessmentsIcons } from "../../../assets/images/assessmentIcons/index";
import { isEmptyRichText } from "../../../utils/utils";
import { defaultIcons } from "../../../assets/images/icons";
import useNoteSectionController from "./useNoteSectionController";

const CollapsibleWrapper = createRemoteComponent("CollapsibleWrapper");
const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

const NoteSection = (props) => {
  const {
    isEditable,
    sectionData,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    autoFillTextToAppendDischargeCriteria,
    setAutoFillTextToAppendDischargeCriteria,
    additionalNotesData,
    handleOthersChange,
    specialInstructionsTemplate,
    dischargeCriteriaTemplate,
    handleAIRecordingCompleteSpecialInstructions,
    handleAIRecordingCompleteDischargeCriteria,
  } = useNoteSectionController(props);
  const renderSpecialInstructions = (data) => {
    if (
      !isEditable &&
      isEmptyRichText(additionalNotesData?.specialInstructions)
    )
      return null;
    return (
      <RichTextEditWrapper
        key={data?.title}
        readOnly={!isEditable}
        showToolbar={isEditable}
        showActionBtns={isEditable}
        showVoiceAI={true}
        showMicrophone={true}
        showMagicPenGif={true}
        voiceAiIcon={defaultIcons.voiceAiIcon}
        onVoiceAIRecordingComplete={
          handleAIRecordingCompleteSpecialInstructions
        }
        title={data?.title}
        width={isEditable ? "100%" : "fit-content"}
        icon={assessmentsIcons[`${data?.id}Pc`]}
        showAutoFill={false}
        containerClass={`wrapper-class ${
          !isEditable ? "ipd-wrapper-class-readonly" : ""
        }`}
        opdDate="15 Jun 2025"
        templates={specialInstructionsTemplate.templates}
        templateType="entries"
        showTempButtons={true}
        onTemplate={specialInstructionsTemplate.refreshTemplates}
        onTemplateSelected={specialInstructionsTemplate.handleTemplateSelected}
        addTemplate={specialInstructionsTemplate.handleAddTemplate}
        updateTemplate={specialInstructionsTemplate.handleUpdateTemplate}
        onDeleteTemplateClicked={
          specialInstructionsTemplate.handleDeleteTemplate
        }
        loading={specialInstructionsTemplate.templatesLoading}
        onChange={(data) => handleOthersChange(data, "specialInstructions")}
        initialValue={
          additionalNotesData?.specialInstructions
            ? additionalNotesData?.specialInstructions
            : [
                {
                  type: "paragraph",
                  children: [{ text: "" }],
                },
              ]
        }
        placeholder={
          "Enter Special Instructions, Precautions or Additional Notes" // TODO: INTEL - PLACEHOLDERS CAN ALSO BECOME DYNAMIC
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
            "specialInstructions"
          );
          setAutoFillTextToAppend(["clear"]);
        }}
        newAutoFillTextToAppend={autoFillTextToAppend}
        setNewAutoFillTextToAppend={setAutoFillTextToAppend}
        isDataPresent={
          !isEmptyRichText(additionalNotesData?.specialInstructions)
        }
      />
    );
  };
  const renderDischargeCriteria = (data) => {
    if (!isEditable && isEmptyRichText(additionalNotesData?.dischargeCriteria))
      return null;
    return (
      <RichTextEditWrapper
        readOnly={!isEditable}
        showToolbar={isEditable}
        key={data?.title}
        showActionBtns={isEditable}
        showVoiceAI={true}
        showMicrophone={true}
        showMagicPenGif={true}
        voiceAiIcon={defaultIcons.voiceAiIcon}
        onVoiceAIRecordingComplete={handleAIRecordingCompleteDischargeCriteria}
        title={data?.title}
        width={isEditable ? "100%" : "fit-content"}
        icon={assessmentsIcons[`${data?.id}Pc`]}
        showAutoFill={false}
        containerClass={`wrapper-class ${
          !isEditable ? "ipd-wrapper-class-readonly" : ""
        }`}
        opdDate="15 Jun 2025"
        templates={dischargeCriteriaTemplate.templates}
        templateType="entries"
        showTempButtons={true}
        onTemplate={dischargeCriteriaTemplate.refreshTemplates}
        onTemplateSelected={dischargeCriteriaTemplate.handleTemplateSelected}
        addTemplate={dischargeCriteriaTemplate.handleAddTemplate}
        updateTemplate={dischargeCriteriaTemplate.handleUpdateTemplate}
        onDeleteTemplateClicked={dischargeCriteriaTemplate.handleDeleteTemplate}
        loading={dischargeCriteriaTemplate.templatesLoading}
        onChange={(data) => handleOthersChange(data, "dischargeCriteria")}
        initialValue={
          additionalNotesData?.dischargeCriteria
            ? additionalNotesData?.dischargeCriteria
            : [
                {
                  type: "paragraph",
                  children: [{ text: "" }],
                },
              ]
        }
        placeholder={
          "Enter discharge criteria like stable vitals, afebrile status etc"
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
            "dischargeCriteria"
          );
          setAutoFillTextToAppendDischargeCriteria(["clear"]);
        }}
        newAutoFillTextToAppend={autoFillTextToAppendDischargeCriteria}
        setNewAutoFillTextToAppend={setAutoFillTextToAppendDischargeCriteria}
        isDataPresent={!isEmptyRichText(additionalNotesData?.dischargeCriteria)}
      />
    );
  };
  const renderChildren = () => {
    return sectionData?.children?.map((item) => {
      switch (item?.id) {
        case "specialInstructions":
          return renderSpecialInstructions(item);
        case "dischargeCriteria":
          return renderDischargeCriteria(item);
        default:
          return null;
      }
    });
  };
  if (
    !isEditable &&
    isEmptyRichText(additionalNotesData?.dischargeCriteria) &&
    isEmptyRichText(additionalNotesData?.specialInstructions)
  )
    return null;
  return (
    <div>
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
    </div>
  );
};

export default NoteSection;
