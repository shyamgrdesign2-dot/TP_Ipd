import React from "react";
import { createRemoteComponent } from "../../../../shared/remoteComponents";
import { isEmptyRichText } from "../../../../utils/utils";
import DiagnosisPickerTable from "../../components/DiagnosisPickerTable/DiagnosisPickerTable";
import defaultIcons from "../../../../assets/images/indices";
import { setFinalDiagnosis } from "../../../../redux/ipd/dischargeSummarySlice";
import useFinalDiagnosisController from "./useFinalDiagnosisController";

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

const FinalDiagnosis = (props) => {
  const {
    isEditable,
    sectionData,
    dispatch,
    finalDiagnosis,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    normalizedTemplates,
    templatesLoading,
    handleTemplateSelected,
    handleAddTemplate,
    handleUpdateTemplate,
    handleDeleteTemplate,
    refreshTemplates,
  } = useFinalDiagnosisController(props);

  if (!isEditable && isEmptyRichText(finalDiagnosis)) return null;

  return (
    <RichTextEditWrapper
      readOnly={!isEditable}
      showToolbar={isEditable}
      showActionBtns={isEditable}
      showMicrophone={false}
      initialValue={
        finalDiagnosis || [
          {
            type: "paragraph",
            children: [{ text: "" }],
          },
        ]
      }
      icon={defaultIcons?.[`${sectionData?.id}Pc`]}
      title={sectionData?.title}
      placeholder="Enter final diagnosis"
      isDataPresent={finalDiagnosis?.length > 0}
      onErase={(e) => {
        dispatch(setFinalDiagnosis([]));
      }}
      templates={normalizedTemplates}
      templateType={"finalDiagnosis"}
      showTempButtons={true}
      onSave={() => {
        // Save button click is handled by TempActionButtons internally
      }}
      onTemplate={refreshTemplates}
      onTemplateSelected={handleTemplateSelected}
      addTemplate={handleAddTemplate}
      updateTemplate={handleUpdateTemplate}
      onDeleteTemplateClicked={handleDeleteTemplate}
      loading={templatesLoading}
      data={finalDiagnosis || []}
      newAutoFillTextToAppend={autoFillTextToAppend}
      setNewAutoFillTextToAppend={setAutoFillTextToAppend}
      renderBody={() => (
        <DiagnosisPickerTable itemId={"finalDiagnosis"} />
      )}
    />
  );
};

export default FinalDiagnosis;
