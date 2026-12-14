/**
 * V2ConfirmDialog: the DS ConfirmDialog with v2 defaults. One decision per dialog; the
 * destructive choice is red (tone "error"). Copy comes from the legacy dialog VERBATIM except
 * em dashes, which become a comma or colon (SPEC.md 8).
 *
 * Props
 *   open, onOpenChange(open)
 *   title, description (node), children (extra body, e.g. a reason TextAreaField)
 *   confirmLabel (default "Confirm"), cancelLabel (default "Cancel")
 *   onConfirm, onCancel
 *   tone        "primary" | "error"   confirm button theme
 *   loading     boolean               confirm button spinner (keeps the dialog open)
 *   confirmDisabled boolean
 *   size        "sm" | "md" | "lg"     default "md"
 */
import React from "react";
import { ConfirmDialog } from "@dhspl-tatvacare/tesseract-ui";

export default function V2ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
  tone = "primary",
  loading = false,
  confirmDisabled = false,
  size = "md",
}) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      size={size}
      primaryLabel={confirmLabel}
      onPrimary={onConfirm}
      primaryTheme={tone === "error" ? "error" : "primary"}
      primaryLoading={loading}
      primaryDisabled={confirmDisabled}
      primaryAutoClose={!loading}
      secondaryLabel={cancelLabel}
      onSecondary={() => {
        onCancel?.();
        onOpenChange?.(false);
      }}
    >
      {children}
    </ConfirmDialog>
  );
}
