import React from "react";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import { defaultIcons as otNotesIcons } from "../../../assets/images/indices";
import { Select } from "antd";
import { isEmptyRichText, hasNoData } from "../../../utils/utils";
import { defaultIcons as defaultAssetIcons } from "../../../assets/images/icons";
import usePostOperativeNotesController from "./usePostOperativeNotesController";
import { buildWardOptions } from "./otNotesHelpers";
const CollapsibleWrapper = createRemoteComponent("CollapsibleWrapper");
const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

const PostOperativeNotes = (props) => {
  // Behaviour (redux reads, wards, templates, Voice AI, erase) lives in
  // usePostOperativeNotesController; the ward option list comes from otNotesHelpers.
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

  const renderPostOpDestination = (data) => {
    const options = buildWardOptions(wards, (item) => (
      <div key={item.id || item.masterId}>{item.name}</div>
    ));
    if (!isEditable) {
      return (
        <div className="ipdot-ion-metrics-container">
          <ul className="ipdot-ion-metrics-list">
            <li>
              <span className="ipdot-ion-metrics-list-label">{data.title}</span>{" "}
              :{" "}
              <span className="ipdot-ion-metrics-list-value">
                {props.postOperativeNotes?.[data.id]}
              </span>
            </li>
          </ul>
        </div>
      );
    }
    return (
      <div className="ipd-ot-notes-post-op-destination-container">
        <label className="otNotes-label">{data?.title}</label>
        <Select
          className="autocomplete-custom w-100 popinput inputheight41 "
          placeholder={data?.placeholder}
          options={options}
          value={postOperativeNotes?.[data?.id]?.value || undefined}
          onChange={(val) => handlePostOpDestinationChange(data, val)}
        />
      </div>
    );
  };


  const renderRichTextEditorWrapper = (data) => {
    const templateHandlers =
      data?.id === "additionalInstructions"
        ? additionalInstructionsTemplate
        : null;

    return (
      <RichTextEditWrapper
        readOnly={!isEditable}
        showToolbar={isEditable}
        showActionBtns={isEditable}
        title={data?.title}
        data-testid={data?.id}
        width="100%"
        icon={isEditable ? otNotesIcons[data?.id] : null}
        showAutoFill={false}
        containerClass={`wrapper-class ${
          !isEditable
            ? "ipd-wrapper-class-readonly rich-text-editor-container-readonly ipdot-on-extraMargin"
            : ""
        }`}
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
    );
  };

  const renderRichTextEditorSection = (data) => {
    if (!isEditable && isEmptyRichText(postOperativeNotes?.[data?.id]))
      return null;
    if (!isEditable) {
      return (
        <ul>
          <li>{renderRichTextEditorWrapper(data)}</li>
        </ul>
      );
    }
    return renderRichTextEditorWrapper(data);
  };
  const renderChildren = () => {
    return sectionData?.children
      ?.filter((item) => item.enabled)
      .map((item) => {
        switch (item?.id) {
          case "postOpDestination":
            return renderPostOpDestination(item);
          case "additionalInstructions":
            return renderRichTextEditorSection(item);
          default:
            return null;
        }
      });
  };
  if (!sectionData) return null;
  if (!isEditable && hasNoData(postOperativeNotes)) {
    return null;
  }
  return (
    <div className="ipd-ot-notes-post-op-container">
      <CollapsibleWrapper
        title={sectionData?.title}
        data-testid={sectionData?.id}
        icon={sectionData?.id ? otNotesIcons[`${sectionData.id}Dark`] : null}
        collapsible={isEditable}
        width={"100%"}
        className={`collapsible-wrapper-class ${
          isEditable
            ? ""
            : "collapsible-wrapper-class-readonly ipdot-ion-readonly ipdot-pon-readonly  readonly-container-box"
        }`}
        defaultOpen
      >
        {renderChildren()}
      </CollapsibleWrapper>
    </div>
  );
};

export default PostOperativeNotes;
