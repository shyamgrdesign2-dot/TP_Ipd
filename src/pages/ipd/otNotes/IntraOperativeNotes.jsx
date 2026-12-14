import React from "react";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import { defaultIcons as otNotesIcons } from "../../../assets/images/indices";
import "./styles.scss";
import { isEmptyRichText, hasNoData } from "../../../utils/utils";
import { defaultIcons as defaultAssetIcons } from "../../../assets/images/icons";
import useIntraOperativeNotesController from "./useIntraOperativeNotesController";
const CollapsibleWrapper = createRemoteComponent("CollapsibleWrapper");
const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");
const UnitInput = createRemoteComponent("UnitInput");

export const MetricsList = ({ sectionData, data }) => {
  return (
    <div className="ipdot-ion-metrics-container">
      <div className="ipdot-ion-metrics-title">{"Metrics"}</div>
      <ul className="ipdot-ion-metrics-list">
        {sectionData?.map((section) => {
          return (
            <>
              {data?.[section.id] ? (
                <li>
                  <span className="ipdot-ion-metrics-list-label">
                    {section.title}
                  </span>{" "}
                  :{" "}
                  <span className="ipdot-ion-metrics-list-value">
                    {data?.[section.id]}
                  </span>
                </li>
              ) : null}
            </>
          );
        })}
      </ul>
    </div>
  );
};

const IntraOperativeNotes = (props) => {
  // Behaviour (redux reads, templates, Voice AI, change / erase maps) lives in
  // useIntraOperativeNotesController.
  const {
    isEditable,
    sectionData,
    intraOperativeNotes,
    autoFillTextToAppend,
    patientId,
    admissionId,
    handleChange,
    getReduxKey,
    getFieldValueByKey,
    templateMap,
    getVoiceHandler,
    onChangeMap,
    onEraseMap,
    setAutoFillMap,
    initialValueMap,
  } = useIntraOperativeNotesController(props);

  const renderRichTextEditorSection = (data) => {
    const sectionId = data?.id;
    const reduxKey = getReduxKey(sectionId);

    // Check empty state - Redux stores as { value: [...] }
    const reduxEntry = intraOperativeNotes?.[reduxKey];
    const fieldValue = Array.isArray(reduxEntry)
      ? reduxEntry
      : reduxEntry?.value;
    if (!isEditable && isEmptyRichText(fieldValue)) return null;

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
        containerClass={`wrapper-class ${
          !isEditable
            ? "ipd-wrapper-class-readonly rich-text-editor-container-readonly ipdot-on-extraMargin"
            : ""
        }`}
        onErase={onEraseMap[sectionId]}
        newAutoFillTextToAppend={autoFillTextToAppend[sectionId]}
        setNewAutoFillTextToAppend={setAutoFillMap[sectionId]}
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
        initialValue={
          initialValueMap[sectionId] || getFieldValueByKey(sectionId)
        }
        onSave={() => {}}
        placeholder={data?.placeholder}
      />
    );
  };

  const renderEditableMetrics = (item, enabledChildItems) => {
    return (
      <div className="ipd-ot-notes-section-container">
        {item?.title && (
          <div className="ipd-ot-notes-section-title">{item?.title}</div>
        )}
        <div className="ipd-ot-notes-section-children-container">
          {enabledChildItems?.map((subItem) => {
            return (
              <div
                className="ipd-ot-notes-section-children-item"
                key={subItem.id}
              >
                <UnitInput
                  key={subItem.id}
                  containerStyle={{ marginBottom: "20px" }}
                  onChange={(e) => handleChange(e, subItem.id, item.id)}
                  value={intraOperativeNotes?.[item.id]?.[subItem.id]}
                  type="text"
                  inputMode="text"
                  label={subItem.label}
                  unit={subItem?.unit || null}
                  {...subItem}
                />
              </div>
            );
          })}
        </div>
      </div>
    );
  };
  const renderChildren = () => {
    const enabledItems = sectionData?.children?.filter((item) => item.enabled);
    if (!isEditable) {
      return (
        <ul>
          {enabledItems?.map((item) => {
            if (item?.children) {
              const enabledChildItems = item?.children?.filter(
                (item) => item.enabled
              );
              if (
                enabledChildItems?.length > 0 &&
                enabledChildItems?.some((item) => {
                  const reduxKey = getReduxKey(item.id);
                  const fieldValue = intraOperativeNotes?.[reduxKey];
                  return item.id && !!fieldValue;
                })
              ) {
                return (
                  <li key={item.id}>
                    <MetricsList
                      sectionData={enabledChildItems}
                      data={intraOperativeNotes}
                    />
                  </li>
                );
              }
            }
            const reduxKey = getReduxKey(item?.id);
            const reduxEntry = intraOperativeNotes?.[reduxKey];
            const fieldValue = Array.isArray(reduxEntry)
              ? reduxEntry
              : reduxEntry?.value;
            if (!isEditable && isEmptyRichText(fieldValue)) return null;
            return <li key={item.id}>{renderRichTextEditorSection(item)}</li>;
          })}
        </ul>
      );
    }
    return enabledItems?.map((item) => {
      if (item?.children) {
        const enabledChildItems = item?.children?.filter(
          (item) => item.enabled
        );
        if (enabledChildItems?.length > 0) {
          return renderEditableMetrics(item, enabledChildItems);
        }
      }
      return renderRichTextEditorSection(item);
    });
  };
  if (!sectionData) return null;
  if (!isEditable && hasNoData(intraOperativeNotes)) {
    return null;
  }
  return (
    <div>
      <CollapsibleWrapper
        title={sectionData?.title}
        data-testid={sectionData?.id}
        icon={sectionData?.id ? otNotesIcons[`${sectionData.id}Dark`] : null}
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

export default IntraOperativeNotes;
