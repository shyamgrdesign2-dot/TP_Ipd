import React from "react";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import ExaminationSection from "./ExaminationSection";
import Vitals from "./Vitals";
import { defaultIcons as assessmentsIcons } from "../../../assets/images/assessmentIcons/index";
import { defaultIcons as assetIcons } from "../../../assets/images/icons";
import { setPhysicalExaminationProvisionalDiagnosisData } from "../../../redux/ipd/assessmentsFormSlice";
import { isEmptyRichText } from "../../../utils/utils";
import usePhysicalExaminationController from "./usePhysicalExaminationController";
const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");
const CollapsibleWrapper = createRemoteComponent("CollapsibleWrapper");

const PhysicalExamination = (props) => {
  const {
    physicalExaminationOthersData,
    physicalExaminationProvisionalDiagnosisData,
    vitalsData,
    checkExaminationDataPresent,
    isEditable,
    sectionData,
    showCollapsibleWrapper,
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
    if (!isEditable && isEmptyRichText(physicalExaminationOthersData))
      return null;
    return (
      <div>
        <RichTextEditWrapper
          readOnly={!isEditable}
          showToolbar={isEditable}
          showActionBtns={isEditable}
          title={data?.title}
          width={isEditable ? "100%" : "fit-content"}
          icon={assessmentsIcons[`${data?.id}Pc`]}
          showAutoFill={false}
          containerClass={`ipdpe-others-section ${
            !isEditable ? "ipd-wrapper-class-readonly" : ""
          }`}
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
      </div>
    );
  };

  const renderChildren = () => {
    return (
      <div className="flex-column-gap-16">
        {sectionData?.children?.map((item) => {
          return (
            <React.Fragment key={item.id}>
              {(() => {
                switch (item?.id) {
                  case "examinations":
                    return <ExaminationSection {...props} sectionData={item} />;
                  case "vitals":
                    return <Vitals {...props} sectionData={item} />;
                  case "others":
                    return renderOthers(item);
                  default:
                    return null;
                }
              })()}
            </React.Fragment>
          );
        })}
        {children && children}
      </div>
    );
  };
  const hasAnyVitalValue = !!vitalsData && Object.values(vitalsData).some(
    (value) => value !== null && value !== undefined && value !== ""
  );
  if (
    !isEditable &&
    !checkExaminationDataPresent &&
    !hasAnyVitalValue &&
    isEmptyRichText(physicalExaminationOthersData) &&
    isEmptyRichText(physicalExaminationProvisionalDiagnosisData)
  )
    return null;
  return (
    <>
      {showCollapsibleWrapper ? (
        <CollapsibleWrapper
          title={sectionData?.title}
          data-testid={sectionData?.id}
          icon={assessmentsIcons[`${sectionData?.id}PcDark`]}
          collapsible={isCollapsible || isEditable}
          width={"100%"}
          className={`collapsible-wrapper-class ${
            isEditable ? "" : "collapsible-wrapper-class-readonly"
          }`}
          defaultOpen
        >
          {renderChildren()}
        </CollapsibleWrapper>
      ) : (
        renderChildren()
      )}
    </>
  );
};

export default PhysicalExamination;
