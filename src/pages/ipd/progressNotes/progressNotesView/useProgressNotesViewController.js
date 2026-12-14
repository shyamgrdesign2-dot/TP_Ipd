/**
 * useProgressNotesViewController: behaviour of the Progress Notes timeline preview, shared by the
 * legacy view (progressNotesView.jsx) and the v2 view
 * (v2/progress/preview/ProgressNotesPreviewV2.jsx).
 * Moved VERBATIM from progressNotesView.jsx (git HEAD 69d3d75dc):
 *   - lines 62-441: state, date filter handlers, row mapping, Tab Rx navigation, card props,
 *     stepper item events and the date-group print / download handler;
 *   - lines 700-713: addEvent / clearEvents (event log);
 *   - lines 452-454 (renderCustomGroupHeader): the per-day Written | Digital print choices, now
 *     getGroupPrintChoices(groupData);
 *   - lines 660-693 (renderCustomItem): the typed card onPrint / onDownload closures, now
 *     typedPrintHandler(item) / typedDownloadHandler(item).
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useState, useMemo, useCallback } from "react";
import moment from "moment";
import { useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { downloadModule, printModule } from "../../utils/printDownload";
import {
  filterProgressNotesByDateRange,
  clearDateFilter,
} from "../../../../redux/ipd/progressNotesSlice";
import useOnlyViewMode from "../../../../hooks/useOnlyViewMode";
import { getTokenData } from "../../../../utils/utils.js";
import { versionChoicesFor } from "../../tabRx/components/VersionChoiceMenu";
import {
  filterProgressNoteRowsByRange,
  mapTabRxTimelineItems,
  sortTimelineItemsDesc,
} from "../../tabRx/utils/timeline";
import {
  isWrittenProgressNote,
  unwrapProgressNoteToTabRx,
} from "../../tabRx/services/writtenEntriesApi";
import { TAB_RX_EDITOR_ROUTE, TAB_RX_REVIEW_ROUTE } from "../../tabRx/constants";
import toast from "../../tabRx/components/tabRxToast";
import { useWriteNotesEnabled } from "../../tabRx/WriteNotesGate";

export const dateFormat = "YYYY-MM-DD";
export const showDateFormat = "DD-MM-YYYY";

export default function useProgressNotesViewController({
  progressNotes,
  filteredProgressNotes,
  patientDetails,
  fromTab,
  patient_data: patientDataProp,
  isProgressNotesSummary = false,
  /** Optional override; otherwise written notes are derived from progressNotes (smartIpdFiles). */
  tabRxEntries = null,
  tabRxCardProps = {},
}) {
  const [events, setEvents] = useState([]);
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const { printSettings } = useSelector((state) => state.printSettings);
  const patient_data = patientDataProp || location.state?.patient_data;

  // Local state
  const [dateStatus, setDateStatus] = useState(null);
  const [dateRange, setDateRange] = useState(null);
  const [pickerModal, setPickerModal] = useState(false);
  const isOnlyViewMode = useOnlyViewMode();
  const writeNotesEnabled = useWriteNotesEnabled();
  const disabledDate = useCallback((current) => {
    return current && current >= moment().add(1, "days").startOf("day");
  }, []);

  const onRangeChange = useCallback((dates, dateStrings) => {
    if (dates) {
      // Determine date status based on selected dates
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

  const handleDateRangeChange = useCallback(
    async (dates, dateStrings) => {
      // Call the existing onRangeChange to update local state
      onRangeChange(dates, dateStrings);

      // Call API with date range if dates are selected
      if (dates && dateStrings && dateStrings.length === 2) {
        const startDate = moment(dateStrings[0], showDateFormat).format(
          dateFormat
        );
        const endDate = moment(dateStrings[1], showDateFormat).format(
          dateFormat
        );

        // Call API to fetch filtered progress notes
        try {
          await dispatch(
            filterProgressNotesByDateRange({
              patientId: patientDetails?.details?.id,
              admissionId:
                patientDetails?.admissionId || patientDetails?.admission_id,
              filterStartDate: startDate,
              filterEndDate: endDate,
            })
          );
        } catch (error) {
          console.error("Error fetching filtered progress notes:", error);
        }
      } else {
        // Clear filter if no dates selected
        dispatch(clearDateFilter());
      }
    },
    [onRangeChange, dispatch, patientDetails]
  );

  const handlePickerModal = useCallback(() => {
    setPickerModal(!pickerModal);
  }, [pickerModal]);

  const handleDateCancel = useCallback(() => {
    setDateStatus(null);
    setDateRange(null);
    setPickerModal(false);
    // Clear the filter when canceling
    dispatch(clearDateFilter());
  }, [dispatch]);

  // Filter on the date shown on the card. The date API can return the full
  // list for written notes, whose clinical date is progressNotes.date.
  const dataToMap = useMemo(() => {
    const noteRows = Array.isArray(progressNotes)
      ? progressNotes
      : filteredProgressNotes;
    return filterProgressNoteRowsByRange(noteRows, dateRange);
  }, [progressNotes, filteredProgressNotes, dateRange]);

  const currentUserId = useMemo(() => {
    try {
      const t = getTokenData() || {};
      return String(t.user_id || t.userId || t.um_id || "");
    } catch {
      return "";
    }
  }, []);

  const mappedData = useMemo(() => {
    const rows = Array.isArray(dataToMap) ? dataToMap : [];

    // Type Notes only — no smartIpdFiles.
    const typed = rows
      .filter((entry) => !isWrittenProgressNote(entry))
      .map((entry) => {
        const pn = entry?.progressNotes || {};
        const dateIso = pn?.date ? new Date(pn.date) : null;
        const timeIso = pn?.time ? new Date(pn.time) : null;
        const formattedDate =
          dateIso && !Number.isNaN(dateIso.getTime())
            ? `${dateIso.getFullYear()}-${String(
                dateIso.getMonth() + 1
              ).padStart(2, "0")}-${String(dateIso.getDate()).padStart(2, "0")}`
            : undefined;
        return {
          _id: entry?._id,
          raw: entry,
          date: pn?.date,
          groupDate:
            formattedDate || (pn?.date ? pn?.date?.split("T")[0] : undefined),
          period: pn?.period || pn?.timePeriod,
          time: timeIso ? timeIso.toLocaleTimeString() : undefined,
          timestamp: entry?.createdAt || pn?.date,
          sortTime: (timeIso || dateIso)?.getTime?.() || 0,
          chiefComplaint: pn?.chiefComplaint,
          findings: pn?.findings,
          vitals: pn?.vitals,
          examination: pn?.examination,
          additionalRemarks: pn?.additionalRemarks,
          filledBy: entry?.createdByName ? `${entry.createdByName}` : "",
          role: entry?.createdByRole,
        };
      });

    // Write Form notes (smartIpdFiles) → Written | Digital cards.
    // Skip on Agent Alex / summary embed.
    const fromApi = writeNotesEnabled
      ? rows
          .filter(isWrittenProgressNote)
          .map(unwrapProgressNoteToTabRx)
          .filter(Boolean)
      : [];
    const rangeActive = !!(dateRange?.startDate && dateRange?.endDate);
    const writtenEntries = !writeNotesEnabled
      ? []
      : !rangeActive && Array.isArray(tabRxEntries) && tabRxEntries.length
        ? tabRxEntries
        : fromApi;
    const written = isProgressNotesSummary
      ? []
      : mapTabRxTimelineItems(writtenEntries, dateRange);

    return sortTimelineItemsDesc(typed.concat(written));
  }, [dataToMap, tabRxEntries, dateRange, isProgressNotesSummary, writeNotesEnabled]);

  /** Timeline Digitize: open Review with pages; digitize API + animation run there. */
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
          formKey: "progress",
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
          formKey: "progress",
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
          formKey: "progress",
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

  // Stub only: shows the Repeat control. Real ink/page copy needs productized
  // canvasData or page-image repeat (editor already has repeatFromId).
  const handleRepeat = useCallback((entry, opts) => {
    // eslint-disable-next-line no-console
    console.log("[TabRx] Repeat stub", {
      entryId: entry?.id || entry?._id,
      formKey: entry?.formKey || "progress",
      opts,
    });
  }, []);

  // Card callbacks for Written | Digital UI.
  const resolvedTabRxCardProps = useMemo(
    () => ({
      patientDetails,
      canEdit: !isOnlyViewMode,
      canDelete: false,
      currentUserId,
      onEdit: handleEditWritten,
      onEditDigital: handleEditDigital,
      onDigitize: handleDigitizeEntry,
      onRepeat: isOnlyViewMode ? null : handleRepeat,
      ...tabRxCardProps,
    }),
    [
      patientDetails,
      isOnlyViewMode,
      tabRxCardProps,
      currentUserId,
      handleEditWritten,
      handleEditDigital,
      handleDigitizeEntry,
      handleRepeat,
    ]
  );

  // Event handlers for ReusableStepper + ReusableProgressCard
  const handleReusableItemEvent = (eventName, payload) => {
    if (eventName === "edit") {
      const progressNotes = payload?.data;
      navigate("/ipd/patient-details/progress-notes", {
        state: {
          progressNotesData: progressNotes,
          patientDetails,
          isEditable: true,
          fromTab,
        },
      });
    }
    addEvent(`ReusableStepper - ${eventName}`, payload);
  };

  const handleReusableAllDatesClick = () => {
    addEvent("ReusableStepper - All Dates Click", {});
  };

  // Event handlers for group header actions (download, print)
  // choice: "written" | "digital" | undefined (auto)
  const handleGroupHeaderAction = async (
    action,
    groupKey,
    groupData,
    choice
  ) => {
    addEvent(`Group Header - ${action}`, { groupKey, groupData, choice });

    const normalizedAction =
      typeof action === "string" ? action.toLowerCase() : "";
    // Prefer API row; for Write Form cards use tabRxEntry (has smartIpdFiles).
    const entries = Array.isArray(groupData)
      ? groupData
          .map(
            (item) =>
              item?.raw ||
              item?.tabRxEntry?.raw ||
              item?.tabRxEntry ||
              item
          )
          .filter((item) => item && typeof item === "object")
      : [];

    if (!entries.length) {
      toast.info("No progress notes found for the selected date.");
      return;
    }

    const mode =
      choice === "written" || choice === "digital" ? choice : "auto";
    const options = mode === "auto" ? {} : { mode };

    try {
      if (normalizedAction === "download") {
        await downloadModule(
          "progressNotes",
          printSettings,
          patientDetails,
          entries,
          [],
          [],
          options
        );
        addEvent("Group Header - download success", {
          groupKey,
          count: entries.length,
          mode,
        });
      } else if (normalizedAction === "print") {
        await printModule(
          "progressNotes",
          printSettings,
          patientDetails,
          entries,
          [],
          [],
          options
        );
        addEvent("Group Header - print success", {
          groupKey,
          count: entries.length,
          mode,
        });
      }
    } catch (error) {
      console.error(`Error handling ${action} for progress notes`, error);
      toast.error(
        error?.message || `Could not ${normalizedAction || "export"} these notes.`
      );
      addEvent("Group Header - action error", {
        action,
        groupKey,
        error: error?.message || error,
      });
    }
  };


  // Moved from renderCustomGroupHeader (HEAD lines 452-454).
  const getGroupPrintChoices = (groupData) =>
    writeNotesEnabled ? versionChoicesFor(groupData, "progress") : null;

  // Moved from renderCustomItem (HEAD lines 660-675): typed card onPrint.
  const typedPrintHandler = (item) =>
    item.raw
      ? async () => {
          try {
            await printModule(
              "progressNotes",
              printSettings,
              patientDetails,
              [item.raw]
            );
          } catch (error) {
            toast.error(
              error?.message || "Could not open the print view."
            );
          }
        }
      : null;

  // Moved from renderCustomItem (HEAD lines 677-692): typed card onDownload.
  const typedDownloadHandler = (item) =>
    item.raw
      ? async () => {
          try {
            await downloadModule(
              "progressNotes",
              printSettings,
              patientDetails,
              [item.raw]
            );
          } catch (error) {
            toast.error(error?.message || "Could not create the PDF.");
          }
        }
      : null;

  // Helper function to add events to the log
  const addEvent = (eventType, data) => {
    const newEvent = {
      id: Date.now(),
      timestamp: new Date().toLocaleTimeString(),
      type: eventType,
      data: data,
    };
    setEvents((prev) => [newEvent, ...prev.slice(0, 9)]); // Keep last 10 events
  };

  const clearEvents = () => {
    setEvents([]);
  };

  return {
    events,
    setEvents,
    navigate,
    location,
    dispatch,
    printSettings,
    patient_data,
    dateStatus,
    setDateStatus,
    dateRange,
    setDateRange,
    pickerModal,
    setPickerModal,
    isOnlyViewMode,
    writeNotesEnabled,
    disabledDate,
    onRangeChange,
    handleDateRangeChange,
    handlePickerModal,
    handleDateCancel,
    dataToMap,
    currentUserId,
    mappedData,
    handleDigitizeEntry,
    handleEditWritten,
    handleEditDigital,
    handleRepeat,
    resolvedTabRxCardProps,
    handleReusableItemEvent,
    handleReusableAllDatesClick,
    handleGroupHeaderAction,
    getGroupPrintChoices,
    typedPrintHandler,
    typedDownloadHandler,
    addEvent,
    clearEvents,
    isProgressNotesSummary,
  };
}
