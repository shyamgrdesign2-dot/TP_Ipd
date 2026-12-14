/**
 * DischargeSummaryPreviewV2 (owner: discharge-preview): the Discharge Summary workspace tab, v2.
 * Rendered by patientDetails.jsx renderContentV2 case "dischargeSummary" when useIpdUiV2() is on.
 *
 * Props contract (architect stub, unchanged):
 *   view                         "written" (Write Notes on and the Written view selected) | "typed"
 *   isWriteNotesEnabled, dischargeView
 *   lockNotice                   node or false: the host's v2 record-locked notice (shell
 *                                RecordLockedNoticeV2, re-punctuated copy) under the legacy
 *                                isDsLocked condition
 *   isDsLocked, isDsFrozen, isLegalHold, isDsActiveEditionEditable, dsCanPrint, isOnlyViewMode
 *   patientDetails, patient_data, fromTab
 *   dsActiveDocument, hasActiveRevisionDraft
 *   dischargeSummaryReadonlyRef  ref the host's print handler calls (.current.handlePrintClick())
 *   actualDischargeSummaryData, printSettings
 *   onEdit, onPrintPreview, onPrint, onSettings, onDownload
 *   toolbar                      the ToolbarActions block exactly as legacy (typed view only)
 *
 * Typed view (owner 07-Dec-2026, "I wanted my exact older discharge summary"): the PRODUCTION
 * preview, rendered exactly as the legacy branch of patientDetails renders it, inside the v2
 * white card with no v2 re-skin: the legacy container classes and DischargeSummaryReadonly (Summary Progress tracker + PDF pages) with the same props, then the
 * unchanged floating toolbar node. Only the lock notice is the v2 one (re-punctuated copy, no em
 * dash), in its own ScopeRoot above the legacy body. The tab-level actions (Edit Summary, print preview, print, settings, download)
 * live ONLY in that toolbar, as legacy; this view does not re-implement them, and the header slot
 * (version, status, primary CTA, overflow) is the shell's DischargeHeaderSlotV2.
 *
 * Written view: lock notice, then the handwritten discharge summary viewer with the legacy props.
 * Since integration this is the v2 twin v2/handwritten/DischargeWrittenViewV2 (same props, owner:
 * handwritten), which keeps the unchanged ToolbarActions and its own ScopeRoot.
 */
import React from "react";
import { ScopeRoot } from "../../kit";
import DischargeWrittenView from "../../handwritten/DischargeWrittenViewV2";
import DayWiseDiagnosisComparisonV2 from "./DayWiseDiagnosisComparisonV2";
import DischargeSummaryReadonly from "../../../dischargeSummary/DischargeSummaryReadonly";
import styles from "./DischargeSummaryPreviewV2.module.css";

export default function DischargeSummaryPreviewV2({
  view,
  lockNotice,
  isDsLocked,
  isOnlyViewMode,
  patientDetails,
  patient_data,
  fromTab,
  dsActiveDocument,
  hasActiveRevisionDraft,
  dischargeSummaryReadonlyRef,
  toolbar,
}) {
  if (view === "written") {
    return (
      <div className={styles.written} data-discharge-view="written">
        {lockNotice ? (
          <ScopeRoot surface="discharge-written" className={styles.writtenNotice}>
            {lockNotice}
          </ScopeRoot>
        ) : null}
        <div className={styles.writtenBody}>
          <DischargeWrittenView
            patientDetails={patientDetails}
            patient_data={patient_data}
            fromTab={fromTab}
            readOnly={isOnlyViewMode || isDsLocked}
          />
        </div>
      </div>
    );
  }

  return (
    <>
      <div className={styles.legacy} data-discharge-view="typed">
        {lockNotice ? (
          <ScopeRoot surface="discharge-preview" className={styles.legacyNotice}>
            {lockNotice}
          </ScopeRoot>
        ) : null}
        <div className="ipd-adm-assess-container-readable ipd-discharge-summary-container-readable">
          {/* Owner, 09-Dec-2026: the Day-wise Diagnosis Comparison above the preview is a v2
              collapsible section card with the kit data table (same rows via getRows; hidden
              when empty, as legacy). The tracker and PDF pages below stay exactly legacy. */}
          <ScopeRoot surface="discharge-day-wise" className={styles.dayWise}>
            <DayWiseDiagnosisComparisonV2 data={dsActiveDocument} />
          </ScopeRoot>
          <DischargeSummaryReadonly
            ref={dischargeSummaryReadonlyRef}
            data={hasActiveRevisionDraft ? dsActiveDocument : undefined}
            forceDraftWatermark={hasActiveRevisionDraft}
          />
        </div>
      </div>
      {/* The host's ToolbarActions node, unchanged. `|| null` only drops the stray "0" its
          `length && (...)` guard yields when the summary is empty. */}
      {toolbar || null}
    </>
  );
}
