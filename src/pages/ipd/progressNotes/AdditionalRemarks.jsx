import React from "react";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import { defaultIcons } from "../../../assets/images/indices";
import {
  formatDateToShortMonthYear,
  isEmptyRichText,
} from "../../../utils/utils";
import { defaultIcons as defaultAssetIcons } from "../../../assets/images/icons";
import useAdditionalRemarksController from "./useAdditionalRemarksController";

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

const AdditionalRemarks = (props) => {
  // Behaviour (templates, autofill, Voice AI, erase) lives in useAdditionalRemarksController.
  const {
    isEditable,
    sectionData,
    patientDetails,
    additionalRemarks,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    prevProgressNote,
    hasAdditionalRemarksInLastProgressNote,
    normalizedTemplates,
    templatesLoading,
    handleTemplateSelected,
    handleAddTemplate,
    handleUpdateTemplate,
    handleDeleteTemplate,
    refreshTemplates,
    handleAutofill,
    handleAIRecordingComplete,
    handleChange,
    handleErase,
  } = useAdditionalRemarksController(props);

  return (
    <RichTextEditWrapper
      readOnly={!isEditable}
      showToolbar={isEditable}
      showActionBtns={isEditable}
      showVoiceAI={
        isEditable && patientDetails?.details?.id && patientDetails?.admissionId
      }
      showMicrophone={true}
      voiceAiIcon={defaultAssetIcons.voiceAiIcon}
      onVoiceAIRecordingComplete={handleAIRecordingComplete}
      title="Additional Remarks"
      width="100%"
      icon={defaultIcons[`${sectionData?.id}Pc`]}
      showAutoFill={isEditable && hasAdditionalRemarksInLastProgressNote}
      opdDate={
        prevProgressNote?.createdAt
          ? formatDateToShortMonthYear(prevProgressNote?.createdAt || "")
          : null
      }
      autoFillTitle={
        hasAdditionalRemarksInLastProgressNote
          ? `Autofill From Prev. Progress Notes (${new Date(
              prevProgressNote?.createdAt
            ).toLocaleDateString()}, ${new Date(
              prevProgressNote?.createdAt
            ).toLocaleTimeString()})`
          : "No previous profress notes available"
      }
      onAutoFill={handleAutofill}
      containerClass={`${!isEditable ? "ipd-wrapper-class-readonly" : ""}`}
      initialValue={
        additionalRemarks?.length > 0
          ? additionalRemarks
          : [
              {
                type: "paragraph",
                children: [{ text: "" }],
              },
            ]
      }
      onChange={handleChange}
      placeholder={"Enter additional remarks if any"}
      showTempButtons={true}
      onSave={() => {}}
      onErase={handleErase}
      onTemplate={refreshTemplates}
      onTemplateSelected={handleTemplateSelected}
      addTemplate={handleAddTemplate}
      updateTemplate={handleUpdateTemplate}
      onDeleteTemplateClicked={handleDeleteTemplate}
      loading={templatesLoading}
      templates={normalizedTemplates}
      templateType="entries"
      newAutoFillTextToAppend={autoFillTextToAppend}
      setNewAutoFillTextToAppend={setAutoFillTextToAppend}
      isDataPresent={!isEmptyRichText(additionalRemarks)}
    />
  );
};

export default AdditionalRemarks;
