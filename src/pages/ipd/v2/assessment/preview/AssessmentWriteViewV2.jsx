/**
 * AssessmentWriteViewV2: the Write Notes (GB_IPD_ENABLE_WRITE_NOTES) branch of the v2 Admission
 * Assessment tab (owner: assessment-preview). Same behaviour as assessmentForm/AssessmentWriteView
 * through the shared useAssessmentWriteViewController (moved verbatim from that file).
 *
 *   no written entry -> the typed preview (TypedAssessmentPreviewV2) + the page ToolbarActions
 *                       block, exactly the legacy element and props (glass toolbar, never rebuilt)
 *   written entry    -> TabRxEntryCard (legacy bridge, owner: handwritten) with the legacy props:
 *                       handwritten pages, Written | Digital switch, floating toolbar, digitize,
 *                       edit and the 24 hour lock reason. Its Digital view renders
 *                       AssessmentDigitalPreview, which switches to AssessmentDigitalPreviewV2.
 */
import React from "react";
import TabRxEntryCard from "../../handwritten/TabRxEntryCardV2";
import ToolbarActions from "../../../components/ToolbarActions/ToolbarActions";
import { versionChoicesFor } from "../../../tabRx/components/VersionChoiceMenu";
import useAssessmentWriteViewController from "../../../assessmentForm/useAssessmentWriteViewController";
import TypedAssessmentPreviewV2 from "./TypedAssessmentPreviewV2";

export const ASSESSMENT_LOCK_REASON = "Assessment can be edited within 24 hours";

export default function AssessmentWriteViewV2({
  patientDetails,
  patient_data,
  fromTab,
  isOnlyViewMode,
  onPrintPreview,
  onPrint,
  onSettings,
  onDownload,
  onEditTyped,
}) {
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
        <TypedAssessmentPreviewV2 />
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
      lockReason={baseCanEdit && !withinWindow ? ASSESSMENT_LOCK_REASON : null}
      showTitle={false}
      fillPage
      floatingToolbar
      digitalFallback={null}
      digitalFallbackAuthor={digitalFallbackAuthor}
      fallbackActions={fallbackActions}
      printChoices={versionChoicesFor([visibleEntry], "assessment")}
      showAuthorDate={false}
    />
  );
}
