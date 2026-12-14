import React from "react";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import { defaultIcons as otNotesIcons } from "../../../assets/images/indices";
import { isEmptyRichText, hasNoData } from "../../../utils/utils";
import { defaultIcons as defaultAssetIcons } from "../../../assets/images/icons";
import useOperativeNotesController from "./useOperativeNotesController";
const CollapsibleWrapper = createRemoteComponent("CollapsibleWrapper");
const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

const OperativeNotes = (props) => {
  // Behaviour (redux reads, templates, Voice AI, change / erase maps) lives in
  // useOperativeNotesController.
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

  const renderRichTextEditorSection = (data) => {
    const sectionId = data?.id;
    const reduxKey = getReduxKey(sectionId);

    if (!isEditable && isEmptyRichText(operativeNotes?.[reduxKey])) return null;
    const templateHandlers = templateMap[sectionId];

    return (
      <RichTextEditWrapper
        readOnly={!isEditable}
        showToolbar={isEditable}
        showActionBtns={isEditable}
        title={data?.title}
        width="100%"
        icon={isEditable ? otNotesIcons[sectionId] : null}
        showAutoFill={false}
        onErase={onEraseMap[sectionId]}
        newAutoFillTextToAppend={autoFillTextToAppend[sectionId]}
        setNewAutoFillTextToAppend={setAutoFillMap[sectionId]}
        containerClass={`wrapper-class ${
          !isEditable
            ? "ipd-wrapper-class-readonly rich-text-editor-container-readonly ipdot-on-extraMargin"
            : ""
        }`}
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
    );
  };
  const renderChildren = () => {
    if (!isEditable)
      return (
        <ul>
          {sectionData?.children?.map((item) => {
            const reduxKey = getReduxKey(item?.id);
            if (!isEditable && isEmptyRichText(operativeNotes?.[reduxKey]))
              return null;
            return <li key={item.id}>{renderRichTextEditorSection(item)}</li>;
          })}
        </ul>
      );
    return sectionData?.children?.map((item) => {
      return renderRichTextEditorSection(item);
    });
  };
  if (!sectionData) return null;
  if (!isEditable && hasNoData(operativeNotes)) {
    return null;
  }
  return (
    <div>
      <CollapsibleWrapper
        title={sectionData?.title}
        data-testid={sectionData?.id}
        icon={sectionData?.id ? otNotesIcons[`${sectionData?.id}Dark`] : null}
        collapsible={isEditable}
        width={"100%"}
        className={`collapsible-wrapper-class ${
          isEditable
            ? ""
            : "collapsible-wrapper-class-readonly ipdot-ion-readonly readonly-container-box"
        }`}
        defaultOpen
      >
        {renderChildren()}
      </CollapsibleWrapper>
    </div>
  );
};

export default OperativeNotes;
