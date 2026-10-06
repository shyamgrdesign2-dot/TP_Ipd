import React, { useState, useMemo, useCallback, useEffect } from "react";
import moment from "moment";
import { Card, Button, Divider, Space, Typography, Empty } from "antd";
import { useNavigate } from "react-router-dom";
import { RemoteComponents } from "../../../../shared/remoteComponents";
import { defaultIcons } from "../../../../assets/images/icons/index.js";
import "./progressNotesView.scss";
import DateRangeFilter from "../../components/DateRangeFilter.js";
import { useDispatch, useSelector } from "react-redux";
import { downloadModule, printModule } from "../../utils/printDownload";
import {
  filterProgressNotesByDateRange,
  clearDateFilter,
} from "../../../../redux/ipd/progressNotesSlice";
import useOnlyViewMode from "../../../../hooks/useOnlyViewMode";
import { isSameDay, isWithinEditableWindow } from "../utils/helper";
import PNExaminationSection from "../../assessmentForm/PNExaminationSection.jsx";
import { IPD } from "../../../../utils/locale.js";
import { groupIpdCustomModulesById } from "../../../../utils/utils.js";
import { isEmptyRichText } from "../../../../utils/utils.js";
import TabRxEntryCard from "../../tabRx/components/TabRxEntryCard";
import TypedEntryCard from "../../tabRx/components/TypedEntryCard";
import VersionChoiceMenu from "../../tabRx/components/VersionChoiceMenu";
import {
  downloadTabRxEntries,
  printTabRxEntries,
  toTypedOutputItem,
} from "../../tabRx/utils/tabRxExport";
import { isReviewedData } from "../../tabRx/review/reviewSchemas";
import tabRxToast from "../../tabRx/components/tabRxToast";
import { mapTabRxTimelineItems, sortTimelineItemsDesc } from "../../tabRx/utils/timeline";

const { Title, Text } = Typography;
const { ReusableStepper, ReusableProgressCard, RichTextEditor } =
  RemoteComponents;

const dateFormat = "YYYY-MM-DD";
const showDateFormat = "DD-MM-YYYY";

