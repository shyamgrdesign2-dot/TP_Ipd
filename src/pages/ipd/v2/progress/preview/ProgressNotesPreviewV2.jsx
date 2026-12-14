/**
 * ProgressNotesPreviewV2: the v2 Progress Notes workspace tab (owner: progress-preview).
 * Rendered by patientDetails.jsx renderContentV2 case "progress" when useIpdUiV2() is true.
 *
 * Behaviour is the legacy screen's, through the shared controller
 * (progressNotes/progressNotesView/useProgressNotesViewController.js) and helpers
 * (progressNotesViewHelpers.js): date filter + its API call, row mapping (typed + written),
 * 24 hour edit windows, Tab Rx navigation, per-note and per-day print / download.
 *
 * Layout (docs/ipd-v2/SPEC.md 3, 5, 7):
 *   ScopeRoot "progress-preview"
 *     record-locked notice (V2Alert, from lockState)
 *     filter row: one date range control (DS DatePicker, legacy presets)
 *     day groups (newest first): DayGroup header "04 Dec'26" + count + Print / Download
 *       (Written | Digital chooser when Write Notes offers it), then the day's cards:
 *         typed  -> TypedProgressCard (PreviewCard, sections unboxed, solid dividers)
 *         written/digital -> TabRxEntryCard (legacy bridge: handwritten pages + digital view)
 *     empty state (legacy text) when the range has no notes
 *     `toolbar` node unchanged (floating glass ToolbarActions), after the content
 *
 * Props contract (unchanged from the stub): progressNotes, filteredProgressNotes,
 * patientDetails, fromTab, patient_data, isWriteNotesEnabled, lockedBanner, lockState,
 * onPrintPreview, onPrint, onSettings, onDownload, printChoices, toolbar.
 * The toolbar handlers stay inside `toolbar`; this view never re-implements them.
 */
import React, { useMemo } from "react";
import moment from "moment";
import { useSelector } from "react-redux";
import { DatePicker } from "@dhspl-tatvacare/tesseract-ui";
import {
  HeroTools,
  CardRail,
  DayGroup,
  EmptyState,
  LoadingSkeleton,
  ScopeRoot,
  V2Alert,
  V2_ICONS,
  formatDateShort,
  shortLabelProps,
} from "../../kit";
import useProgressNotesViewController, {
  showDateFormat,
} from "../../../progressNotes/progressNotesView/useProgressNotesViewController";
import {
  groupProgressTimeline,
  tabRxEntryGate,
  typedEntryGate,
} from "../../../progressNotes/progressNotesView/progressNotesViewHelpers";
import TabRxEntryCard from "../../handwritten/TabRxEntryCardV2";
import ChoiceMenuAction from "./ChoiceMenuAction";
import TypedProgressCard from "./TypedProgressCard";
import { groupDateOf } from "./progressDisplay";
import styles from "./ProgressNotesPreviewV2.module.css";

const EMPTY_TEXT = "No progress notes found for the selected date range";

/* Legacy DateRangeFilter presets (same ranges, so the same dateStatus and API call). */
const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};
const shiftDays = (days) => {
  const d = startOfToday();
  d.setDate(d.getDate() + days);
  return d;
};
const DATE_PRESETS = [
  { id: "today", label: "Today", getRange: () => ({ start: startOfToday(), end: startOfToday() }) },
  { id: "yesterday", label: "Yesterday", getRange: () => ({ start: shiftDays(-1), end: startOfToday() }) },
  { id: "last-7", label: "Last 7 Days", getRange: () => ({ start: shiftDays(-7), end: startOfToday() }) },
  {
    id: "last-month",
    label: "Last Month",
    getRange: () => ({ start: moment().add(-1, "M").startOf("day").toDate(), end: startOfToday() }),
  },
  { id: "custom", label: "Custom range", getRange: () => ({ start: null, end: null }) },
];
const PRESET_FOR_STATUS = { 1: "today", 2: "yesterday", 3: "last-7", 4: "last-month" };

function ProgressDateFilter({ dateRange, dateStatus, disabledDate, onRange, onClear }) {
  const start = dateRange?.startDate || null;
  const end = dateRange?.endDate || null;
  // Stable value identity: the DS picker re-syncs whenever the value object changes.
  const value = useMemo(() => {
    if (PRESET_FOR_STATUS[dateStatus] && start && end) return PRESET_FOR_STATUS[dateStatus];
    if (!start || !end) return null;
    return { start: moment(start, "YYYY-MM-DD").toDate(), end: moment(end, "YYYY-MM-DD").toDate() };
  }, [dateStatus, start, end]);

  return (
    <div className={styles.filter} {...shortLabelProps(value)}>
      <DatePicker
        mode="range"
        months={1}
        presets={DATE_PRESETS}
        value={value}
        placeholder="Filter by date"
        isDateDisabled={disabledDate}
        clearLabel="Clear Filter"
        applyLabel="Apply Filter"
        size="md"
        fullWidth
        aria-label="Filter by date"
        onChange={(payload) => {
          if (!payload?.start || !payload?.end) {
            onClear();
            return;
          }
          const dates = [moment(payload.start), moment(payload.end)];
          onRange(
            dates,
            dates.map((d) => d.format(showDateFormat))
          );
        }}
      />
    </div>
  );
}

