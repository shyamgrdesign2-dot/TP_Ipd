/**
 * Server-searched pickers for the OT Notes form (surgery / procedure, surgery team).
 *
 * The legacy antd Selects called onSearch(text) on every keystroke so the controller could
 * re-query the server (searchSurgeryProcedures(q), fetchFilters({ field: "doctor", search: q })).
 * The installed Tesseract Dropdown (1.0.6) filters locally and has no search callback, so these
 * wrappers listen for the change event of the Dropdown's in-menu search box (React events bubble
 * through the menu portal) and hand the text to `onSearch`, exactly like the legacy onSearch.
 * The kit SelectField / MultiSelectField render the control; nothing else changes.
 *
 * Candidate for the kit (promote_to_kit): an `onSearch` prop on SelectField / MultiSelectField.
 */
import React, { useRef } from "react";
import { MultiSelectField, RequiredMark, SelectField } from "../../../kit";
import styles from "./EditorSection.module.css";

/**
 * The option object the legacy antd Select (rc-select 14, hooks/useOptions + hooks/useCache)
 * handed to onChange for a value, so the shared handlers receive exactly what they did before:
 *   - a value in the current list: that option (the LAST one when two options share a value,
 *     as rc-select's value map keeps the last);
 *   - a value still selected but no longer listed (a later server search replaced the list):
 *     the option it had when it was last listed. rc-select keeps that cache only for the
 *     currently selected values;
 *   - anything else: undefined (antd handed `{}`; the handlers read only `option?.key` /
 *     `option?.entry`, so both are the same to them).
 * `sync(options, selectedValues)` is called on every render, like rc-select's useMemo.
 */
export function createLegacyOptionCache() {
  let valueOptions = new Map();
  let cache = new Map();
  return {
    sync(options, selectedValues) {
      const nextValueOptions = new Map();
      (options || []).forEach((option) => nextValueOptions.set(option?.value, option));
      const nextCache = new Map();
      (selectedValues || []).forEach((value) => {
        nextCache.set(value, nextValueOptions.get(value) || cache.get(value));
      });
      valueOptions = nextValueOptions;
      cache = nextCache;
    },
    get(value) {
      return valueOptions.get(value) || cache.get(value);
    },
  };
}

/** One legacy option cache per key (e.g. per Surgery Team role), stable for the component's life. */
export function useLegacyOptionCaches() {
  const ref = useRef(null);
  if (!ref.current) {
    const caches = new Map();
    ref.current = (key) => {
      if (!caches.has(key)) caches.set(key, createLegacyOptionCache());
      return caches.get(key);
    };
  }
  return ref.current;
}

/**
 * The kit SelectField / MultiSelectField hand `label` to the DS Dropdown, which does not draw a
 * required mark; legacy showed "*" on required pickers, so the mark is added to the label node
 * (aria-hidden, so the accessible name stays the plain label). Kit gap reported to the integrator.
 */
export const requiredLabel = (label, required) =>
  required ? (
    <>
      {label}
      <RequiredMark />
    </>
  ) : (
    label
  );

const fromMenuSearch = (event) => {
  const target = event?.target;
  return Boolean(target && target.tagName === "INPUT" && typeof target.closest === "function" && target.closest('[role="listbox"]'));
};

/* The listener is the grid item: it carries the field's full / span so FieldGrid places it. */
function SearchListener({ onSearch, full, span, children }) {
  return (
    <div
      className={styles.picker}
      data-ot-search-picker=""
      data-full={full || undefined}
      data-span={Number(span) === 2 ? "2" : undefined}
      onChange={(event) => {
        if (onSearch && fromMenuSearch(event)) onSearch(event.target.value);
      }}
    >
      {children}
    </div>
  );
}

export function SearchSelectField({ onSearch, searchPlaceholder, dropdownProps, label, required, ...field }) {
  return (
    <SearchListener onSearch={onSearch} full={field.full} span={field.span}>
      <SelectField
        searchable
        {...field}
        label={requiredLabel(label, required)}
        required={required}
        dropdownProps={{ searchPlaceholder, ariaLabel: typeof label === "string" ? label : undefined, ...dropdownProps }}
      />
    </SearchListener>
  );
}

export function SearchMultiSelectField({ onSearch, searchPlaceholder, dropdownProps, label, required, ...field }) {
  return (
    <SearchListener onSearch={onSearch} full={field.full} span={field.span}>
      <MultiSelectField
        searchable
        {...field}
        label={requiredLabel(label, required)}
        required={required}
        dropdownProps={{ searchPlaceholder, ariaLabel: typeof label === "string" ? label : undefined, ...dropdownProps }}
      />
    </SearchListener>
  );
}
