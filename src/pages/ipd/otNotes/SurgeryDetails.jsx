import React from "react";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import { defaultIcons as otNotesIcons } from "../../../assets/images/indices";
import { defaultIcons } from "../../../assets/images/icons";
import "./surgeryDetails.scss";
import { Select, DatePicker, TimePicker } from "antd";
import dayjs from "dayjs";
import { defaultIcons as defaultAssetIcons } from "../../../assets/images/icons";
import useSurgeryDetailsController from "./useSurgeryDetailsController";
import {
  ANAESTHESIA_TYPES,
  buildGenxLookupOptions,
  buildProcedureSelectOptions,
} from "./otNotesHelpers";

const CollapsibleWrapper = createRemoteComponent("CollapsibleWrapper");
const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

const SurgeryDetails = (props) => {
  // Behaviour (redux reads, option fetch, change handlers, templates, Voice AI) lives in
  // useSurgeryDetailsController; option lists come from otNotesHelpers.
  const {
    isEditable,
    sectionData,
    surgeryProcedureOptions,
    surgeryClassificationOptions,
    surgeryGradeOptions,
    showGenxSurgeryLookups,
    isZydusSingleProcedureSelect,
    initialValue,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    searchQuery,
    patientId,
    admissionId,
    handleProcedureSearch,
    handleProcedureChange,
    handleGenxLookupChange,
    selectSurgeryClassification,
    selectSurgeryGrade,
    handleAnaesthesiaTypeChange,
    handleSurgeryDateChange,
    handleSurgeryStartTimeChange,
    handleSurgeryEndTimeChange,
    diagnosisTemplates,
    diagnosisTemplatesLoading,
    handleDiagnosisTemplateSelected,
    handleDiagnosisAddTemplate,
    handleDiagnosisUpdateTemplate,
    handleDiagnosisDeleteTemplate,
    refreshDiagnosisTemplates,
    handleAIRecordingComplete,
    handleDiagnosisChange,
    handleDiagnosisErase,
  } = useSurgeryDetailsController(props);

  const renderSurgeryProcedureName = () => {
    const options = buildProcedureSelectOptions({
      surgeryProcedureOptions,
      searchQuery,
      isZydusSingleProcedureSelect,
      renderLabel: (item) => (
        <div key={item.id || item.masterId}>{item.name}</div>
      ),
      renderCustomLabel: (trimmedQuery) => (
        <>
          <div>
            {trimmedQuery}
            <i className="icon-Add mx-1 text-primary fs-6"></i>{" "}
            <span className="fw-medium text-decoration-underline text-primary">
              {" "}
              Add Custom
            </span>
          </div>
        </>
      ),
    });

    return (
      <div>
        <label className="otNotes-label">Surgery/Procedure Name*</label>
        <Select
          showSearch
          optionLabelProp="label"
          mode={isZydusSingleProcedureSelect ? undefined : "multiple"}
          options={options}
          value={
            isZydusSingleProcedureSelect
              ? (Array.isArray(initialValue?.procedureName)
                  ? initialValue?.procedureName[0]
                  : initialValue?.procedureName) || undefined
              : initialValue?.procedureName || undefined
          }
          className={`${
            isZydusSingleProcedureSelect ? "" : "multiple-select-custom "
          }autocomplete-custom w-100 popinput inputheight41`}
          placeholder="Search and select Surgery/Procedure"
          onSearch={handleProcedureSearch}
          allowClear
          optionRender={(option) => {
            // Show custom label in dropdown if it exists, otherwise show regular label
            return option.data.customLabel || option.data.label;
          }}
          onChange={handleProcedureChange}
        />
      </div>
    );
  };
  // Single-select over a GenX lookup list — same look as the surgery name select, but not
  // multi-select. Stores the full lookup entry so the OT request can send its lookUpId.
  const renderGenxLookupSelect = ({
    label,
    placeholder,
    options,
    selected,
    onSelect,
  }) => {
    const sortedOptions = buildGenxLookupOptions(options, (item) => (
      <div key={item.lookUpId}>{item.lookupName}</div>
    ));

    return (
      <div>
        <label className="otNotes-label">{label}</label>
        <Select
          showSearch
          optionLabelProp="label"
          options={sortedOptions}
          value={selected?.lookUpId ? String(selected.lookUpId) : undefined}
          className="autocomplete-custom w-100 popinput inputheight41"
          placeholder={placeholder}
          allowClear
          filterOption={(input, option) =>
            String(option?.entry?.lookupName || "")
              .toLowerCase()
              .includes(String(input || "").toLowerCase())
          }
          onChange={(value, option) =>
            handleGenxLookupChange(onSelect, value, option)
          }
        />
      </div>
    );
  };

  const renderSurgeryClassification = () =>
    renderGenxLookupSelect({
      label: "Surgery Classification",
      placeholder: "Select Surgery Classification",
      options: surgeryClassificationOptions,
      selected: initialValue?.surgeryClassification,
      onSelect: selectSurgeryClassification,
    });

  const renderSurgeryGrade = () =>
    renderGenxLookupSelect({
      label: "Surgery Grade",
      placeholder: "Select Surgery Grade",
      options: surgeryGradeOptions,
      selected: initialValue?.surgeryGrade,
      onSelect: selectSurgeryGrade,
    });

  const renderAnaesthesiaType = (data) => {
    const options = ANAESTHESIA_TYPES.map((type) => ({
      value: type,
      label: <div>{type}</div>,
    }));
    return (
      <div>
        <label className="otNotes-label">{data?.title}</label>
        <Select
          className="autocomplete-custom w-100 popinput inputheight41"
          placeholder="Select Anaesthesia Type"
          options={options}
          value={initialValue?.anaesthesiaType || undefined}
          onChange={handleAnaesthesiaTypeChange}
        />
      </div>
    );
  };
  const renderSurgeryDate = (data) => {
    const dateDisplayFormat = "D MMM YYYY";
    return (
      <div>
        <label className="otNotes-label">{data?.title}*</label>
        <DatePicker
          className="w-100 popinput inputheight41"
          format={{ format: dateDisplayFormat, type: "mask" }}
          value={
            initialValue?.surgeryDate
              ? dayjs(initialValue.surgeryDate, dateDisplayFormat)
              : null
          }
          onChange={handleSurgeryDateChange}
          suffixIcon={null}
          prefix={<img src={defaultIcons.calendarPlainIcon} />}
          allowClear
          inputReadOnly
        />
      </div>
    );
  };
  const renderSurgeryStartTime = (data) => {
    const timeFormat = "h:mm A";
    return (
      <div>
        <label className="otNotes-label">{data?.title}*</label>
        <TimePicker
          className="w-100 popinput inputheight41"
          format={timeFormat}
          use12Hours
          value={
            initialValue?.surgeryStartTime
              ? dayjs(initialValue.surgeryStartTime, timeFormat)
              : null
          }
          onChange={handleSurgeryStartTimeChange}
          suffixIcon={null}
          prefix={<img src={defaultIcons.clockIcon} />}
          allowClear
          inputReadOnly
          defaultOpenValue={dayjs("00:00 AM", timeFormat)}
        />
      </div>
    );
  };
  const renderSurgeryEndTime = (data) => {
    const timeFormat = "h:mm A";
    return (
      <div>
        <label className="otNotes-label">{data?.title}*</label>
        <TimePicker
          use12Hours
          className="w-100 popinput inputheight41"
          format={timeFormat}
          value={
            initialValue?.surgeryEndTime
              ? dayjs(initialValue.surgeryEndTime, timeFormat)
              : null
          }
          onChange={handleSurgeryEndTimeChange}
          suffixIcon={null}
          prefix={<img src={defaultIcons.clockIcon} />}
          allowClear
          inputReadOnly
          defaultOpenValue={dayjs("00:00 AM", timeFormat)}
        />
      </div>
    );
  };

  const renderDiagnosis = (data) => {
    if (!isEditable && !initialValue?.diagnosis) return null;

    return (
      <RichTextEditWrapper
        readOnly={!isEditable}
        showToolbar={isEditable}
        showActionBtns={isEditable}
        title={data?.title}
        width="100%"
        icon={otNotesIcons[data?.id]}
        showAutoFill={false}
        containerClass={`wrapper-class ${
          !isEditable ? "ipd-wrapper-class-readonly" : ""
        }`}
        opdDate="11 Sep 2025"
        showVoiceAI={isEditable && patientId && admissionId}
        showMicrophone={true}
        voiceAiIcon={defaultAssetIcons.voiceAiIcon}
        onVoiceAIRecordingComplete={handleAIRecordingComplete}
        templates={diagnosisTemplates}
        templateType="entries"
        showTempButtons={isEditable}
        onTemplate={refreshDiagnosisTemplates}
        onTemplateSelected={handleDiagnosisTemplateSelected}
        addTemplate={handleDiagnosisAddTemplate}
        updateTemplate={handleDiagnosisUpdateTemplate}
        onDeleteTemplateClicked={handleDiagnosisDeleteTemplate}
        loading={diagnosisTemplatesLoading}
        onChange={handleDiagnosisChange}
        initialValue={
          initialValue?.diagnosis
            ? initialValue?.diagnosis
            : [
                {
                  type: "paragraph",
                  children: [{ text: "" }],
                },
              ]
        }
        placeholder={
          "Enter pre-operative diagnosis (primary condition, comorbidities if relevant)" // TODO: INTEL - PLACEHOLDERS CAN ALSO BECOME DYNAMIC
        }
        onSave={() => {}}
        onErase={handleDiagnosisErase}
        newAutoFillTextToAppend={autoFillTextToAppend}
        setNewAutoFillTextToAppend={setAutoFillTextToAppend}
      />
    );
  };

  // Dynamic render method using switch based on locale children
  const renderFieldById = (fieldConfig) => {
    if (!fieldConfig.enabled) return null;

    switch (fieldConfig.id) {
      case "procedureName":
        return renderSurgeryProcedureName(fieldConfig);

      case "anaesthesiaType":
        return renderAnaesthesiaType(fieldConfig);

      case "surgeryDate":
        return renderSurgeryDate(fieldConfig);

      case "surgeryStartTime":
        return renderSurgeryStartTime(fieldConfig);

      case "surgeryEndTime":
        return renderSurgeryEndTime(fieldConfig);

      case "diagnosis":
        return renderDiagnosis(fieldConfig);

      default:
        return null;
    }
  };

  // Group fields for layout purposes
  const renderDynamicFields = () => {
    const firstRowFields = ["procedureName", "anaesthesiaType"];
    const secondRowFields = [
      "surgeryDate",
      "surgeryStartTime",
      "surgeryEndTime",
    ];
    const fullWidthFields = ["diagnosis"];

    return (
      <>
        {/* First row: Surgery Procedure Name (+ GenX Classification/Grade) and Anaesthesia Type */}
        <div className="surgery-details-first-row">
          {sectionData?.children
            ?.filter(
              (field) => field.enabled && firstRowFields.includes(field.id)
            )
            .map((field) => (
              <React.Fragment key={field.id}>
                <div>{renderFieldById(field)}</div>
                {field.id === "procedureName" && showGenxSurgeryLookups && (
                  <>
                    <div key="surgeryClassification">
                      {renderSurgeryClassification()}
                    </div>
                    <div key="surgeryGrade">{renderSurgeryGrade()}</div>
                  </>
                )}
              </React.Fragment>
            ))}
        </div>

        {/* Second row: Surgery Date, Start Time, End Time */}
        <div className="surgery-details-second-row mt-3">
          {sectionData?.children
            ?.filter(
              (field) => field.enabled && secondRowFields.includes(field.id)
            )
            .map((field) => (
              <div key={field.id}>{renderFieldById(field)}</div>
            ))}
        </div>

        {/* Full width fields: Diagnosis */}
        {sectionData?.children
          ?.filter(
            (field) => field.enabled && fullWidthFields.includes(field.id)
          )
          .map((field) => (
            <div key={field.id}>{renderFieldById(field)}</div>
          ))}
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

export default SurgeryDetails;
