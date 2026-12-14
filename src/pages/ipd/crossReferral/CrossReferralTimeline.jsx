import React from "react";
import "./styles.scss";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import moment from "moment";
import DateRangeFilter from "../components/DateRangeFilter.js";
import CancelCrossReferralConfirmationPopup from "./CancelCrossReferralConfirmationPopup.jsx";
import useCrossReferralTimelineController from "./useCrossReferralTimelineController";
import "../tabRx/components/TabRxEntryCard.scss";
import {
  crossReferralTimelineGroupBy,
  crossReferralTimelineSortGroups,
} from "./crossReferralTimelineHelpers";
// import { MetricsList } from "../otNotes/IntraOperativeNotes.jsx";

const ReusableStepper = createRemoteComponent("ReusableStepper");

const CrossReferralTimeline = () => {
  // Behaviour (state, effects, handlers, gates, mapped items) lives in
  // useCrossReferralTimelineController, shared with the v2 view. Presentation stays here.
  const {
    showDateFormat,
    dateStatus,
    dateRange,
    pickerModal,
    cancelModalOpen,
    handlePickerModal,
    handleDateCancel,
    disabledDate,
    onRangeChange,
    renderCustomGroupHeader,
    handleCancelModalClose,
    handleConfirmCancel,
    handleGroupHeaderAction,
    handleReusableItemEvent,
    mappedData,
  } = useCrossReferralTimelineController();

  return (
    <div className="cross-referral-timeline-container">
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
      <ReusableStepper
        data={mappedData}
        groupBy={crossReferralTimelineGroupBy}
        sortGroups={crossReferralTimelineSortGroups}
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
      <CancelCrossReferralConfirmationPopup
        isModalOpen={cancelModalOpen}
        onCancel={handleCancelModalClose}
        onConfirm={handleConfirmCancel}
      />
    </div>
  );
};

export default CrossReferralTimeline;
