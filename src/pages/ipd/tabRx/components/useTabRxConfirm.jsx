import React, { useCallback, useRef, useState } from "react";
import { ConfirmDialog, TesseractThemeProvider, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import "@dhspl-tatvacare/tesseract-ui/styles.css";
import "./useTabRxConfirm.scss";

// Tesseract ConfirmDialog as a promise: `const ok = await confirm({...})`.
// Tesseract convention: the PRIMARY CTA is the safe action (cancel / keep
// editing); the consequential action sits on the SECONDARY CTA.
//
// confirm({ title, description, callout, calloutTone, confirmLabel, cancelLabel, tone })
//   tone: "warning" | "error" | "primary"  (theme of the confirming CTA)
export const useTabRxConfirm = () => {
  // The last options stay in place while the dialog animates out, so it never
  // flashes empty with default labels as it fades.
  const [dialog, setDialog] = useState(null);
  const [open, setOpen] = useState(false);
  const resolverRef = useRef(null);

  const settle = useCallback((result) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setOpen(false);
    resolve?.(result);
  }, []);

  const confirm = useCallback(
    (options) =>
      new Promise((resolve) => {
        // A confirm already waiting is answered "no" before the new one opens.
        resolverRef.current?.(false);
        resolverRef.current = resolve;
        setDialog(options);
        setOpen(true);
      }),
    []
  );

  const element = (
    <TesseractThemeProvider colorScheme="light">
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          if (!next) settle(false);
        }}
        size={dialog?.size || "md"}
        className="tabrx-confirm"
        calloutLines={5}
        title={dialog?.title}
        description={dialog?.description}
        callout={dialog?.callout}
        calloutTone={dialog?.calloutTone || "warning"}
        calloutCustomIcon={<TPLibraryIcon name="essential:danger" variant="bulk" size={24} />}
        primaryLabel={dialog?.cancelLabel || "Cancel"}
        onPrimary={() => settle(false)}
        secondaryLabel={dialog?.confirmLabel || "Continue"}
        onSecondary={() => settle(true)}
        secondaryVariant="outline"
        secondaryTheme={dialog?.tone || "warning"}
      />
    </TesseractThemeProvider>
  );

  return [confirm, element];
};

export default useTabRxConfirm;
