import React from "react";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "../../ipd/tabRx/components/TpMenu";
import IconButton from "../renderer/IconButton";

// Section header actions on the sheet (Rx pad pattern): use a template, save the
// section as a template, clear the section. The parent owns the logic.
const SectionActions = ({ section, templates = [], hasValues, onApply, onSave, onClear }) => (
  <>
    <Menu>
      <MenuTrigger asChild>
        <IconButton variant="tonal" icon="grid:grid-7" label={`Use a saved ${section.title} template`} />
      </MenuTrigger>
      <MenuContent align="end" className="fs-menu">
        {templates.length ? (
          <>
            <div className="fs-menu__label">Fill empty fields from</div>
            {templates.map((t) => (
              <MenuItem key={t.id} onSelect={() => onApply(t)}>
                <span className="fs-menu__text">{t.name}</span>
              </MenuItem>
            ))}
          </>
        ) : (
          <MenuItem disabled>No templates for this section yet</MenuItem>
        )}
      </MenuContent>
    </Menu>
    <IconButton
      variant="tonal"
      icon="ram"
      label={hasValues ? `Save ${section.title} as template` : "Fill this section to save it as a template"}
      disabled={!hasValues}
      onClick={onSave}
    />
    <IconButton
      variant="tonal"
      icon="design-tools:eraser"
      label={`Clear ${section.title}`}
      disabled={!hasValues}
      onClick={onClear}
    />
  </>
);

export default SectionActions;
