/**
 * DischargeConfirmationPopupV2: v2 view of dischargeSummary/components/DischargeConfirmationPopup.jsx
 * (the confirmation that follows the discharge details drawer). Same props as legacy:
 * isModalOpen, onCancel, onConfirm, apiToCall, isConfirmLoading.
 *
 * Copy (title, confirm label, warning body) comes from the shared getDischargeConfirmationCopy
 * (moved verbatim). The DS ConfirmDialog (kit V2ConfirmDialog): title, the warning body in a
 * warning alert, "No, Go Back" and the confirm label with its loading state.
 *
 * Closing rules (legacy parity, CommonModal):
 *   "No, Go Back" calls onCancel once, and does nothing while the confirm is loading (legacy
 *   disabled only that link). The close cross, Escape and the scrim call onCancel once, also
 *   while loading (legacy CommonModal onCancel and its cross were never disabled). The DS dialog
 *   reports one Go Back click twice (secondary handler + auto-close); the extra reports of that
 *   click are ignored. Confirm calls onConfirm only. The dialog stays open while the host keeps
 *   isModalOpen set (the DS auto-close after the primary click is ignored), so the loading
 *   state shows.
 */
import React, { useRef } from "react";
import { ScopeRoot, V2Alert, V2ConfirmDialog } from "../../kit";
import { getDischargeConfirmationCopy } from "../../../dischargeSummary/components/dischargeConfirmationPopupHelpers";
import styles from "./DischargeConfirmationPopupV2.module.css";

export const GO_BACK_LABEL = "No, Go Back";

export default function DischargeConfirmationPopupV2({
  isModalOpen,
  onCancel,
  onConfirm,
  apiToCall,
  isConfirmLoading = false,
}) {
  const { confirmTitle, confirmButtonLabel, warningBody } = getDischargeConfirmationCopy(apiToCall);
  const confirmedRef = useRef(false);
  // One Go Back click reaches the DS dialog through several paths (the secondary handler, the
  // kit's onOpenChange(false) and the DS auto-close): only the first one counts.
  const closeHandledRef = useRef(false);
  const markCloseHandled = () => {
    closeHandledRef.current = true;
    setTimeout(() => {
      closeHandledRef.current = false;
    }, 0);
  };

  return (
    <V2ConfirmDialog
      open={!!isModalOpen}
      onCancel={() => {
        // "No, Go Back": disabled while the confirm is loading, as legacy.
        markCloseHandled();
        if (!isConfirmLoading) onCancel?.();
      }}
      onOpenChange={(next) => {
        if (next) return;
        if (confirmedRef.current) {
          confirmedRef.current = false;
          return;
        }
        if (closeHandledRef.current) return;
        // Close cross, Escape, scrim: legacy CommonModal onCancel (not gated by loading).
        markCloseHandled();
        onCancel?.();
      }}
      title={confirmTitle}
      confirmLabel={confirmButtonLabel}
      cancelLabel={GO_BACK_LABEL}
      onConfirm={() => {
        confirmedRef.current = true;
        onConfirm?.();
      }}
      loading={isConfirmLoading}
      confirmDisabled={isConfirmLoading}
    >
      {/* The dialog portals to <body>: its body gets its own ScopeRoot (SPEC 17.2). */}
      <ScopeRoot surface="discharge-confirmation-popup" className={styles.body}>
        <V2Alert tone="warning">{warningBody}</V2Alert>
      </ScopeRoot>
    </V2ConfirmDialog>
  );
}
