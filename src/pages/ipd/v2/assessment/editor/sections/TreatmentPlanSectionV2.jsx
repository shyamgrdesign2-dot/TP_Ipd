/**
 * Treatment Plan section (v2). Behaviour: useTreatmentPlanController (shared with the legacy
 * TreatmentPlan.jsx: per-field templates, Voice AI, change and erase handlers).
 * Legacy: CollapsibleWrapper (collapsible while editable, open) > children in config order:
 * immediateManagement, desiredOutcome, preventiveActions (remote rich text each; any other child
 * id, e.g. monitoringPlan, rendered nothing, and still renders nothing here).
 * v2: EditorSection > the same rich text editors (TemplateRichTextPart, identical remote props)
 * in the same order, dashed dividers between them.
 */
import React from "react";
import { isEmptyRichText } from "../../../../../../utils/utils";
import useTreatmentPlanController from "../../../../assessmentForm/useTreatmentPlanController";
import EditorSection, { SectionParts } from "./EditorSection";
import TemplateRichTextPart from "./TemplateRichTextPart";
import { editorSectionIcon } from "../editorIcons";

export const TREATMENT_PLACEHOLDERS = Object.freeze({
  immediateManagement: "Enter immediate management like emergency interventions or initial treatment",
  preventiveActions: "Enter preventive actions like medications, interventions, or follow-up plans",
  desiredOutcome: "Enter desired outcome like expected recovery, complications, or follow-up plans",
});

export default function TreatmentPlanSectionV2(props) {
  const {
    isEditable,
    sectionData,
    treatmentPlanData,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    autoFillTextToAppendPreventiveActions,
    setAutoFillTextToAppendPreventiveActions,
    autoFillTextToAppendDesiredOutcome,
    setAutoFillTextToAppendDesiredOutcome,
    handleOthersChange,
    immediateManagementTemplate,
    desiredOutcomeTemplate,
    preventiveActionsTemplate,
    handleAIRecordingCompleteImmediateManagement,
    handleAIRecordingCompletePreventiveActions,
    handleAIRecordingCompleteDesiredOutcome,
  } = useTreatmentPlanController(props);

  const fields = {
    immediateManagement: {
      template: immediateManagementTemplate,
      onVoiceAIRecordingComplete: handleAIRecordingCompleteImmediateManagement,
      autoFillTextToAppend,
      setAutoFillTextToAppend,
    },
    desiredOutcome: {
      template: desiredOutcomeTemplate,
      onVoiceAIRecordingComplete: handleAIRecordingCompleteDesiredOutcome,
      autoFillTextToAppend: autoFillTextToAppendDesiredOutcome,
      setAutoFillTextToAppend: setAutoFillTextToAppendDesiredOutcome,
    },
    preventiveActions: {
      template: preventiveActionsTemplate,
      onVoiceAIRecordingComplete: handleAIRecordingCompletePreventiveActions,
      autoFillTextToAppend: autoFillTextToAppendPreventiveActions,
      setAutoFillTextToAppend: setAutoFillTextToAppendPreventiveActions,
    },
  };

  if (
    !isEditable &&
    isEmptyRichText(treatmentPlanData?.desiredOutcome) &&
    isEmptyRichText(treatmentPlanData?.preventiveActions) &&
    isEmptyRichText(treatmentPlanData?.immediateManagement)
  )
    return null;

  return (
    <EditorSection id={sectionData?.id} title={sectionData?.title} icon={editorSectionIcon(sectionData)} collapsible={Boolean(isEditable)}>
      <SectionParts>
        {(sectionData?.children || []).map((item) => {
          const field = fields[item?.id];
          if (!field) return null;
          return (
            <TemplateRichTextPart
              key={item.id}
              data={item}
              fieldKey={item.id}
              value={treatmentPlanData?.[item.id]}
              isEditable={isEditable}
              placeholder={TREATMENT_PLACEHOLDERS[item.id]}
              handleOthersChange={handleOthersChange}
              {...field}
            />
          );
        })}
      </SectionParts>
    </EditorSection>
  );
}
