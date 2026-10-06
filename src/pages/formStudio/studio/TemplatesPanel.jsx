import React, { useMemo, useState } from "react";
import { Button, Dropdown, InputBox, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "../../ipd/tabRx/components/TpMenu";
import IconButton from "../renderer/IconButton";
import { countFilledIn, defaultTemplateName, templateFieldCount } from "../engine/templates";

// Inspector "Templates" tab: value templates that belong to this form. Save the
// current values (whole form or one section), apply (fill empty fields only, or
// replace), rename and delete.

const ev = (e) => (e && e.target ? e.target.value : e ?? "");
const FORM_SCOPE = "__form__";

const TemplatesPanel = ({ schema, values, templates, onSave, onApply, onRename, onDelete }) => {
  const [scope, setScope] = useState(FORM_SCOPE);
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState(null); // { id, text }

  const sectionId = scope === FORM_SCOPE ? undefined : scope;
  const filledInScope = countFilledIn(schema, values, sectionId);
  const scopeOptions = useMemo(
    () => [
      { value: FORM_SCOPE, label: "Whole form", subtitle: `${countFilledIn(schema, values)} filled` },
      ...schema.sections.map((s) => ({
        value: s.id,
        label: s.title,
        subtitle: `${countFilledIn(schema, values, s.id)} filled`,
      })),
    ],
    [schema, values]
  );

  const groups = useMemo(() => {
    const titles = Object.fromEntries(schema.sections.map((s) => [s.id, s.title]));
    const out = [];
    const whole = templates.filter((t) => t.scope !== "section");
    if (whole.length) out.push({ key: FORM_SCOPE, title: "Whole form", items: whole });
    schema.sections.forEach((s) => {
      const items = templates.filter((t) => t.scope === "section" && t.sectionId === s.id);
      if (items.length) out.push({ key: s.id, title: s.title, items });
    });
    const orphans = templates.filter((t) => t.scope === "section" && !titles[t.sectionId]);
    if (orphans.length) out.push({ key: "__orphans__", title: "Sections no longer in this form", items: orphans });
    return out;
  }, [templates, schema.sections]);

  const save = () => {
    onSave({ sectionId, name: name.trim() });
    setName("");
  };

  const commitRename = () => {
    if (renaming?.text.trim()) onRename(renaming.id, renaming.text.trim());
    setRenaming(null);
  };

  return (
    <div className="fs-panel-body">
      <div className="fs-tpl-save">
        <div className="fs-panel-kicker">Save current values as a template</div>
        <Dropdown ariaLabel="Template scope" options={scopeOptions} value={scope} onChange={(v) => setScope(v || FORM_SCOPE)} />
        <InputBox
          size="sm"
          fullWidth
          aria-label="Template name"
          placeholder={defaultTemplateName(schema, values, sectionId)}
          value={name}
          onChange={(e) => setName(ev(e))}
          onKeyDown={(e) => {
            if (e.key === "Enter" && filledInScope) save();
          }}
        />
        <Button
          variant="solid"
          theme="primary"
          size="sm"
          fullWidth
          disabled={!filledInScope}
          leftIcon={<TPLibraryIcon name="ram" variant="linear" size={16} />}
          onClick={save}
        >
          {filledInScope ? `Save template (${filledInScope} ${filledInScope === 1 ? "field" : "fields"})` : "Fill some fields first"}
        </Button>
      </div>

      {!groups.length ? (
        <p className="fs-panel-note">No templates for this form yet. Fill a few fields, then save them here or from a section header.</p>
      ) : (
        groups.map((g) => (
          <div key={g.key} className="fs-tpl-group">
            <div className="fs-tpl-group__title">{g.title}</div>
            <ul className="fs-tpl-list">
              {g.items.map((t) => {
                const count = templateFieldCount(schema, t);
                return (
                  <li key={t.id} className="fs-tpl">
                    {renaming?.id === t.id ? (
                      <InputBox
                        size="sm"
                        fullWidth
                        autoFocus
                        aria-label="Template name"
                        value={renaming.text}
                        onChange={(e) => setRenaming({ id: t.id, text: ev(e) })}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitRename();
                          if (e.key === "Escape") setRenaming(null);
                        }}
                        onBlur={commitRename}
                      />
                    ) : (
                      <div className="fs-tpl__body">
                        <div className="fs-tpl__name">{t.name}</div>
                        <div className="fs-tpl__meta">
                          {count} {count === 1 ? "field" : "fields"}
                        </div>
                      </div>
                    )}
                    <div className="fs-tpl__actions">
                      <Menu>
                        <MenuTrigger asChild>
                          <Button
                            variant="tonal"
                            theme="primary"
                            size="sm"
                            disabled={!count}
                            rightIcon={<TPLibraryIcon name="chevron-down" variant="linear" size={14} />}
                          >
                            Apply
                          </Button>
                        </MenuTrigger>
                        <MenuContent align="end" className="fs-menu">
                          <MenuItem onSelect={() => onApply(t, "fill")}>
                            <span className="fs-menu__text">Fill empty fields only</span>
                          </MenuItem>
                          <MenuItem onSelect={() => onApply(t, "replace")}>
                            <span className="fs-menu__text">Replace all</span>
                          </MenuItem>
                        </MenuContent>
                      </Menu>
                      <IconButton icon="edit-2" label="Rename template" onClick={() => setRenaming({ id: t.id, text: t.name })} />
                      <IconButton icon="trash" label="Delete template" onClick={() => onDelete(t)} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))
      )}
    </div>
  );
};

export default TemplatesPanel;
