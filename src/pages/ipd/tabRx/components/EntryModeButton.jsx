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
import { modeMeta } from "./entryModeHelpers";
import "./EntryModeButton.scss";

const EntryModeButton = ({
  label,
  onSelect,
  defaultMode = ENTRY_MODES.TAB_RX,
  size = "default",
  showPlus = true,
  typeRxLabel,
  noun = "Form",
  single = false,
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
      leftIcon={
        showPlus && !single ? (
          <TPLibraryIcon name="essential:add" variant="linear" size={18} />
        ) : undefined
      }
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
                  icon={
                    <TPLibraryIcon
                      name="chevron-down"
                      variant="linear"
                      size={16}
                    />
                  }
                />
              </MenuTrigger>
            </Tooltip>
            <MenuContent side="bottom" align="end" className="emb-menu">
              {[ENTRY_MODES.TAB_RX, ENTRY_MODES.TYPE_RX].map((mode) => {
                const meta = MODE_META[mode];
                const title =
                  mode === ENTRY_MODES.TYPE_RX &&
                  typeRxLabel &&
                  !typeMeta?.title
                    ? typeRxLabel
                    : meta.title;
                return (
                  <MenuItem
                    key={mode}
                    className="emb-menu__item"
                    onSelect={() => onSelect(mode)}
                  >
                    <span className="emb-option__icon" aria-hidden="true">
                      <TPLibraryIcon
                        name={meta.icon}
                        variant="linear"
                        size={20}
                      />
                    </span>
                    <div className="emb-option">
                      <div className="emb-option__title">
                        {title}
                        {mode === defaultMode && (
                          <Chip
                            size="sm"
                            variant="soft"
                            className="emb-option__default"
                            label="Default"
                          />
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
