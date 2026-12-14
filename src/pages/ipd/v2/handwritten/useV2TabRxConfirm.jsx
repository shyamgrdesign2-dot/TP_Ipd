/**
 * useV2TabRxConfirm: the v2 twin of tabRx/components/useTabRxConfirm (same promise API and the
 * same Tesseract ConfirmDialog slot convention: the PRIMARY CTA is the safe action, the
 * consequential one sits on the SECONDARY CTA themed by `tone`). Only the presentation differs:
 * no legacy stylesheet, the dialog body renders inside a v2 ScopeRoot.
 *
 *   const [confirm, dialog] = useV2TabRxConfirm();
 *   const ok = await confirm({ title, description, callout, calloutTone, confirmLabel,
 *                              cancelLabel, tone });
 *
 * Controllers take it as their `useConfirm` argument, so the copy they pass is unchanged.
 */
import React, { useCallback, useRef, useState } from "react";
import { ConfirmDialog, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";

export default function useV2TabRxConfirm() {
  // The last options stay while the dialog animates out (no empty flash), as legacy.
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
        // A confirm already waiting is answered "no" before the new one opens (legacy rule).
        resolverRef.current?.(false);
        resolverRef.current = resolve;
        setDialog(options);
        setOpen(true);
      }),
    [],
  );

  const element = (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) settle(false);
      }}
      size={dialog?.size || "md"}
      calloutLines={5}
      title={dialog?.title}
      description={dialog?.description}
      callout={dialog?.callout}
      calloutTone={dialog?.calloutTone || "warning"}
      calloutCustomIcon={<TPLibraryIcon name="danger" variant="bulk" size={24} />}
      primaryLabel={dialog?.cancelLabel || "Cancel"}
      onPrimary={() => settle(false)}
      secondaryLabel={dialog?.confirmLabel || "Continue"}
      onSecondary={() => settle(true)}
      secondaryVariant="outline"
      secondaryTheme={dialog?.tone || "warning"}
      data-ipd-v2="handwritten-confirm"
    />
  );

  return [confirm, element];
}
