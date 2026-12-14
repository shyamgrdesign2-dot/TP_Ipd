/**
 * Operative Notes section of the v2 OT Notes form: Operative Findings, Procedures, Additional
 * Notes (titles and placeholders from the section config). Behaviour comes from
 * useOperativeNotesController (shared with legacy OperativeNotes.jsx); each field stays the legacy
 * remote RichTextEditWrapper (bridge: templates, Voice AI, erase) with the same props, presented
 * as a kit Field (form label above, remote header keeps its actions).
 * Read-only rules kept from legacy: the section hides when nothing is recorded, a field hides
 * when its rich text is empty.
 */
import React from "react";
import { createRemoteComponent } from "../../../../../../shared/remoteComponents";
import { hasNoData, isEmptyRichText } from "../../../../../../utils/utils";
import { defaultIcons as defaultAssetIcons } from "../../../../../../assets/images/icons";
import useOperativeNotesController from "../../../../otNotes/useOperativeNotesController";
import { otSectionIcon } from "../otEditorIcons";
import EditorSection, { RemoteRichTextField } from "./EditorSection";

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

export default function OperativeNotesSectionV2(props) {
  const {
    isEditable,
    sectionData,
    operativeNotes,
    autoFillTextToAppend,
    patientId,
    admissionId,
    getReduxKey,
    getFieldValue,
    templateMap,
    getVoiceHandler,
    onChangeMap,
    onEraseMap,
    setAutoFillMap,
    initialValueMap,
  } = useOperativeNotesController(props);

  if (!sectionData) return null;
  if (!isEditable && hasNoData(operativeNotes)) return null;

  const renderField = (data) => {
    const sectionId = data?.id;
    const reduxKey = getReduxKey(sectionId);
    if (!isEditable && isEmptyRichText(operativeNotes?.[reduxKey])) return null;
    const templateHandlers = templateMap[sectionId];
    return (
      <RemoteRichTextField key={sectionId} label={data?.title} fieldId={sectionId}>
        <RichTextEditWrapper
          readOnly={!isEditable}
          showToolbar={isEditable}
          showActionBtns={isEditable}
          title={data?.title}
          width="100%"
          showAutoFill={false}
          onErase={onEraseMap[sectionId]}
          newAutoFillTextToAppend={autoFillTextToAppend[sectionId]}
          setNewAutoFillTextToAppend={setAutoFillMap[sectionId]}
          containerClass="wrapper-class"
          showVoiceAI={isEditable && patientId && admissionId}
          showMicrophone={true}
          voiceAiIcon={defaultAssetIcons.voiceAiIcon}
          onVoiceAIRecordingComplete={getVoiceHandler(sectionId)}
          templates={templateHandlers?.templates}
          templateType={templateHandlers ? "entries" : undefined}
          showTempButtons={isEditable && !!templateHandlers}
          onTemplate={templateHandlers?.refreshTemplates}
          onTemplateSelected={templateHandlers?.handleTemplateSelected}
          addTemplate={templateHandlers?.handleAddTemplate}
          updateTemplate={templateHandlers?.handleUpdateTemplate}
          onDeleteTemplateClicked={templateHandlers?.handleDeleteTemplate}
          loading={templateHandlers?.templatesLoading}
          onChange={onChangeMap[sectionId]}
          initialValue={initialValueMap[sectionId] || getFieldValue(sectionId)}
          placeholder={data?.placeholder}
          onSave={() => {}}
        />
      </RemoteRichTextField>
    );
  };

  return (
    <EditorSection id={sectionData?.id} title={sectionData?.title} icon={otSectionIcon(sectionData)} collapsible={isEditable}>
      {(sectionData?.children || []).map(renderField)}
    </EditorSection>
  );
}
