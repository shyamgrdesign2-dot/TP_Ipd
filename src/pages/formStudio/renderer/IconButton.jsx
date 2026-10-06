import React from "react";
import { Button, TPLibraryIcon, Tooltip } from "@dhspl-tatvacare/tesseract-ui";

// Icon-only Tesseract button with a dark Tooltip and an aria-label (house rule).
// `active` switches the icon to bulk for a selected / on state.
const IconButton = React.forwardRef(
  (
    {
      icon,
      label,
      onClick,
      disabled = false,
      active = false,
      size = "sm",
      variant = "ghost",
      theme = "neutral",
      side = "bottom",
      iconSize = 16,
      className = "",
      ...rest
    },
    ref
  ) => {
    const button = (
      <Button
        ref={ref}
        variant={variant}
        theme={theme}
        size={size}
        aria-label={label}
        aria-pressed={active || undefined}
        disabled={disabled}
        className={`fs-icon-btn ${className}`}
        icon={
          // The product's three-dot menu icon (as on the Write Form cards).
          icon === "3-dots-more" ? (
            <TPLibraryIcon name="3-dots-more" corner="straight" variant="bold" size={iconSize} />
          ) : (
            <TPLibraryIcon name={icon} variant={active ? "bulk" : "linear"} size={iconSize} />
          )
        }
        onClick={onClick}
        {...rest}
      />
    );
    return (
      <Tooltip content={label} side={side}>
        {disabled ? <span className="fs-tip-wrap">{button}</span> : button}
      </Tooltip>
    );
  }
);

IconButton.displayName = "IconButton";

export default IconButton;
