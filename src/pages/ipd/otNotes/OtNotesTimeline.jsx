import React from "react";
import "./otNotesTimeline.scss";
import useOtNotesTimelineController from "./useOtNotesTimelineController";
import { buildOtGroupHeaderModel } from "./otNotesTimelineHelpers";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import { defaultIcons } from "../../../assets/images/icons/index.js";
import moment from "moment";
import DateRangeFilter from "../components/DateRangeFilter.js";
import { dischargeSummaryIcons } from "../../../assets/images/indices/index.js";
import { Empty } from "antd";
import VersionChoiceMenu from "../tabRx/components/VersionChoiceMenu";
import { isWrittenOtNote } from "../tabRx/services/writtenEntriesApi";
import "../tabRx/components/TabRxEntryCard.scss";
const ReusableStepper = createRemoteComponent("ReusableStepper");
const GenericCard = createRemoteComponent("GenericCard");

const OtNotesTimeline = ({ isLiteMode = false }) => {
  // Behaviour (state, effects, handlers, mapped items): useOtNotesTimelineController.js.
  const {
    showDateFormat,
    isOnlyViewMode,
    showLastUpdatedAt,
    writeNotesEnabled,
    dateStatus,
    dateRange,
    pickerModal,
    handleEditOtNotes,
    handleAddEditOtNote,
    handlePickerModal,
    handleDateCancel,
    disabledDate,
    onRangeChange,
    handleGroupHeaderAction,
    handleReusableItemEvent,
    mappedData,
  } = useOtNotesTimelineController({ isLiteMode });

  const renderCustomGroupHeader = (groupKey, groupData, emit) => {
    const { printChoices, otNotesData, startTime, endTime, surgeryTime } =
      buildOtGroupHeaderModel(groupData, writeNotesEnabled);
    return (
      <>
        <div className="ipdot-readonly-ot-header-container">
          <div className="ipdot-readonly-ot-header-left-section-top-container">
            <div className="ipdot-readonly-ot-header-left-section">
              <img
                className="ipdot-readonly-ot-header-icon"
                alt="OT Notes"
                src={defaultIcons.otSurgeryIcon}
              />
              <div className="ipdot-readonly-ot-header-left-mid-section">
                <div className="ipdot-readonly-ot-header-title">
                  {otNotesData?.surgeryDetails?.procedureName?.map(
                    (item, index) => {
                      return (
                        <span>
                          {item}
                          {index <
                            otNotesData?.surgeryDetails?.procedureName.length -
                              1 && ", "}
                        </span>
                      );
                    }
                  )}
                </div>
                <div className="irohb-section">
                  <div className="irohb-section-left">
                    <img
                      src={defaultIcons.calendarDarkOutlineIcon}
                      alt="Clock"
                    />
                    <span>{otNotesData?.surgeryDetails?.surgeryDate}</span>
                  </div>
                  <div className="irohb-section-right">
                    <img
                      src={defaultIcons.clockDarkOutlineIcon}
                      alt="Calendar"
                    />
                    <span>
                      {startTime}
                      {endTime ? ` - ${endTime}` : ""}
                      {surgeryTime ? ` (${surgeryTime})` : ""}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="ipdot-readonly-ot-header-right-section">
            <VersionChoiceMenu
              heading="Download PDF"
              side="bottom"
              align="end"
              choices={printChoices}
              onSelect={(choice) => {
                handleGroupHeaderAction("Download", groupKey, groupData, choice);
                if (emit) {
                  emit("groupHeaderAction", {
                    action: "download",
                    groupKey,
                    groupData,
                    choice,
                  });
                }
              }}
            >
              <img
                className="medical-progress__content-download-icon"
                style={{ fill: "#581C87", cursor: "pointer" }}
                src={defaultIcons.downloadIcon}
                alt="Download"
                title="Download this date's OT notes"
              />
            </VersionChoiceMenu>
            <VersionChoiceMenu
              heading="Print"
              side="bottom"
              align="end"
              choices={printChoices}
              onSelect={(choice) => {
                handleGroupHeaderAction("Print", groupKey, groupData, choice);
                if (emit) {
                  emit("groupHeaderAction", {
                    action: "print",
                    groupKey,
                    groupData,
                    choice,
                  });
                }
              }}
            >
              <img
                className="medical-progress__content-print-icon"
                style={{ fill: "#581C87", cursor: "pointer" }}
                src={defaultIcons.printerIcon}
                alt="Print"
                title="Print this date's OT notes"
              />
            </VersionChoiceMenu>
            {!isOnlyViewMode &&
            !isWrittenOtNote(groupData?.[0]?.originalEntry) ? (
              <img
                className="medical-progress__content-calendar-icon"
                style={{ fill: "#581C87", cursor: "pointer" }}
                src={defaultIcons.editDarkIcon}
                alt="Edit"
                onClick={() =>
                  handleEditOtNotes(groupData?.[0]?.originalEntry?._id)
                }
                title="Edit this date's OT notes"
              />
            ) : null}
          </div>
        </div>
      </>
    );
  };

  if (isLiteMode) {
    return (
      <div
        className={`ot-notes-timeline-container no-margin-bottom flex-column-gap-16 ${
          isLiteMode ? "no-extra-margin-padding" : ""
        }`}
      >
        {mappedData?.map((section, sectionIndex) => {
          return (
            <div className="otnotelite-section-container big-box-with-shadow flex-column-gap-16">
              <div className="d-flex-align-center-gap-8">
                <img
                  src={dischargeSummaryIcons.surgeryDetailsPc}
                  alt="Surgery"
                />
                <div className="fs16-bold">Surgery {sectionIndex + 1}</div>
                {showLastUpdatedAt(section?.originalEntry?._id)}
              </div>
              <div className="otnotelite-section-content box-with-padding padding-0">
                {section?.renderStepItem(true)}
              </div>
              {!isOnlyViewMode &&
                !isWrittenOtNote(section?.originalEntry) && (
                <div onClick={() => handleAddEditOtNote(section?.originalEntry)}>
                  <GenericCard
                    key={section?.id}
                    icon={defaultIcons.editIcon}
                    title={`Add/Edit Surgery ${sectionIndex + 1} Details`}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="ot-notes-timeline-container">
      <div className="ipdot-date-range-filter-container">
        <DateRangeFilter
          placeholder={"Filter by date"}
          dateRange={dateRange}
          dateStatus={dateStatus}
          isOpen={pickerModal}
          onRangeChange={onRangeChange}
          onToggleModal={handlePickerModal}
          onCancel={handleDateCancel}
          disabledDate={disabledDate}
        />
      </div>

      {mappedData.length > 0 ? (
        <ReusableStepper
          data={mappedData}
          groupBy={(item) =>
            item.date || item.timestamp?.split(" ")[0] || "Unknown"
          }
          sortGroups={(a, b) => new Date(b) - new Date(a)}
          renderGroupHeader={renderCustomGroupHeader}
          onGroupHeaderAction={handleGroupHeaderAction}
          onItemEvent={handleReusableItemEvent}
          layout={{
            stepDirection: "vertical",
            currentStep: -1,
          }}
          showShadow={true}
          toolbar={{
            show: true,
            label: dateRange
              ? `Filtered: ${moment(dateRange.startDate).format(
                  showDateFormat
                )} - ${moment(dateRange.endDate).format(showDateFormat)}`
              : "All dates",
          }}
        />
      ) : (
        <div className="no-data-container">
          <Empty
            description="No OT notes found for the selected date range"
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
        </div>
      )}
    </div>
  );
};

export default OtNotesTimeline;
