/**
 * ActionIcon: an icon-only action. Tesseract Button (tonal, primary by default) with a bulk
 * TPLibraryIcon, an aria-label and a Tesseract Tooltip. 36px square on a fine pointer, 42px on a
 * coarse pointer (touch). Every icon-only control in v2 is an ActionIcon.
 *
 * Props
 *   icon      string   V2_ICONS value or a registered name (required)
 *   label     string   tooltip text AND aria-label (required, no em dashes)
 *   onClick   fn
 *   theme     "primary" | "neutral" | "error"   default "primary" (blue tonal)
 *   variant   "tonal" | "ghost"                 default "tonal"
 *   disabled  boolean
 *   disabledReason string  tooltip text while disabled (falls back to label)
 *   pressed   boolean  marks a toggle on (aria-pressed)
 *   tooltipSide "top" | "bottom" | "left" | "right"  default "top"
 *   ...rest   aria-* / data-* reach the button
 *
 * @example
 *   <ActionIcon icon={V2_ICONS.print} label="Print" onClick={onPrint} />
 */
import React, { forwardRef } from "react";
import { Button, Tooltip } from "@dhspl-tatvacare/tesseract-ui";
import { actionGlyph } from "./Glyphs";
import styles from "./ActionIcon.module.css";

const ActionIcon = forwardRef(function ActionIcon(
  {
    icon,
    label,
    onClick,
    theme = "primary",
    variant = "tonal",
    disabled = false,
    disabledReason,
    pressed,
    tooltipSide = "top",
    iconVariant = "bulk",
    glyph,
    className,
    ...rest
  },
  ref,
) {
  const tip = disabled && disabledReason ? disabledReason : label;
  const button = (
    <Button
      ref={ref}
      variant={variant}
      theme={theme}
      size="sm"
      icon={glyph || actionGlyph(icon, iconVariant)}
      aria-label={label}
      aria-pressed={pressed === undefined ? undefined : Boolean(pressed)}
      disabled={disabled}
      onClick={onClick}
      className={[styles.action, className].filter(Boolean).join(" ")}
      data-v2-action-icon=""
      {...rest}
    />
  );
  return (
    <Tooltip content={tip} side={tooltipSide}>
      {disabled ? <span className={styles.disabledWrap}>{button}</span> : button}
    </Tooltip>
  );
});

export default ActionIcon;
