/**
 * Findings section of the v2 Progress Notes form. Behaviour comes from useFindingsController
 * (shared with legacy Findings.jsx); the input stays the legacy remote RichTextEditWrapper
 * (bridge), framed by a kit FormSection titled exactly as the legacy card
 * ("Findings (Systemic Examination)"). Remote props match the legacy view except the legacy
 * section icon.
 */
import React from "react";
import { createRemoteComponent } from "../../../../../../shared/remoteComponents";
import { isEmptyRichText } from "../../../../../../utils/utils";
import { defaultIcons as defaultAssetIcons } from "../../../../../../assets/images/icons";
import useFindingsController from "../../../../progressNotes/useFindingsController";
import EditorSection from "./EditorSection";
import { editorSectionIcon } from "../editorIcons";

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

export const FINDINGS_TITLE = "Findings (Systemic Examination)";

export default function FindingsSectionV2(props) {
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
    <EditorSection id={sectionData?.id} title={FINDINGS_TITLE} icon={editorSectionIcon(sectionData)} bridge>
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
        title={FINDINGS_TITLE}
        width="100%"
        showAutoFill={hasfindingsInLastProgressNote}
        autoFillTitle={
          hasfindingsInLastProgressNote
            ? `Autofill From Prev. Progress Notes (${new Date(prevProgressNote?.createdAt).toLocaleDateString()}, ${new Date(
                prevProgressNote?.createdAt,
              ).toLocaleTimeString()})`
            : "No previous progress notes available"
        }
        onAutoFill={handleAutofill}
        containerClass=""
        initialValue={findings?.length > 0 ? findings : [{ type: "paragraph", children: [{ text: "" }] }]}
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
    </EditorSection>
  );
}
