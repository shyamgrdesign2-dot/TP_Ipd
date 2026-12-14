import React from "react";
import { createRemoteComponent } from "../../../../shared/remoteComponents";
import "./styles.scss";
import DiagnosisPickerTable from "../../components/DiagnosisPickerTable/DiagnosisPickerTable";
import { dischargeSummaryIcons } from "../../../../assets/images/indices";
import { setProvisionalDiagnosis } from "../../../../redux/ipd/dischargeSummarySlice";
import { greenTick } from "../../../../assets/images/dischargeSummaryIcons";
import useProvisionalDiagnosisController from "./useProvisionalDiagnosisController";

const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

const ProvisionalDiagnosis = (props) => {
  const {
    isEditable,
    sectionData,
    dispatch,
    showLastUpdatedAt,
    provisionalDiagnosis,
    diagnosisPickerTableRef,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    normalizedTemplates,
    templatesLoading,
    handleTemplateSelected,
    handleAddTemplate,
    handleUpdateTemplate,
    handleDeleteTemplate,
    refreshTemplates,
  } = useProvisionalDiagnosisController(props);

  if (!isEditable && provisionalDiagnosis.length === 0) return null;

  const renderProvisionalDiagnosis = () => {
    if (!isEditable) {
      return (
        <DiagnosisPickerTable
          itemId={"provisionalDiagnosis"}
          isEditable={false}
          ref={diagnosisPickerTableRef}
        />
      );
    }
    return (
      <div className="ipd-provisional-diagnosis-container">
        <DiagnosisPickerTable
          itemId={"provisionalDiagnosis"}
          isEditable={true}
          ref={diagnosisPickerTableRef}
        />
      </div>
    );
  };

  return (
    <RichTextEditWrapper
      readOnly={!isEditable}
      showToolbar={isEditable}
      showActionBtns={isEditable}
      showMicrophone={false}
      title={sectionData?.title}
      icon={dischargeSummaryIcons[`${sectionData?.id}Pc`]}
      // showOnlyClear={isEditable}
      isDataPresent={provisionalDiagnosis?.length}
      onErase={(e) => {
        dispatch(setProvisionalDiagnosis([]));
      }}
      initialValue={
        provisionalDiagnosis || [
          {
            type: "paragraph",
            children: [{ text: "" }],
          },
        ]
      }
      placeholder="Enter provisional diagnosis"
      headerComponent={!!provisionalDiagnosis.length && showLastUpdatedAt}
      templates={normalizedTemplates}
      templateType={"provisionalDiagnosis"}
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
      data={provisionalDiagnosis || []}
      newAutoFillTextToAppend={autoFillTextToAppend}
      setNewAutoFillTextToAppend={setAutoFillTextToAppend}
      renderBody={renderProvisionalDiagnosis}
    />
  );
};

export default ProvisionalDiagnosis;
