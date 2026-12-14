/**
 * Intra Operative Notes section of the v2 OT Notes form. Behaviour comes from
 * useIntraOperativeNotesController (shared with legacy IntraOperativeNotes.jsx):
 *   Complication & Severity, Specimens Sent, Implants / Prosthetics Used
 *       legacy remote RichTextEditWrapper (bridge) with the same props, presented as kit Fields.
 *   additionalUnits group (Estimated Blood Loss ml, Swab Count Swabs, Fluid Count, Suture
 *       Type/Count): the legacy remote UnitInput (a text box with a unit suffix) rebuilt as kit
 *       TextFields with the DS unit; each keystroke goes through handleChange(value, id,
 *       "additionalUnits") exactly as legacy, so the payload's parseInt rules are untouched.
 *       The group is unboxed (dashed divider, 12/16 label only when the config gives a title).
 * Only enabled items render, in config order. Read-only rules kept from legacy: the section hides
 * when nothing is recorded, empty rich text hides, metrics show as "Metrics" facts.
 */
import React from "react";
import { FieldGrid, InlineFacts, TextField } from "../../../kit";
import { createRemoteComponent } from "../../../../../../shared/remoteComponents";
import { hasNoData, isEmptyRichText } from "../../../../../../utils/utils";
import { defaultIcons as defaultAssetIcons } from "../../../../../../assets/images/icons";
import useIntraOperativeNotesController from "../../../../otNotes/useIntraOperativeNotesController";
import { otSectionIcon } from "../otEditorIcons";
import EditorSection, { RemoteRichTextField } from "./EditorSection";
import styles from "./EditorSection.module.css";

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

export default function IntraOperativeNotesSectionV2(props) {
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

  if (!sectionData) return null;
  if (!isEditable && hasNoData(intraOperativeNotes)) return null;

  const renderRichText = (data) => {
    const sectionId = data?.id;
    const reduxKey = getReduxKey(sectionId);
    const reduxEntry = intraOperativeNotes?.[reduxKey];
    const fieldValue = Array.isArray(reduxEntry) ? reduxEntry : reduxEntry?.value;
    if (!isEditable && isEmptyRichText(fieldValue)) return null;
    const templateHandlers = templateMap[sectionId];
    return (
      <RemoteRichTextField key={sectionId} label={data?.title} fieldId={sectionId}>
        <RichTextEditWrapper
          readOnly={!isEditable}
          showToolbar={isEditable}
          showActionBtns={isEditable}
          title={data?.title}
          width="100%"
          showAutoFill={false}
          containerClass="wrapper-class"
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
          initialValue={initialValueMap[sectionId] || getFieldValueByKey(sectionId)}
          onSave={() => {}}
          placeholder={data?.placeholder}
        />
      </RemoteRichTextField>
    );
  };

  const renderMetrics = (item, children) => {
    if (!isEditable) {
      const shown = children.some((child) => child.id && !!intraOperativeNotes?.[getReduxKey(child.id)]);
      if (!shown) return renderRichText(item);
      const facts = children
        .filter((child) => intraOperativeNotes?.[child.id])
        .map((child) => ({ label: child.title, value: intraOperativeNotes[child.id] }));
      return (
        <div key={item.id} className={styles.subGroup} data-ot-group={item.id}>
          <h3 className={styles.subTitle}>Metrics</h3>
          <InlineFacts items={facts} />
        </div>
      );
    }
    return (
      <div key={item.id} className={styles.subGroup} data-ot-group={item.id}>
        {item?.title ? <h3 className={styles.subTitle}>{item.title}</h3> : null}
        <FieldGrid columns={4}>
          {children.map((child) => (
            <TextField
              key={child.id}
              name={child.id}
              label={child.label || child.title}
              unit={child.unit || undefined}
              placeholder={child.placeholder}
              value={intraOperativeNotes?.[item.id]?.[child.id]}
              onChange={(value) => handleChange(value, child.id, item.id)}
              inputProps={{ inputMode: "text", "data-testid": `ot-metric-${child.id}` }}
            />
          ))}
        </FieldGrid>
      </div>
    );
  };

  const items = (sectionData?.children || []).filter((item) => item.enabled);

  return (
    <EditorSection id={sectionData?.id} title={sectionData?.title} icon={otSectionIcon(sectionData)} collapsible={isEditable}>
      {items.map((item) => {
        if (item?.children) {
          const children = item.children.filter((child) => child.enabled);
          if (children.length > 0) return renderMetrics(item, children);
        }
        return renderRichText(item);
      })}
    </EditorSection>
  );
}
