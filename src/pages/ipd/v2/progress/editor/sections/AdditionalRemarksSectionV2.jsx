/**
 * Additional Remarks section of the v2 Progress Notes form. Behaviour comes from
 * useAdditionalRemarksController (shared with legacy AdditionalRemarks.jsx); the input stays the
 * legacy remote RichTextEditWrapper (bridge), framed by a kit FormSection. Remote props match
 * the legacy view except the legacy section icon and readonly container class.
 */
import React from "react";
import { createRemoteComponent } from "../../../../../../shared/remoteComponents";
import { formatDateToShortMonthYear, isEmptyRichText } from "../../../../../../utils/utils";
import { defaultIcons as defaultAssetIcons } from "../../../../../../assets/images/icons";
import useAdditionalRemarksController from "../../../../progressNotes/useAdditionalRemarksController";
import EditorSection from "./EditorSection";
import { editorSectionIcon } from "../editorIcons";

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

export const ADDITIONAL_REMARKS_TITLE = "Additional Remarks";

export default function AdditionalRemarksSectionV2(props) {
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
    <EditorSection id={sectionData?.id} title={ADDITIONAL_REMARKS_TITLE} icon={editorSectionIcon(sectionData)} bridge>
      <RichTextEditWrapper
        readOnly={!isEditable}
        showToolbar={isEditable}
        showActionBtns={isEditable}
        showVoiceAI={isEditable && patientDetails?.details?.id && patientDetails?.admissionId}
        showMicrophone={true}
        voiceAiIcon={defaultAssetIcons.voiceAiIcon}
        onVoiceAIRecordingComplete={handleAIRecordingComplete}
        title={ADDITIONAL_REMARKS_TITLE}
        width="100%"
        showAutoFill={isEditable && hasAdditionalRemarksInLastProgressNote}
        opdDate={prevProgressNote?.createdAt ? formatDateToShortMonthYear(prevProgressNote?.createdAt || "") : null}
        autoFillTitle={
          hasAdditionalRemarksInLastProgressNote
            ? `Autofill From Prev. Progress Notes (${new Date(prevProgressNote?.createdAt).toLocaleDateString()}, ${new Date(
                prevProgressNote?.createdAt,
              ).toLocaleTimeString()})`
            : "No previous profress notes available"
        }
        onAutoFill={handleAutofill}
        containerClass=""
        initialValue={additionalRemarks?.length > 0 ? additionalRemarks : [{ type: "paragraph", children: [{ text: "" }] }]}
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
    </EditorSection>
  );
}
