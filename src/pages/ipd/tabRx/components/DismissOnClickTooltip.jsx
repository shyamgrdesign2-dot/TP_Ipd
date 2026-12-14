import React, { cloneElement, useState } from "react";
import { Tooltip } from "@dhspl-tatvacare/tesseract-ui";

/**
 * Tesseract Tooltip that closes on click / while disabled.
 * Native print dialogs steal focus and leave hover tooltips stuck open otherwise.
 */
export default function DismissOnClickTooltip({
  content,
  side = "top",
  disabled = false,
  children,
  ...rest
}) {
  const [open, setOpen] = useState(false);
  const child = React.Children.only(children);

  return (
    <Tooltip
      {...rest}
      content={content}
      side={side}
      disabled={disabled}
      open={disabled ? false : open}
      onOpenChange={(next) => {
        if (!disabled) setOpen(!!next);
        else setOpen(false);
      }}
    >
      {cloneElement(child, {
        onClick: (e) => {
          setOpen(false);
          // Drop focus so the tip cannot reopen while the print dialog is up.
          try {
            e?.currentTarget?.blur?.();
          } catch (_) {
            /* ignore */
          }
          child.props.onClick?.(e);
        },
      })}
    </Tooltip>
  );
}
