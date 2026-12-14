import React from "react";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import { defaultIcons } from "../../../assets/images/indices";
import {
  formatDateToShortMonthYear,
  isEmptyRichText,
} from "../../../utils/utils";
import { defaultIcons as defaultAssetIcons } from "../../../assets/images/icons";
import useChiefComplaintController from "./useChiefComplaintController";

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

const ChiefComplaint = (props) => {
  // Behaviour (templates, autofill, Voice AI, erase) lives in useChiefComplaintController.
  const {
    isEditable,
    sectionData,
    patientDetails,
    chiefComplaint,
    prevProgressNote,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    editorResetKey,
    normalizedTemplates,
    templatesLoading,
    handleTemplateSelected,
    handleAddTemplate,
    handleUpdateTemplate,
    handleDeleteTemplate,
    refreshTemplates,
    handleAutoFill,
    handleAIRecordingComplete,
    hasChiefComplaintInLastProgressNote,
    handleErase,
    handleChange,
  } = useChiefComplaintController(props);

  if (!isEditable && !chiefComplaint?.length) return null;

  return (
    <RichTextEditWrapper
      readOnly={!isEditable}
      showToolbar={isEditable}
      showActionBtns={isEditable}
      templates={normalizedTemplates}
      templateType="entries"
      title={sectionData?.title}
      data-testid={sectionData?.id}
      width={isEditable ? "100%" : "fit-content"}
      key={`chief-complaint-editor-${editorResetKey}`}
      showVoiceAI={
        isEditable && patientDetails?.details?.id && patientDetails?.admissionId
      }
      showMicrophone={true}
      voiceAiIcon={defaultAssetIcons.voiceAiIcon}
      onVoiceAIRecordingComplete={handleAIRecordingComplete}
      initialValue={
        chiefComplaint?.length > 0
          ? chiefComplaint
          : [
              {
                type: "paragraph",
                children: [{ text: "" }],
              },
            ]
      }
      placeholder={
        "Enter chief complaint like patient's main symptoms or presenting problem"
      }
      icon={defaultIcons[`${sectionData?.id}Pc`]}
      showAutoFill={isEditable && hasChiefComplaintInLastProgressNote}
      autoFillTitle={
        hasChiefComplaintInLastProgressNote
          ? `Autofill From Prev. Progress Notes (${new Date(
              prevProgressNote?.createdAt
            ).toLocaleDateString()}, ${new Date(
              prevProgressNote?.createdAt
            ).toLocaleTimeString()})`
          : "No previous profress notes available"
      }
      containerClass={`${!isEditable ? "ipd-wrapper-class-readonly" : ""}`}
      opdDate={
        prevProgressNote?.createdAt
          ? formatDateToShortMonthYear(prevProgressNote?.createdAt || "")
          : null
      }
      showTempButtons={true}
      onSave={() => {}}
      onErase={handleErase}
      onTemplate={refreshTemplates}
      onTemplateSelected={handleTemplateSelected}
      addTemplate={handleAddTemplate}
      updateTemplate={handleUpdateTemplate}
      onDeleteTemplateClicked={handleDeleteTemplate}
      loading={templatesLoading}
      onChange={handleChange}
      onAutoFill={handleAutoFill}
      newAutoFillTextToAppend={autoFillTextToAppend}
      setNewAutoFillTextToAppend={setAutoFillTextToAppend}
      isDataPresent={!isEmptyRichText(chiefComplaint)}
    />
  );
};

export default ChiefComplaint;
