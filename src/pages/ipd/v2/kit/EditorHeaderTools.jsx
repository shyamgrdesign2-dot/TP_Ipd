/**
 * Typed editor header tools (owner, 09-Dec-2026), shared by every v2 editor header:
 *
 *   AutofillButton   the AI action in the UAT look (owner, 09-Dec-2026): a subtle violet gradient
 *                    tonal chip with the copy icon in violet and the label in the AI gradient. It
 *                    shows the full legacy title ("Autofill From Prev. Progress Notes (07 Dec,
 *                    9:15AM)") when there is room and ends in an ellipsis when there is not; the
 *                    full title is always its tooltip and accessible name.
 *   CustomiseButton  always an icon-only neutral tonal button with the linear `setting` icon
 *                    (settings/setting.svg); "Customise" is its tooltip and accessible name.
 *
 * Handlers are the editors' own; only the look changed.
 */
import React from "react";
import { Button, TPLibraryIcon, Tooltip } from "@dhspl-tatvacare/tesseract-ui";
import ActionIcon from "./ActionIcon";
import styles from "./EditorHeaderTools.module.css";

export const CUSTOMISE_ICON = "setting";

export function AutofillButton({ title, icon, onClick, disabled, label = "Autofill" }) {
  const text = title || label;
  return (
    <Tooltip content={text} side="bottom">
      <Button
        variant="tonal"
        theme="primary"
        size="sm"
        className={styles.autofill}
        aria-label={text}
        onClick={onClick}
        disabled={disabled}
        leftIcon={icon ? <TPLibraryIcon name={icon} variant="linear" size={16} /> : undefined}
      >
        <span className={styles.autofillText}>{text}</span>
      </Button>
    </Tooltip>
  );
}

export function CustomiseButton({ onClick, disabled, label = "Customise" }) {
  return (
    <ActionIcon
      icon={CUSTOMISE_ICON}
      label={label}
      theme="neutral"
      variant="tonal"
      iconVariant="linear"
      tooltipSide="bottom"
      onClick={onClick}
      disabled={disabled}
    />
  );
}
