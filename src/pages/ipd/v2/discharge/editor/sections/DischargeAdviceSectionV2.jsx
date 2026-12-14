/**
 * Discharge Advice section of the v2 Discharge Summary editor.
 * Legacy (DischargeAdvice.jsx): remote CollapsibleWrapper > per child, in modelData order:
 *   diet                remote RichTextEditWrapper (templates "diet", erase) around DietPickerTable
 *   physicalActivities  remote RichTextEditWrapper (templates "physicalActivities", erase)
 *                       around PhysicalActivitiesPickerTable
 *   otherAdvice, warningSigns, preventiveMeasures, emergencyContact
 *                       remote RichTextEditWrapper each (templates "entries", Voice AI when ids
 *                       resolve, erase resets to an empty paragraph and clears the autofill)
 * v2: kit FormSection > parts with dashed dividers. Every part stays the legacy remote editor /
 * domain picker (bridges) with the SAME props as legacy (the four rich text parts share one
 * prop set, as the four legacy render functions did); values, templates, Voice AI handler
 * factory and initial values come from useDischargeAdviceController.
 */
import React from "react";
import useDischargeAdviceController, {
  EMPTY_RICH_TEXT_VALUE,
} from "../../../../dischargeSummary/components/useDischargeAdviceController";
import DietPickerTable from "../../../../../../components/DynamicPickerTable/DietPickerTable";
import PhysicalActivitiesPickerTable from "../../../../../../components/DynamicPickerTable/PhysicalActivitiesPickerTable";
import defaultIcons, { defaultIcons as dischargeSummaryIcons } from "../../../../../../assets/images/indices";
import { defaultIcons as defaultAssetIcons } from "../../../../../../assets/images/icons";
import { isEmptyRichText } from "../../../../../../utils/utils";
import { setDiet, setPhysicalActivities } from "../../../../../../redux/ipd/dischargeSummarySlice";
import EditorSection, { RemoteEditorFrame, SectionParts } from "./EditorSection";
import { RichTextEditWrapper } from "./remote";

const ADVICE_PLACEHOLDER = "Enter details like onset, duration, progression, and associated symptoms";

