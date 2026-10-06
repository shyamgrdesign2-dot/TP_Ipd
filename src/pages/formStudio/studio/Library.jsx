import React, { useMemo, useState } from "react";
import { Button, InputBox, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "../../ipd/tabRx/components/TpMenu";
import IconButton from "../renderer/IconButton";
import { fieldIds } from "../engine/schema";

// Left rail: saved forms with search, rename, duplicate, export and delete.
const Library = ({
  forms,
  activeId,
  dirtyIds,
  thumbs,
  onOpen,
  onRename,
  onDuplicate,
  onExport,
  onDelete,
  onNewFromTemplate,
  onNewBlank,
  onPasteJson,
  missingSamples,
  onRestoreSamples,
}) => {
  const [query, setQuery] = useState("");
  const [renaming, setRenaming] = useState(null); // { id, text }

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return forms;
    return forms.filter((f) => f.schema.title.toLowerCase().includes(q));
  }, [forms, query]);

  const commitRename = () => {
    if (!renaming) return;
    const text = renaming.text.trim();
    if (text) onRename(renaming.id, text);
    setRenaming(null);
  };

  return (
    <aside className="fs-library" aria-label="Form library">
      <div className="fs-rail-head">
        <h2 className="fs-rail-title">Forms</h2>
        <Menu>
          <MenuTrigger asChild>
            <IconButton icon="essential:add" label="Add a form" variant="tonal" />
          </MenuTrigger>
          <MenuContent align="end" className="fs-menu">
            <MenuItem onSelect={onNewFromTemplate}>
              <TPLibraryIcon name="document-upload" variant="linear" size={16} />
              <span className="fs-menu__text">New from template</span>
            </MenuItem>
            <MenuItem onSelect={onNewBlank}>
              <TPLibraryIcon name="document-text" variant="linear" size={16} />
              <span className="fs-menu__text">Blank form</span>
            </MenuItem>
            <MenuItem onSelect={onPasteJson}>
              <TPLibraryIcon name="code" variant="linear" size={16} />
              <span className="fs-menu__text">Paste JSON</span>
            </MenuItem>
          </MenuContent>
        </Menu>
      </div>
      <div className="fs-library__search">
        <InputBox
          size="sm"
          fullWidth
          surface="muted"
          leftIcon={<TPLibraryIcon name="search-normal" variant="linear" size={16} />}
          placeholder="Search forms"
          aria-label="Search forms"
          clearable
          value={query}
          onChange={(e) => setQuery(e?.target?.value ?? e ?? "")}
        />
      </div>
      <ul className="fs-library__list">
        {list.map(({ schema, meta }) => {
          const active = schema.id === activeId;
          const thumb = thumbs[schema.id];
          const count = fieldIds(schema).length;
          const isRenaming = renaming?.id === schema.id;
          return (
            <li key={schema.id} className={`fs-lib-item ${active ? "is-active" : ""}`}>
              {isRenaming ? (
                <div className="fs-lib-item__rename">
                  <InputBox
                    size="sm"
                    fullWidth
                    autoFocus
                    aria-label="Form name"
                    value={renaming.text}
                    onChange={(e) => setRenaming({ id: schema.id, text: e?.target?.value ?? "" })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitRename();
                      if (e.key === "Escape") setRenaming(null);
                    }}
                    onBlur={commitRename}
                  />
                </div>
              ) : (
                <button
                  type="button"
                  className="fs-lib-item__main"
                  aria-current={active ? "true" : undefined}
                  onClick={() => onOpen(schema.id)}
                >
                  <span className="fs-lib-item__thumb" aria-hidden="true">
                    {thumb ? (
                      <img src={thumb} alt="" />
                    ) : (
                      <TPLibraryIcon name="document-text" variant={active ? "bulk" : "linear"} size={20} />
                    )}
                  </span>
                  <span className="fs-lib-item__body">
                    <span className="fs-lib-item__title">{schema.title}</span>
                    <span className="fs-lib-item__meta">
                      {count} {count === 1 ? "field" : "fields"}
                      {meta?.builtIn ? " · Sample" : ""}
                      {dirtyIds.has(schema.id) ? " · Unsaved" : ""}
                    </span>
                  </span>
                  {dirtyIds.has(schema.id) ? <span className="fs-dot" aria-label="Unsaved changes" /> : null}
                </button>
              )}
              {!isRenaming && (
                <Menu>
                  <MenuTrigger asChild>
                    <IconButton icon="3-dots-more" label={`More for ${schema.title}`} className="fs-lib-item__more" side="right" />
                  </MenuTrigger>
                  <MenuContent align="end" className="fs-menu">
                    <MenuItem onSelect={() => setRenaming({ id: schema.id, text: schema.title })}>
                      <TPLibraryIcon name="edit-2" variant="linear" size={16} />
                      <span className="fs-menu__text">Rename</span>
                    </MenuItem>
                    <MenuItem onSelect={() => onDuplicate(schema.id)}>
                      <TPLibraryIcon name="copy" variant="linear" size={16} />
                      <span className="fs-menu__text">Duplicate</span>
                    </MenuItem>
                    <MenuItem onSelect={() => onExport(schema.id)}>
                      <TPLibraryIcon name="document-download" variant="linear" size={16} />
                      <span className="fs-menu__text">Export JSON</span>
                    </MenuItem>
                    <MenuItem danger onSelect={() => onDelete(schema.id)}>
                      <TPLibraryIcon name="trash" variant="linear" size={16} />
                      <span className="fs-menu__text">Delete</span>
                    </MenuItem>
                  </MenuContent>
                </Menu>
              )}
            </li>
          );
        })}
        {!list.length && <li className="fs-library__empty">{query ? "No forms match." : "No forms yet."}</li>}
      </ul>
      {missingSamples ? (
        <div className="fs-library__foot">
          <Button variant="link" theme="primary" size="sm" onClick={onRestoreSamples}>
            Restore sample forms
          </Button>
        </div>
      ) : null}
    </aside>
  );
};

export default Library;
