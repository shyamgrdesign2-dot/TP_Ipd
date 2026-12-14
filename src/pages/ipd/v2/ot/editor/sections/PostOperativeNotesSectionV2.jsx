/**
 * Post Operative Notes section of the v2 OT Notes form. Behaviour comes from
 * usePostOperativeNotesController (shared with legacy PostOperativeNotes.jsx):
 *   Post-op Destination      ward picker (ward filters from the In-Patients slice, loaded by the
 *                            page controller); change -> handlePostOpDestinationChange(data, value).
 *   Additional Instructions  legacy remote RichTextEditWrapper (bridge) with the same props.
 * Only enabled fields render, in config order. Read-only rules kept from legacy: the section
 * hides when nothing is recorded; the destination shows as "Label: value"; empty instructions
 * hide.
 */
import React from "react";
import { FieldGrid, InlineFacts, SelectField } from "../../../kit";
import { createRemoteComponent } from "../../../../../../shared/remoteComponents";
import { hasNoData, isEmptyRichText } from "../../../../../../utils/utils";
import { defaultIcons as defaultAssetIcons } from "../../../../../../assets/images/icons";
import usePostOperativeNotesController from "../../../../otNotes/usePostOperativeNotesController";
import { buildWardOptions } from "../../../../otNotes/otNotesHelpers";
import { otSectionIcon } from "../otEditorIcons";
import EditorSection, { RemoteRichTextField } from "./EditorSection";

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

export default function PostOperativeNotesSectionV2(props) {
  const {
    isEditable,
    sectionData,
    postOperativeNotes,
    autoFillTextToAppend,
    wards,
    handlePostOpDestinationChange,
    patientId,
    admissionId,
    additionalInstructionsValue,
    handleAdditionalInstructionsOnChange,
    additionalInstructionsTemplate,
    handleAdditionalInstructionsOnErase,
    handleSetAutoFillTextToAppend,
    handleAIRecordingComplete,
  } = usePostOperativeNotesController(props);

  if (!sectionData) return null;
  if (!isEditable && hasNoData(postOperativeNotes)) return null;

  const renderDestination = (data) => {
    if (!isEditable) {
      return <InlineFacts key={data.id} items={[{ label: data.title, value: props.postOperativeNotes?.[data.id] }]} />;
    }
    const options = buildWardOptions(wards, (item) => item.name);
    return (
      <FieldGrid key={data.id} columns={3}>
        <SelectField
          label={data?.title}
          options={options}
          value={postOperativeNotes?.[data?.id]?.value || ""}
          placeholder={data?.placeholder}
          searchable={options.length > 7}
          onChange={(next) => handlePostOpDestinationChange(data, next)}
        />
      </FieldGrid>
    );
  };

  const renderInstructions = (data) => {
    if (!isEditable && isEmptyRichText(postOperativeNotes?.[data?.id])) return null;
    const templateHandlers = data?.id === "additionalInstructions" ? additionalInstructionsTemplate : null;
    return (
      <RemoteRichTextField key={data.id} label={data?.title} fieldId={data?.id}>
        <RichTextEditWrapper
          readOnly={!isEditable}
          showToolbar={isEditable}
          showActionBtns={isEditable}
          title={data?.title}
          data-testid={data?.id}
          width="100%"
          showAutoFill={false}
          containerClass="wrapper-class"
          showVoiceAI={isEditable && patientId && admissionId}
          showMicrophone={true}
          voiceAiIcon={defaultAssetIcons.voiceAiIcon}
          onVoiceAIRecordingComplete={handleAIRecordingComplete}
          onErase={handleAdditionalInstructionsOnErase}
          newAutoFillTextToAppend={autoFillTextToAppend[data?.id]}
          setNewAutoFillTextToAppend={handleSetAutoFillTextToAppend}
          templates={templateHandlers?.templates}
          templateType={templateHandlers ? "entries" : undefined}
          showTempButtons={isEditable && !!templateHandlers}
          onTemplate={templateHandlers?.refreshTemplates}
          onTemplateSelected={templateHandlers?.handleTemplateSelected}
          addTemplate={templateHandlers?.handleAddTemplate}
          updateTemplate={templateHandlers?.handleUpdateTemplate}
          onDeleteTemplateClicked={templateHandlers?.handleDeleteTemplate}
          loading={templateHandlers?.templatesLoading}
          onChange={handleAdditionalInstructionsOnChange}
          initialValue={additionalInstructionsValue}
          onSave={() => {}}
          placeholder={data?.placeholder}
        />
      </RemoteRichTextField>
    );
  };

  const fields = (sectionData?.children || []).filter((item) => item.enabled);

  return (
    <EditorSection id={sectionData?.id} title={sectionData?.title} icon={otSectionIcon(sectionData)} collapsible={isEditable}>
      {fields.map((item) => {
        switch (item?.id) {
          case "postOpDestination":
            return renderDestination(item);
          case "additionalInstructions":
            return renderInstructions(item);
          default:
            return null;
        }
      })}
    </EditorSection>
  );
}
