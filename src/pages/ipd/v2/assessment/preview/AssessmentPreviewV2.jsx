/**
 * AssessmentPreviewV2: the v2 Admission Assessment workspace tab (owner: assessment-preview).
 * Rendered by patientDetails.jsx renderContentV2 case "assessment" when useIpdUiV2() is true.
 *
 * Layout (docs/ipd-v2/SPEC.md 3, 5, 7):
 *   ScopeRoot "assessment-preview"
 *     lockedBanner (the host's v2 record-locked notice, rendered as given)
 *     Write Notes on  -> AssessmentWriteViewV2 (written card, or typed preview + its toolbar)
 *     Write Notes off -> TypedAssessmentPreviewV2 (one record card, sections unboxed)
 *     `toolbar` node unchanged (floating glass ToolbarActions; null when Write Notes is on)
 *
 * Props contract (unchanged from the stub; do not rename, the host passes exactly these):
 *   patientDetails, patient_data, fromTab, isEditable, isOnlyViewMode, isWriteNotesEnabled,
 *   assessmentsData, lockedBanner, lockState, onPrintPreview, onPrint, onSettings, onDownload,
 *   onEditTyped, printChoices, toolbar.
 * isEditable / assessmentsData / lockState / printChoices are not read here: the typed preview
 * reads isEditable from location state through the shared controller exactly as legacy
 * AssessmentsForm did, and printChoices already sits inside `toolbar`.
 */
import React from "react";
import { ScopeRoot } from "../../kit";
import AssessmentWriteViewV2 from "./AssessmentWriteViewV2";
import TypedAssessmentPreviewV2 from "./TypedAssessmentPreviewV2";
import styles from "./AssessmentPreview.module.css";

export default function AssessmentPreviewV2({
  patientDetails,
  patient_data,
  fromTab,
  isOnlyViewMode,
  isWriteNotesEnabled,
  lockedBanner,
  onPrintPreview,
  onPrint,
  onSettings,
  onDownload,
  onEditTyped,
  toolbar,
}) {
  return (
    <ScopeRoot
      surface="assessment-preview"
      className={styles.root}
      data-mode={isWriteNotesEnabled ? "write-notes" : "typed"}
    >
      {lockedBanner}
      {isWriteNotesEnabled ? (
        <AssessmentWriteViewV2
          patientDetails={patientDetails}
          patient_data={patient_data}
          fromTab={fromTab}
          isOnlyViewMode={isOnlyViewMode}
          onPrintPreview={onPrintPreview}
          onPrint={onPrint}
          onSettings={onSettings}
          onDownload={onDownload}
          onEditTyped={onEditTyped}
        />
      ) : (
        <TypedAssessmentPreviewV2 />
      )}
      {toolbar}
    </ScopeRoot>
  );
}
