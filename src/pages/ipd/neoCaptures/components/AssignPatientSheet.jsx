import React from "react";
import {
  Drawer,
  DrawerContent,
} from "@dhspl-tatvacare/tesseract-ui";
import AssignPatientPicker from "./AssignPatientPicker";

function AssignPatientSheet({
  open,
  onClose,
  mode = "opd",
  suggestedName = "",
  dbMatchCandidates = [],
  title = "Change patient",
  confirmLabel = "Confirm change",
  onConfirm,
  confirming = false,
}) {
  return (
    <Drawer open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose?.(); }}>
      <DrawerContent
        side="right"
        width="40%"
        title={title}
      >
        <AssignPatientPicker
          mode={mode}
          suggestedName={suggestedName}
          dbMatchCandidates={dbMatchCandidates}
          confirmLabel={confirmLabel}
          onConfirm={async (patient) => {
            if (onConfirm) await onConfirm(patient);
            onClose?.();
          }}
          confirming={confirming}
        />
      </DrawerContent>
    </Drawer>
  );
}

export default AssignPatientSheet;
