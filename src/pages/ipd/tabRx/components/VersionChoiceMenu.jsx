import React, { cloneElement } from "react";
import {
  TesseractThemeProvider,
  TPLibraryIcon,
} from "@dhspl-tatvacare/tesseract-ui";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "./TpMenu";
import { hasDigitalNotes } from "../utils/tabRxExport";

// Written vs Digital chooser for date-header print / download icons.
export const VERSION_CHOICES = [
  {
    key: "written",
    label: "Written",
    hint: "Handwritten pages, as written",
    icon: "essential:e-pen",
  },
  {
    key: "digital",
    label: "Digital",
    hint: "Typed and digitized entries only",
    icon: "ai:ai-document",
  },
];

/** Written stays available. Digital is disabled when the set has no typed or digitized note. */
export const versionChoicesFor = (rows, formKey) => {
  const digitalOn = hasDigitalNotes(rows, formKey);
  return VERSION_CHOICES.map((choice) =>
    choice.key !== "digital"
      ? choice
      : {
          ...choice,
          disabled: !digitalOn,
          hint: digitalOn
            ? choice.hint
            : "No digitized or typed notes to print",
        }
  );
};

const VersionChoiceMenu = ({
  heading,
  onSelect,
  choices = VERSION_CHOICES,
  children,
  side = "bottom",
  align = "start",
}) => {
  // No Written | Digital choice: the icon prints or downloads immediately.
  if (!choices?.length) {
    return cloneElement(children, {
      onClick: (event) => {
        children.props.onClick?.(event);
        onSelect?.();
      },
    });
  }
  return (
  <TesseractThemeProvider colorScheme="light">
    <Menu>
      <MenuTrigger asChild>{children}</MenuTrigger>
      <MenuContent side={side} align={align} className="toolbar-print-choice">
        <div className="toolbar-print-choice__title">{heading}</div>
        <div className="toolbar-print-choice__divider" aria-hidden="true" />
        {choices.map((c) => (
          <MenuItem
            key={c.key}
            className="toolbar-print-choice__option"
            disabled={!!c.disabled}
            onSelect={() => {
              if (c.disabled) return;
              // Let the menu unmount before heavy print work so the UI stays clickable.
              setTimeout(() => onSelect(c.key), 0);
            }}
          >
            <span className="toolbar-print-choice__icon" aria-hidden="true">
              <TPLibraryIcon name={c.icon} variant="linear" size={20} />
            </span>
            <div className="toolbar-print-choice__item">
              <div className="toolbar-print-choice__label">{c.label}</div>
              <div className="toolbar-print-choice__hint">{c.hint}</div>
            </div>
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  </TesseractThemeProvider>
  );
};

export default VersionChoiceMenu;
