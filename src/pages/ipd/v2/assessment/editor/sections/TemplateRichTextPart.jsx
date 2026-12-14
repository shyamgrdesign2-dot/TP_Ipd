/**
 * TemplateRichTextPart: one clinical rich text field of Treatment Plan or Additional Notes (v2).
 * The legacy views (TreatmentPlan.jsx renderImmediateManagement / renderDesiredOutcome /
 * renderPreventiveActions, NoteSection.jsx renderSpecialInstructions / renderDischargeCriteria)
 * each rendered the remote RichTextEditWrapper with the SAME prop set; only the field key, title,
 * template bundle, Voice AI handler, placeholder and autofill state differ. This part passes that
 * identical prop set (bridge: remote rich text input with templates and Voice AI), so the remote
 * receives exactly what legacy sent. All values and handlers come from the shared controllers.
 */
import React from "react";
import { createRemoteComponent } from "../../../../../../shared/remoteComponents";
import { defaultIcons as assessmentsIcons } from "../../../../../../assets/images/assessmentIcons/index";
import { defaultIcons } from "../../../../../../assets/images/icons";
import { isEmptyRichText } from "../../../../../../utils/utils";
import { RemoteEditorFrame } from "./EditorSection";

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

const EMPTY_PARAGRAPH = () => [
  {
    type: "paragraph",
    children: [{ text: "" }],
  },
];

export default function TemplateRichTextPart({
  data,
  fieldKey,
  value,
  isEditable,
  template,
  onVoiceAIRecordingComplete,
  placeholder,
  handleOthersChange,
  autoFillTextToAppend,
  setAutoFillTextToAppend,
  remoteKey,
}) {
  if (!isEditable && isEmptyRichText(value)) return null;
  return (
    <RemoteEditorFrame kind={fieldKey}>
      <RichTextEditWrapper
        key={remoteKey}
        readOnly={!isEditable}
        showToolbar={isEditable}
        showActionBtns={isEditable}
        showVoiceAI={true}
        showMicrophone={true}
        showMagicPenGif={true}
        voiceAiIcon={defaultIcons.voiceAiIcon}
        onVoiceAIRecordingComplete={onVoiceAIRecordingComplete}
        title={data?.title}
        width={isEditable ? "100%" : "fit-content"}
        icon={assessmentsIcons[`${data?.id}Pc`]}
        showAutoFill={false}
        containerClass={`wrapper-class ${!isEditable ? "ipd-wrapper-class-readonly" : ""}`}
        opdDate="15 Jun 2025"
        templates={template.templates}
        templateType="entries"
        showTempButtons={true}
        onTemplate={template.refreshTemplates}
        onTemplateSelected={template.handleTemplateSelected}
        addTemplate={template.handleAddTemplate}
        updateTemplate={template.handleUpdateTemplate}
        onDeleteTemplateClicked={template.handleDeleteTemplate}
        loading={template.templatesLoading}
        onChange={(next) => handleOthersChange(next, fieldKey)}
        initialValue={value ? value : EMPTY_PARAGRAPH()}
        placeholder={placeholder}
        onSave={() => {}}
        onErase={() => {
          handleOthersChange(EMPTY_PARAGRAPH(), fieldKey);
          setAutoFillTextToAppend(["clear"]);
        }}
        newAutoFillTextToAppend={autoFillTextToAppend}
        setNewAutoFillTextToAppend={setAutoFillTextToAppend}
        isDataPresent={!isEmptyRichText(value)}
      />
    </RemoteEditorFrame>
  );
}
