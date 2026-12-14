import React, { useMemo } from "react";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import { Radio } from "antd";
import { defaultIcons } from "../../../assets/images/assessmentIcons/index";
import { isEmptyRichText } from "../../../components/PDFGenerator";
import { defaultIcons as defaultAssetIcons } from "../../../assets/images/icons";
import useExaminationSectionController from "./useExaminationSectionController";

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");
const RichTextEditor = createRemoteComponent("RichTextEditor");
const ExaminationSection = (props) => {
  const {
    isEditable,
    sectionData,
    isConsultantNotes,
    physicalExaminationBasicData,
    checkExaminationDataPresent,
    autoFillTextToAppend,
    disableFocusEffect,
    patientId,
    admissionId,
    templatesLoading,
    onExaminationRadioChange,
    handleAIRecordingComplete,
    handleEraseAllExamination,
    serializeGeneralExaminationData,
    refreshTemplates,
    normalizedTemplates,
    handleTemplateSelected,
    handleAddTemplate,
    handleUpdateTemplate,
    handleDeleteTemplate,
    itemInitialValues,
    itemOnChangeCallbacks,
    itemOnEraseCallbacks,
    itemSetAutoFillCallbacks,
    itemRadioValues,
  } = useExaminationSectionController(props);

  const renderReadOnlyExamination = () => {
    return (
      <div
        className={`ipdaf-examination-readonly ${
          false ? "box-with-padding" : ""
        }`}
      >
        <ul>
          {sectionData?.children
            ?.filter((item) => item.enabled)
            .map((item) => {
              const data = physicalExaminationBasicData[item.id];
              if (
                !data?.title &&
                (data?.value === undefined ||
                  data?.value == null ||
                  data?.value === 0) &&
                isEmptyRichText(data?.notes)
              )
                return null;

              return (
                <li key={item.id} className="examination-item">
                  <span className="examination-label">{item.title}:</span>{" "}
                  {data.title}
                  {!isEmptyRichText(data?.notes) && (
                    <div className="ipdaf-exam-read-notes-container">
                      {/* <li className="ipdaf-exam-read-notes-heading">Notes:</li> */}
                      <RichTextEditor
                        showActionBtns={false}
                        showAutoFill={false}
                        showMagicPenGif={false}
                        showMicrophone={false}
                        showToolbar={false}
                        readOnly={true}
                        initialValue={data.notes}
                      />
                    </div>
                  )}
                </li>
              );
            })}
        </ul>
      </div>
    );
  };

  const renderEditableExamination = useMemo(() => {
    return (
      <div className="examinations-parent-container">
        {sectionData?.children
          ?.filter((item) => item.enabled)
          .map((item) => {
            return (
              <RichTextEditWrapper
                key={item.id}
                readOnly={!isEditable}
                showToolbar={isEditable}
                showActionBtns={isEditable}
                onErase={itemOnEraseCallbacks[item.id]}
                newAutoFillTextToAppend={autoFillTextToAppend[item?.id]}
                setNewAutoFillTextToAppend={itemSetAutoFillCallbacks[item.id]}
                toolbarClass={"small-toolbar"}
                showAutoFill={false}
                disableFocusEffect={disableFocusEffect[item?.id]}
                showVoiceAI={isEditable && patientId && admissionId}
                showMicrophone={true}
                voiceAiIcon={defaultAssetIcons.voiceAiIcon}
                onVoiceAIRecordingComplete={(payload, callback) =>
                  handleAIRecordingComplete(item.id, payload, callback)
                }
                placeholder={"Additional notes if any"}
                containerClass="wrapper-class examination-rich-container"
                onChange={itemOnChangeCallbacks[item.id]}
                initialValue={itemInitialValues[item.id]}
                size={"small"}
              >
                <div
                  className="examination-container-header"
                  data-testid={`examination-radio-${item.id}`}
                >
                  <div className="examination-header">{item.title} : </div>
                  <Radio.Group
                    className="exam-radio-text"
                    onChange={(e) => onExaminationRadioChange(e, item)}
                    value={itemRadioValues[item.id]}
                    options={item.options}
                  />
                </div>
              </RichTextEditWrapper>
            );
          })}
      </div>
    );
  }, [
    sectionData,
    isEditable,
    autoFillTextToAppend,
    disableFocusEffect,
    itemOnChangeCallbacks,
    itemOnEraseCallbacks,
    itemSetAutoFillCallbacks,
    itemInitialValues,
    itemRadioValues,
    onExaminationRadioChange,
    handleAIRecordingComplete,
    patientId,
    admissionId,
  ]);

  const renderExaminationSection = () => {
    return isEditable ? renderEditableExamination : renderReadOnlyExamination();
  };

  if (!isEditable && !checkExaminationDataPresent) return null;
  return (
    <RichTextEditWrapper
      readOnly={!isEditable}
      showToolbar={isEditable}
      showActionBtns={isEditable}
      showOnlyClear={isEditable}
      isDataPresent={Object.keys(physicalExaminationBasicData)?.length}
      onErase={handleEraseAllExamination}
      title={sectionData?.title}
      data-testid={sectionData?.id}
      width="100%"
      icon={defaultIcons[`${sectionData?.id}Pc`]}
      showAutoFill={false}
      showMagicPenGif={false}
      showMicrophone={false}
      placeholder={"Additional notes if any"}
      showTempButtons={false}
      templates={normalizedTemplates}
      templateType="generalExamination"
      onTemplate={refreshTemplates}
      onTemplateSelected={handleTemplateSelected}
      addTemplate={handleAddTemplate}
      updateTemplate={handleUpdateTemplate}
      onDeleteTemplateClicked={handleDeleteTemplate}
      loading={templatesLoading}
      data={serializeGeneralExaminationData()}
      onSave={() => {}}
      containerClass={`examination-rich-container ${
        !isEditable ? "examination-rich-readonly-container" : ""
      } ${
        isConsultantNotes && !isEditable
          ? "consultant-notes-examination-container"
          : ""
      }`}
      renderBody={renderExaminationSection}
    />
  );
};

export default ExaminationSection;
