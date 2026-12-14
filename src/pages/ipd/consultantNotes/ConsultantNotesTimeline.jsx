import React from "react";
import moment from "moment";
import "./styles.scss";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import DateRangeFilter from "../components/DateRangeFilter.js";
import useConsultantNotesTimelineController from "./useConsultantNotesTimelineController";
import EmptyState from "../labResults/EmptyState.jsx";
import "../tabRx/components/TabRxEntryCard.scss";

const ReusableStepper = createRemoteComponent("ReusableStepper");

const ConsultantNotesTimeline = () => {
  const {
    dateRange,
    dateStatus,
    pickerModal,
    timelineRef,
    onDateRangeChange,
    onDatePickerToggle,
    onDateCancel,
    disabledDate,
    renderCustomGroupHeader,
    mappedData,
  } = useConsultantNotesTimelineController();

  return (
    <div className="consultant-notes-timeline" ref={timelineRef}>
      <div className="timeline-filter">
        <div className="timeline-filter-left">
          <DateRangeFilter
            dateRange={dateRange}
            dateStatus={dateStatus}
            isOpen={pickerModal}
            onRangeChange={onDateRangeChange}
            onToggleModal={onDatePickerToggle}
            onCancel={onDateCancel}
            disabledDate={disabledDate}
            placeholder="Filter by Date"
          />
        </div>
      </div>

      {!!mappedData.length ? (
        <ReusableStepper
          data={mappedData}
          groupBy={(item) =>
            item._id || item.timestamp?.split(" ")[0] || "Unknown"
          }
          sortGroups={(a, b) => new Date(b) - new Date(a)}
          renderGroupHeader={renderCustomGroupHeader}
          layout={{
            stepDirection: "vertical",
            currentStep: -1,
          }}
          showShadow={true}
          toolbar={{
            show: true,
            label: dateRange
              ? `Filtered: ${moment(dateRange.startDate).format(
                  "DD-MM-YYYY"
                )} - ${moment(dateRange.endDate).format("DD-MM-YYYY")}`
              : "All dates",
          }}
        />
      ) : (
        <div className="no-data-container">
          <EmptyState label="No Consultant Notes available for the selected date range" />
        </div>
      )}
    </div>
  );
};

export default ConsultantNotesTimeline;
