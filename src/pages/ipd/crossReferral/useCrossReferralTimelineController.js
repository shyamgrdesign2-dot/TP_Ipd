/**
 * useCrossReferralTimelineController: behaviour of the Cross Referral timeline (workspace
 * preview), shared by the legacy view (CrossReferralTimeline.jsx) and the v2 view
 * (v2/crossref/preview/CrossReferralPreviewV2.jsx).
 * Moved VERBATIM from CrossReferralTimeline.jsx lines 60-950 (git HEAD 69d3d75dc): redux reads,
 * customization fetch, date filter state and handlers, written-entry digitize / edit handlers,
 * the written card and group header renderers, consultant-note add / edit and cancel-referral
 * handlers (cancel API call, toasts, refetch), the group print / download handler and the mapped
 * timeline items (typed + written) with every add / edit / cancel gate. The remote
 * RichTextEditor / GenericCard handles moved with the renderers that use them (lines 55-56).
 * The stepper groupBy / sortGroups (lines 968-978) live in crossReferralTimelineHelpers.js.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import React, { useMemo, useState, useCallback, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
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
import IpdCustomModule from "../components/IpdCustomModule.jsx";
import useOnlyViewMode from "../../../hooks/useOnlyViewMode.js";
import { downloadModule, printModule } from "../utils/printDownload";
import TabRxEntryCard from "../tabRx/components/TabRxEntryCard";
import VersionChoiceMenu, {
  versionChoicesFor,
} from "../tabRx/components/VersionChoiceMenu";
import {
  isWrittenCrossReferral,
  unwrapRowToTabRx,
} from "../tabRx/services/writtenEntriesApi";
import {
  mapTabRxTimelineItems,
  sortTimelineItemsDesc,
} from "../tabRx/utils/timeline";
import {
  TAB_RX_EDITOR_ROUTE,
  TAB_RX_REVIEW_ROUTE,
} from "../tabRx/constants";
import toast from "../tabRx/components/tabRxToast";
import { useWriteNotesEnabled } from "../tabRx/WriteNotesGate";
import {
  isSameDay,
  isWithinEditableWindow,
} from "../progressNotes/utils/helper";

const RichTextEditor = createRemoteComponent("RichTextEditor");
const GenericCard = createRemoteComponent("GenericCard");

const useCrossReferralTimelineController = ({ EntryCard = TabRxEntryCard } = {}) => {
  const dateFormat = "YYYY-MM-DD";
  const showDateFormat = "DD-MM-YYYY";
  const dispatch = useDispatch();
  const crossReferralState = useSelector((state) => state.crossReferral);
  const { customization = {} } = useSelector((state) => state.ipd);
  const { printSettings } = useSelector((state) => state.printSettings);
  const [dateStatus, setDateStatus] = useState(null);
  const [dateRange, setDateRange] = useState(null);
  const [pickerModal, setPickerModal] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [
    selectedCrossReferralIdForCancel,
    setSelectedCrossReferralIdForCancel,
  ] = useState(null);

  const navigate = useNavigate();
  const { state } = useLocation();
  const { patient_data, patientDetails, fromTab } = state || {};
  const { crossReferral = [] } = customization;
  // Discharged, or (GenX) billing cleared / finally discharged — the record is view-only, so
  // every add / edit / cancel surface below is withheld.
  const isOnlyViewMode = useOnlyViewMode();
  const writeNotesEnabled = useWriteNotesEnabled();
  const currentUserId = useMemo(() => {
    try {
      const t = getTokenData() || {};
      return String(t.user_id || t.userId || t.um_id || "");
    } catch {
      return "";
    }
  }, []);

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

  const handleDigitizeEntry = useCallback(
    (entry) => {
      const fileNames = entry?.smartIpdFiles || [];
      if (!fileNames.length) {
        toast.error("No written pages to digitize");
        return;
      }
      navigate(TAB_RX_REVIEW_ROUTE, {
        state: {
          patient_data,
          patientDetails,
          fromTab,
          formKey: "crossReferral",
          entryId: entry.id || entry._id,
          redigitize: true,
          smartIpdFiles: fileNames,
          smartIpdUuid: entry.smartIpdUuid,
          pageMetadata: entry.pageMetadata,
          prescoTemplateId: entry.prescoTemplateId,
          timePeriod: entry.timePeriod,
          entryDate: entry.entryDate,
          createdBy: entry.createdBy,
        },
      });
    },
    [patient_data, patientDetails, fromTab, navigate]
  );

  const handleEditWritten = useCallback(
    (entry) => {
      navigate(TAB_RX_EDITOR_ROUTE, {
        state: {
          patient_data,
          patientDetails,
          fromTab,
          formKey: "crossReferral",
          entryId: entry?.id || entry?._id,
        },
      });
    },
    [navigate, patient_data, patientDetails, fromTab]
  );

  const handleEditDigital = useCallback(
    (entry) => {
      navigate(TAB_RX_REVIEW_ROUTE, {
        state: {
          patient_data,
          patientDetails,
          fromTab,
          formKey: "crossReferral",
          entryId: entry?.id || entry?._id,
          ocrData: entry?.ocrData,
          reviewedData: entry?.reviewedData,
          smartIpdFiles: entry?.smartIpdFiles,
          smartIpdUuid: entry?.smartIpdUuid,
          prescoTemplateId: entry?.prescoTemplateId,
          timePeriod: entry?.timePeriod,
        },
      });
    },
    [navigate, patient_data, patientDetails, fromTab]
  );

  const renderWrittenCard = useCallback(
    (tabRxEntry) => {
      const createdAt = tabRxEntry?.createdAt || tabRxEntry?.entryDate;
      // Match Progress 24h/same-day; typed CR referee/cancel gates stay on typed UI.
      const withinWindow =
        isWithinEditableWindow(createdAt, 24) || isSameDay(createdAt);
      const baseCanEdit = !isOnlyViewMode;
      const canEdit = baseCanEdit && withinWindow;

      return (
        <EntryCard
          entry={tabRxEntry}
          patientDetails={patientDetails}
          canEdit={canEdit}
          canDelete={false}
          currentUserId={currentUserId}
          onEdit={handleEditWritten}
          onEditDigital={canEdit ? handleEditDigital : null}
          onDigitize={baseCanEdit ? handleDigitizeEntry : null}
          lockReason={
            baseCanEdit && !withinWindow
              ? "Cross referral notes can be edited within 24 hours"
              : null
          }
          showTitle={false}
          periodHeader={{
            period: tabRxEntry?.timePeriod,
            at: tabRxEntry?.entryDate,
          }}
          actionsInFooter
          fillViewport
        />
      );
    },
    [
      patientDetails,
      isOnlyViewMode,
      currentUserId,
      handleEditWritten,
      handleEditDigital,
      handleDigitizeEntry,
    ]
  );

  const renderCustomGroupHeader = (groupKey, groupData, emit) => {
    const data = groupData?.[0]?.originalEntry;
    const printChoices = writeNotesEnabled
      ? versionChoicesFor(groupData, "crossReferral")
      : null;
    const isWritten =
      groupData?.[0]?.isTabRx || isWrittenCrossReferral(data);
    const isCancelled = data?.cancel;
    const crossReferralData = data?.crossReferral;

    if (isWritten) {
      const dateLabel = moment(
        groupData?.[0]?.timestamp ||
          crossReferralData?.date ||
          data?.createdAt ||
          groupKey
      ).format("DD MMM YYYY");
      return (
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
                  Cross Referral
                </div>
                <div className="irohb-section">
                  <div className="irohb-section-left">
                    <img
                      src={defaultIcons.calendarDarkOutlineIcon}
                      alt="Date"
                    />
                    <span>{dateLabel}</span>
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
                handleGroupHeaderAction(
                  "Download",
                  groupKey,
                  groupData,
                  choice
                );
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
                title="Download this date's cross referral"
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
                title="Print this date's cross referral"
              />
            </VersionChoiceMenu>
          </div>
        </div>
      );
    }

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
            <VersionChoiceMenu
              heading="Download PDF"
              side="bottom"
              align="end"
              choices={printChoices}
              onSelect={(choice) => {
                handleGroupHeaderAction(
                  "Download",
                  groupKey,
                  groupData,
                  choice
                );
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
                title="Download this date's cross referral"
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
                title="Print this date's cross referral"
              />
            </VersionChoiceMenu>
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

  const renderConsultantNotes = (
    consultantNotes,
    _id,
    consultantNoteIndex,
    fullData,
    isCurrentDoctorReferee,
    isCancelled
  ) => {
    return (
      <div className="ipdcrt-section-container">
        <div className="heading">
          <div className="left-section">
            <img src={newIcons.consultantNotesDataDark} alt="x" />
            <span>Consultant Notes</span>
          </div>
          {isCurrentDoctorReferee && !isCancelled && !isOnlyViewMode ? (
            <div className="right-section">
              <img
                className="medical-progress__content-calendar-icon"
                style={{ fill: "#581C87", cursor: "pointer" }}
                src={defaultIcons.editDarkIcon}
                alt="Edit"
                onClick={() =>
                  handleAddConsultantNotesClick(
                    consultantNotes,
                    _id,
                    consultantNoteIndex,
                    fullData
                  )
                }
                title="Edit this date's cross referral"
              />
              <img
                className="medical-progress__content-calendar-icon"
                style={{ fill: "#581C87", cursor: "pointer" }}
                src={defaultIcons.deleteIconBlue}
                alt="Cancel"
                onClick={() => handleCancelIconClick(_id)}
                title="Cancel this cross referral"
              />
            </div>
          ) : null}
        </div>
        <ul className="">
          {IPD.DEFAULT_CROSS_REFERRAL_FORM_STRUCTURE_VIEW_DETAILS?.find(
            (item) => item.id !== "referralInformation" && item.enabled
          )?.children?.map((item) => {
            if (
              item.id !== "additionalRemarksAndFollowUp" &&
              isEmptyRichText(consultantNotes[item.id]) &&
              item.enabled
            ) {
              return null;
            }
            const value =
              item.id === "additionalRemarksAndFollowUp"
                ? consultantNotes["additionalRemarks"]
                : consultantNotes[item.id];
            if (item.id === "additionalRemarksAndFollowUp") {
              return (
                <>
                  {item.children.map((child) => {
                    if (child.id === "followUp" && consultantNotes[child.id]) {
                      return (
                        <div className="surgery-card__item__padding">
                          <div className="d-flex align-items-center gap-1">
                            <img src={newIcons[`${item.id}Pc`]} alt="notepad" />
                            <div className="surgery-card__label">
                              {child.title}
                            </div>
                          </div>
                          {/* <img className src={defaultIcons.}> */}
                          <div className="">
                            <span className="surgery-card__label">
                              {consultantNotes[child.id]}
                            </span>
                          </div>
                        </div>
                      );
                    }
                    if (isEmptyRichText(consultantNotes[child.id])) return null;
                    return (
                      <div className="surgery-card__item__padding">
                        <div>
                          <div className="d-flex align-items-center gap-1">
                            <img
                              src={newIcons.additionalRemarksAndFollowUpPc}
                              alt="notepad"
                            />
                            <div className="surgery-card__label">
                              {child.title}
                            </div>{" "}
                          </div>
                          <RichTextEditor
                            showActionBtns={false}
                            showAutoFill={false}
                            showMagicPenGif={false}
                            showMicrophone={false}
                            showToolbar={false}
                            readOnly={true}
                            className={"rich-text-editor-container-readonly"}
                            initialValue={consultantNotes[child.id]}
                          />
                        </div>
                      </div>
                    );
                  })}
                </>
              );
            }
            if (isEmptyRichText(value)) return null;
            return (
              <div className="surgery-card__item__padding">
                <div>
                  <div className="d-flex align-items-center gap-1">
                    <img src={newIcons[`${item.id}Pc`]} alt="notepad" />
                    <div className="surgery-card__label">{item.title}</div>{" "}
                  </div>
                  <RichTextEditor
                    showActionBtns={false}
                    showAutoFill={false}
                    showMagicPenGif={false}
                    showMicrophone={false}
                    showToolbar={false}
                    readOnly={true}
                    className={"rich-text-editor-container-readonly"}
                    initialValue={value}
                  />
                </div>
              </div>
            );
          })}
        </ul>
      </div>
    );
  };

  const handleGroupHeaderAction = async (
    action,
    groupKey,
    groupData,
    choice
  ) => {
    const normalizedAction =
      typeof action === "string" ? action.toLowerCase() : "";
    const entries = Array.isArray(groupData)
      ? groupData
          .map((item) => item?.originalEntry || item?.raw || item?.tabRxEntry)
          .filter((entry) => entry && typeof entry === "object")
      : [];

    if (!entries.length) {
      toast.info("No cross referrals found for the selected group.");
      return;
    }

    const options =
      choice === "written" || choice === "digital" ? { mode: choice } : {};

    try {
      if (normalizedAction === "download") {
        await downloadModule(
          "crossReferral",
          printSettings,
          patientDetails,
          entries,
          [],
          [],
          options
        );
      } else if (normalizedAction === "print") {
        await printModule(
          "crossReferral",
          printSettings,
          patientDetails,
          entries,
          [],
          [],
          options
        );
      }
    } catch (error) {
      console.error(`Error handling ${action} for cross referral`, error);
      toast.error(
        error?.message || `Could not ${normalizedAction} cross referral.`
      );
    }
  };

  const handleReusableItemEvent = (eventName, payload) => {
    console.log("Event:", eventName, payload);
  };

  const rawCrossReferralEntries = useMemo(() => {
    return Array.isArray(crossReferralState.crossReferralData)
      ? crossReferralState.crossReferralData
      : [];
  }, [crossReferralState.crossReferralData]);

  const filteredEntries = useMemo(() => {
    if (!dateRange?.startDate || !dateRange?.endDate) {
      return rawCrossReferralEntries;
    }

    const startDate = moment(dateRange.startDate).startOf("day");
    const endDate = moment(dateRange.endDate).endOf("day");

    return rawCrossReferralEntries.filter((entry) => {
      if (isWrittenCrossReferral(entry)) {
        const writtenDate =
          entry?.crossReferral?.date || entry?.createdAt || entry?.entryDate;
        if (!writtenDate) return false;
        const itemDate = moment(writtenDate);
        return (
          itemDate.isValid() &&
          itemDate.isBetween(startDate, endDate, null, "[]")
        );
      }

      const referralDate =
        entry?.crossReferral?.referralInformation?.referralDate;
      if (!referralDate) return false;

      let itemDate = moment(referralDate, "DD MMM YYYY");
      if (!itemDate.isValid()) {
        itemDate = moment(referralDate, showDateFormat);
      }

      if (!itemDate.isValid()) {
        return false;
      }

      return itemDate.isBetween(startDate, endDate, null, "[]");
    });
  }, [rawCrossReferralEntries, dateRange]);

  const mappedData = useMemo(() => {
    const { user_id } = getTokenData();
    const typedEntries = filteredEntries.filter(
      (entry) => !isWrittenCrossReferral(entry)
    );
    const writtenItems = writeNotesEnabled
      ? mapTabRxTimelineItems(
          filteredEntries
            .filter(isWrittenCrossReferral)
            .map((row) => unwrapRowToTabRx(row, "crossReferral"))
            .filter(Boolean),
          dateRange
        ).map((item) => {
          // Calendar-day key so Written + Typed from the same day share one group.
          const dayKey = item.timestamp
            ? moment(item.timestamp).format(dateFormat)
            : "Unknown";
          return {
            ...item,
            date: dayKey,
            originalEntry: item.raw,
            sortTime: item.timestamp ? new Date(item.timestamp).getTime() : 0,
            renderStepItem: () => renderWrittenCard(item.tabRxEntry),
          };
        })
      : [];

    const typedMapped = typedEntries.map((entry, index) => {
      const dateIso = entry?.createdAt ? new Date(entry?.createdAt) : null;
      const dayKey = dateIso ? moment(dateIso).format(dateFormat) : "Unknown";
      return {
        date: dayKey,
        originalEntry: entry,
        sortTime: dateIso?.getTime?.() || 0,
        renderStepItem: () => {
          const CollapsibleContent = () => {
            const [isExpanded, setIsExpanded] = useState(true);
            const { referringTo } =
              entry?.crossReferral?.["referralInformation"] || {};
            const isCurrentDoctorReferee = user_id === referringTo?.id;
            const isCancelled = entry?.cancel;
            return (
              <div className="collapsible-wrapper">
                <div
                  className={`cross-referral-content ${
                    isExpanded ? "expanded" : "collapsed"
                  }`}
                >
                  {Object.keys(entry?.crossReferral || {})?.map(
                    (crossReferralEntry) => {
                      switch (crossReferralEntry) {
                        case "referralInformation":
                          return (
                            <ReferralInformationView
                              isCurrentDoctorReferee={isCurrentDoctorReferee}
                              data={entry?.crossReferral[crossReferralEntry]}
                              uniqueId={entry?._id}
                              isEditable={
                                !entry?.crossReferral["consultantNotes"]
                                  ?.length > 0 && !isCancelled
                              }
                              handleCancelIconClick={handleCancelIconClick}
                              isCancelled={isCancelled}
                            />
                          );
                        case "consultantNotes":
                          return (
                            <div className="ipdf-all-consultant-notes-container">
                              {entry?.crossReferral[crossReferralEntry]?.map(
                                (consultantNote, consultantNoteIndex) => {
                                  return (
                                    <div className="ipdf-consultant-note-container">
                                      {renderConsultantNotes(
                                        consultantNote,
                                        entry?._id,
                                        consultantNoteIndex,
                                        entry?.crossReferral,
                                        isCurrentDoctorReferee,
                                        isCancelled
                                      )}
                                    </div>
                                  );
                                }
                              )}
                              {isCurrentDoctorReferee &&
                                !isCancelled &&
                                !isOnlyViewMode && (
                                  <div
                                    onClick={() =>
                                      handleAddConsultantNotesClick(
                                        entry?.crossReferral[
                                          "referralInformation"
                                        ],
                                        entry?._id,
                                        entry?.crossReferral[
                                          crossReferralEntry
                                        ]?.length,
                                        entry?.crossReferral
                                      )
                                    }
                                  >
                                    <GenericCard
                                      icon={defaultIcons.plusIconColoured}
                                      title={"Add Consultant Notes"}
                                    ></GenericCard>
                                  </div>
                                )}
                            </div>
                          );
                        case "customModules":
                          return groupIpdCustomModulesById(
                            entry?.crossReferral[crossReferralEntry]
                          )?.map((customModule) => {
                            return (
                              <IpdCustomModule
                                module={customModule}
                                value={customModule.content}
                                isEditable={false}
                                hideBorder
                              />
                            );
                          });
                        default:
                          return null;
                      }
                    }
                  )}
                  {!isCurrentDoctorReferee && !isCancelled && (
                    <div className="empty-consultant-notes-section">
                      <div className="dot">
                        <div></div>
                      </div>
                      <span>
                        Referred Doctor's Consultation Notes yet to be filled
                      </span>
                    </div>
                  )}
                  {isCurrentDoctorReferee &&
                    !entry?.crossReferral["consultantNotes"] &&
                    !isCancelled &&
                    !isOnlyViewMode && (
                      <div
                        onClick={() =>
                          handleAddConsultantNotesClick(
                            entry?.crossReferral["referralInformation"],
                            entry?._id,
                            0,
                            entry?.crossReferral
                          )
                        }
                      >
                        <GenericCard
                          icon={defaultIcons.plusIconColoured}
                          title={"Add Consultant Notes"}
                        ></GenericCard>
                      </div>
                    )}
                </div>
              </div>
            );
          };

          return <CollapsibleContent key={index} />;
        },
      };
    });

    return sortTimelineItemsDesc(typedMapped.concat(writtenItems));
    // isOnlyViewMode gates the add/edit/cancel surfaces built above, and it flips from false to
    // true when the discharge-summary workflow lands after mount — without it in the deps the
    // memo would keep serving rows with live CTAs on a locked record.
  }, [
    filteredEntries,
    dateRange,
    crossReferral,
    isOnlyViewMode,
    renderWrittenCard,
    writeNotesEnabled,
  ]);

  return {
    dateFormat,
    showDateFormat,
    dispatch,
    crossReferralState,
    customization,
    printSettings,
    dateStatus,
    setDateStatus,
    dateRange,
    setDateRange,
    pickerModal,
    setPickerModal,
    cancelModalOpen,
    setCancelModalOpen,
    selectedCrossReferralIdForCancel,
    setSelectedCrossReferralIdForCancel,
    navigate,
    patient_data,
    patientDetails,
    fromTab,
    crossReferral,
    isOnlyViewMode,
    writeNotesEnabled,
    currentUserId,
    handlePickerModal,
    handleDateCancel,
    disabledDate,
    onRangeChange,
    handleDigitizeEntry,
    handleEditWritten,
    handleEditDigital,
    renderWrittenCard,
    renderCustomGroupHeader,
    handleAddConsultantNotesClick,
    handleCancelIconClick,
    handleCancelModalClose,
    handleConfirmCancel,
    renderConsultantNotes,
    handleGroupHeaderAction,
    handleReusableItemEvent,
    rawCrossReferralEntries,
    filteredEntries,
    mappedData,
  };
};

export default useCrossReferralTimelineController;
