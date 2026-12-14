/**
 * useOtNotesTimelineController: behaviour of the OT Notes timeline (workspace preview and the
 * discharge-summary lite list), shared by the legacy view (OtNotesTimeline.jsx) and the v2 view
 * (v2/ot/preview/OtNotesPreviewV2.jsx).
 * Moved VERBATIM from OtNotesTimeline.jsx (git HEAD 69d3d75dc) lines 61-314 (redux reads, router
 * state, written-entry handlers and card, customization fetch, edit handlers, date filter state
 * and handlers) and lines 490-810 (group print / download handler, stepper item event, date
 * filtering, filter sync effect, the mapped timeline items with their typed collapsible body).
 * The pure group-header computations (lines 317-371) are in otNotesTimelineHelpers.js.
 * Same statement order, hook order and dependency arrays as legacy.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import React, { useMemo, useState, useCallback, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { createRemoteComponent } from "../../../shared/remoteComponents";
import { defaultIcons } from "../../../assets/images/icons/index.js";
import SurgeryTeam from "./components/SurgeryTeam";
import SurgeryDetails from "./components/SurgeryDetails";
import IntraOperativeNotes from "./IntraOperativeNotes.jsx";
import OperativeNotes from "./OperativeNotes.jsx";
import PostOperativeNotes from "./PostOperativeNotes.jsx";
import moment from "moment";
import { useLocation, useNavigate } from "react-router-dom";
import {
  setCurrentOtNoteId,
  setSingleOtNotesData,
  setFilteredOtNotesData,
  setOtNotesFilterRange,
  clearOtNotesFilter,
} from "../../../redux/ipd/otNotesSlice.js";
import { getCustomization } from "../../../redux/ipd/ipdSlice.js";
import { convertSurgeryDataToDisplayFormat } from "../../../utils/utils.js";
import { isEmptyRichText } from "../../../utils/utils.js";
import FilledByCards from "./components/FilledByCards.jsx";
import { useDischargeSummaryData } from "../dischargeSummary/utils/useDischargeSummaryData.js";
import useOnlyViewMode from "../../../hooks/useOnlyViewMode";
import { groupIpdCustomModulesById } from "../../../utils/utils.js";
import IpdCustomModule from "../components/IpdCustomModule.jsx";
import { downloadModule, printModule } from "../utils/printDownload";
import { getTokenData } from "../../../utils/utils.js";
import TabRxEntryCard from "../tabRx/components/TabRxEntryCard";
import toast from "../tabRx/components/tabRxToast";
import {
  isWrittenOtNote,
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
import { useWriteNotesEnabled } from "../tabRx/WriteNotesGate";
import {
  isSameDay,
  isWithinEditableWindow,
} from "../progressNotes/utils/helper";
const RichTextEditor = createRemoteComponent("RichTextEditor");

const useOtNotesTimelineController = ({ isLiteMode = false, EntryCard = TabRxEntryCard } = {}) => {
  const dateFormat = "YYYY-MM-DD";
  const showDateFormat = "DD-MM-YYYY";
  const dispatch = useDispatch();
  const otNotesState = useSelector((state) => state.otNotes);
  const { otNotesData, currentFilterRange } = otNotesState;
  const isOnlyViewMode = useOnlyViewMode();
  const writeNotesEnabled = useWriteNotesEnabled();
  const { showLastUpdatedAt } = useDischargeSummaryData(true, true);
  const { customization = {} } = useSelector((state) => state.ipd);
  const { printSettings } = useSelector((state) => state.printSettings);
  const [dateStatus, setDateStatus] = useState(null);
  const [dateRange, setDateRange] = useState(null);
  const [pickerModal, setPickerModal] = useState(false);

  const navigate = useNavigate();
  const { state } = useLocation();
  const { patient_data, patientDetails, fromTab } = state || {};
  const { otNotes = [] } = customization;
  const currentUserId = useMemo(() => {
    try {
      const t = getTokenData() || {};
      return String(t.user_id || t.userId || t.um_id || "");
    } catch {
      return "";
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
          formKey: "otNotes",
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
          formKey: "otNotes",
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
          formKey: "otNotes",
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
      // Match Progress 24h/same-day, plus typed OT gates (view/lite mode).
      const withinWindow =
        isWithinEditableWindow(createdAt, 24) || isSameDay(createdAt);
      const baseCanEdit = !isOnlyViewMode && !isLiteMode;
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
              ? "OT notes can be edited within 24 hours"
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
      isLiteMode,
      currentUserId,
      handleEditWritten,
      handleEditDigital,
      handleDigitizeEntry,
    ]
  );

  useEffect(() => {
    dispatch(getCustomization({doctorId: patientDetails?.doctor?.id}));
  }, [patientDetails?.doctor?.id]);

  const handleEditOtNotes = (id) => {
    dispatch(setCurrentOtNoteId(id));
    dispatch(setSingleOtNotesData({ _id: id }));
    navigate("/ipd/patient-details/ot-notes", {
      state: {
        patient_data,
        patientDetails,
        isEditable: true,
        activeOtNoteId: id,
        fromTab,
      },
    });
  };

  const handleAddEditOtNote = (section) => {
    setTimeout(() => {
      window.scrollTo(0, 0);
    }, 10);
    dispatch(setCurrentOtNoteId(section?._id));
    dispatch(setSingleOtNotesData({ _id: section?._id }));
    navigate("/ipd/patient-details/ot-notes", {
      state: {
        patient_data,
        patientDetails,
        isEditable: true,
        activeOtNoteId: section?._id,
        fromDischargeSummary: true,
        fromTab,
      },
    });
  };

  const handlePickerModal = useCallback(() => {
    setPickerModal(!pickerModal);
  }, [pickerModal]);
  
  const determineDateStatus = useCallback(
    (startDate, endDate) => {
      if (!startDate || !endDate) return null;
      const today = moment().format(dateFormat);
      if (startDate === today && endDate === today) {
        return 1;
      }
      if (
        startDate === moment().add(-1, "d").format(dateFormat) &&
        endDate === today
      ) {
        return 2;
      }
      if (
        startDate === moment().add(-7, "d").format(dateFormat) &&
        endDate === today
      ) {
        return 3;
      }
      if (
        startDate === moment().add(-1, "M").format(dateFormat) &&
        endDate === today
      ) {
        return 4;
      }
      return null;
    },
    []
  );

  const handleDateCancel = useCallback(() => {
    setDateStatus(null);
    setDateRange(null);
    setPickerModal(false);
    dispatch(clearOtNotesFilter());
  }, [dispatch]);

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
      setDateStatus(determineDateStatus(startDate, endDate));

      setDateRange({
        startDate: startDate,
        endDate: endDate,
      });
    } else {
      setDateStatus(null);
      setDateRange(null);
      dispatch(clearOtNotesFilter());
    }
  }, [determineDateStatus, dispatch]);

  useEffect(() => {
    if (
      currentFilterRange?.startDate &&
      currentFilterRange?.endDate
    ) {
      setDateRange(currentFilterRange);
      setDateStatus(
        determineDateStatus(
          currentFilterRange.startDate,
          currentFilterRange.endDate
        )
      );
    } else {
      setDateRange(null);
      setDateStatus(null);
    }
  }, [currentFilterRange, determineDateStatus]);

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
      toast.info("No OT notes found for the selected group.");
      return;
    }

    const options =
      choice === "written" || choice === "digital" ? { mode: choice } : {};

    try {
      if (normalizedAction === "download") {
        await downloadModule(
          "otNotes",
          printSettings,
          patientDetails,
          entries,
          [],
          [],
          options
        );
      } else if (normalizedAction === "print") {
        await printModule(
          "otNotes",
          printSettings,
          patientDetails,
          entries,
          [],
          [],
          options
        );
      }
    } catch (error) {
      console.error(`Error handling ${action} for OT notes`, error);
      toast.error(error?.message || `Could not ${normalizedAction} OT notes.`);
    }
  };

  const handleReusableItemEvent = (eventName, payload) => {
    console.log("Event:", eventName, payload);
  };

  const rawOtNotesEntries = useMemo(() => {
    return Array.isArray(otNotesData) ? otNotesData : [];
  }, [otNotesData]);

  const filteredEntries = useMemo(() => {
    if (!dateRange?.startDate || !dateRange?.endDate) {
      return rawOtNotesEntries;
    }

    const startDate = moment(dateRange.startDate).startOf("day");
    const endDate = moment(dateRange.endDate).endOf("day");

    return rawOtNotesEntries.filter((entry) => {
      // Write Form notes use entry date / createdAt (no typed surgeryDate).
      if (isWrittenOtNote(entry)) {
        const writtenDate =
          entry?.otNotes?.date || entry?.createdAt || entry?.entryDate;
        if (!writtenDate) return false;
        const itemDate = moment(writtenDate);
        return (
          itemDate.isValid() &&
          itemDate.isBetween(startDate, endDate, null, "[]")
        );
      }

      const surgeryDate = entry?.otNotes?.surgeryDetails?.surgeryDate;
      if (!surgeryDate) return false;

      let itemDate = moment(surgeryDate, "DD MMM YYYY");
      if (!itemDate.isValid()) {
        itemDate = moment(surgeryDate, showDateFormat);
      }

      if (!itemDate.isValid()) {
        return false;
      }

      return itemDate.isBetween(startDate, endDate, null, "[]");
    });
  }, [rawOtNotesEntries, dateRange]);

  useEffect(() => {
    if (dateRange?.startDate && dateRange?.endDate) {
      dispatch(setOtNotesFilterRange(dateRange));
      dispatch(setFilteredOtNotesData(filteredEntries));
    } else {
      dispatch(clearOtNotesFilter());
    }
  }, [dateRange, filteredEntries, dispatch]);

  const mappedData = useMemo(() => {
    const typedEntries = filteredEntries.filter(
      (entry) => !isWrittenOtNote(entry)
    );
    const writtenItems = writeNotesEnabled
      ? mapTabRxTimelineItems(
          filteredEntries
            .filter(isWrittenOtNote)
            .map((row) => unwrapRowToTabRx(row, "otNotes"))
            .filter(Boolean),
          dateRange
        ).map((item) => ({
          ...item,
          date: item.timestamp,
          originalEntry: item.raw,
          sortTime: item.timestamp ? new Date(item.timestamp).getTime() : 0,
          renderStepItem: () => renderWrittenCard(item.tabRxEntry),
        }))
      : [];

    const typedMapped = typedEntries.map((entry, index) => {
      const dateIso = entry?.createdAt ? new Date(entry?.createdAt) : null;
      const updates = entry?.updates;
      return {
        date: dateIso?.toISOString(),
        originalEntry: entry,
        sortTime: dateIso?.getTime?.() || 0,
        renderStepItem: (data) => {
          const CollapsibleContent = () => {
            const [isExpanded, setIsExpanded] = useState(false);

            return (
              <div className="collapsible-wrapper">
                <div
                  className={`ot-notes-content ${
                    isExpanded || isLiteMode ? "expanded" : "collapsed"
                  }`}
                >
                  {isLiteMode ? (
                    <ul className="ot-notes-content-lite">
                      {convertSurgeryDataToDisplayFormat(entry?.otNotes)?.map(
                        (item) => {
                          if (typeof item.value === "string") {
                            return (
                              <li className="surgery-card__item">
                                <span className="surgery-card__label">
                                  {item.key}:
                                </span>{" "}
                                <span className="surgery-card__value">
                                  {item.value}
                                </span>
                              </li>
                            );
                          }
                          if (item.value?.[0]?.children) {
                            if (isEmptyRichText(item.value)) {
                              return null;
                            }
                            return (
                              <li className="surgery-card__item">
                                <div className="d-flex">
                                  <span className="surgery-card__label">
                                    {item.key}:
                                  </span>{" "}
                                  <RichTextEditor
                                    showActionBtns={false}
                                    showAutoFill={false}
                                    showMagicPenGif={false}
                                    width={"fit-content"}
                                    showMicrophone={false}
                                    showToolbar={false}
                                    readOnly={true}
                                    className={
                                      "rich-text-editor-container-readonly"
                                    }
                                    initialValue={item.value}
                                  />
                                </div>
                              </li>
                            );
                          }
                          return null;
                        }
                      )}
                    </ul>
                  ) : (
                    <>
                      {Object.keys(entry?.otNotes)?.map((otEntry) => {
                        switch (otEntry) {
                          case "surgeryDetails":
                            return (
                              <SurgeryDetails
                                key={otEntry}
                                id={otEntry}
                                surgeryDetails={entry?.otNotes?.[otEntry]}
                              />
                            );
                          case "surgeryTeam":
                            return (
                              <SurgeryTeam
                                key={otEntry}
                                id={otEntry}
                                surgeryTeam={entry?.otNotes?.[otEntry]}
                              />
                            );
                          case "operativeNotes":
                            return (
                              <OperativeNotes
                                key={otEntry}
                                isEditable={false}
                                sectionData={otNotes?.find(
                                  (item) => item.id === otEntry
                                )}
                                operativeNotes={entry?.otNotes?.[otEntry]}
                              />
                            );
                          case "intraOperativeNotes":
                            return (
                              <IntraOperativeNotes
                                key={otEntry}
                                isEditable={false}
                                id={otEntry}
                                sectionData={otNotes?.find(
                                  (item) => item.id === otEntry
                                )}
                                intraOperativeNotes={entry?.otNotes?.[otEntry]}
                              />
                            );
                          case "postOperativeNotes":
                            return (
                              <PostOperativeNotes
                                key={otEntry}
                                isEditable={false}
                                id={otEntry}
                                sectionData={otNotes?.find(
                                  (item) => item.id === otEntry
                                )}
                                postOperativeNotes={entry?.otNotes?.[otEntry]}
                              />
                            );
                          default:
                            return null;
                        }
                      })}
                      {groupIpdCustomModulesById(
                        entry?.otNotes?.customModules
                      )?.map((customModule) => {
                        return (
                          <IpdCustomModule
                            module={customModule}
                            value={customModule.content}
                            isEditable={false}
                            hideBorder
                          />
                        );
                      })}
                      <FilledByCards
                        updates={
                          !!updates.length ? [updates[updates.length - 1]] : []
                        }
                        createdByRole={entry?.createdByRole}
                        createdByName={entry?.createdByName}
                        createdAt={entry?.createdAt}
                      />
                    </>
                  )}
                </div>
                {!isLiteMode ? (
                  <>
                    {!isExpanded && (
                      <div className="gradient-overlay">
                        <button
                          className="view-more-btn"
                          onClick={() => setIsExpanded(true)}
                        >
                          View more
                          <img
                            src={defaultIcons.downArrowPcIcon}
                            alt="arrow down"
                            className="arrow-down"
                          />
                        </button>
                      </div>
                    )}
                    {isExpanded && (
                      <button
                        className="view-less-btn"
                        onClick={() => setIsExpanded(false)}
                      >
                        View less
                        <img
                          src={defaultIcons.downArrowPcIcon}
                          alt="arrow up"
                          className="arrow-up"
                        />
                      </button>
                    )}
                  </>
                ) : null}
              </div>
            );
          };

          return <CollapsibleContent key={index} />;
        },
      };
    });

    return sortTimelineItemsDesc(typedMapped.concat(writtenItems));
  }, [
    filteredEntries,
    otNotes,
    isLiteMode,
    dateRange,
    renderWrittenCard,
    writeNotesEnabled,
  ]);

  return {
    dateFormat,
    showDateFormat,
    dispatch,
    otNotesState,
    otNotesData,
    currentFilterRange,
    isOnlyViewMode,
    writeNotesEnabled,
    showLastUpdatedAt,
    customization,
    printSettings,
    dateStatus,
    setDateStatus,
    dateRange,
    setDateRange,
    pickerModal,
    setPickerModal,
    navigate,
    state,
    patient_data,
    patientDetails,
    fromTab,
    otNotes,
    currentUserId,
    handleDigitizeEntry,
    handleEditWritten,
    handleEditDigital,
    renderWrittenCard,
    handleEditOtNotes,
    handleAddEditOtNote,
    handlePickerModal,
    determineDateStatus,
    handleDateCancel,
    disabledDate,
    onRangeChange,
    handleGroupHeaderAction,
    handleReusableItemEvent,
    rawOtNotesEntries,
    filteredEntries,
    mappedData,
  };
};

export default useOtNotesTimelineController;
