/**
 * The full-width side drawer that edits an Admission Assessment part from the Discharge Summary
 * (Physical Examination, Functional Assessment, Presenting Complaints).
 * Legacy (components/DrawerWrapper): antd Drawer, width 100%, header back arrow (onClose) +
 * "Add <title>" + a "Save" button (onSave), then the warning banner "Disclaimer: This <title>
 * section in the Discharge Summary is directly linked with the Admission Assessment Form. If
 * you add or edit details here, the same changes will be automatically updated there!", then the
 * bridged editor. Close and Save call the same legacy handlers (they toggle the drawer).
 * v2: kit DrawerShell (xl) with the same title, the same Save action and handlers, the
 * disclaimer as a warning V2Alert, the bridged editor in a remote frame.
 */
import React from "react";
import { Button } from "@dhspl-tatvacare/tesseract-ui";
import { DrawerShell, V2Alert } from "../../../kit";
import { LINKED_DRAWER } from "../dischargeEditorV2Helpers";
import { RemoteEditorFrame } from "./EditorSection";

export default function LinkedSectionDrawerV2({ open, title, onClose, onSave, surface, children }) {
  if (!open) return null;
  return (
    <DrawerShell
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={LINKED_DRAWER.titleOf(title)}
      size="xl"
      surface={surface}
      actions={
        <Button variant="solid" theme="primary" size="sm" onClick={onSave}>
          {LINKED_DRAWER.saveLabel}
        </Button>
      }
    >
      <V2Alert tone="warning" title={LINKED_DRAWER.disclaimerLabel}>
        {LINKED_DRAWER.disclaimerOf(title)}
      </V2Alert>
      <RemoteEditorFrame kind="linked-editor">{children}</RemoteEditorFrame>
    </DrawerShell>
  );
}
