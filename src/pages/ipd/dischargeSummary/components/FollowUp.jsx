import React from "react";
import { createRemoteComponent } from "../../../../shared/remoteComponents";
import { defaultIcons as dischargeSummaryIcons } from "../../../../assets/images/indices";
import { defaultIcons as defaultAssetIcons } from "../../../../assets/images/icons";
import "./styles.scss";
import { Select, DatePicker, Input, Button } from "antd";
import dayjs from "dayjs";
import moment from "moment";
import { fetchFilters } from "../../../../redux/ipd/inPatientsSlice";
import { isEmptyRichText } from "../../../../utils/utils";
import useFollowUpController, {
  dateDisplayFormat,
} from "./useFollowUpController";

const CollapsibleWrapper = createRemoteComponent("CollapsibleWrapper");
const RichTextEditWrapper = createRemoteComponent("RichTextEditWrapper");

const FollowUp = (props) => {
  const {
    isEditable,
    sectionData,
    dischargeSummaryData,
    doctorsList,
    dispatch,
    autoFillTextToAppendAdditionalNotes,
    setAutoFillTextToAppendAdditionalNotes,
    resolvedPatientId,
    resolvedAdmissionId,
    handleOthersChange,
    handleAddFollowUp,
    handleRemoveFollowUp,
    onChangeFollowUpInput,
    onDateChanged,
    onOptionPress,
    handleAIRecordingComplete,
    handleDoctorChange,
    handleClearFollowUpInput,
  } = useFollowUpController(props);

  const renderAdditionalNotes = (data) => {
    if (!isEditable && isEmptyRichText(dischargeSummaryData?.additionalNotes))
      return null;

    return (
      <RichTextEditWrapper
        readOnly={!isEditable}
        showToolbar={isEditable}
        showActionBtns={isEditable}
        title={data?.title || "Additional Notes"}
        width={isEditable ? "100%" : "fit-content"}
        icon={
          dischargeSummaryIcons[`${data?.id}Pc`] ||
          dischargeSummaryIcons.additionalNotesPc
        }
        showAutoFill={false}
        containerClass={`${!isEditable ? "ipd-wrapper-class-readonly" : ""}`}
        opdDate="15 Jun 2025"
        showVoiceAI={isEditable && resolvedPatientId && resolvedAdmissionId}
        showMicrophone={true}
        voiceAiIcon={defaultAssetIcons.voiceAiIcon}
        onVoiceAIRecordingComplete={handleAIRecordingComplete}
        onChange={(data) => handleOthersChange(data, "additionalNotes")}
        initialValue={
          dischargeSummaryData?.additionalNotes
            ? dischargeSummaryData?.additionalNotes
            : [
                {
                  type: "paragraph",
                  children: [{ text: "" }],
                },
              ]
        }
        placeholder={
          data?.placeholder ||
          "Enter follow-up instructions, medication adjustments, or other important notes"
        }
        onSave={() => {
          console.log("save");
        }}
        onErase={() => {
          setAutoFillTextToAppendAdditionalNotes(["clear"]);
        }}
        onTemplate={() => {
          console.log("template");
        }}
        newAutoFillTextToAppend={autoFillTextToAppendAdditionalNotes}
        setNewAutoFillTextToAppend={setAutoFillTextToAppendAdditionalNotes}
      />
    );
  };

  const renderFollowUpRow = (followUp, index) => {
    const { id, followUpInput, date, doctor, dateOptions } = followUp;

    const doctorOptions = (doctorsList || []).map((item) => ({
      key: JSON.stringify(item),
      value: item.name,
      label: (
        <div key={item.id}>
          {item.name} {item?.speciality ? `(${item?.speciality})` : ""}
        </div>
      ),
    }));

    const selectedDoctorValues = (doctor || []).map((doc) => doc.name);

    return (
      <div key={id} className="followup-row-container">
        <div className="followup-row-fields">
          <div className="followup-input-group">
            <label className="followup-label">Follow-up</label>
            <div className="followup-date-input-wrapper">
              <div className="followup-input-with-clear">
                <Input
                  className="followup-input-field"
                  placeholder="e.g. 3 Days"
                  value={followUpInput}
                  inputMode="numeric"
                  onChange={(e) => onChangeFollowUpInput(id, e)}
                  suffix={
                    followUpInput ? (
                      <span
                        className="followup-clear-icon"
                        onClick={() => handleClearFollowUpInput(id)}
                      >
                        ×
                      </span>
                    ) : null
                  }
                />
              </div>
              <DatePicker
                className="followup-date-picker"
                inputReadOnly
                // disabledDate={disabledDate}
                onChange={(date, dateString) =>
                  onDateChanged(id, date, dateString)
                }
                value={date ? dayjs(date, dateDisplayFormat) : null}
                suffixIcon={
                  <img
                    src={defaultAssetIcons.calendarPlainIcon}
                    alt="calendar"
                  />
                }
                placeholder="YYYY MMM D"
              />
            </div>
            {date && (
              <div className="followup-calculated-date">
                {moment(date, dateDisplayFormat).format("dddd, Do MMMM YYYY")}
              </div>
            )}
            {dateOptions && dateOptions.length > 0 && (
              <div className="followup-date-options">
                {dateOptions.map((option, i) => (
                  <Button
                    key={i}
                    type="text"
                    className="followup-option-btn"
                    onClick={() => onOptionPress(id, option)}
                  >
                    {option.label}
                  </Button>
                ))}
              </div>
            )}
          </div>

          <div className="followup-doctor-group">
            <label className="followup-label">Follow Up Doctor Name</label>
            <Select
              className="followup-doctor-select"
              placeholder="Select Follow Up Doctor"
              options={doctorOptions}
              mode="multiple"
              value={selectedDoctorValues}
              onChange={(values, options) =>
                handleDoctorChange(id, values, options)
              }
              onSearch={(q) =>
                dispatch(fetchFilters({ field: "doctor", search: q }))
              }
              showSearch
              allowClear
              optionLabelProp="label"
            />
          </div>

          {isEditable && (
            <div className="followup-action-group">
              {index === 0 && (
                <Button
                  type="primary"
                  shape="circle"
                  icon={<span className="icon-plus">+</span>}
                  onClick={handleAddFollowUp}
                  className="followup-add-btn"
                />
              )}
              {dischargeSummaryData?.followUps?.length > 1 && (
                <Button
                  type="text"
                  danger
                  shape="circle"
                  icon={<span className="icon-delete" />}
                  onClick={() => handleRemoveFollowUp(id)}
                  className="followup-remove-btn"
                />
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderSection = () => {
    const additionalNotesItem = sectionData?.children?.find(
      (item) => item.id === "additionalNotes"
    ) || { title: "Additional Notes", id: "additionalNotes" };

    const followUps = dischargeSummaryData?.followUps || [];

    return (
      <div className="followup-container">
        <div className="followup-rows-section">
          {followUps.map((followUp, index) =>
            renderFollowUpRow(followUp, index)
          )}
        </div>
        <div className="followup-additional-notes-section">
          {renderAdditionalNotes(additionalNotesItem)}
        </div>
      </div>
    );
  };

  return (
    <>
      <CollapsibleWrapper
        title={sectionData?.title}
        data-testid={sectionData?.id}
        icon={
          sectionData?.id
            ? dischargeSummaryIcons[`${sectionData.id}Dark`]
            : null
        }
        collapsible={isEditable}
        width={"100%"}
        className={`collapsible-wrapper-class ipdfollowup-ds-container ${
          isEditable ? "" : "collapsible-wrapper-class-readonly"
        }`}
        defaultOpen
      >
        {renderSection()}
      </CollapsibleWrapper>
    </>
  );
};

export default FollowUp;
