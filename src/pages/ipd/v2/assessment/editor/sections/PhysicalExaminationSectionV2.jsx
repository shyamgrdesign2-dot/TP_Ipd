/**
 * Physical Examination section (v2). Behaviour: usePhysicalExaminationController (shared with the
 * legacy PhysicalExamination.jsx, also used by Discharge Summary).
 * Legacy: CollapsibleWrapper (collapsible when isCollapsible || isEditable, open) > children in
 * config order: "examinations" (ExaminationSection), "vitals" (Vitals), "others" (remote rich
 * text: templates, Voice AI when the patient and admission ids exist, erase), then `children`.
 * v2: EditorSection > parts in the same order with dashed dividers; vitals and the examination
 * choices are kit fields, the rich text editors stay the remote editor (bridge), same props.
 */
import React from "react";
import { createRemoteComponent } from "../../../../../../shared/remoteComponents";
import { defaultIcons as assessmentsIcons } from "../../../../../../assets/images/assessmentIcons/index";
import { defaultIcons as assetIcons } from "../../../../../../assets/images/icons";
import { isEmptyRichText } from "../../../../../../utils/utils";
import usePhysicalExaminationController from "../../../../assessmentForm/usePhysicalExaminationController";
import EditorSection, { RemoteEditorFrame, SectionParts } from "./EditorSection";
import ExaminationPartV2 from "./ExaminationPartV2";
import VitalsPartV2 from "./VitalsPartV2";
import { editorSectionIcon } from "../editorIcons";

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

export default function PhysicalExaminationSectionV2(props) {
  const {
    physicalExaminationOthersData,
    physicalExaminationProvisionalDiagnosisData,
    vitalsData,
    checkExaminationDataPresent,
    isEditable,
    sectionData,
    children,
    isCollapsible,
    patientDetails,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    handleOthersChange,
    physicalExamTemplates,
    physicalExamTemplatesLoading,
    handlePhysicalExamTemplateSelected,
    handlePhysicalExamAddTemplate,
    handlePhysicalExamUpdateTemplate,
    handlePhysicalExamDeleteTemplate,
    refreshPhysicalExamTemplates,
    handleAIRecordingComplete,
  } = usePhysicalExaminationController(props);

  const renderOthers = (data) => {
    if (!isEditable && isEmptyRichText(physicalExaminationOthersData)) return null;
    return (
      <RemoteEditorFrame key={data.id}>
        <RichTextEditWrapper
          readOnly={!isEditable}
          showToolbar={isEditable}
          showActionBtns={isEditable}
          title={data?.title}
          width={isEditable ? "100%" : "fit-content"}
          icon={assessmentsIcons[`${data?.id}Pc`]}
          showAutoFill={false}
          containerClass={`ipdpe-others-section ${!isEditable ? "ipd-wrapper-class-readonly" : ""}`}
          showVoiceAI={isEditable && patientDetails?.details?.id && patientDetails?.admissionId}
          showMicrophone={true}
          voiceAiIcon={assetIcons.voiceAiIcon}
          onVoiceAIRecordingComplete={handleAIRecordingComplete}
          templates={physicalExamTemplates}
          templateType="entries"
          showTempButtons={true}
          onTemplate={refreshPhysicalExamTemplates}
          onTemplateSelected={handlePhysicalExamTemplateSelected}
          addTemplate={handlePhysicalExamAddTemplate}
          updateTemplate={handlePhysicalExamUpdateTemplate}
          onDeleteTemplateClicked={handlePhysicalExamDeleteTemplate}
          loading={physicalExamTemplatesLoading}
          onChange={handleOthersChange}
          initialValue={
            physicalExaminationOthersData?.length
              ? physicalExaminationOthersData
              : [
                  {
                    type: "paragraph",
                    children: [{ text: "" }],
                  },
                ]
          }
          placeholder={"Enter any other examination findings not covered above"}
          onSave={() => {}}
          onErase={() => {
            handleOthersChange([
              {
                type: "paragraph",
                children: [{ text: "" }],
              },
            ]);
            setAutoFillTextToAppend(["clear"]);
          }}
          newAutoFillTextToAppend={autoFillTextToAppend}
          setNewAutoFillTextToAppend={setAutoFillTextToAppend}
          isDataPresent={!isEmptyRichText(physicalExaminationOthersData)}
        />
      </RemoteEditorFrame>
    );
  };

  const hasAnyVitalValue = !!vitalsData && Object.values(vitalsData).some((value) => value !== null && value !== undefined && value !== "");
  if (
    !isEditable &&
    !checkExaminationDataPresent &&
    !hasAnyVitalValue &&
    isEmptyRichText(physicalExaminationOthersData) &&
    isEmptyRichText(physicalExaminationProvisionalDiagnosisData)
  )
    return null;

  return (
    <EditorSection
      id={sectionData?.id}
      title={sectionData?.title}
      icon={editorSectionIcon(sectionData)}
      collapsible={Boolean(isCollapsible || isEditable)}
    >
      <SectionParts>
        {(sectionData?.children || []).map((item) => {
          switch (item?.id) {
            case "examinations":
              return <ExaminationPartV2 key={item.id} {...props} sectionData={item} />;
            case "vitals":
              return <VitalsPartV2 key={item.id} {...props} sectionData={item} />;
            case "others":
              return renderOthers(item);
            default:
              return null;
          }
        })}
        {children || null}
      </SectionParts>
    </EditorSection>
  );
}
