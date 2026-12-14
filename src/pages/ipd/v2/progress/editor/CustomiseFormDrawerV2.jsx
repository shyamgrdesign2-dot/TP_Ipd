/**
 * "Customise Your Form" drawer of the v2 Progress Notes editor (legacy: antd Drawer, 70% wide,
 * extra = "Default Settings" + "Save"). Same title, same two actions with the same handlers from
 * useProgressNotesController (handleDefaultClick, handleSaveCustomization), same close
 * (setShowCustomisationDrawer(false)). The body stays the legacy remote Customization editor
 * (bridge: drag to reorder, show / hide sections and vitals, rename / delete custom modules).
 * Mounted only while open, as legacy did.
 */
import React from "react";
import { Button } from "@dhspl-tatvacare/tesseract-ui";
import { DrawerShell } from "../../kit";
import { createRemoteComponent } from "../../../../../shared/remoteComponents";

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
      title="Customise Your Form"
      size="lg"
      surface="progress-editor-customise"
      actions={
        <>
          <Button variant="outline" theme="neutral" size="sm" onClick={onDefault}>
            Default Settings
          </Button>
          <Button variant="solid" theme="primary" size="sm" onClick={onSave}>
            Save
          </Button>
        </>
      }
    >
      <React.Suspense fallback={<>Loading ...</>}>
        <div data-field-flow="off">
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
