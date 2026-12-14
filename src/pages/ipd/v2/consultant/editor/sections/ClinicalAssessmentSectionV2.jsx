/**
 * Clinical Assessment & Plan section of the v2 Consultant Notes form. Behaviour comes from
 * useClinicalAssessmentController (shared with legacy ClinicalAssessment.jsx); the input stays the
 * legacy remote RichTextEditWrapper (bridge), framed by a kit FormSection. Every remote prop is the
 * legacy one (templates, autofill label and undo, Voice AI, erase, placeholder) except two
 * presentation-only props: the legacy section icon (the FormSection chip replaces it) and the
 * legacy "wrapper-class" container class.
 */
import React from "react";
import dayjs from "dayjs";
import { createRemoteComponent } from "../../../../../../shared/remoteComponents";
import { isEmptyRichText } from "../../../../../../components/PDFGenerator";
import { setClinicalAssessmentPlan } from "../../../../../../redux/ipd/consultantNotesSlice";
import { defaultIcons as defaultAssetIcons } from "../../../../../../assets/images/icons";
import useClinicalAssessmentController from "../../../../consultantNotes/useClinicalAssessmentController";
import EditorSection from "./EditorSection";
import { editorSectionIcon } from "../editorIcons";

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

export const CLINICAL_ASSESSMENT_TITLE = "Clinical Assessment & Plan";

export default function ClinicalAssessmentSectionV2(props) {
  const {
    isEditable,
    sectionData,
    clinicalAssessmentPlan,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    dispatch,
    prevConsultantNote,
    hasClinicalAssessmentPlanInLastConsultantNote,
    normalizedTemplates,
    templatesLoading,
    handleTemplateSelected,
    handleAddTemplate,
    handleUpdateTemplate,
    handleDeleteTemplate,
    refreshTemplates,
    handleAutofill,
    handleAIRecordingComplete,
  } = useClinicalAssessmentController(props);

  return (
    <EditorSection id={sectionData?.id} title={CLINICAL_ASSESSMENT_TITLE} icon={editorSectionIcon(sectionData)} bridge>
      <RichTextEditWrapper
        readOnly={!isEditable}
        showToolbar={isEditable}
        showActionBtns={isEditable}
        showVoiceAI={true}
        showMicrophone={true}
        showMagicPenGif={true}
        voiceAiIcon={defaultAssetIcons.voiceAiIcon}
        onVoiceAIRecordingComplete={handleAIRecordingComplete}
        title={CLINICAL_ASSESSMENT_TITLE}
        width="100%"
        containerClass=""
        showAutoFill={hasClinicalAssessmentPlanInLastConsultantNote}
        autoFillTitle={
          hasClinicalAssessmentPlanInLastConsultantNote
            ? `Autofill From Prev. Consultant Notes (${dayjs(prevConsultantNote?.consultationNotes?.date).format("DD MMM YYYY")}, ${dayjs(
                prevConsultantNote?.consultationNotes?.time,
                "HH:mm:ss",
              ).format("hh:mm A")})`
            : "No previous consultant notes available"
        }
        onAutoFill={handleAutofill}
        initialValue={!isEmptyRichText(clinicalAssessmentPlan) ? clinicalAssessmentPlan : [{ type: "paragraph", children: [{ text: "" }] }]}
        onChange={(newValue) => {
          dispatch(setClinicalAssessmentPlan(newValue));
        }}
        placeholder={"Enter clinical assessment & plan like patient's condition and management steps"}
        showTempButtons={true}
        onSave={() => {}}
        onErase={() => {
          dispatch(setClinicalAssessmentPlan([{ type: "paragraph", children: [{ text: "" }] }]));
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
        isDataPresent={!isEmptyRichText(clinicalAssessmentPlan)}
        newAutoFillTextToAppend={autoFillTextToAppend}
        setNewAutoFillTextToAppend={setAutoFillTextToAppend}
      />
    </EditorSection>
  );
}
