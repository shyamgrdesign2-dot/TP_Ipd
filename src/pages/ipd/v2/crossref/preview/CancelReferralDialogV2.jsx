/**
 * CancelReferralDialogV2: the v2 "Confirm Cancel Cross Referral" dialog on the DS ConfirmDialog.
 * Replaces the legacy CancelCrossReferralConfirmationPopup (CommonModal + antd Button) in v2 only;
 * the copy is the legacy text verbatim and the handlers are the controller's:
 *   - "Yes, Cancel Cross Referral" -> handleConfirmCancel (cancel API, success / error toast,
 *     refetch, close on success). The dialog does NOT auto-close, exactly like legacy: on a failed
 *     cancel it stays open with the error toast.
 *   - "No, Go Back", the close icon, Escape and the overlay -> handleCancelModalClose.
 * The kit V2ConfirmDialog auto-closes on confirm unless `loading` (which also disables the
 * button), so this local part uses ConfirmDialog directly with primaryAutoClose={false}.
 */
import React from "react";
import { ConfirmDialog } from "@dhspl-tatvacare/tesseract-ui";

export const CANCEL_DIALOG_COPY = Object.freeze({
  title: "Confirm Cancel Cross Referral",
  body:
    "Are you sure you want to cancel this cross referral? This action will mark the referral as cancelled and cannot be undone.",
  confirm: "Yes, Cancel Cross Referral",
  back: "No, Go Back",
});

export default function CancelReferralDialogV2({ open, onCancel, onConfirm }) {
  return (
    <ConfirmDialog
      open={!!open}
      onOpenChange={(next) => {
        if (!next) onCancel?.();
      }}
      title={CANCEL_DIALOG_COPY.title}
      size="md"
      callout={CANCEL_DIALOG_COPY.body}
      calloutTone="warning"
      calloutLines={4}
      primaryLabel={CANCEL_DIALOG_COPY.confirm}
      onPrimary={onConfirm}
      primaryTheme="error"
      primaryAutoClose={false}
      secondaryLabel={CANCEL_DIALOG_COPY.back}
      onSecondary={onCancel}
    />
  );
}
