import React from "react";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import { defaultIcons } from "../../../assets/images/consultantNotesIcons";
import { setClinicalAssessmentPlan } from "../../../redux/ipd/consultantNotesSlice";
import { isEmptyRichText } from "../../../components/PDFGenerator";
import dayjs from "dayjs";
import { defaultIcons as defaultAssetIcons } from "../../../assets/images/icons";
import useClinicalAssessmentController from "./useClinicalAssessmentController";

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

const ClinicalAssessment = (props) => {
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
    <RichTextEditWrapper
      readOnly={!isEditable}
      showToolbar={isEditable}
      showActionBtns={isEditable}
      showVoiceAI={true}
      showMicrophone={true}
      showMagicPenGif={true}
      voiceAiIcon={defaultAssetIcons.voiceAiIcon}
      onVoiceAIRecordingComplete={handleAIRecordingComplete}
      title="Clinical Assessment & Plan"
      width="100%"
      icon={defaultIcons[`${sectionData?.id}Pc`]}
      containerClass="wrapper-class"
      showAutoFill={hasClinicalAssessmentPlanInLastConsultantNote}
      autoFillTitle={
        hasClinicalAssessmentPlanInLastConsultantNote
          ? `Autofill From Prev. Consultant Notes (${dayjs(
              prevConsultantNote?.consultationNotes?.date
            ).format("DD MMM YYYY")}, ${dayjs(
              prevConsultantNote?.consultationNotes?.time,
              "HH:mm:ss"
            ).format("hh:mm A")})`
          : "No previous consultant notes available"
      }
      onAutoFill={handleAutofill}
      initialValue={
        !isEmptyRichText(clinicalAssessmentPlan)
          ? clinicalAssessmentPlan
          : [
              {
                type: "paragraph",
                children: [{ text: "" }],
              },
            ]
      }
      onChange={(newValue) => {
        dispatch(setClinicalAssessmentPlan(newValue));
      }}
      placeholder={
        "Enter clinical assessment & plan like patient's condition and management steps"
      }
      showTempButtons={true}
      onSave={() => {}}
      onErase={() => {
        dispatch(
          setClinicalAssessmentPlan([
            {
              type: "paragraph",
              children: [{ text: "" }],
            },
          ])
        );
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
  );
};

export default ClinicalAssessment;
