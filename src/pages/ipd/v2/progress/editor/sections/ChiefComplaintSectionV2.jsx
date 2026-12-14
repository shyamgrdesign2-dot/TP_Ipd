/**
 * Chief Complaint section of the v2 Progress Notes form. Behaviour comes from
 * useChiefComplaintController (shared with legacy ChiefComplaint.jsx); the input stays the legacy
 * remote RichTextEditWrapper (bridge: templates, autofill with undo, Voice AI, erase), framed by
 * a kit FormSection. Every remote prop matches the legacy view except the legacy section icon
 * and readonly container class (presentation; the FormSection header carries the icon).
 */
import React from "react";
import { createRemoteComponent } from "../../../../../../shared/remoteComponents";
import { formatDateToShortMonthYear, isEmptyRichText } from "../../../../../../utils/utils";
import { defaultIcons as defaultAssetIcons } from "../../../../../../assets/images/icons";
import useChiefComplaintController from "../../../../progressNotes/useChiefComplaintController";
import EditorSection from "./EditorSection";
import { editorSectionIcon } from "../editorIcons";

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

export default function ChiefComplaintSectionV2(props) {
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
    <EditorSection id={sectionData?.id} title={sectionData?.title} icon={editorSectionIcon(sectionData)} bridge>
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
        showVoiceAI={isEditable && patientDetails?.details?.id && patientDetails?.admissionId}
        showMicrophone={true}
        voiceAiIcon={defaultAssetIcons.voiceAiIcon}
        onVoiceAIRecordingComplete={handleAIRecordingComplete}
        initialValue={chiefComplaint?.length > 0 ? chiefComplaint : [{ type: "paragraph", children: [{ text: "" }] }]}
        placeholder={"Enter chief complaint like patient's main symptoms or presenting problem"}
        showAutoFill={isEditable && hasChiefComplaintInLastProgressNote}
        autoFillTitle={
          hasChiefComplaintInLastProgressNote
            ? `Autofill From Prev. Progress Notes (${new Date(prevProgressNote?.createdAt).toLocaleDateString()}, ${new Date(
                prevProgressNote?.createdAt,
              ).toLocaleTimeString()})`
            : "No previous profress notes available"
        }
        containerClass=""
        opdDate={prevProgressNote?.createdAt ? formatDateToShortMonthYear(prevProgressNote?.createdAt || "") : null}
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
    </EditorSection>
  );
}
