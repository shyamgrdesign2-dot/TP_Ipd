/**
 * Additional Remarks section of the v2 Consultant Notes form. Behaviour comes from
 * useAdditionalRemarksController (shared with legacy AdditionalRemarks.jsx); the input stays the
 * legacy remote RichTextEditWrapper (bridge), framed by a kit FormSection. Every remote prop is the
 * legacy one except the legacy section icon and the "wrapper-class" container class
 * (presentation only).
 */
import React from "react";
import dayjs from "dayjs";
import { createRemoteComponent } from "../../../../../../shared/remoteComponents";
import { isEmptyRichText } from "../../../../../../components/PDFGenerator";
import { setAdditionalRemarks } from "../../../../../../redux/ipd/consultantNotesSlice";
import { defaultIcons as defaultAssetIcons } from "../../../../../../assets/images/icons";
import useAdditionalRemarksController from "../../../../consultantNotes/useAdditionalRemarksController";
import EditorSection from "./EditorSection";
import { editorSectionIcon } from "../editorIcons";

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

export const ADDITIONAL_REMARKS_TITLE = "Additional Remarks";

export default function AdditionalRemarksSectionV2(props) {
  const {
    isEditable,
    sectionData,
    additionalRemarks,
    dispatch,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    prevConsultantNote,
    hasAdditionalRemarksInLastConsultantNote,
    normalizedTemplates,
    templatesLoading,
    handleTemplateSelected,
    handleAddTemplate,
    handleUpdateTemplate,
    handleDeleteTemplate,
    refreshTemplates,
    handleAutofill,
    handleAIRecordingComplete,
  } = useAdditionalRemarksController(props);

  return (
    <EditorSection id={sectionData?.id} title={ADDITIONAL_REMARKS_TITLE} icon={editorSectionIcon(sectionData)} bridge>
      <RichTextEditWrapper
        readOnly={!isEditable}
        showToolbar={isEditable}
        showActionBtns={isEditable}
        showVoiceAI={true}
        showMicrophone={true}
        showMagicPenGif={true}
        voiceAiIcon={defaultAssetIcons.voiceAiIcon}
        onVoiceAIRecordingComplete={handleAIRecordingComplete}
        title={ADDITIONAL_REMARKS_TITLE}
        width="100%"
        showAutoFill={hasAdditionalRemarksInLastConsultantNote}
        autoFillTitle={
          hasAdditionalRemarksInLastConsultantNote
            ? `Autofill From Prev. Consultant Notes (${dayjs(prevConsultantNote?.consultationNotes?.date).format("DD MMM YYYY")}, ${dayjs(
                prevConsultantNote?.consultationNotes?.time,
                "HH:mm:ss",
              ).format("hh:mm A")})`
            : "No previous consultant notes available"
        }
        onAutoFill={handleAutofill}
        containerClass=""
        initialValue={additionalRemarks?.length > 0 ? additionalRemarks : [{ type: "paragraph", children: [{ text: "" }] }]}
        onChange={(newValue) => {
          dispatch(setAdditionalRemarks(newValue));
        }}
        placeholder={"Enter additional remarks if any"}
        showTempButtons={true}
        onSave={() => {}}
        onErase={() => {
          dispatch(setAdditionalRemarks([{ type: "paragraph", children: [{ text: "" }] }]));
          setAutoFillTextToAppend(["clear"]);
        }}
        onTemplate={refreshTemplates}
        onTemplateSelected={handleTemplateSelected}
        addTemplate={handleAddTemplate}
        updateTemplate={handleUpdateTemplate}
        onDeleteTemplateClicked={handleDeleteTemplate}
        loading={templatesLoading}
        templates={normalizedTemplates}
        templateType="entries"
        isDataPresent={!isEmptyRichText(additionalRemarks)}
        newAutoFillTextToAppend={autoFillTextToAppend}
        setNewAutoFillTextToAppend={setAutoFillTextToAppend}
      />
    </EditorSection>
  );
}
