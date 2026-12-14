/**
 * Functional Assessment section (v2). Behaviour: useFunctionalAssessmentController (shared with
 * the legacy FunctionalAssessment.jsx, also used by Discharge Summary).
 * Legacy children, config order:
 *   "assessment"   one "Title:" + antd Radio.Group per ENABLED item (Bed Activity, Sitting,
 *                  Standing, Ambulation, Stair Climbing: Independent / Needs Assistance /
 *                  Dependent; Bed Sore on Admission: Yes / No). Stored as the option LABEL.
 *   "others"       remote rich text (templates, Voice AI, erase)
 *   "referredToPhysiotherapy"  remote UnitInput (free text) -> setReferredDocForReview(text);
 *                  hidden when the stored value is an object with a name (legacy rule)
 *   + "Add/Edit Functional Assessment" card when showAddEditButton (calls props.onAddEditClick)
 * v2: the radios become kit SegmentedFields (2 to 3 options) in a container-sized grid; a pick
 * calls handleAssessmentChange(id, { target: { value } }, item), the exact antd radio event shape.
 * The referral text is a kit TextField dispatching the same action with the typed string (the
 * remote UnitInput handed e.target.value). The rich text stays the remote editor (bridge).
 */
import React from "react";
import { Button, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import { FieldGrid, SegmentedField, TextField, V2_ICONS } from "../../../kit";
import { createRemoteComponent } from "../../../../../../shared/remoteComponents";
import { defaultIcons as assessmentsIcons } from "../../../../../../assets/images/assessmentIcons/index";
import { defaultIcons } from "../../../../../../assets/images/icons";
import { isEmptyRichText } from "../../../../../../utils/utils";
import { setReferredDocForReview } from "../../../../../../redux/ipd/assessmentsFormSlice";
import useFunctionalAssessmentController from "../../../../assessmentForm/useFunctionalAssessmentController";
import EditorSection, { RemoteEditorFrame, SectionParts } from "./EditorSection";
import { editorSectionIcon } from "../editorIcons";

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

export const ADD_EDIT_FUNCTIONAL_LABEL = "Add/Edit Functional Assessment";

export default function FunctionalAssessmentSectionV2(props) {
  const {
    referredDocForReview,
    functionalAssessmentData,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    dispatch,
    handleOthersChange,
    isEditable,
    sectionData,
    hideBorder,
    isCollapsible,
    showAddEditButton,
    handleAIRecordingComplete,
    handleAssessmentChange,
    functionalAssessmentTemplates,
    functionalAssessmentTemplatesLoading,
    handleFunctionalAssessmentTemplateSelected,
    handleFunctionalAssessmentAddTemplate,
    handleFunctionalAssessmentUpdateTemplate,
    handleFunctionalAssessmentDeleteTemplate,
    refreshFunctionalAssessmentTemplates,
  } = useFunctionalAssessmentController(props);

  const renderAssessment = (data) => {
    const items = (data?.children || []).filter((item) => item.enabled);
    return (
      <div key={data.id} data-testid="aa-functional-assessment">
        <FieldGrid columns={3}>
          {items.map((item) => (
            <SegmentedField
              key={item.id}
              label={item.title}
              options={(item.options || []).map((option) => ({ value: option.value, label: option.label }))}
              value={item.options.find((option) => option.label === functionalAssessmentData[item.id])?.value ?? null}
              onChange={(value) => handleAssessmentChange(item.id, { target: { value } }, item)}
            />
          ))}
        </FieldGrid>
      </div>
    );
  };

  const renderOthers = (data) => {
    if (!isEditable && isEmptyRichText(functionalAssessmentData?.others)) return null;
    return (
      <RemoteEditorFrame key={data.id}>
        <RichTextEditWrapper
          readOnly={!isEditable}
          showToolbar={isEditable}
          showActionBtns={isEditable}
          showVoiceAI={true}
          showMicrophone={true}
          showMagicPenGif={true}
          voiceAiIcon={defaultIcons.voiceAiIcon}
          onVoiceAIRecordingComplete={handleAIRecordingComplete}
          title={data?.title}
          width={isEditable ? "100%" : "fit-content"}
          icon={assessmentsIcons[`${data?.id}Pc`]}
          showAutoFill={false}
          containerClass={`wrapper-class ${hideBorder ? "ipddaso-hide-border" : ""} ${!isEditable ? "ipd-wrapper-class-readonly" : ""}`}
          opdDate="15 Jun 2025"
          templates={functionalAssessmentTemplates}
          templateType="entries"
          showTempButtons={true}
          onTemplate={refreshFunctionalAssessmentTemplates}
          onTemplateSelected={handleFunctionalAssessmentTemplateSelected}
          addTemplate={handleFunctionalAssessmentAddTemplate}
          updateTemplate={handleFunctionalAssessmentUpdateTemplate}
          onDeleteTemplateClicked={handleFunctionalAssessmentDeleteTemplate}
          loading={functionalAssessmentTemplatesLoading}
          initialValue={
            functionalAssessmentData?.others?.length
              ? functionalAssessmentData?.others
              : [
                  {
                    type: "paragraph",
                    children: [{ text: "" }],
                  },
                ]
          }
          placeholder={"Enter any other examination findings not covered above"}
          onChange={handleOthersChange}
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
          isDataPresent={!isEmptyRichText(functionalAssessmentData?.others)}
        />
      </RemoteEditorFrame>
    );
  };

  const renderReferredToPhysiotherapy = (data) => {
    if (typeof referredDocForReview === "object" && referredDocForReview?.name) return null;
    return (
      <FieldGrid key={data.id} columns={2}>
        <TextField
          name={data.id}
          label={data.title}
          placeholder="Enter"
          value={referredDocForReview}
          onChange={(value) => {
            dispatch(setReferredDocForReview(value));
          }}
          inputProps={{ inputMode: "text", "data-testid": "aa-referred-to-physiotherapy" }}
        />
      </FieldGrid>
    );
  };

  const { others, ...functionalAssessmentWithouOthers } = functionalAssessmentData;
  const isFunctionAssessmentValuesPresent = Object.values(functionalAssessmentWithouOthers).some((item) => !!item && item !== "");

  if (!isEditable && !isFunctionAssessmentValuesPresent && !referredDocForReview && isEmptyRichText(others)) return null;

  return (
    <EditorSection
      id={sectionData?.id}
      title={sectionData?.title}
      icon={editorSectionIcon(sectionData)}
      collapsible={Boolean(isEditable || isCollapsible)}
    >
      <SectionParts>
        {(sectionData?.children || []).map((item) => {
          switch (item?.id) {
            case "assessment":
              return renderAssessment(item);
            case "others":
              return renderOthers(item);
            case "referredToPhysiotherapy":
              return renderReferredToPhysiotherapy(item);
            default:
              return null;
          }
        })}
        {showAddEditButton ? (
          <Button
            key="add-edit"
            variant="tonal"
            theme="primary"
            size="sm"
            leftIcon={<TPLibraryIcon name={V2_ICONS.edit} variant="bulk" size={18} />}
            onClick={() => props.onAddEditClick()}
          >
            {ADD_EDIT_FUNCTIONAL_LABEL}
          </Button>
        ) : null}
      </SectionParts>
    </EditorSection>
  );
}
