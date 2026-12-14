import React from "react";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import { defaultIcons as otNotesIcons } from "../../../assets/images/indices";
import "./surgeryDetails.scss";
import { Select } from "antd";
import useSurgeryTeamController from "./useSurgeryTeamController";
import {
  buildGenxSurgeonOptions,
  buildTeamRoleOptions,
} from "./otNotesHelpers";

const CollapsibleWrapper = createRemoteComponent("CollapsibleWrapper");
const UnitInput = createRemoteComponent("UnitInput");

const SurgeryTeam = (props) => {
  // Behaviour (redux reads, doctor fetch, change handlers) lives in useSurgeryTeamController;
  // option lists come from otNotesHelpers.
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

  const renderGenxPrimarySurgeon = (role) => {
    const selected = Array.isArray(initialValue?.[role.id])
      ? initialValue[role.id][0]
      : null;
    const options = buildGenxSurgeonOptions(genxSurgeonOptions, (item) => (
      <div key={item.employeeId}>{item.name}</div>
    ));

    return (
      <div className="ipdot-st-section" key={role.id}>
        <label className="otNotes-label">{role.name || role.title}*</label>
        <Select
          showSearch
          optionLabelProp="label"
          options={options}
          value={
            selected?.employeeId !== undefined && selected?.employeeId !== null
              ? String(selected.employeeId)
              : selected?.name || undefined
          }
          className="autocomplete-custom w-100 popinput inputheight41"
          placeholder={`Select ${role.name || role.title}`}
          allowClear
          filterOption={(input, option) =>
            String(option?.entry?.name || "")
              .toLowerCase()
              .includes(String(input || "").toLowerCase())
          }
          onChange={(value, option) =>
            handleGenxPrimarySurgeonChange(role, value, option)
          }
        />
      </div>
    );
  };

  const renderChildren = (data) => {
    return (
      <div className="ipdot-st-section-container">
        {data.children
          ?.filter((item) => item.enabled)
          ?.map((role) => {
            return renderSection(role);
          })}
      </div>
    );
  };

  const renderSection = (role) => {
    if (isGenxPrimarySurgeonSelect && role.id === "primarySurgeon") {
      return renderGenxPrimarySurgeon(role);
    }
    const isAnaesthesiologist = role.id === "anaesthesiologist";
    const uniqueOptions = buildTeamRoleOptions(doctorsList, role, (item) => (
      <div key={item.id}>{item.name}</div>
    ));
    if (isAnaesthesiologist) {
      return (
        <div className="ipdot-st-section" key={role.id}>
          <UnitInput
            key={role.id}
            containerStyle={{ marginBottom: "20px" }}
            onChange={(e) => handleAnaesthesiologistChange(role, e)}
            value={
              Array.isArray(initialValue?.[role.id])
                ? ""
                : initialValue?.[role.id]
            }
            type="string"
            inputMode="text"
            title={role.title}
            unit={null}
            // disabled={isAnaesthesiologist}
            placeholder={`Select ${role.name || role.title}`}
          />
        </div>
      );
    }
    return (
      <div className="ipdot-st-section">
        <label className="otNotes-label">
          {role.name || role.title}
          {role.id === "primarySurgeon" ? "*" : ""}
        </label>
        <Select
          showSearch
          optionLabelProp="label"
          mode="multiple"
          options={uniqueOptions}
          value={
            Array.isArray(initialValue?.[role.id])
              ? initialValue[role.id].map((item) => item.name || item)
              : undefined
          }
          className="multiple-select-custom autocomplete-custom w-100 popinput inputheight41"
          placeholder={`Select ${role.name || role.title}`}
          onSearch={handleTeamSearch}
          allowClear
          onChange={(values, options) =>
            handleTeamRoleChange(role, values, options)
          }
        />
      </div>
    );
  };

  return (
    <div className="ipdot-st-section-container">
      <CollapsibleWrapper
        title={sectionData?.title}
        data-testid={sectionData?.id}
        icon={sectionData?.id ? otNotesIcons[`${sectionData.id}Dark`] : null}
        collapsible={isEditable}
        width={"100%"}
        className={`collapsible-wrapper-class ${
          isEditable ? "" : "collapsible-wrapper-class-readonly"
        }`}
        defaultOpen
      >
        {renderChildren(sectionData)}
      </CollapsibleWrapper>
    </div>
  );
};

export default SurgeryTeam;
