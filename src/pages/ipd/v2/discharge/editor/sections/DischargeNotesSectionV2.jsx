/**
 * Discharge Notes section of the v2 Discharge Summary editor.
 * Legacy (DischargeNotes.jsx): remote CollapsibleWrapper > per child, in modelData order:
 *   dischargeVitals       Vitals (assessmentForm, formName "dischargeSummary", editable)
 *   patientCondition      remote RichTextEditWrapper (templates "entries", Voice AI when ids
 *                         resolve, erase resets to an empty paragraph)
 *   dischargeMedications  CurrentMedications (isDischargeSummary; medicine search / CPOE)
 * v2: kit FormSection > parts with dashed dividers. All three stay the legacy components
 * (bridges: vitals with BMI / ranges, rich text input, medicine search picker) with the SAME
 * props; values and handlers come from useDischargeNotesController.
 */
import React from "react";
import useDischargeNotesController from "../../../../dischargeSummary/components/useDischargeNotesController";
import Vitals from "../../../../assessmentForm/Vitals";
import CurrentMedications from "../../../../assessmentForm/CurrentMedications";
import { defaultIcons as dischargeSummaryIcons } from "../../../../../../assets/images/indices";
import { defaultIcons as defaultAssetIcons } from "../../../../../../assets/images/icons";
import { isEmptyRichText } from "../../../../../../utils/utils";
import { setPatientCondition } from "../../../../../../redux/ipd/dischargeSummarySlice";
import EditorSection, { RemoteEditorFrame, SectionParts } from "./EditorSection";
import { RichTextEditWrapper } from "./remote";

export default function DischargeNotesSectionV2({ icon, ...props }) {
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
    if (!isEditable && isEmptyRichText(dischargeSummaryData?.patientCondition)) return null;
    return (
      <RemoteEditorFrame key={data.id} kind="patient-condition">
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
          initialValue={!isEmptyRichText(dischargeSummaryData?.patientCondition) ? dischargeSummaryData?.patientCondition : EMPTY_RICH_TEXT_VALUE}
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
      </RemoteEditorFrame>
    );
  };

  return (
    <EditorSection id={sectionData?.id} title={sectionData?.title} icon={icon} collapsible={isEditable}>
      <SectionParts>
        {sectionData?.children?.map((item) => {
          switch (item?.id) {
            case "dischargeVitals":
              return (
                <RemoteEditorFrame key={item.id} kind="vitals">
                  <Vitals isEditable={true} {...props} formName="dischargeSummary" sectionData={item} />
                </RemoteEditorFrame>
              );
            case "patientCondition":
              return renderPatientCondition(item);
            case "dischargeMedications":
              return (
                <RemoteEditorFrame key={item.id} kind="picker">
                  <CurrentMedications isDischargeSummary={true} {...props} sectionData={item} />
                </RemoteEditorFrame>
              );
            default:
              return null;
          }
        })}
      </SectionParts>
    </EditorSection>
  );
}
