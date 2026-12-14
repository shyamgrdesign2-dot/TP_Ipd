import React from "react";
import { message } from "antd";
import { createRemoteComponent } from "../../../../shared/remoteComponents";
import defaultIcons, {
  defaultIcons as dischargeSummaryIcons,
} from "../../../../assets/images/indices";
import "./styles.scss";
import DietPickerTable from "../../../../components/DynamicPickerTable/DietPickerTable";
import PhysicalActivitiesPickerTable from "../../../../components/DynamicPickerTable/PhysicalActivitiesPickerTable";
import { isEmptyRichText } from "../../../../utils/utils";
import {
  setDiet,
  setPhysicalActivities,
} from "../../../../redux/ipd/dischargeSummarySlice";
import useDischargeAdviceController from "./useDischargeAdviceController";
import { defaultIcons as defaultAssetIcons } from "../../../../assets/images/icons";

const CollapsibleWrapper = createRemoteComponent("CollapsibleWrapper");
const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

const EMPTY_RICH_TEXT_VALUE = [
  {
    type: "paragraph",
    children: [{ text: "" }],
  },
];

const DischargeAdvice = (props) => {
  const {
    isEditable,
    sectionData,
    dischargeSummaryData,
    resolvedPatientId,
    resolvedAdmissionId,
    autoFillTextToAppendWarningSigns,
    setAutoFillTextToAppendWarningSigns,
    autoFillTextToAppendPreventiveMeasures,
    setAutoFillTextToAppendPreventiveMeasures,
    autoFillTextToAppendEmergencyContact,
    setAutoFillTextToAppendEmergencyContact,
    dispatch,
    autoFillTextToAppendOtherAdvice,
    setAutoFillTextToAppendOtherAdvice,
    handleOthersChange,
    warningSignsTemplate,
    preventiveMeasuresTemplate,
    emergencyContactTemplate,
    otherAdviceTemplate,
    dietTemplate,
    physicalActivitiesTemplate,
    getVoiceHandler,
    otherAdviceInitialValue,
    warningSignsInitialValue,
    preventiveMeasuresInitialValue,
    emergencyContactInitialValue,
  } = useDischargeAdviceController(props);

  const renderWarningSigns = (data) => {
    if (!isEditable && isEmptyRichText(dischargeSummaryData?.warningSigns))
      return null;

    return (
      <RichTextEditWrapper
        readOnly={!isEditable}
        showToolbar={isEditable}
        showActionBtns={isEditable}
        templates={warningSignsTemplate.templates}
        templateType="entries"
        title={data?.title}
        width={isEditable ? "100%" : "fit-content"}
        icon={dischargeSummaryIcons[`${data?.id}Pc`]}
        showAutoFill={false}
        containerClass={`wrapper-class ${
          !isEditable ? "ipd-wrapper-class-readonly" : ""
        }`}
        opdDate="15 Jun 2025"
        showVoiceAI={isEditable && resolvedPatientId && resolvedAdmissionId}
        showMicrophone={true}
        voiceAiIcon={defaultAssetIcons.voiceAiIcon}
        onVoiceAIRecordingComplete={getVoiceHandler(
          "warningSigns",
          dischargeSummaryData?.warningSigns,
          (data) => handleOthersChange(data, "warningSigns"),
          setAutoFillTextToAppendWarningSigns
        )}
        onChange={(data) => handleOthersChange(data, "warningSigns")}
        initialValue={warningSignsInitialValue}
        placeholder={
          data?.placeholder ||
          "Enter details like onset, duration, progression, and associated symptoms"
        }
        onSave={() => {}}
        onErase={() => {
          // Clear Redux state
          handleOthersChange(EMPTY_RICH_TEXT_VALUE, "warningSigns");
          // Clear local UI state
          setAutoFillTextToAppendWarningSigns(["clear"]);
        }}
        showTempButtons={true}
        onTemplate={warningSignsTemplate.refreshTemplates}
        onTemplateSelected={warningSignsTemplate.handleTemplateSelected}
        addTemplate={warningSignsTemplate.handleAddTemplate}
        updateTemplate={warningSignsTemplate.handleUpdateTemplate}
        onDeleteTemplateClicked={warningSignsTemplate.handleDeleteTemplate}
        loading={warningSignsTemplate.templatesLoading}
        newAutoFillTextToAppend={autoFillTextToAppendWarningSigns}
        setNewAutoFillTextToAppend={setAutoFillTextToAppendWarningSigns}
        // Don't pass data prop - RichTextEditWrapper will use its internal editorContent
        // This prevents re-renders when typing in template name
        isDataPresent={!isEmptyRichText(warningSignsInitialValue)}
      />
    );
  };

  const renderPreventiveMeasures = (data) => {
    if (
      !isEditable &&
      isEmptyRichText(dischargeSummaryData?.preventiveMeasures)
    )
      return null;

    return (
      <RichTextEditWrapper
        readOnly={!isEditable}
        showToolbar={isEditable}
        showActionBtns={isEditable}
        templates={preventiveMeasuresTemplate.templates}
        templateType="entries"
        title={data?.title}
        width={isEditable ? "100%" : "fit-content"}
        icon={dischargeSummaryIcons[`${data?.id}Pc`]}
        showAutoFill={false}
        containerClass={`wrapper-class ${
          !isEditable ? "ipd-wrapper-class-readonly" : ""
        }`}
        opdDate="15 Jun 2025"
        showVoiceAI={isEditable && resolvedPatientId && resolvedAdmissionId}
        showMicrophone={true}
        voiceAiIcon={defaultAssetIcons.voiceAiIcon}
        onVoiceAIRecordingComplete={getVoiceHandler(
          "preventiveMeasures",
          dischargeSummaryData?.preventiveMeasures,
          (data) => handleOthersChange(data, "preventiveMeasures"),
          setAutoFillTextToAppendPreventiveMeasures
        )}
        onChange={(data) => handleOthersChange(data, "preventiveMeasures")}
        initialValue={preventiveMeasuresInitialValue}
        placeholder={
          data?.placeholder ||
          "Enter details like onset, duration, progression, and associated symptoms"
        }
        onSave={() => {}}
        onErase={() => {
          // Clear Redux state
          handleOthersChange(EMPTY_RICH_TEXT_VALUE, "preventiveMeasures");
          // Clear local UI state
          setAutoFillTextToAppendPreventiveMeasures(["clear"]);
        }}
        showTempButtons={true}
        onTemplate={preventiveMeasuresTemplate.refreshTemplates}
        onTemplateSelected={preventiveMeasuresTemplate.handleTemplateSelected}
        addTemplate={preventiveMeasuresTemplate.handleAddTemplate}
        updateTemplate={preventiveMeasuresTemplate.handleUpdateTemplate}
        onDeleteTemplateClicked={
          preventiveMeasuresTemplate.handleDeleteTemplate
        }
        loading={preventiveMeasuresTemplate.templatesLoading}
        newAutoFillTextToAppend={autoFillTextToAppendPreventiveMeasures}
        setNewAutoFillTextToAppend={setAutoFillTextToAppendPreventiveMeasures}
        // Don't pass data prop - RichTextEditWrapper will use its internal editorContent
        // This prevents re-renders when typing in template name
        isDataPresent={!isEmptyRichText(preventiveMeasuresInitialValue)}
      />
    );
  };

  const renderEmergencyContact = (data) => {
    if (!isEditable && isEmptyRichText(dischargeSummaryData?.emergencyContact))
      return null;

    return (
      <RichTextEditWrapper
        readOnly={!isEditable}
        showToolbar={isEditable}
        showActionBtns={isEditable}
        templates={emergencyContactTemplate.templates}
        templateType="entries"
        title={data?.title}
        width={isEditable ? "100%" : "fit-content"}
        icon={dischargeSummaryIcons[`${data?.id}Pc`]}
        showAutoFill={false}
        containerClass={`wrapper-class ${
          !isEditable ? "ipd-wrapper-class-readonly" : ""
        }`}
        opdDate="15 Jun 2025"
        showVoiceAI={isEditable && resolvedPatientId && resolvedAdmissionId}
        showMicrophone={true}
        voiceAiIcon={defaultAssetIcons.voiceAiIcon}
        onVoiceAIRecordingComplete={getVoiceHandler(
          "emergencyContact",
          dischargeSummaryData?.emergencyContact,
          (data) => handleOthersChange(data, "emergencyContact"),
          setAutoFillTextToAppendEmergencyContact
        )}
        onChange={(data) => handleOthersChange(data, "emergencyContact")}
        initialValue={emergencyContactInitialValue}
        placeholder={
          data?.placeholder ||
          "Enter details like onset, duration, progression, and associated symptoms"
        }
        onSave={() => {}}
        onErase={() => {
          // Clear Redux state
          handleOthersChange(EMPTY_RICH_TEXT_VALUE, "emergencyContact");
          // Clear local UI state
          setAutoFillTextToAppendEmergencyContact(["clear"]);
        }}
        showTempButtons={true}
        onTemplate={emergencyContactTemplate.refreshTemplates}
        onTemplateSelected={emergencyContactTemplate.handleTemplateSelected}
        addTemplate={emergencyContactTemplate.handleAddTemplate}
        updateTemplate={emergencyContactTemplate.handleUpdateTemplate}
        onDeleteTemplateClicked={emergencyContactTemplate.handleDeleteTemplate}
        loading={emergencyContactTemplate.templatesLoading}
        newAutoFillTextToAppend={autoFillTextToAppendEmergencyContact}
        setNewAutoFillTextToAppend={setAutoFillTextToAppendEmergencyContact}
        // Don't pass data prop - RichTextEditWrapper will use its internal editorContent
        // This prevents re-renders when typing in template name
        isDataPresent={!isEmptyRichText(emergencyContactInitialValue)}
      />
    );
  };
  const renderOtherAdvice = (data) => {
    if (!isEditable && isEmptyRichText(dischargeSummaryData?.otherAdvice))
      return null;

    return (
      <div>
        <RichTextEditWrapper
          readOnly={!isEditable}
          showToolbar={isEditable}
          showActionBtns={isEditable}
          templates={otherAdviceTemplate.templates}
          templateType="entries"
          title={data?.title}
          width={isEditable ? "100%" : "fit-content"}
          icon={dischargeSummaryIcons[`${data?.id}Pc`]}
          showAutoFill={false}
          containerClass={`wrapper-class ${
            !isEditable ? "ipd-wrapper-class-readonly" : ""
          }`}
          opdDate="15 Jun 2025"
          showVoiceAI={isEditable && resolvedPatientId && resolvedAdmissionId}
          showMicrophone={true}
          voiceAiIcon={defaultAssetIcons.voiceAiIcon}
          onVoiceAIRecordingComplete={getVoiceHandler(
            "otherAdvice",
            dischargeSummaryData?.otherAdvice,
            (data) => handleOthersChange(data, "otherAdvice"),
            setAutoFillTextToAppendOtherAdvice
          )}
          onChange={(data) => handleOthersChange(data, "otherAdvice")}
          initialValue={otherAdviceInitialValue}
          placeholder={
            data?.placeholder ||
            "Enter details like onset, duration, progression, and associated symptoms"
          }
          onSave={() => {}}
          onErase={() => {
            // Clear Redux state
            handleOthersChange(EMPTY_RICH_TEXT_VALUE, "otherAdvice");
            // Clear local UI state
            setAutoFillTextToAppendOtherAdvice(["clear"]);
          }}
          showTempButtons={true}
          onTemplate={otherAdviceTemplate.refreshTemplates}
          onTemplateSelected={otherAdviceTemplate.handleTemplateSelected}
          addTemplate={otherAdviceTemplate.handleAddTemplate}
          updateTemplate={otherAdviceTemplate.handleUpdateTemplate}
          onDeleteTemplateClicked={otherAdviceTemplate.handleDeleteTemplate}
          loading={otherAdviceTemplate.templatesLoading}
          newAutoFillTextToAppend={autoFillTextToAppendOtherAdvice}
          setNewAutoFillTextToAppend={setAutoFillTextToAppendOtherAdvice}
          // Don't pass data prop - RichTextEditWrapper will use its internal editorContent
          // This prevents re-renders when typing in template name
          isDataPresent={!isEmptyRichText(otherAdviceInitialValue)}
        />
      </div>
    );
  };

  // console.log(dischargeSummaryData.diet,"dischargeSummaryData.diet")

  const renderSection = () => {
    return sectionData?.children?.map((item) => {
      return (
        <React.Fragment key={item.id}>
          {(() => {
            switch (item?.id) {
              case "diet":
                return (
                  <div key={item.id} className="discharge-advice-section">
                    <RichTextEditWrapper
                      readOnly={!isEditable}
                      showToolbar={isEditable}
                      showActionBtns={isEditable}
                      title={item?.title || "Diet"}
                      width="100%"
                      containerClass="wrapper-class ipd-pmh-wrapper-class"
                      icon={defaultIcons[`${item?.id}Pc`]}
                      showAutoFill={false}
                      opdDate="15 Jun 2025"
                      templates={dietTemplate.templates}
                      templateType="diet"
                      showTempButtons={true}
                      onSave={() => {}}
                      onErase={() => {
                        dispatch(setDiet([]));
                      }}
                      onTemplate={dietTemplate.refreshTemplates}
                      onTemplateSelected={dietTemplate.handleTemplateSelected}
                      addTemplate={dietTemplate.handleAddTemplate}
                      updateTemplate={dietTemplate.handleUpdateTemplate}
                      onDeleteTemplateClicked={
                        dietTemplate.handleDeleteTemplate
                      }
                      loading={dietTemplate.templatesLoading}
                      data={dischargeSummaryData?.diet || []}
                      isDataPresent={
                        Array.isArray(dischargeSummaryData?.diet) &&
                        dischargeSummaryData.diet.length > 0
                      }
                      renderBody={() => {
                        return <DietPickerTable isEditable={isEditable} />;
                      }}
                    />
                  </div>
                );
              case "physicalActivities":
                return (
                  <div key={item.id} className="discharge-advice-section">
                    <RichTextEditWrapper
                      readOnly={!isEditable}
                      showToolbar={isEditable}
                      showActionBtns={isEditable}
                      title={item?.title || "Physical Activities"}
                      width="100%"
                      containerClass="wrapper-class ipd-pmh-wrapper-class"
                      icon={defaultIcons[`${item?.id}Pc`]}
                      showAutoFill={false}
                      opdDate="15 Jun 2025"
                      templates={physicalActivitiesTemplate.templates}
                      templateType="physicalActivities"
                      onSave={() => {}}
                      onErase={() => {
                        dispatch(setPhysicalActivities([]));
                      }}
                      showTempButtons={true}
                      onTemplate={physicalActivitiesTemplate.refreshTemplates}
                      onTemplateSelected={
                        physicalActivitiesTemplate.handleTemplateSelected
                      }
                      addTemplate={physicalActivitiesTemplate.handleAddTemplate}
                      updateTemplate={
                        physicalActivitiesTemplate.handleUpdateTemplate
                      }
                      onDeleteTemplateClicked={
                        physicalActivitiesTemplate.handleDeleteTemplate
                      }
                      loading={physicalActivitiesTemplate.templatesLoading}
                      data={dischargeSummaryData?.physicalActivities || []}
                      isDataPresent={
                        Array.isArray(
                          dischargeSummaryData?.physicalActivities
                        ) && dischargeSummaryData.physicalActivities.length > 0
                      }
                      renderBody={() => {
                        return (
                          <PhysicalActivitiesPickerTable
                            isEditable={isEditable}
                          />
                        );
                      }}
                    />
                  </div>
                );
              case "otherAdvice":
                return renderOtherAdvice(item);
              case "warningSigns":
                return renderWarningSigns(item);
              case "preventiveMeasures":
                return renderPreventiveMeasures(item);
              case "emergencyContact":
                return renderEmergencyContact(item);
              default:
                return null;
            }
          })()}
        </React.Fragment>
      );
    });
  };

  return (
    <>
      <CollapsibleWrapper
        title={sectionData?.title}
        data-testid={sectionData?.id}
        icon={
          sectionData?.id
            ? dischargeSummaryIcons[`${sectionData.id}Dark`]
            : null
        }
        collapsible={isEditable}
        width={"100%"}
        className={`collapsible-wrapper-class ${
          isEditable ? "" : "collapsible-wrapper-class-readonly"
        }`}
        defaultOpen
      >
        {renderSection()}
      </CollapsibleWrapper>
    </>
  );
};

export default DischargeAdvice;
