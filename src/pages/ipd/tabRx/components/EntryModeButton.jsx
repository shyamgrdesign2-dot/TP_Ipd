import React from "react";
import {
  Button,
  Chip,
  TesseractThemeProvider,
  TPLibraryIcon,
  Tooltip,
} from "@dhspl-tatvacare/tesseract-ui";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "./TpMenu";
import "@dhspl-tatvacare/tesseract-ui/styles.css";
import { ENTRY_MODES } from "../constants";
import "./EntryModeButton.scss";

const modeMeta = (noun, typeMeta) => ({
  [ENTRY_MODES.TAB_RX]: {
    title: `Write ${noun}`,
    hint: "Write on the canvas with a stylus",
    icon: "essential:e-pen",
  },
  [ENTRY_MODES.TYPE_RX]: {
    title: `Type ${noun}`,
    hint: "Fill the structured form",
    icon: "essential:type-text-square",
    ...(typeMeta || {}),
  },
});

// Split CTA built on Tesseract Button + Menu: the main part starts the default
// mode (Write Form); the caret lets the doctor pick the mode explicitly. Used in
// the content header and the empty states.
const EntryModeButton = ({
  label,
  onSelect,
  defaultMode = ENTRY_MODES.TAB_RX,
  size = "default",
  showPlus = true,
  typeRxLabel,
  // "Form" or "Notes": names the entry in the menu ("Write Notes" / "Type Notes").
  noun = "Form",
  // single: no mode menu; the button just continues in `defaultMode` (e.g. Edit).
  single = false,
  // Overrides for the second mode ({ title, hint, icon }), e.g. Discharge
  // Summary's "Automated" (today's point-and-click flow built from the stay).
  typeMeta = null,
}) => {
  const MODE_META = modeMeta(noun, typeMeta);
  const chooseLabel = `Choose Write or ${typeMeta?.title || "Type"}`;
  const btnSize = size === "small" ? "sm" : "md";

  const main = (
    <Button
      variant="solid"
      theme="primary"
      size={btnSize}
      className={`emb__main${single ? " emb__main--solo" : ""}`}
      leftIcon={showPlus && !single ? <TPLibraryIcon name="essential:add" variant="linear" size={18} /> : undefined}
      onClick={() => onSelect(defaultMode)}
    >
      {label}
    </Button>
  );

  return (
    <TesseractThemeProvider colorScheme="light">
      <div className={`emb emb--${size}${single ? " emb--single" : ""}`}>
        {main}
        {!single && (
          <Menu>
            <Tooltip content={chooseLabel} side="bottom">
              <MenuTrigger asChild>
                <Button
                  variant="solid"
                  theme="primary"
                  size={btnSize}
                  className="emb__caret"
                  aria-label={chooseLabel}
                  icon={<TPLibraryIcon name="chevron-down" variant="linear" size={16} />}
                />
              </MenuTrigger>
            </Tooltip>
            <MenuContent side="bottom" align="end" className="emb-menu">
              {[ENTRY_MODES.TAB_RX, ENTRY_MODES.TYPE_RX].map((mode) => {
                const meta = MODE_META[mode];
                const title =
                  mode === ENTRY_MODES.TYPE_RX && typeRxLabel && !typeMeta?.title ? typeRxLabel : meta.title;
                return (
                  <MenuItem key={mode} className="emb-menu__item" onSelect={() => onSelect(mode)}>
                    <span className="emb-option__icon" aria-hidden="true">
                      <TPLibraryIcon name={meta.icon} variant="linear" size={20} />
                    </span>
                    <div className="emb-option">
                      <div className="emb-option__title">
                        {title}
                        {mode === defaultMode && (
                          <Chip size="sm" variant="soft" className="emb-option__default" label="Default" />
                        )}
                      </div>
                      <div className="emb-option__hint">{meta.hint}</div>
                    </div>
                  </MenuItem>
                );
              })}
            </MenuContent>
          </Menu>
        )}
      </div>
    </TesseractThemeProvider>
  );
};

export default EntryModeButton;
