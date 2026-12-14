/**
 * "Customise Your Form" drawer of the v2 Admission Assessment editor. Legacy: antd Drawer (right,
 * 70% wide) mounted only while showCustomisationDrawer, extra = "Default Settings"
 * (handleDefaultClick) + "Save" (handleSaveCustomization), onClose = the controller's
 * handleCustomisationDrawerClose (which ALSO saves the customisation, then closes).
 * v2: kit DrawerShell (lg) with the same title, the same two actions and the same close
 * handler. The body stays the legacy remote Customization editor (bridge: drag to reorder,
 * show / hide sections, rename / delete custom modules).
 */
import React from "react";
import { Button } from "@dhspl-tatvacare/tesseract-ui";
import { DrawerShell } from "../../kit";
import { createRemoteComponent } from "../../../../../shared/remoteComponents";
import { CUSTOMISE_DRAWER } from "./assessmentEditorHelpers";

const Customization = createRemoteComponent("Customization");

export default function CustomiseFormDrawerV2({
  open,
  onClose,
  modelData,
  setModelData,
  onDefault,
  onSave,
  onRenameCustomModule,
  onDeleteCustomModule,
}) {
  if (!open) return null;
  return (
    <DrawerShell
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={CUSTOMISE_DRAWER.title}
      size="lg"
      surface="assessment-editor-customise"
      actions={
        <>
          <Button variant="outline" theme="neutral" size="sm" onClick={onDefault}>
            {CUSTOMISE_DRAWER.defaultLabel}
          </Button>
          <Button variant="solid" theme="primary" size="sm" onClick={onSave}>
            {CUSTOMISE_DRAWER.saveLabel}
          </Button>
        </>
      }
    >
      <React.Suspense fallback={<>Loading ...</>}>
        <div data-field-flow="off" data-testid="aa-customise-body">
          <Customization
            onModelChange={(e) => {
              setModelData(e);
            }}
            customModel={modelData}
            onUpdateCustomModuleName={onRenameCustomModule}
            onDeleteCustomModule={onDeleteCustomModule}
          />
        </div>
      </React.Suspense>
    </DrawerShell>
  );
}