export default function DischargeAdviceSectionV2({ icon, ...props }) {
  const c = useDischargeAdviceController(props);
  const {
    isEditable,
    sectionData,
    dischargeSummaryData,
    resolvedPatientId,
    resolvedAdmissionId,
    dispatch,
    handleOthersChange,
    dietTemplate,
    physicalActivitiesTemplate,
    getVoiceHandler,
  } = c;

  /* The four rich text parts: field key -> template bundle, autofill state, initial value. */
  const richParts = {
    otherAdvice: {
      template: c.otherAdviceTemplate,
      autoFill: c.autoFillTextToAppendOtherAdvice,
      setAutoFill: c.setAutoFillTextToAppendOtherAdvice,
      initialValue: c.otherAdviceInitialValue,
    },
    warningSigns: {
      template: c.warningSignsTemplate,
      autoFill: c.autoFillTextToAppendWarningSigns,
      setAutoFill: c.setAutoFillTextToAppendWarningSigns,
      initialValue: c.warningSignsInitialValue,
    },
    preventiveMeasures: {
      template: c.preventiveMeasuresTemplate,
      autoFill: c.autoFillTextToAppendPreventiveMeasures,
      setAutoFill: c.setAutoFillTextToAppendPreventiveMeasures,
      initialValue: c.preventiveMeasuresInitialValue,
    },
    emergencyContact: {
      template: c.emergencyContactTemplate,
      autoFill: c.autoFillTextToAppendEmergencyContact,
      setAutoFill: c.setAutoFillTextToAppendEmergencyContact,
      initialValue: c.emergencyContactInitialValue,
    },
  };

  const renderRichPart = (data) => {
    const key = data.id;
    const part = richParts[key];
    if (!isEditable && isEmptyRichText(dischargeSummaryData?.[key])) return null;
    return (
      <RemoteEditorFrame key={key} kind={key}>
        <RichTextEditWrapper
          readOnly={!isEditable}
          showToolbar={isEditable}
          showActionBtns={isEditable}
          templates={part.template.templates}
          templateType="entries"
          title={data?.title}
          width={isEditable ? "100%" : "fit-content"}
          icon={dischargeSummaryIcons[`${data?.id}Pc`]}
          showAutoFill={false}
          containerClass={`wrapper-class ${!isEditable ? "ipd-wrapper-class-readonly" : ""}`}
          opdDate="15 Jun 2025"
          showVoiceAI={isEditable && resolvedPatientId && resolvedAdmissionId}
          showMicrophone={true}
          voiceAiIcon={defaultAssetIcons.voiceAiIcon}
          onVoiceAIRecordingComplete={getVoiceHandler(key, dischargeSummaryData?.[key], (next) => handleOthersChange(next, key), part.setAutoFill)}
          onChange={(next) => handleOthersChange(next, key)}
          initialValue={part.initialValue}
          placeholder={data?.placeholder || ADVICE_PLACEHOLDER}
          onSave={() => {}}
          onErase={() => {
            handleOthersChange(EMPTY_RICH_TEXT_VALUE, key);
            part.setAutoFill(["clear"]);
          }}
          showTempButtons={true}
          onTemplate={part.template.refreshTemplates}
          onTemplateSelected={part.template.handleTemplateSelected}
          addTemplate={part.template.handleAddTemplate}
          updateTemplate={part.template.handleUpdateTemplate}
          onDeleteTemplateClicked={part.template.handleDeleteTemplate}
          loading={part.template.templatesLoading}
          newAutoFillTextToAppend={part.autoFill}
          setNewAutoFillTextToAppend={part.setAutoFill}
          isDataPresent={!isEmptyRichText(part.initialValue)}
        />
      </RemoteEditorFrame>
    );
  };

  return (
    <EditorSection id={sectionData?.id} title={sectionData?.title} icon={icon} collapsible={isEditable}>
      <SectionParts>
        {sectionData?.children?.map((item) => {
          switch (item?.id) {
            case "diet":
              return (
                <RemoteEditorFrame key={item.id} kind="picker">
                  <RichTextEditWrapper
                    readOnly={!isEditable}
                    showToolbar={isEditable}
                    showActionBtns={isEditable}
                    title={item?.title || "Diet"}
                    width="100%"
                    containerClass="wrapper-class ipd-pmh-wrapper-class"
                    icon={defaultIcons[`${item?.id}Pc`]}
                    showAutoFill={false}
                    opdDate="15 Jun 2025"
                    templates={dietTemplate.templates}
                    templateType="diet"
                    showTempButtons={true}
                    onSave={() => {}}
                    onErase={() => {
                      dispatch(setDiet([]));
                    }}
                    onTemplate={dietTemplate.refreshTemplates}
                    onTemplateSelected={dietTemplate.handleTemplateSelected}
                    addTemplate={dietTemplate.handleAddTemplate}
                    updateTemplate={dietTemplate.handleUpdateTemplate}
                    onDeleteTemplateClicked={dietTemplate.handleDeleteTemplate}
                    loading={dietTemplate.templatesLoading}
                    data={dischargeSummaryData?.diet || []}
                    isDataPresent={Array.isArray(dischargeSummaryData?.diet) && dischargeSummaryData.diet.length > 0}
                    renderBody={() => <DietPickerTable isEditable={isEditable} />}
                  />
                </RemoteEditorFrame>
              );
            case "physicalActivities":
              return (
                <RemoteEditorFrame key={item.id} kind="picker">
                  <RichTextEditWrapper
                    readOnly={!isEditable}
                    showToolbar={isEditable}
                    showActionBtns={isEditable}
                    title={item?.title || "Physical Activities"}
                    width="100%"
                    containerClass="wrapper-class ipd-pmh-wrapper-class"
                    icon={defaultIcons[`${item?.id}Pc`]}
                    showAutoFill={false}
                    opdDate="15 Jun 2025"
                    templates={physicalActivitiesTemplate.templates}
                    templateType="physicalActivities"
                    onSave={() => {}}
                    onErase={() => {
                      dispatch(setPhysicalActivities([]));
                    }}
                    showTempButtons={true}
                    onTemplate={physicalActivitiesTemplate.refreshTemplates}
                    onTemplateSelected={physicalActivitiesTemplate.handleTemplateSelected}
                    addTemplate={physicalActivitiesTemplate.handleAddTemplate}
                    updateTemplate={physicalActivitiesTemplate.handleUpdateTemplate}
                    onDeleteTemplateClicked={physicalActivitiesTemplate.handleDeleteTemplate}
                    loading={physicalActivitiesTemplate.templatesLoading}
                    data={dischargeSummaryData?.physicalActivities || []}
                    isDataPresent={Array.isArray(dischargeSummaryData?.physicalActivities) && dischargeSummaryData.physicalActivities.length > 0}
                    renderBody={() => <PhysicalActivitiesPickerTable isEditable={isEditable} />}
                  />
                </RemoteEditorFrame>
              );
            case "otherAdvice":
            case "warningSigns":
            case "preventiveMeasures":
            case "emergencyContact":
              return renderRichPart(item);
            default:
              return null;
          }
        })}
      </SectionParts>
    </EditorSection>
  );
}
