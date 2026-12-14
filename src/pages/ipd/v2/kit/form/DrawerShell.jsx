/**
 * DrawerShell / FormDrawer: right-side drawers on the DS Drawer (print previews, settings,
 * side forms). Header grammar (HMS forms-and-drawers): bold close-square first, a divider,
 * title (+ status badge) and one subtitle line, then at most 2 header CTAs with More last.
 * Header, body and footer each render inside a ScopeRoot (the drawer portals to <body>, outside
 * the page's ScopeRoot), so fonts, the type scale and the legacy-rule guard apply.
 *
 * Props
 *   open, onOpenChange(open)     controlled (required)
 *   title       node   required
 *   subtitle    node   one line (patient as "Name (F, 18Y)", record date)
 *   status      node   a Tesseract Badge beside the title
 *   actions     node   header CTAs (Tesseract Buttons / ActionGroup). Max 2 + More.
 *   footer      node   usually <StickyFormActions .../>
 *   size        "sm" 480 | "md" 720 (default) | "lg" 960 | "xl" 94vw | number px
 *   surface     string ScopeRoot surface name, default "drawer"
 *   dirty, confirmDiscard   when BOTH are true, closing asks "Discard changes?" first. Turn
 *               confirmDiscard on only where the legacy screen already confirmed a dirty close
 *               (parity: no new dialogs).
 *   bodyFlush   boolean  body without padding (PDF / page viewers)
 *
 * FormDrawer is DrawerShell with the body marked as a fieldFlow region (Enter moves on).
 */
import React, { useState } from "react";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  TPLibraryIcon,
  Tooltip,
} from "@dhspl-tatvacare/tesseract-ui";
import ScopeRoot from "../ScopeRoot";
import V2ConfirmDialog from "./V2ConfirmDialog";
import { useFieldFlow } from "./fieldFlow";
import { V2_ICONS } from "../icons";
import styles from "./DrawerShell.module.css";

const WIDTHS = { sm: 480, md: 720, lg: 960, xl: "94vw" };

export function DrawerShell({
  open,
  onOpenChange,
  title,
  subtitle,
  status,
  actions,
  footer,
  size = "md",
  surface = "drawer",
  dirty = false,
  confirmDiscard = false,
  bodyFlush = false,
  fieldFlow = false,
  children,
}) {
  const [asking, setAsking] = useState(false);
  const width = typeof size === "number" ? size : WIDTHS[size] || WIDTHS.md;

  const handleOpenChange = (next) => {
    if (!next && dirty && confirmDiscard) {
      setAsking(true);
      return;
    }
    onOpenChange?.(next);
  };

  const header = (
    <ScopeRoot surface={`${surface}-header`} className={styles.header}>
      <Tooltip content="Close" side="bottom">
        <DrawerClose asChild>
          <button type="button" className={styles.close} aria-label="Close">
            <TPLibraryIcon name={V2_ICONS.close} variant="bold" size={22} />
          </button>
        </DrawerClose>
      </Tooltip>
      <span className={styles.divider} aria-hidden="true" />
      <div className={styles.headText}>
        <div className={styles.titleRow}>
          <DrawerTitle className={styles.title}>{title}</DrawerTitle>
          {status ? <span className={styles.status}>{status}</span> : null}
        </div>
        {subtitle ? <DrawerDescription className={styles.subtitle}>{subtitle}</DrawerDescription> : null}
      </div>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </ScopeRoot>
  );

  return (
    <>
      <Drawer open={open} onOpenChange={handleOpenChange}>
        <DrawerContent
          side="right"
          width={width}
          header={header}
          showClose={false}
          bodyPadding={0}
          className={styles.content}
          footer={footer ? <ScopeRoot surface={`${surface}-footer`} className={styles.footer}>{footer}</ScopeRoot> : undefined}
        >
          <ScopeRoot
            surface={surface}
            fill
            className={styles.body}
            data-flush={bodyFlush || undefined}
            data-field-flow={fieldFlow ? "" : undefined}
          >
            {children}
          </ScopeRoot>
        </DrawerContent>
      </Drawer>
      <V2ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="Discard changes?"
        description="Your unsaved changes will be lost."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        tone="error"
        onConfirm={() => {
          setAsking(false);
          onOpenChange?.(false);
        }}
      />
    </>
  );
}

export function FormDrawer(props) {
  useFieldFlow();
  return <DrawerShell {...props} fieldFlow />;
}

export default DrawerShell;