function lockText(lockState) {
  if (!lockState?.locked) return null;
  const label = lockState.recordLabel || "progress notes";
  return lockState.discharged
    ? `Patient discharged: ${label} is view & print only`
    : `Hospital billing is cleared: ${label} is locked (print only)`;
}

export default function ProgressNotesPreviewV2({
  progressNotes,
  filteredProgressNotes,
  patientDetails,
  fromTab,
  patient_data,
  lockState,
  toolbar,
}) {
  const c = useProgressNotesViewController({
    progressNotes,
    filteredProgressNotes,
    patientDetails,
    fromTab,
    patient_data,
  });
  const {
    dateRange,
    dateStatus,
    disabledDate,
    handleDateRangeChange,
    handleDateCancel,
    isOnlyViewMode,
    mappedData,
    resolvedTabRxCardProps,
    handleReusableItemEvent,
    handleGroupHeaderAction,
    getGroupPrintChoices,
    typedPrintHandler,
    typedDownloadHandler,
  } = c;

  // Read state the host does not pass (SPEC.md 11: derive, do not edit the host).
  const { loading, error } = useSelector((state) => state.progressNotes || {});

  const groups = useMemo(() => groupProgressTimeline(mappedData), [mappedData]);
  const notice = lockText(lockState);

  const renderItem = (item, itemIndex, groupKey, items) => {
    if (item?.isTabRx) {
      const gate = tabRxEntryGate(item, resolvedTabRxCardProps, false);
      return (
        <div className={styles.bridge} key={item._id || itemIndex} data-entry-kind="written">
          <TabRxEntryCard
            entry={item.tabRxEntry}
            {...resolvedTabRxCardProps}
            canEdit={gate.canEdit}
            canDelete={gate.canDelete}
            onEditDigital={gate.onEditDigital}
            onDigitize={gate.onDigitize}
            lockReason={gate.lockReason}
            showTitle={false}
            periodHeader={{
              period: item.tabRxEntry?.timePeriod,
              at: item.tabRxEntry?.entryDate,
            }}
            actionsInFooter
            fillViewport
          />
        </div>
      );
    }
    const gate = typedEntryGate(item, isOnlyViewMode);
    return (
      <TypedProgressCard
        key={item._id || itemIndex}
        item={item}
        gate={gate}
        // Same event the stepper emitted: handleReusableItemEvent("edit", { data, groupKey, items }).
        onEdit={() => handleReusableItemEvent("edit", { data: item, groupKey, items })}
        onPrint={typedPrintHandler(item)}
        onDownload={typedDownloadHandler(item)}
      />
    );
  };

  // Legacy renderCustomGroupHeader: run the action, then emit "groupHeaderAction" to the
  // stepper's onItemEvent (handleReusableItemEvent), in that order.
  const runDayAction = (action, groupKey, items, choice) => {
    handleGroupHeaderAction(action, groupKey, items, choice);
    handleReusableItemEvent("groupHeaderAction", {
      action: action.toLowerCase(),
      groupKey,
      groupData: items,
      choice,
    });
  };

  const dayActions = (groupKey, items) => {
    const choices = getGroupPrintChoices(items);
    return (
      <span className={styles.dayActions}>
        <ChoiceMenuAction
          icon={V2_ICONS.print}
          label="Print this date's progress notes"
          heading="Print"
          choices={choices}
          onSelect={(choice) => runDayAction("Print", groupKey, items, choice)}
        />
        <ChoiceMenuAction
          icon={V2_ICONS.download}
          label="Download this date's progress notes"
          heading="Download PDF"
          choices={choices}
          onSelect={(choice) => runDayAction("Download", groupKey, items, choice)}
        />
      </span>
    );
  };

  let body;
  if (mappedData.length > 0) {
    body = (
      <div className={styles.days}>
        {groups.map(({ groupKey, items }, dayIndex) => {
          const day = groupDateOf(groupKey);
          return (
            <DayGroup
              key={groupKey}
              title={day ? formatDateShort(day) : groupKey || "Unknown"}
              count={items.length}
              noun={["note", "notes"]}
              icon="calendar"
              timeline
              collapsible
              defaultCollapsed={dayIndex > 0}
              countIcon="note-2"
              headerEnd={dayActions(groupKey, items)}
            >
              <CardRail className={styles.cards} label={`${day ? formatDateShort(day) : groupKey || "Unknown"} progress notes`}>
                {items.map((item, index) => renderItem(item, index, groupKey, items))}
              </CardRail>
            </DayGroup>
          );
        })}
      </div>
    );
  } else if (loading) {
    body = <LoadingSkeleton layout="timeline" label="Loading progress notes" />;
  } else {
    body = (
      <>
        {error ? <V2Alert tone="error" title="Could not load progress notes." /> : null}
        <EmptyState icon={V2_ICONS.progress} title={EMPTY_TEXT} />
      </>
    );
  }

  return (
    <ScopeRoot surface="progress-preview" className={styles.root}>
      {notice ? <V2Alert tone="info" title={notice} /> : null}
      <HeroTools label="Filter progress notes">
        <ProgressDateFilter
          dateRange={dateRange}
          dateStatus={dateStatus}
          disabledDate={disabledDate}
          onRange={handleDateRangeChange}
          onClear={handleDateCancel}
        />
      </HeroTools>
      {body}
      {toolbar}
    </ScopeRoot>
  );
}
