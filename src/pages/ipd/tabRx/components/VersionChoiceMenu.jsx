import React from "react";
import { TesseractThemeProvider, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "./TpMenu";

// "Which version?" menu for print / download triggers when written notes exist:
// Written (the handwritten pages) or Digital (typed + digitized notes). Same look
// as the IPD toolbar's print chooser (.toolbar-print-choice). The trigger is any
// element; `onSelect("written" | "digital")`.
export const VERSION_CHOICES = [
  { key: "written", label: "Written", hint: "Handwritten pages, as written", icon: "essential:e-pen" },
  { key: "digital", label: "Digital", hint: "Typed and digitized entries only", icon: "ai:ai-document" },
];

const VersionChoiceMenu = ({ heading, onSelect, children, side = "bottom", align = "start" }) => (
  <TesseractThemeProvider colorScheme="light">
    <Menu>
      <MenuTrigger asChild>{children}</MenuTrigger>
      <MenuContent side={side} align={align} className="toolbar-print-choice">
        <div className="toolbar-print-choice__title">{heading}</div>
        <div className="toolbar-print-choice__divider" aria-hidden="true" />
        {VERSION_CHOICES.map((c) => (
          <MenuItem key={c.key} className="toolbar-print-choice__option" onSelect={() => onSelect(c.key)}>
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

export default VersionChoiceMenu;
