/**
 * Admission Assessment Write Form surface.
 * When smartIpdFiles exist: bare TabRx card (Written | Digital + floating toolbar).
 * Otherwise the typed AssessmentsForm + page toolbar.
 * Behaviour lives in useAssessmentWriteViewController (shared with the v2 view).
 */
import React from "react";
import TabRxEntryCard from "../tabRx/components/TabRxEntryCard";
import "../tabRx/components/TabRxEntryCard.scss";
import AssessmentsForm from "./AssessmentsForm";
import ToolbarActions from "../components/ToolbarActions/ToolbarActions";
import { versionChoicesFor } from "../tabRx/components/VersionChoiceMenu";
import useAssessmentWriteViewController from "./useAssessmentWriteViewController";

const AssessmentWriteView = ({
  patientDetails,
  patient_data,
  fromTab,
  isEditable,
  isOnlyViewMode,
  onPrintPreview,
  onPrint,
  onSettings,
  onDownload,
  onEditTyped,
}) => {
  const {
    visibleEntry,
    currentUserId,
    handleDigitizeEntry,
    handleEditWritten,
    handleEditDigital,
    fallbackActions,
    digitalFallbackAuthor,
    withinWindow,
    baseCanEdit,
    canEdit,
  } = useAssessmentWriteViewController({
    patientDetails,
    patient_data,
    fromTab,
    isOnlyViewMode,
    onPrintPreview,
    onPrint,
    onSettings,
    onDownload,
  });

  if (!visibleEntry) {
    return (
      <>
        <AssessmentsForm isEditable={isEditable} />
        <div className="ipd-toolbar-edit-custom-print-download">
          <ToolbarActions
            showEditForm={!isOnlyViewMode}
            onEdit={onEditTyped}
            onPrintPreview={onPrintPreview}
            onPrint={onPrint}
            onSettings={onSettings}
            onDownload={onDownload}
          />
        </div>
      </>
    );
  }

  return (
    <TabRxEntryCard
      entry={visibleEntry}
      patientDetails={patientDetails}
      canEdit={canEdit}
      canDelete={false}
      currentUserId={currentUserId}
      onEdit={handleEditWritten}
      onEditDigital={canEdit ? handleEditDigital : null}
      onDigitize={baseCanEdit ? handleDigitizeEntry : null}
      lockReason={
        baseCanEdit && !withinWindow
          ? "Assessment can be edited within 24 hours"
          : null
      }
      showTitle={false}
      fillPage
      floatingToolbar
      // Built-in “not digitized yet” + Digitize CTA — do not mount AssessmentsForm here.
      digitalFallback={null}
      digitalFallbackAuthor={digitalFallbackAuthor}
      fallbackActions={fallbackActions}
      printChoices={versionChoicesFor([visibleEntry], "assessment")}
      showAuthorDate={false}
    />
  );
};

export default AssessmentWriteView;
