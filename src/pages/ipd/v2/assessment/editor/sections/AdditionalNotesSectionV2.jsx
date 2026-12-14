/**
 * Additional Notes section (v2). Behaviour: useNoteSectionController (shared with the legacy
 * NoteSection.jsx: per-field templates, Voice AI, change and erase handlers).
 * Legacy: CollapsibleWrapper (collapsible while editable, open) > specialInstructions and
 * dischargeCriteria remote rich text editors, in config order (keyed by title, as legacy).
 * v2: EditorSection > the same editors (TemplateRichTextPart, identical remote props).
 */
import React from "react";
import { isEmptyRichText } from "../../../../../../utils/utils";
import useNoteSectionController from "../../../../assessmentForm/useNoteSectionController";
import EditorSection, { SectionParts } from "./EditorSection";
import TemplateRichTextPart from "./TemplateRichTextPart";
import { editorSectionIcon } from "../editorIcons";

export const NOTE_PLACEHOLDERS = Object.freeze({
  specialInstructions: "Enter Special Instructions, Precautions or Additional Notes",
  dischargeCriteria: "Enter discharge criteria like stable vitals, afebrile status etc",
});

export default function AdditionalNotesSectionV2(props) {
  const {
    isEditable,
    sectionData,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    autoFillTextToAppendDischargeCriteria,
    setAutoFillTextToAppendDischargeCriteria,
    additionalNotesData,
    handleOthersChange,
    specialInstructionsTemplate,
    dischargeCriteriaTemplate,
    handleAIRecordingCompleteSpecialInstructions,
    handleAIRecordingCompleteDischargeCriteria,
  } = useNoteSectionController(props);

  const fields = {
    specialInstructions: {
      template: specialInstructionsTemplate,
      onVoiceAIRecordingComplete: handleAIRecordingCompleteSpecialInstructions,
      autoFillTextToAppend,
      setAutoFillTextToAppend,
    },
    dischargeCriteria: {
      template: dischargeCriteriaTemplate,
      onVoiceAIRecordingComplete: handleAIRecordingCompleteDischargeCriteria,
      autoFillTextToAppend: autoFillTextToAppendDischargeCriteria,
      setAutoFillTextToAppend: setAutoFillTextToAppendDischargeCriteria,
    },
  };

  if (!isEditable && isEmptyRichText(additionalNotesData?.dischargeCriteria) && isEmptyRichText(additionalNotesData?.specialInstructions)) return null;

  return (
    <EditorSection id={sectionData?.id} title={sectionData?.title} icon={editorSectionIcon(sectionData)} collapsible={Boolean(isEditable)}>
      <SectionParts>
        {(sectionData?.children || []).map((item) => {
          const field = fields[item?.id];
          if (!field) return null;
          return (
            <TemplateRichTextPart
              key={item.id}
              remoteKey={item?.title}
              data={item}
              fieldKey={item.id}
              value={additionalNotesData?.[item.id]}
              isEditable={isEditable}
              placeholder={NOTE_PLACEHOLDERS[item.id]}
              handleOthersChange={handleOthersChange}
              {...field}
            />
          );
        })}
      </SectionParts>
    </EditorSection>
  );
}
