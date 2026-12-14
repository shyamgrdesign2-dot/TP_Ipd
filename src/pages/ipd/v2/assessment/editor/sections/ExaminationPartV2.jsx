/**
 * General Examination part of Physical Examination (v2). Behaviour: useExaminationSectionController
 * (shared with the legacy ExaminationSection.jsx: templates, Voice AI per finding, Clear, radio
 * normalisation, payload serialisation).
 *
 * Legacy editable: an outer remote RichTextEditWrapper (title, Clear, General Examination
 * templates: list / apply / save / update / delete) whose body lists one inner remote
 * RichTextEditWrapper per ENABLED finding; each inner editor's header was "Title :" + an antd
 * Radio.Group of the finding's options, and its body is the per-finding notes editor
 * (Voice AI, erase).
 * v2: the same two remote editors with the same props (bridges: rich text input, templates and
 * Voice AI cannot be rebuilt without behaviour risk); the antd Radio.Group is rebuilt as the kit
 * SegmentedField (2 options; unanswered until picked, like the radio). A pick calls
 * onExaminationRadioChange({ target: { value } }, item): the exact event shape the radio sent,
 * so the stored { value, title } is identical.
 * Editable only: the editor route always edits (the page sends read-only use to the legacy form).
 */
import React, { useMemo } from "react";
import { SegmentedField } from "../../../kit";
import { createRemoteComponent } from "../../../../../../shared/remoteComponents";
import { defaultIcons } from "../../../../../../assets/images/assessmentIcons/index";
import { defaultIcons as defaultAssetIcons } from "../../../../../../assets/images/icons";
import useExaminationSectionController from "../../../../assessmentForm/useExaminationSectionController";
import { RemoteEditorFrame } from "./EditorSection";
import styles from "./ExaminationPartV2.module.css";

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

export default function ExaminationPartV2(props) {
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

  const findings = useMemo(
    () => (
      <div className={styles.findings} data-testid="aa-examination-findings">
        {sectionData?.children
          ?.filter((item) => item.enabled)
          .map((item) => (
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
              onVoiceAIRecordingComplete={(payload, callback) => handleAIRecordingComplete(item.id, payload, callback)}
              placeholder={"Additional notes if any"}
              containerClass="wrapper-class examination-rich-container"
              onChange={itemOnChangeCallbacks[item.id]}
              initialValue={itemInitialValues[item.id]}
              size={"small"}
            >
              <div className={styles.finding} data-testid={`examination-radio-${item.id}`} data-ipd-v2-finding="">
                <SegmentedField
                  label={item.title}
                  options={(item.options || []).map((option) => ({ value: option.value, label: option.label }))}
                  value={itemRadioValues[item.id] ?? null}
                  onChange={(value) => onExaminationRadioChange({ target: { value } }, item)}
                />
              </div>
            </RichTextEditWrapper>
          ))}
      </div>
    ),
    [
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
    ],
  );

  if (!isEditable && !checkExaminationDataPresent) return null;

  return (
    <RemoteEditorFrame kind="examination">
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
        containerClass={`examination-rich-container ${!isEditable ? "examination-rich-readonly-container" : ""} ${
          isConsultantNotes && !isEditable ? "consultant-notes-examination-container" : ""
        }`}
        renderBody={() => findings}
      />
    </RemoteEditorFrame>
  );
}
