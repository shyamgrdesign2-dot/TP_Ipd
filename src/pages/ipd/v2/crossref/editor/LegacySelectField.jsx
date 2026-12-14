/**
 * LegacySelectField: a kit SelectField (DS Dropdown, searchable, clearable) that speaks the
 * legacy antd Select contract, so the controller's handlers run unchanged:
 *   - options: the shared helper options { key, value, labelText } (key = the legacy JSON key);
 *   - onChange(value, option): value is `undefined` on Clear (antd allowClear), and `option` is the
 *     helper option, so handlers that JSON.parse(option.key) get the same object as legacy;
 *   - onSearch(query): called as the doctor types in the search box (legacy Select onSearch).
 *     The DS Dropdown 1.0.6 has no search callback, so the change event of its search input is
 *     read as it bubbles through the React tree (the menu portals to <body>, React events still
 *     bubble to this wrapper). Local filtering by label still happens inside the Dropdown.
 * Candidate for the kit (promote_to_kit): a server-search hook on SelectField.
 */
import React from "react";
import { SelectField } from "../../kit";
import styles from "./LegacySelectField.module.css";

export default function LegacySelectField({ label, placeholder, options = [], value, onChange, onSearch, disabled, testId }) {
  const items = options.map((option) => ({ value: option.value, label: option.labelText }));
  const handleChange = (next) => {
    const picked = next === "" || next == null ? undefined : next;
    const option = picked === undefined ? undefined : options.find((o) => o.value === picked);
    onChange?.(picked, option);
  };
  const handleSearchInput = (event) => {
    if (!onSearch) return;
    const target = event.target;
    if (target && typeof target.closest === "function" && target.closest('[role="listbox"]')) {
      onSearch(target.value);
    }
  };
  return (
    <div className={styles.cell} onChange={handleSearchInput} data-testid={testId}>
      <SelectField
        label={label}
        placeholder={placeholder}
        options={items}
        value={value || ""}
        onChange={handleChange}
        searchable
        clearable
        disabled={disabled}
      />
    </div>
  );
}
