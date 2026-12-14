/**
 * Surgery Team section of the v2 OT Notes form. Behaviour comes from useSurgeryTeamController
 * (shared with legacy SurgeryTeam.jsx); option lists come from otNotesHelpers (same doctor / nurse
 * role filter and de-duplication). Every enabled role renders in config order:
 *
 *   Primary Surgeon*           GenX hospitals: single picker over the GenX surgeon master
 *                              (handleGenxPrimarySurgeonChange); others: multi picker.
 *   Secondary Surgeon, Assistant, Scrub Nurse, Floor/ Circulating Nurse
 *                              multi pickers over the doctor list (nurses: non-doctor roles),
 *                              server search through handleTeamSearch (fetchFilters).
 *   Anaesthesiologist          free text (legacy remote UnitInput, rebuilt as a kit TextField);
 *                              every keystroke goes through handleAnaesthesiologistChange.
 *
 * Multi pickers hand the handler the same (values, options) pair antd did: options come from the
 * same option list (key = JSON of the doctor) through the rc-select option cache emulation
 * (SearchPickers.createLegacyOptionCache: last option per value, a still-selected doctor keeps the
 * option from an earlier search), unknown values pass no option, so the controller stores
 * { name } for them exactly as legacy.
 */
import React from "react";
import { FieldGrid, SelectField, TextField } from "../../../kit";
import useSurgeryTeamController from "../../../../otNotes/useSurgeryTeamController";
import { buildGenxSurgeonOptions, buildTeamRoleOptions } from "../../../../otNotes/otNotesHelpers";
import { otSectionIcon } from "../otEditorIcons";
import EditorSection from "./EditorSection";
import { SearchMultiSelectField, requiredLabel, useLegacyOptionCaches } from "./SearchPickers";

/** One option per value for display (the Dropdown keys rows by value); lookups use the full list. */
const uniqueByValue = (options) => {
  const seen = new Set();
  return options.filter((option) => {
    if (seen.has(option.value)) return false;
    seen.add(option.value);
    return true;
  });
};

export default function SurgeryTeamSectionV2(props) {
  const {
    isEditable,
    sectionData,
    genxSurgeonOptions,
    doctorsList,
    initialValue,
    isGenxPrimarySurgeonSelect,
    handleGenxPrimarySurgeonChange,
    handleAnaesthesiologistChange,
    handleTeamSearch,
    handleTeamRoleChange,
  } = useSurgeryTeamController(props);
  const optionCacheFor = useLegacyOptionCaches();

  const renderRole = (role) => {
    const label = role.name || role.title;
    const placeholder = `Select ${role.name || role.title}`;

    if (isGenxPrimarySurgeonSelect && role.id === "primarySurgeon") {
      const selected = Array.isArray(initialValue?.[role.id]) ? initialValue[role.id][0] : null;
      const options = buildGenxSurgeonOptions(genxSurgeonOptions, (item) => item.name);
      const value =
        selected?.employeeId !== undefined && selected?.employeeId !== null ? String(selected.employeeId) : selected?.name || "";
      return (
        <SelectField
          key={role.id}
          label={requiredLabel(label, true)}
          required
          dropdownProps={{ ariaLabel: label }}
          options={options}
          value={value}
          placeholder={placeholder}
          searchable
          clearable
          onChange={(next) =>
            next === "" || next == null
              ? handleGenxPrimarySurgeonChange(role, undefined, undefined)
              : handleGenxPrimarySurgeonChange(
                  role,
                  next,
                  options.find((option) => option.value === next),
                )
          }
        />
      );
    }

    if (role.id === "anaesthesiologist") {
      return (
        <TextField
          key={role.id}
          name={role.id}
          label={role.title}
          placeholder={placeholder}
          value={Array.isArray(initialValue?.[role.id]) ? "" : initialValue?.[role.id]}
          onChange={(value) => handleAnaesthesiologistChange(role, value)}
          inputProps={{ inputMode: "text", "data-testid": `ot-team-${role.id}` }}
        />
      );
    }

    const options = buildTeamRoleOptions(doctorsList, role, (item) => item.name);
    const values = Array.isArray(initialValue?.[role.id]) ? initialValue[role.id].map((item) => item.name || item) : [];
    // antd kept the option of a doctor picked from an earlier search after the next search
    // replaced the list; the cache hands the handler that same option (full doctor object).
    const roleCache = optionCacheFor(role.id);
    roleCache.sync(options, values);
    return (
      <SearchMultiSelectField
        key={role.id}
        label={label}
        required={role.id === "primarySurgeon"}
        options={uniqueByValue(options)}
        value={values}
        placeholder={placeholder}
        searchPlaceholder={placeholder}
        onSearch={handleTeamSearch}
        onChange={(next) =>
          handleTeamRoleChange(
            role,
            next,
            next.map((value) => roleCache.get(value)),
          )
        }
      />
    );
  };

  const roles = (sectionData?.children || []).filter((item) => item.enabled);

  return (
    <EditorSection id={sectionData?.id} title={sectionData?.title} icon={otSectionIcon(sectionData)} collapsible={isEditable}>
      <FieldGrid columns={3}>{roles.map(renderRole)}</FieldGrid>
    </EditorSection>
  );
}
