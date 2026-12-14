/**
 * "Customise Your Form" drawer of the v2 Cross Referral forms (legacy: antd Drawer, 70% wide,
 * extra = "Default Settings" + "Save"). Same title, same two actions with the controller's
 * handlers (handleDefaultClick, handleSaveCustomization), same close
 * (setShowCustomisationDrawer(false)). The body stays the legacy remote Customization editor
 * (bridge). `customModel` is passed exactly as each legacy form passed it: the request form
 * customises only the first section ([modelData[0]]), the response form the whole modelData.
 * Mounted only while open, as legacy did.
 */
import React from "react";
import { Button } from "@dhspl-tatvacare/tesseract-ui";
import { DrawerShell } from "../../kit";
import { createRemoteComponent } from "../../../../../shared/remoteComponents";

const Customization = createRemoteComponent("Customization");

export const CUSTOMISE_DRAWER = Object.freeze({
  title: "Customise Your Form",
  defaultLabel: "Default Settings",
  saveLabel: "Save",
});

export default function CustomiseFormDrawerV2({ open, onClose, customModel, setModelData, onDefault, onSave, onRenameCustomModule, onDeleteCustomModule }) {
  if (!open) return null;
  return (
    <DrawerShell
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={CUSTOMISE_DRAWER.title}
      size="lg"
      surface="crossref-editor-customise"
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
        <div data-field-flow="off">
          <Customization
            onModelChange={(e) => {
              setModelData(e);
            }}
            customModel={customModel}
            onUpdateCustomModuleName={onRenameCustomModule}
            onDeleteCustomModule={onDeleteCustomModule}
          />
        </div>
      </React.Suspense>
    </DrawerShell>
  );
}