function ProgressNotesView({
  progressNotes,
  filteredProgressNotes,
  patientDetails,
  fromTab,
  isProgressNotesSummary = false,
  tabRxEntries = [],
  tabRxCardProps = {},
  // Reports the timeline's date filter so page-level output of written notes
  // can follow it.
  onFilterRangeChange,
}) {
  const [events, setEvents] = useState([]);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { printSettings } = useSelector((state) => state.printSettings);

  // Local state
  const [dateStatus, setDateStatus] = useState(null);
  const [dateRange, setDateRange] = useState(null);
  const [pickerModal, setPickerModal] = useState(false);
  const isOnlyViewMode = useOnlyViewMode();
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

  useEffect(() => {
    onFilterRangeChange?.(dateRange);
  }, [dateRange, onFilterRangeChange]);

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

  // Use filtered data if available, otherwise use original data
  const dataToMap =
    dateRange && dateRange.startDate && dateRange.endDate
      ? filteredProgressNotes
      : progressNotes;

  const mappedData = useMemo(() => {
    const typed = (Array.isArray(dataToMap) ? dataToMap : []).map((entry) => {
      const pn = entry?.progressNotes || {};
      const dateIso = pn?.date ? new Date(pn.date) : null;
      const timeIso = pn?.time ? new Date(pn.time) : null;
      const formattedDate =
        dateIso && !Number.isNaN(dateIso.getTime())
          ? `${dateIso.getFullYear()}-${String(dateIso.getMonth() + 1).padStart(
              2,
              "0"
            )}-${String(dateIso.getDate()).padStart(2, "0")}`
          : undefined;
      return {
        // identifiers and raw source to support edit flow
        _id: entry?._id,
        raw: entry,
        date: pn?.date,
        groupDate:
          formattedDate || (pn?.date ? pn?.date?.split("T")[0] : undefined),
        period: pn?.period,
        time: timeIso ? timeIso.toLocaleTimeString() : undefined,
        timestamp: pn?.createdAt,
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
    // Typed and written notes interleaved by time, newest first.
    return sortTimelineItemsDesc(typed.concat(mapTabRxTimelineItems(tabRxEntries, dateRange)));
  }, [dataToMap, tabRxEntries, dateRange]);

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
  const handleGroupHeaderAction = async (action, groupKey, groupData) => {
    addEvent(`Group Header - ${action}`, { groupKey, groupData });

    const normalizedAction =
      typeof action === "string" ? action.toLowerCase() : "";
    const entries = Array.isArray(groupData)
      ? groupData
          .map((item) => item?.raw)
          .filter((item) => item && typeof item === "object")
      : [];

    if (!entries.length) {
      console.warn("No progress notes found for the selected date", {
        action,
        groupKey,
        groupData,
      });
      return;
    }

    try {
      if (normalizedAction === "download") {
        await downloadModule(
          "progressNotes",
          printSettings,
          patientDetails,
          entries
        );
        addEvent("Group Header - download success", {
          groupKey,
          count: entries.length,
        });
      } else if (normalizedAction === "print") {
        await printModule(
          "progressNotes",
          printSettings,
          patientDetails,
          entries
        );
        addEvent("Group Header - print success", {
          groupKey,
          count: entries.length,
        });
      }
    } catch (error) {
      console.error(`Error handling ${action} for progress notes`, error);
      addEvent("Group Header - action error", {
        action,
        groupKey,
        error: error?.message || error,
      });
    }
  };

  // Custom render functions for ReusableStepper
  // Date row Download / Print. With written notes on that date they first ask
  // which version (Written: the handwritten pages; Digital: typed + digitized
  // notes); a date with only typed notes keeps the direct action.
  const hasPages = (entry) => (entry?.pageImages || []).some(Boolean);
  const runDateOutput = async (action, choice, groupKey, groupData, emit) => {
    const written = groupData.filter((i) => i?.isTabRx && hasPages(i.tabRxEntry)).map((i) => i.tabRxEntry);
    if (choice === "written") {
      const fn = action === "download" ? downloadTabRxEntries : printTabRxEntries;
      try {
        const ok = await fn(written, { formKey: "progress", patientDetails });
        if (!ok) tabRxToast.info("There are no handwritten pages to output.");
      } catch (e) {
        tabRxToast.error("Could not create the PDF. Try again.");
      }
      return;
    }
    const typed = groupData.filter((i) => !i?.isTabRx).map((i) => i?.raw).filter(Boolean);
    const digitized = groupData
      .filter((i) => i?.isTabRx && isReviewedData(i.tabRxEntry?.digitization?.data))
      .map((i) => toTypedOutputItem(i.tabRxEntry))
      .filter(Boolean);
    const leftOut = written.filter((e) => !isReviewedData(e.digitization?.data)).length;
    if (!typed.length && !digitized.length) {
      tabRxToast.info("Nothing digital on this date yet. Digitize a written note first.");
      return;
    }
    if (leftOut) {
      tabRxToast.info(
        `${leftOut} written ${leftOut === 1 ? "note is" : "notes are"} not digitized yet and ${
          leftOut === 1 ? "was" : "were"
        } left out.`
      );
    }
    if (!digitized.length) {
      handleGroupHeaderAction(action === "download" ? "Download" : "Print", groupKey, groupData);
      return;
    }
    const output = action === "download" ? downloadModule : printModule;
    try {
      await output("progressNotes", printSettings, patientDetails, [...typed, ...digitized]);
    } catch (e) {
      tabRxToast.error("Could not create the PDF. Try again.");
    }
  };

  const renderDateActions = (groupKey, groupData, emit) => {
    const hasWritten = groupData.some((i) => i?.isTabRx && hasPages(i.tabRxEntry));
    const hasTyped = groupData.some((i) => !i?.isTabRx);
    if (!hasWritten && !hasTyped) return null;
    const icon = (action) => (
      <img
        className={`medical-progress__content-${action === "download" ? "download" : "print"}-icon`}
        style={{ fill: "#581C87", cursor: "pointer" }}
        src={action === "download" ? defaultIcons.downloadIcon : defaultIcons.printerIcon}
        alt=""
      />
    );
    const label = (action) =>
      action === "download" ? "Download this date's progress notes" : "Print this date's progress notes";
    return (
      <>
        {" "}
        {["download", "print"].map((action) =>
          hasWritten ? (
            <VersionChoiceMenu
              key={action}
              heading={action === "download" ? "Download" : "Print"}
              onSelect={(choice) => runDateOutput(action, choice, groupKey, groupData, emit)}
            >
              <button type="button" className="pn-date-action" aria-label={label(action)} title={label(action)}>
                {icon(action)}
              </button>
            </VersionChoiceMenu>
          ) : (
            <button
              key={action}
              type="button"
              className="pn-date-action"
              aria-label={label(action)}
              title={label(action)}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleGroupHeaderAction(action === "download" ? "Download" : "Print", groupKey, groupData);
                if (emit) emit("groupHeaderAction", { action, groupKey, groupData });
              }}
            >
              {icon(action)}
            </button>
          )
        )}
      </>
    );
  };

  const renderCustomGroupHeader = (groupKey, groupData, emit) => {
    const date = new Date(groupKey);
    const hasValidDate = !Number.isNaN(date.getTime());
    const formattedDate = hasValidDate
      ? `${date.getDate()} ${date.toLocaleString("default", {
          month: "short",
        })}, ${date.getFullYear()}`
      : groupKey || "Unknown";

    return (
      <Card className="medical-progress__date-header-card">
        <div className="medical-progress__content-date">
          <img
            style={{ fill: "#581C87" }}
            src={defaultIcons.calendarDarkIcon}
            alt=""
          />
          <span className="medical-progress__content-date-text">
            {formattedDate}
          </span>
          {!isProgressNotesSummary && groupData?.length > 0 && renderDateActions(groupKey, groupData, emit)}
        </div>
      </Card>
    );
  };

  const renderCustomItem = (item, itemIndex, groupKey, items, emit) => {
    if (item?.isTabRx) {
      // Same window as typed notes, counted from when the note was created (not the
      // date the doctor picked for it).
      const createdAt = item.tabRxEntry?.createdAt || item.timestamp;
      const canEditTabRx = isWithinEditableWindow(createdAt, 24) || isSameDay(createdAt);
      const withinWindow = !isProgressNotesSummary && canEditTabRx;
      return (
        <TabRxEntryCard
          entry={item.tabRxEntry}
          {...tabRxCardProps}
          canEdit={!!tabRxCardProps.canEdit && withinWindow}
          canDelete={!!tabRxCardProps.canDelete && withinWindow}
          onEditDigital={withinWindow ? tabRxCardProps.onEditDigital : null}
          // Digitizing opens the editable review form, so it follows the same window.
          onDigitize={withinWindow ? tabRxCardProps.onDigitize : null}
          // Say why edit/digitize are unavailable instead of hiding them silently.
          lockReason={
            !isProgressNotesSummary && !canEditTabRx && tabRxCardProps.canEdit
              ? "Progress notes can be edited within 24 hours"
              : null
          }
          showTitle={false}
          periodHeader={{ period: item.tabRxEntry?.timePeriod, at: item.tabRxEntry?.entryDate }}
          // Period title + switch on top, actions in the footer next to the author.
          actionsInFooter
        />
      );
    }
    const value = item.period || item.timeOfDay || "";
    const formattedTimeOfDay = value.charAt(0).toUpperCase() + value.slice(1);

    const timestampSource = item?.timestamp || item?.date;
    const canEditWithinWindow = timestampSource
      ? isWithinEditableWindow(timestampSource, 24) ||
        isSameDay(timestampSource)
      : false;

    const card = (
      <ReusableProgressCard
        record={{
          id: "1",
          sections: [
            {
              key: "chiefComplaint",
              title: "Chief Complaint",
              data: item.chiefComplaint,
              type: "richtext",
            },
            {
              key: "findings",
              title: "Findings",
              data: item.findings,
              type: "richtext",
            },
            {
              key: "vitals",
              title: "Vitals",
              data: item.vitals,
              type: "richtext",
            },
            {
              key: "examination",
              title: null,
              data: {
                examinationData: item.examination,
                sectionData: IPD.DEFAULT_PROGRESS_NOTES_FORM_STRUCTURE[3],
              },
              type: "examination",
            },
            {
              key: "additionalRemarks",
              title: "Additional Remarks",
              data: item.additionalRemarks,
              type: "richtext",
            },
            ...groupIpdCustomModulesById(item.raw?.progressNotes?.customModules)
              ?.filter((module) => !isEmptyRichText(module.content))
              ?.map((item) => ({
                key: item.moduleId,
                title: item.moduleName,
                data: item.content,
                type: "richtext",
                isCustom: true,
              })),
          ],
          filledBy: item.filledBy,
          role: item.role,
          timeOfDay: formattedTimeOfDay,
          timestamp: item.date,
        }}
        components={{
          RichTextEditor,
          PNExaminationSection,
        }}
        // On the timeline the edit action lives in the card shell header (the
        // summary view never had one).
        actions={[]}
        onAction={(eventName, payload) =>
          emit(eventName, { ...payload, data: item })
        }
        className={isProgressNotesSummary ? "agent-alex-card" : undefined}
      />
    );
    if (isProgressNotesSummary) return card;

    // Typed notes use the same card shell as written ones: header actions, the
    // legacy card inside, and the author strip at the bottom.
    const canEditTyped = !isOnlyViewMode && canEditWithinWindow;
    return (
      <TypedEntryCard
        // The legacy card derives the period from the time, not the stored period.
        periodHeader={{ at: timestampSource }}
        author={{ name: item.filledBy, role: item.role, at: timestampSource }}
        onEdit={canEditTyped ? () => emit("edit", { data: item }) : null}
        editLabel="Edit progress note"
        actionsInFooter
        lockReason={
          !isOnlyViewMode && !canEditWithinWindow
            ? "Progress notes can be edited within 24 hours"
            : null
        }
        onPrint={
          item.raw
            ? () => printModule("progressNotes", printSettings, patientDetails, [item.raw])
            : null
        }
        onDownload={
          item.raw
            ? () => downloadModule("progressNotes", printSettings, patientDetails, [item.raw])
            : null
        }
      >
        {card}
      </TypedEntryCard>
    );
  };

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

  return (
    <div
      style={{
        padding: !isProgressNotesSummary ? "20px 0" : 0,
        // Full width of the content area (no 1400px cap).
        // Left-aligned in the content card (was centred on wide screens).
        margin: 0,
      }}
      className="progress-notes-timeline-container"
    >
      <div className="ms-3" style={{ width: "max-content", maxWidth: "260px" }}>
        {!isProgressNotesSummary && (
          <DateRangeFilter
            placeholder={"Filter by date"}
            dateRange={dateRange}
            dateStatus={dateStatus}
            isOpen={pickerModal}
            onRangeChange={handleDateRangeChange}
            onToggleModal={handlePickerModal}
            onCancel={handleDateCancel}
            disabledDate={disabledDate}
          />
        )}
      </div>
      {mappedData.length > 0 ? (
        <div>
          <ReusableStepper
            data={mappedData}
            groupBy={(item) =>
              item?.groupDate ||
              (typeof item?.date === "string"
                ? item.date.split("T")[0] || item.date.split(" ")[0]
                : undefined) ||
              "Unknown"
            }
            sortGroups={(a, b) => new Date(b) - new Date(a)}
            renderGroupHeader={renderCustomGroupHeader}
            renderItem={renderCustomItem}
            onItemEvent={handleReusableItemEvent}
            layout={{
              gridGutter: [16, 16],
              // colProps: { xs: 24, sm: 12, lg: 8 },
              stepDirection: "vertical",
              currentStep: -1,
            }}
            cardsDisplay={isProgressNotesSummary ? "column" : "row"}
            sidebarClassName={
              isProgressNotesSummary ? "agent-alex-sidebar" : ""
            }
            contentClassName={
              isProgressNotesSummary ? "agent-pn-step-content" : undefined
            }
          />
        </div>
      ) : (
        <div className="no-data-container">
          <Empty
            description="No progress notes found for the selected date range"
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
        </div>
      )}
    </div>
  );
}

export default ProgressNotesView;
