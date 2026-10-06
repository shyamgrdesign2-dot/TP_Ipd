import React, { useMemo, useState, useCallback, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import "./styles.scss";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import { defaultIcons as newIcons } from "../../../assets/images/indices";
import moment from "moment";
import { useLocation, useNavigate } from "react-router-dom";
import {
  setCurrentCrossReferralId,
  setSelectedConsultantNoteId,
  setSingleCrossReferralData,
  cancelCrossReferralData,
  getCrossReferralData,
} from "../../../redux/ipd/crossReferralSlice.js";
import DateRangeFilter from "../components/DateRangeFilter.js";
import { getCustomization } from "../../../redux/ipd/ipdSlice.js";
import { defaultIcons } from "../../../assets/images/icons/index.js";
import {
  getTokenData,
  groupIpdCustomModulesById,
  isEmptyRichText,
} from "../../../utils/utils.js";
import ReferralInformationView from "./ReferralInformationView.jsx";
import { IPD } from "../../../utils/locale.js";
import { message } from "antd";
import CancelCrossReferralConfirmationPopup from "./CancelCrossReferralConfirmationPopup.jsx";
import IpdCustomModule from "../components/IpdCustomModule.jsx";
import CrossReferralReadable from "./CrossReferralReadable";
import TabRxEntryCard from "../tabRx/components/TabRxEntryCard";
import TypedEntryCard from "../tabRx/components/TypedEntryCard";
import TabRxGroupHeader from "../tabRx/components/TabRxGroupHeader";
import { mapTabRxTimelineItems } from "../tabRx/utils/timeline";
// import { MetricsList } from "../otNotes/IntraOperativeNotes.jsx";

const RichTextEditor = createRemoteComponent("RichTextEditor");
const GenericCard = createRemoteComponent("GenericCard");
const ReusableStepper = createRemoteComponent("ReusableStepper");

const CrossReferralTimeline = ({
  tabRxEntries = [],
  tabRxCardProps = {},
  onFilterRangeChange,
}) => {
  const dateFormat = "YYYY-MM-DD";
  const showDateFormat = "DD-MM-YYYY";
  const dispatch = useDispatch();
  const crossReferralState = useSelector((state) => state.crossReferral);
  const { customization = {} } = useSelector((state) => state.ipd);
  const [dateStatus, setDateStatus] = useState(null);
  const [dateRange, setDateRange] = useState(null);
  const [pickerModal, setPickerModal] = useState(false);

  // Reports the date filter so page-level output of written notes can follow it.
  useEffect(() => {
    onFilterRangeChange?.(dateRange);
  }, [dateRange, onFilterRangeChange]);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [
    selectedCrossReferralIdForCancel,
    setSelectedCrossReferralIdForCancel,
  ] = useState(null);

  const navigate = useNavigate();
  const { state } = useLocation();
  const { patient_data, patientDetails, fromTab } = state || {};
  const { crossReferral = [] } = customization;

  useEffect(() => {
    dispatch(getCustomization({ doctorId: patientDetails?.doctor?.id }));
  }, [patientDetails?.doctor?.id]);

  const handlePickerModal = useCallback(() => {
    setPickerModal(!pickerModal);
  }, [pickerModal]);
  const handleDateCancel = useCallback(() => {
    setDateStatus(null);
    setDateRange(null);
    setPickerModal(false);
  }, []);

  const disabledDate = useCallback((current) => {
    return current && current >= moment().add(1, "days").startOf("day");
  }, []);

  const onRangeChange = useCallback((dates, dateStrings) => {
    if (dates) {
      const today = moment().format(dateFormat);
      const startDate = moment(dateStrings[0], showDateFormat).format(
        dateFormat
      );
      const endDate = moment(dateStrings[1], showDateFormat).format(dateFormat);

      if (startDate === today && endDate === today) {
        setDateStatus(1);
      } else if (
        startDate === moment().add(-1, "d").format(dateFormat) &&
        endDate === today
      ) {
        setDateStatus(2);
      } else if (
        startDate === moment().add(-7, "d").format(dateFormat) &&
        endDate === today
      ) {
        setDateStatus(3);
      } else if (
        startDate === moment().add(-1, "M").format(dateFormat) &&
        endDate === today
      ) {
        setDateStatus(4);
      } else {
        setDateStatus(null);
      }

      setDateRange({
        startDate: startDate,
        endDate: endDate,
      });
    } else {
      setDateStatus(null);
      setDateRange(null);
    }
  }, []);

  const renderCustomGroupHeader = (groupKey, groupData, emit) => {
    if (groupData?.[0]?.isTabRx) {
      return <TabRxGroupHeader timestamp={groupData[0].timestamp} />;
    }
    const data = groupData?.[0]?.originalEntry;
    const isCancelled = data?.cancel;
    const crossReferralData = data?.crossReferral;
    const calculateSurgeryDuration = (startTime, endTime) => {
      if (!startTime || !endTime) return 0;

      const startMoment = moment(startTime, "HH:mm");
      let endMoment = moment(endTime, "HH:mm");

      if (endMoment.isBefore(startMoment)) {
        endMoment.add(1, "day");
      }

      return endMoment.diff(startMoment, "minutes");
    };

    const formatSurgeryTime = (minutes) => {
      if (minutes <= 0) return "";
      const hours = Math.floor(minutes / 60);
      const mins = minutes % 60;
      if (hours > 0 && mins > 0) {
        return `${hours}hr ${mins}min`;
      } else if (hours > 0) {
        return `${hours}hr`;
      } else {
        return `${mins}min`;
      }
    };

    return (
      <>
        <div className="ipdot-readonly-ot-header-container">
          <div className="ipdot-readonly-ot-header-left-section-top-container">
            <div className="ipdot-readonly-ot-header-left-section">
              <img
                className="ipdot-readonly-ot-header-icon"
                alt="Cross Referral"
                src={newIcons.postOperativeNotesDark}
              />
              <div className="ipdot-readonly-ot-header-left-mid-section">
                <div className="ipdot-readonly-ot-header-title d-flex align-items-center">
                  Referred To:{" "}
                  {crossReferralData?.referralInformation?.referringTo?.name}
                  {isCancelled && (
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        padding: "4px 12px",
                        backgroundColor: "#FEE2E2",
                        color: "#DC2626",
                        borderRadius: "6px",
                        fontSize: "13px",
                        fontWeight: 600,
                        marginLeft: "8px",
                      }}
                    >
                      Cancelled
                    </div>
                  )}
                </div>
                <div className="irohb-section">
                  <div className="irohb-section-left">
                    <img
                      src={defaultIcons.calendarDarkOutlineIcon}
                      alt="Clock"
                    />
                    <span>
                      {crossReferralData?.referralInformation?.referralDate}
                    </span>
                  </div>
                  <div className="irohb-section-right">
                    <img src={defaultIcons.clockDarkOutlineIcon} alt="Clock" />
                    <span>
                      {
                        crossReferralData?.referralInformation
                          ?.relativesInformed?.informedOnTime
                      }
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="ipdot-readonly-ot-header-right-section">
            <img
              className="medical-progress__content-download-icon"
              style={{ fill: "#581C87", cursor: "pointer" }}
              src={defaultIcons.downloadIcon}
              alt="Download"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              title="Download this date's cross referral"
            />
            <img
              className="medical-progress__content-print-icon"
              style={{ fill: "#581C87", cursor: "pointer" }}
              src={defaultIcons.printerIcon}
              alt="Print"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              title="Print this date's cross referral"
            />
          </div>
        </div>
      </>
    );
  };
  const handleAddConsultantNotesClick = (
    data,
    id,
    existingConsultantNotesLength,
    fullData
  ) => {
    dispatch(setCurrentCrossReferralId(id));
    dispatch(setSingleCrossReferralData({ _id: id }));
    dispatch(setSelectedConsultantNoteId(existingConsultantNotesLength));
    navigate("/ipd/patient-details/cross-referral/consultant-notes", {
      state: {
        patient_data,
        patientDetails,
        isEditable: true,
        fromTab,
        fullData: {
          referralInformationData: fullData?.referralInformation,
          id,
        },
      },
    });
  };

  const handleCancelIconClick = (id) => {
    setSelectedCrossReferralIdForCancel(id);
    setCancelModalOpen(true);
  };

  const handleCancelModalClose = () => {
    setCancelModalOpen(false);
    setSelectedCrossReferralIdForCancel(null);
  };

  const handleConfirmCancel = async () => {
    if (!selectedCrossReferralIdForCancel) return;

    try {
      await dispatch(
        cancelCrossReferralData({
          patientId: patientDetails?.details?.id,
          admissionId: patientDetails?.admissionId,
          _id: selectedCrossReferralIdForCancel,
        })
      ).unwrap();

      message.success("Cross referral cancelled successfully");

      // Refetch cross referral data
      dispatch(
        getCrossReferralData({
          patientId: patientDetails?.details?.id,
          admissionId: patientDetails?.admissionId,
        })
      );

      handleCancelModalClose();
    } catch (error) {
      message.error(error?.message || "Failed to cancel cross referral");
    }
  };


  const handleGroupHeaderAction = (action, groupKey, groupData) => {
    console.log("Action:", action, groupKey, groupData);
  };

  const handleReusableItemEvent = (eventName, payload) => {
    console.log("Event:", eventName, payload);
  };

  const mappedData = useMemo(() => {
    const { user_id } = getTokenData();
    if (!Array.isArray(crossReferralState.crossReferralData)) return [];
    return crossReferralState?.crossReferralData?.map((entry, index) => {
      const dateIso = entry?.createdAt ? new Date(entry?.createdAt) : null;
      return {
        date: dateIso?.toISOString(),
        originalEntry: entry,
        // Same card shell as written referrals. Its edit / cancel actions stay
        // inside the referral itself (they belong to the referred doctor's notes).
        renderStepItem: () => (
          <TypedEntryCard
            author={{
              name: entry?.createdByName,
              role: entry?.createdByRole,
              at: entry?.createdAt,
            }}
          >
            <CrossReferralReadable
              key={index}
              entry={entry}
              onCancel={handleCancelIconClick}
              onAddConsultantNotes={handleAddConsultantNotesClick}
            />
          </TypedEntryCard>
        ),
      };
    });
  }, [crossReferralState.crossReferralData, crossReferral]);

  // Handwritten (TabRx) referrals, one group per entry, filtered by the same range.
  const tabRxItems = useMemo(
    () =>
      mapTabRxTimelineItems(tabRxEntries, dateRange).map((item) => ({
        ...item,
        date: new Date(item.timestamp).toISOString(),
        renderStepItem: () => (
          <TabRxEntryCard
            entry={item.tabRxEntry}
            {...tabRxCardProps}
            showTitle={false}
          />
        ),
      })),
    [tabRxEntries, tabRxCardProps, dateRange]
  );

  const filteredMappedData = useMemo(() => {
    if (!dateRange || !dateRange.startDate || !dateRange.endDate) {
      return [...mappedData, ...tabRxItems];
    }

    const startDate = moment(dateRange.startDate).startOf("day");
    const endDate = moment(dateRange.endDate).endOf("day");

    return mappedData.filter((item) => {
      const surgeryDate =
        item.originalEntry?.crossReferral?.referralInformation?.referralDate;
      if (!surgeryDate) return false;

      let itemDate = moment(surgeryDate, "DD MMM YYYY");
      if (!itemDate.isValid()) {
        itemDate = moment(surgeryDate, showDateFormat);
      }

      if (!itemDate.isValid()) {
        return false;
      }

      return itemDate.isBetween(startDate, endDate, null, "[]");
    }).concat(tabRxItems);
  }, [mappedData, dateRange, tabRxItems]);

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
        data={filteredMappedData}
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
      <CancelCrossReferralConfirmationPopup
        isModalOpen={cancelModalOpen}
        onCancel={handleCancelModalClose}
        onConfirm={handleConfirmCancel}
      />
    </div>
  );
};

export default CrossReferralTimeline;
