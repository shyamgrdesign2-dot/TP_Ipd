import React from "react";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import { defaultIcons as otNotesIcons } from "../../../assets/images/indices";
import { defaultIcons } from "../../../assets/images/icons";
import "./styles.scss";
import { Select, DatePicker, TimePicker } from "antd";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import useReferralInformationController from "./useReferralInformationController";
import {
  getDepartmentOptions,
  getDoctorOptions,
  getRelativeOptions,
  normalizeReferralDate,
} from "./crossReferralFormHelpers";

const CollapsibleWrapper = createRemoteComponent("CollapsibleWrapper");
const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

dayjs.extend(customParseFormat);

/* Option label markup (ReferralInformation.jsx at HEAD: <div key={id}>{text}</div>). */
const withLegacyLabels = (options) =>
  options.map(({ key, value, labelKey, labelText }) => ({
    key,
    value,
    label: <div key={labelKey}>{labelText}</div>,
  }));

const ReferralInformation = (props) => {
  // Behaviour (redux reads, lookups, prefill, Voice AI, field handlers) lives in
  // useReferralInformationController, shared with the v2 view. Presentation stays here.
  const {
    isEditable,
    sectionData,
    patientDetails,
    departmentRolesData,
    doctorsList,
    initialValue,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    selectedDepartment,
    admittingDoctorId,
    handleAIRecordingComplete,
    handleInformedToChange,
    handleReferringToChange,
    handleInformedBySearch,
    handleInformedByChange,
    handleReferringDepartmentChange,
    handleInformedTimeChange,
    handleDateChange,
    handleReasonChange,
    handleReasonErase,
  } = useReferralInformationController(props);

  const renderRelativesInformed = (role) => {
    let options = [];
    options = withLegacyLabels(getRelativeOptions());
    return (
      <div className="ipdot-st-section">
        <label className="otNotes-label">{role.title}</label>
        <Select
          showSearch
          optionLabelProp="label"
          options={options}
          value={initialValue?.relativesInformed?.informedTo || undefined}
          className="autocomplete-custom w-100 popinput inputheight41"
          placeholder={role?.placeholder || "Select Informed to"}
          allowClear
          onChange={handleInformedToChange}
        />
      </div>
    );
  };

  const renderSection = (role) => {
    let options = [];

    options = withLegacyLabels(
      getDoctorOptions({
        role,
        selectedDepartment,
        admittingDoctorId,
        doctorsList,
      })
    );

    // Handle referringTo as single selection
    if (role.id === "referringTo") {
      return (
        <div className="ipdot-st-section">
          <label className="otNotes-label">{role.title}</label>
          <Select
            showSearch
            optionLabelProp="label"
            options={options}
            value={initialValue?.referringTo?.name || undefined}
            className="autocomplete-custom w-100 popinput inputheight41"
            placeholder={
              selectedDepartment ? role?.placeholder : "Select Department"
            }
            allowClear
            disabled={!selectedDepartment}
            onChange={handleReferringToChange}
          />
        </div>
      );
    }

    // Handle other fields with multiple selection
    return (
      <div className="ipdot-st-section">
        <label className="otNotes-label">{role.title}</label>
        <Select
          showSearch
          optionLabelProp="label"
          options={options}
          value={
            initialValue?.relativesInformed?.informedByDoctor?.name || undefined
          }
          className="autocomplete-custom w-100 popinput inputheight41"
          placeholder={role?.placeholder || "Select Doctor"}
          onSearch={handleInformedBySearch}
          allowClear
          onChange={handleInformedByChange}
        />
      </div>
    );
  };
  const renderReferringDepartment = (data) => {
    const options = withLegacyLabels(getDepartmentOptions(departmentRolesData));
    return (
      <div>
        <label className="otNotes-label">{data?.title}</label>
        <Select
          showSearch
          optionLabelProp="label"
          options={options}
          value={initialValue?.referringDepartment || undefined}
          className="autocomplete-custom w-100 popinput inputheight41"
          placeholder={data?.placeholder}
          allowClear
          onChange={handleReferringDepartmentChange}
        />
      </div>
    );
  };
  const renderInformedTime = (data) => {
    const timeFormat = "h:mm A";
    return (
      <div>
        <label className="otNotes-label">{data?.title}</label>
        <TimePicker
          use12Hours
          className="w-100 popinput inputheight41"
          format={timeFormat}
          value={
            initialValue?.relativesInformed?.informedOnTime
              ? dayjs(initialValue.relativesInformed.informedOnTime, timeFormat)
              : null
          }
          onChange={handleInformedTimeChange}
          suffixIcon={null}
          prefix={<img src={defaultIcons.clockIcon} />}
          allowClear
          inputReadOnly
          defaultOpenValue={dayjs("00:00 AM", timeFormat)}
        />
      </div>
    );
  };
  const renderReasonForReferral = (data) => {
    if (!isEditable && !initialValue?.diagnosis) return null;

    return (
      <RichTextEditWrapper
        readOnly={!isEditable}
        showToolbar={isEditable}
        showActionBtns={isEditable}
        showVoiceAI={
          isEditable &&
          patientDetails?.details?.id &&
          patientDetails?.admissionId
        }
        showMicrophone={true}
        voiceAiIcon={defaultIcons.voiceAiIcon}
        onVoiceAIRecordingComplete={handleAIRecordingComplete}
        title={data?.title}
        width="100%"
        icon={otNotesIcons[data?.id]}
        showAutoFill={false}
        containerClass={` ${!isEditable ? "ipd-wrapper-class-readonly" : ""}`}
        opdDate="11 Sep 2025"
        onChange={handleReasonChange}
        initialValue={
          initialValue?.reasonForReferral
            ? initialValue?.reasonForReferral
            : [
                {
                  type: "paragraph",
                  children: [{ text: "" }],
                },
              ]
        }
        placeholder={
          data?.placeholder // TODO: INTEL - PLACEHOLDERS CAN ALSO BECOME DYNAMIC
        }
        onSave={() => {
          console.log("save");
        }}
        onErase={handleReasonErase}
        onTemplate={() => {
          console.log("template");
        }}
        newAutoFillTextToAppend={autoFillTextToAppend}
        setNewAutoFillTextToAppend={setAutoFillTextToAppend}
      />
    );
  };

  const renderSurgeryDate = (data) => {
    const dateDisplayFormat = "D MMM YYYY";

    const normalizedReferralDate = normalizeReferralDate(initialValue?.[data?.id]);
    const isRelative = data?.id === "informedOnDate";
    return (
      <div>
        <label className="otNotes-label">{data?.title}</label>
        <DatePicker
          className="w-100 popinput inputheight41"
          format={{ format: dateDisplayFormat, type: "mask" }}
          value={
            isRelative
              ? initialValue?.relativesInformed?.informedOnDate
                ? dayjs(
                    initialValue.relativesInformed.informedOnDate,
                    dateDisplayFormat
                  )
                : null
              : normalizedReferralDate
              ? dayjs(normalizedReferralDate, dateDisplayFormat)
              : null
          }
          onChange={(date) => handleDateChange(data, date)}
          suffixIcon={null}
          prefix={<img src={defaultIcons.calendarPlainIcon} />}
          allowClear
          inputReadOnly
          placement="bottomLeft"
        />
      </div>
    );
  };

  const renderFieldById = (fieldConfig) => {
    if (!fieldConfig.enabled) return null;

    switch (fieldConfig.id) {
      case "referringDepartment":
        return renderReferringDepartment(fieldConfig);

      case "referringTo":
        return renderSection(fieldConfig);

      case "referralDate":
        return renderSurgeryDate(fieldConfig);

      case "informedBy":
        return renderSection(fieldConfig);

      case "informedTo":
        return renderRelativesInformed(fieldConfig);

      case "informedOnDate":
        return renderSurgeryDate(fieldConfig);

      case "informedOnTime":
        return renderInformedTime(fieldConfig);

      case "reasonForReferral":
        return renderReasonForReferral(fieldConfig);

      default:
        return null;
    }
  };

  const renderDynamicFields = () => {
    const firstRowFields = [
      "referringDepartment",
      "referringTo",
      "referralDate",
    ];
    const secondRowFields = ["relativesInformed"];
    const fullWidthFields = ["reasonForReferral"];
    return (
      <>
        <div className="surgery-details-first-row">
          {sectionData?.children
            ?.filter(
              (field) => field.enabled && firstRowFields.includes(field.id)
            )
            .map((field) => (
              <div key={field.id}>{renderFieldById(field)}</div>
            ))}
        </div>

        {sectionData?.children
          ?.filter(
            (field) => field.enabled && fullWidthFields.includes(field.id)
          )
          .map((field) => (
            <div key={field.id}>{renderFieldById(field)}</div>
          ))}

        <div className="surgery-details-second-row-container">
          {sectionData?.children
            ?.filter(
              (field) => field.enabled && secondRowFields.includes(field.id)
            )
            .map((field) => {
              if (!field.children) return null;
              return (
                <React.Fragment key={field.id}>
                  <div className="surgery-details-second-row-title">
                    {field.title}
                  </div>
                  <div className="surgery-details-second-row">
                    {field.children.map((child) => (
                      <div key={child.id}>{renderFieldById(child)}</div>
                    ))}
                  </div>
                </React.Fragment>
              );
            })}
        </div>
      </>
    );
  };

  return (
    <>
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
        {renderDynamicFields()}
      </CollapsibleWrapper>
    </>
  );
};

export default ReferralInformation;
