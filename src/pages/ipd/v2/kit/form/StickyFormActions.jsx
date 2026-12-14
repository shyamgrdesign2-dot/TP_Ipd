/**
 * StickyFormActions: the action bar pinned to the bottom of an editor page or drawer.
 * Right side: at most 2 buttons (secondary outline neutral, then the solid primary last, so the
 * primary sits nearest the thumb on iPad). Left side: `start` (draft state, Clear, a notice).
 * `more`: extra actions in an OverflowMenu placed before the buttons.
 * Keep the legacy labels verbatim ("Save Admission Assessment", "Save & Print" ...).
 *
 * Props
 *   primary    { label, onClick, loading?, disabled?, theme? }
 *   secondary  { label, onClick, loading?, disabled? }
 *   more       OverflowMenu items
 *   start      node
 *   sticky     boolean default true (false inside DrawerShell footer, which is already pinned)
 */
import React from "react";
import { Button } from "@dhspl-tatvacare/tesseract-ui";
import OverflowMenu from "../OverflowMenu";
import styles from "./StickyFormActions.module.css";

export default function StickyFormActions({ primary, secondary, more, start, sticky = true, className }) {
  return (
    <div className={[styles.bar, className].filter(Boolean).join(" ")} data-sticky={sticky || undefined} data-kit="form-actions">
      <div className={styles.start}>{start}</div>
      <div className={styles.end}>
        {more?.length ? <OverflowMenu items={more} /> : null}
        {secondary ? (
          <Button variant="outline" theme="neutral" onClick={secondary.onClick} loading={secondary.loading} disabled={secondary.disabled}>
            {secondary.label}
          </Button>
        ) : null}
        {primary ? (
          <Button variant="solid" theme={primary.theme || "primary"} onClick={primary.onClick} loading={primary.loading} disabled={primary.disabled}>
            {primary.label}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
