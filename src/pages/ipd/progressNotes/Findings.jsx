import React from "react";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import { defaultIcons } from "../../../assets/images/indices";
import { isEmptyRichText } from "../../../utils/utils";
import { defaultIcons as defaultAssetIcons } from "../../../assets/images/icons";
import useFindingsController from "./useFindingsController";

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

const Findings = (props) => {
  // Behaviour (templates, autofill, Voice AI, erase) lives in useFindingsController.
  const {
    isEditable,
    sectionData,
    patientDetails,
    findings,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    prevProgressNote,
    hasfindingsInLastProgressNote,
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
  } = useFindingsController(props);

  return (
    <RichTextEditWrapper
      readOnly={!isEditable}
      showToolbar={isEditable}
      showActionBtns={isEditable}
      showVoiceAI={
        isEditable &&
        (patientDetails?.details?.id || patientDetails?.details?.id) &&
        (patientDetails?.admissionId || patientDetails?.admissionId)
      }
      showMicrophone={true}
      voiceAiIcon={defaultAssetIcons.voiceAiIcon}
      onVoiceAIRecordingComplete={handleAIRecordingComplete}
      title="Findings (Systemic Examination)"
      width="100%"
      icon={defaultIcons[`${sectionData?.id}Pc`]}
      showAutoFill={hasfindingsInLastProgressNote}
      autoFillTitle={
        hasfindingsInLastProgressNote
          ? `Autofill From Prev. Progress Notes (${new Date(
              prevProgressNote?.createdAt
            ).toLocaleDateString()}, ${new Date(
              prevProgressNote?.createdAt
            ).toLocaleTimeString()})`
          : "No previous progress notes available"
      }
      onAutoFill={handleAutofill}
      containerClass=""
      initialValue={
        findings?.length > 0
          ? findings
          : [
              {
                type: "paragraph",
                children: [{ text: "" }],
              },
            ]
      }
      onChange={handleChange}
      placeholder={"Enter findings if any"}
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
      isDataPresent={!isEmptyRichText(findings)}
    />
  );
};

export default Findings;
