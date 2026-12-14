/**
 * Course in Hospital section of the v2 Discharge Summary editor.
 * Legacy (CourseInHospital.jsx): remote CollapsibleWrapper > per child, in modelData order:
 *   chronologicalSummary  remote RichTextEditWrapper (templates "entries", Voice AI when the
 *                         patient and admission ids resolve, erase clears both redux stores,
 *                         "Last Updated on <date>" pill), remounted when the generated summary
 *                         changes size
 *   treatmentsGiven       TreatmentGiven (DynamicPickerTable)
 * v2: kit FormSection > parts with dashed dividers. Both parts stay the legacy remote editor /
 * domain picker (bridges) with the SAME props; values and handlers come from
 * useCourseInHospitalController (shared with the legacy view).
 */
import React from "react";
import useCourseInHospitalController from "../../../../dischargeSummary/components/useCourseInHospitalController";
import TreatmentGiven from "../../../../../../components/DynamicPickerTable/TreatmentGiven";
import { defaultIcons as dischargeSummaryIcons } from "../../../../../../assets/images/indices";
import { defaultIcons as defaultAssetIcons } from "../../../../../../assets/images/icons";
import { isEmptyRichText } from "../../../../../../utils/utils";
import { setCourseInHospital, setChronologicalSummary } from "../../../../../../redux/ipd/dischargeSummarySlice";
import EditorSection, { RemoteEditorFrame, SectionParts } from "./EditorSection";
import { RichTextEditWrapper } from "./remote";
import { lastUpdatedHeader } from "./LastUpdatedBadgeV2";

export default function CourseInHospitalSectionV2({ icon, ...props }) {
  const {
    isEditable,
    sectionData,
    chronologicalSummary,
    actualDischargeSummaryData,
    resolvedPatientId,
    resolvedAdmissionId,
    dispatch,
    courseInHospital,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    handleOthersChange,
    getCurrentChronologicalValue,
    handleAIRecordingComplete,
    normalizedChronologicalTemplates,
    templatesLoading,
    handleChronologicalTemplateSelected,
    handleChronologicalAddTemplate,
    handleChronologicalUpdateTemplate,
    handleChronologicalDeleteTemplate,
    refreshChronologicalTemplates,
    getInitialValue,
  } = useCourseInHospitalController(props);

  const renderChronologicalSummary = (data) => {
    if (!isEditable && isEmptyRichText(chronologicalSummary)) return null;
    return (
      <RemoteEditorFrame key={data.id} kind="chronological-summary">
        <RichTextEditWrapper
          key={`chronological-summary-${Object.keys(chronologicalSummary || {}).length}`}
          readOnly={!isEditable}
          showToolbar={isEditable}
          showActionBtns={isEditable}
          title={data?.title}
          width={isEditable ? "100%" : "fit-content"}
          icon={dischargeSummaryIcons[`${data?.id}Pc`]}
          showAutoFill={false}
          containerClass={`wrapper-class ${!isEditable ? "ipd-wrapper-class-readonly" : ""}`}
          opdDate="15 Jun 2025"
          showVoiceAI={isEditable && resolvedPatientId && resolvedAdmissionId}
          showMicrophone={true}
          voiceAiIcon={defaultAssetIcons.voiceAiIcon}
          onVoiceAIRecordingComplete={handleAIRecordingComplete}
          onChange={(next) => handleOthersChange(next, "chronologicalSummary")}
          initialValue={getInitialValue()}
          placeholder={data?.placeholder || "Click 'Generate Chronological Summary' to auto-populate or enter details manually"}
          templates={normalizedChronologicalTemplates}
          templateType="entries"
          onSave={() => {}}
          onTemplate={refreshChronologicalTemplates}
          onTemplateSelected={handleChronologicalTemplateSelected}
          addTemplate={handleChronologicalAddTemplate}
          updateTemplate={handleChronologicalUpdateTemplate}
          onDeleteTemplateClicked={handleChronologicalDeleteTemplate}
          loading={templatesLoading}
          data={getCurrentChronologicalValue()}
          showTempButtons={true}
          onErase={() => {
            dispatch(setChronologicalSummary([]));
            dispatch(
              setCourseInHospital({
                ...courseInHospital,
                chronologicalSummary: [],
              }),
            );
            setAutoFillTextToAppend(["clear"]);
          }}
          newAutoFillTextToAppend={autoFillTextToAppend}
          setNewAutoFillTextToAppend={setAutoFillTextToAppend}
          headerComponent={lastUpdatedHeader(actualDischargeSummaryData?.date)}
        />
      </RemoteEditorFrame>
    );
  };

  return (
    <EditorSection id={sectionData?.id} title={sectionData?.title} icon={icon} collapsible={isEditable}>
      <SectionParts>
        {sectionData?.children?.map((item) => {
          switch (item?.id) {
            case "chronologicalSummary":
              return renderChronologicalSummary(item);
            case "treatmentsGiven":
              return (
                <RemoteEditorFrame key={item.id} kind="picker">
                  <TreatmentGiven sectionData={item} />
                </RemoteEditorFrame>
              );
            default:
              return null;
          }
        })}
      </SectionParts>
    </EditorSection>
  );
}
