/**
 * OtNotesPreviewV2: the OT Notes workspace tab in the v2 UI.
 * Rendered by patientDetails.jsx renderContentV2 case "otNotes" when useIpdUiV2() is true.
 *
 * Behaviour is the legacy timeline's, through the SAME hook: useOtNotesTimelineController
 * (otNotes/useOtNotesTimelineController.js): redux reads, the date filter and its redux sync,
 * the mapped typed + written items (sorted newest first), the edit handler, the per-record print /
 * download handler and the written-entry card gates. The record header numbers (procedure, clock
 * text, duration, Written | Digital choices) come from buildOtGroupHeaderModel
 * (otNotes/otNotesTimelineHelpers.js), the exact computations of the legacy group header.
 *
 * Layout (owner, 07-Dec-2026: the Progress Notes information architecture):
 *   filter row (Filter by date + "All dates" / "Filtered: ..." summary)
 *   DayGroup per calendar day (calendar icon, date, count tag) holding ONE CardRail:
 *     typed note: PreviewCard (equal 520px height, scrolls inside), procedure name(s) as the title,
 *       Edit > Print > Download (kebab when narrow); body: surgery date / time facts, then tag
 *       sections (OtNoteBodyV2), clamped with "View more" / "View less" exactly like legacy;
 *       footer: Last Filled By / Created By author lines (role tags, times, Typed);
 *     written note: the entry card itself (WrittenRecordCardV2), no outer record card: the record
 *       row's Print / Download (Written | Digital) sit in its header kebab, the record's procedure /
 *       date / time in its footer.
 * The floating ToolbarActions node (`toolbar`) renders unchanged after the content, outside the
 * ScopeRoot so its fonts and colours stay exactly as legacy.
 *
 * Props contract (unchanged from the stub): isWriteNotesEnabled, lockedBanner, lockState,
 * onAddOtNotes, onPrintPreview, onPrint, onSettings, onDownload, printChoices, toolbar. The
 * tab-level add / print handlers belong to `toolbar`; this view does not re-implement them.
 * `lockedBanner` is the host's v2 record-locked notice (RecordLockedNoticeV2).
 */
import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import SourceTag from "../../kit/SourceTag";
import { useSelector } from "react-redux";
import { Button, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import {
  HeroTools,
  AuthorLine,
  CardRail,
  DayGroup,
  EmptyState,
  InlineFacts,
  LoadingSkeleton,
  PreviewCard,
  ScopeRoot,
  V2_ICONS,
  formatDate,
  formatDateShort,
  formatDateTime12,
  sectionIcon,
  toDate,
} from "../../kit";
import useOtNotesTimelineController from "../../../otNotes/useOtNotesTimelineController";
import { buildOtGroupHeaderModel } from "../../../otNotes/otNotesTimelineHelpers";
import { isWrittenOtNote } from "../../../tabRx/services/writtenEntriesApi";
import OtNoteBodyV2 from "./OtNoteBodyV2";
import DateRangeFilterV2, { fromIsoDay } from "./DateRangeFilterV2";
import RecordActions from "./RecordActions";
import WrittenRecordCardV2, { WrittenRecordActions } from "../../consultant/preview/WrittenRecordCardV2";
import { filledByModel, otNoteSections, procedureTitle } from "./otNoteModel";
import styles from "./OtNotesPreviewV2.module.css";

/** Legacy empty text (antd Empty description in OtNotesTimeline.jsx). */
export const EMPTY_TEXT = "No OT notes found for the selected date range";
export const RECORD_TITLE = "OT Note";
const RECORD_ICON = sectionIcon("OT");
/** Legacy header icon titles, kept as tooltips / aria-labels. */
export const ACTION_LABELS = Object.freeze({
  edit: "Edit this date's OT notes",
  print: "Print this date's OT notes",
  download: "Download this date's OT notes",
});

/** Legacy ReusableStepper groupBy (OtNotesTimeline.jsx). */
export const groupKeyOf = (item) => item.date || item.timestamp?.split(" ")[0] || "Unknown";

const dayKeyOf = (groupKey) => {
  const date = toDate(groupKey);
  if (!date) return "Unknown";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/**
 * Stepper groups (legacy groupBy, groups sorted newest first like legacy sortGroups; items keep
 * the controller's order), then calendar days in that order. Display grouping only.
 */
export function buildDays(mappedData = []) {
  const groups = new Map();
  mappedData.forEach((item) => {
    const key = groupKeyOf(item);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  });
  const time = (key) => {
    const value = new Date(key).getTime();
    return Number.isNaN(value) ? -Infinity : value;
  };
  const sorted = Array.from(groups, ([key, items]) => ({ key, items })).sort((a, b) => time(b.key) - time(a.key));
  const days = new Map();
  sorted.forEach((group) => {
    const day = dayKeyOf(group.key);
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(group);
  });
  return Array.from(days, ([day, records]) => ({ day, records }));
}

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

/**
 * The stored surgeryDate is display text ("04 Dec 2026", or "04-12-2026", the two formats the
 * legacy filter parses). Shown as dd-MMM-yyyy; anything else is shown as stored.
 */
export function surgeryDateText(value) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) return "";
  let match = text.match(/^(\d{1,2})[\s-]([A-Za-z]{3})[A-Za-z]*[\s-](\d{4})$/);
  if (match && MONTHS[match[2].toLowerCase()] != null) {
    return formatDate(new Date(Number(match[3]), MONTHS[match[2].toLowerCase()], Number(match[1])));
  }
  match = text.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (match) return formatDate(new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1])));
  return text;
}

/** Legacy clock text is "hh:mm A"; v2 drops the leading zero ("9:30 AM"). */
const clock = (text) => (text ? String(text).replace(/^0(\d)/, "$1") : "");

/** "9:30 AM - 12:00 PM (2hr 30min)", built like the legacy header line. */
export function scheduleText({ startTime, endTime, surgeryTime }) {
  if (!startTime && !endTime) return "";
  return `${clock(startTime)}${endTime ? ` - ${clock(endTime)}` : ""}${surgeryTime ? ` (${surgeryTime})` : ""}`.trim();
}

const dayTitle = (day) => {
  const date = fromIsoDay(day);
  return date ? formatDateShort(date) : "-";
};

/** Surgery date and time (the legacy record header line) as the first facts of the card body. */
function Schedule({ date, time }) {
  const items = [
    date ? { id: "date", label: "Surgery date", value: date } : null,
    time ? { id: "time", label: "Surgery time", value: time } : null,
  ].filter(Boolean);
  if (!items.length) return null;
  return <InlineFacts className={styles.schedule} items={items} />;
}

/**
 * Author lines of one typed note (legacy FilledByCards): Last Filled By (last update only) and
 * Created By, the doctor's name with the role tag on the left, the time on the right; the source
 * (Typed) is a tag in the card header.
 */
function FilledBy({ entry }) {
  const model = filledByModel(entry);
  if (!model) return null;
  return (
    <>
      {model.updates.map((update, index) => (
        <AuthorLine
          key={`update-${index}`}
          label="Last Filled By:"
          name={update.name}
          role={update.role}
          end={<span>{update.at ? formatDateTime12(update.at) : "-"}</span>}
        />
      ))}
      <AuthorLine
        label="Created By:"
        name={model.created.name}
        role={model.created.role}
        end={<span>{model.created.at ? formatDateTime12(model.created.at) : "-"}</span>}
      />
    </>
  );
}

/** Legacy CollapsibleContent: collapsed by default, "View more" / "View less". */
function ClampedBody({ children }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [overflows, setOverflows] = useState(true);
  const ref = useRef(null);

  const contentRef = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || isExpanded) return undefined;
    // Hide the toggle only while the browser proves the content fits (jsdom reports 0). Re-measure
    // when the content grows: the remote read-only rich text loads after the first layout, and a
    // toggle hidden for good would leave the clamped part unreachable.
    const measure = () => {
      const fits = el.scrollHeight > 0 && el.scrollHeight <= el.clientHeight + 1;
      setOverflows(!fits);
    };
    measure();
    if (typeof ResizeObserver === "undefined" || !contentRef.current) return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(contentRef.current);
    return () => observer.disconnect();
  }, [isExpanded, children]);

  return (
    <div className={styles.clamp}>
      <div ref={ref} className={styles.clampBody} data-expanded={isExpanded ? "true" : "false"} data-overflows={overflows || undefined}>
        <div ref={contentRef}>{children}</div>
      </div>
      {overflows ? (
        <div className={styles.clampToggle}>
          <Button
            variant="link"
            theme="primary"
            size="sm"
            aria-expanded={isExpanded}
            rightIcon={<TPLibraryIcon name={V2_ICONS.chevronDown} variant="linear" size={16} />}
            data-direction={isExpanded ? "up" : "down"}
            className={styles.toggleButton}
            onClick={() => setIsExpanded((value) => !value)}
          >
            {isExpanded ? "View less" : "View more"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * One record (legacy stepper group) as its rail card(s). Typed: one PreviewCard (procedure title,
 * the legacy record actions, surgery date / time facts, tag sections, author footer). Written: the
 * entry card itself, with the record row's actions moved into its header (WrittenRecordCardV2), so
 * there is no card around a card.
 */
function recordCards({ recordKey, items, controller }) {
  const { isOnlyViewMode, writeNotesEnabled, handleEditOtNotes, handleGroupHeaderAction, otNotes } = controller;
  const header = buildOtGroupHeaderModel(items, writeNotesEnabled);
  const first = items[0] || {};
  // Legacy Edit gate, verbatim: !isOnlyViewMode && !isWrittenOtNote(groupData[0].originalEntry).
  const editVisible = !isOnlyViewMode && !isWrittenOtNote(first.originalEntry);
  const procedure = procedureTitle(header.otNotesData?.surgeryDetails);
  const title = procedure || RECORD_TITLE;
  const date = surgeryDateText(header.otNotesData?.surgeryDetails?.surgeryDate);
  const time = scheduleText(header);

  const actions = [
    {
      id: "edit",
      label: ACTION_LABELS.edit,
      icon: V2_ICONS.edit,
      onClick: () => handleEditOtNotes(first.originalEntry?._id),
      hidden: !editVisible,
      primary: editVisible,
    },
    {
      id: "print",
      label: ACTION_LABELS.print,
      icon: V2_ICONS.print,
      choices: header.printChoices,
      choiceHeading: "Print",
      onChoice: (choice) => handleGroupHeaderAction("Print", recordKey, items, choice),
      onClick: () => handleGroupHeaderAction("Print", recordKey, items),
      primary: !editVisible,
    },
    {
      id: "download",
      label: ACTION_LABELS.download,
      icon: V2_ICONS.download,
      choices: header.printChoices,
      choiceHeading: "Download PDF",
      onChoice: (choice) => handleGroupHeaderAction("Download", recordKey, items, choice),
      onClick: () => handleGroupHeaderAction("Download", recordKey, items),
    },
  ];
  const label = [title, date, time].filter(Boolean).join(", ");

  // Written entries (owner, 09-Dec-2026): no procedure / date / time in the footer. The card's
  // Surgery Details already shows them, and a long procedure name crowded the footer. They stay
  // in the record's accessible label.
  const record = { actions, facts: null };
  const writtenCards = items
    .filter((item) => item.isTabRx)
    .map((item, index) => (
      <WrittenRecordActions.Provider key={`${recordKey}-${item._id || index}`} value={record}>
        <div className={styles.bridge} data-record-kind="written" aria-label={label}>
          {item.renderStepItem?.()}
        </div>
      </WrittenRecordActions.Provider>
    ));
  const typedItems = items.filter((item) => !item.isTabRx);
  if (!typedItems.length) return writtenCards;

  // Legacy rendered FilledByCards inside EVERY typed body; a group can hold more than one typed
  // note (same groupBy key), so each keeps its own Created By / Last Filled By lines.
  const typedEntries = typedItems
    .map((item) => item.originalEntry)
    .filter((entry) => filledByModel(entry));

  return [
    <PreviewCard
      key={recordKey}
      title={title}
      icon={RECORD_ICON}
      headerEnd={<RecordActions actions={actions} extra={<SourceTag />} />}
      metaInFooter
      meta={
        <div className={styles.authors}>
          {typedEntries.map((entry, index) => <FilledBy key={entry?._id || index} entry={entry} />)}
        </div>
      }
      aria-label={label}
      data-record-kind="typed"
    >
      <Schedule date={date} time={time} />
      {typedItems.map((item, index) => (
        <ClampedBody key={item.originalEntry?._id || index}>
          <OtNoteBodyV2 sections={otNoteSections(item.originalEntry, otNotes)} />
        </ClampedBody>
      ))}
    </PreviewCard>,
    ...writtenCards,
  ];
}

export default function OtNotesPreviewV2({ lockedBanner, toolbar }) {
  const controller = useOtNotesTimelineController({ isLiteMode: false, EntryCard: WrittenRecordCardV2 });
  const { mappedData, dateRange, dateStatus, onRangeChange, handleDateCancel } = controller;
  const loading = useSelector((state) => !!state.otNotes?.loading);
  const days = useMemo(() => buildDays(mappedData), [mappedData]);

  const isEmpty = !mappedData.length;

  return (
    <>
      <ScopeRoot surface="ot-preview" className={styles.root}>
        {lockedBanner}

        <HeroTools label="Filter OT notes">
          <DateRangeFilterV2
            dateRange={dateRange}
            dateStatus={dateStatus}
            onRangeChange={onRangeChange}
            onCancel={handleDateCancel}
            placeholder="Filter by date"
          />
        </HeroTools>

        {isEmpty && loading ? (
          <LoadingSkeleton layout="timeline" label="Loading OT notes" />
        ) : isEmpty ? (
          <EmptyState title={EMPTY_TEXT} icon={RECORD_ICON} />
        ) : (
          <div className={styles.days}>
            {days.map(({ day, records }, dayIndex) => (
              <DayGroup
                key={day}
                title={dayTitle(day)}
                count={records.length}
                noun={["OT note", "OT notes"]}
                icon="calendar"
                timeline
                collapsible
                defaultCollapsed={dayIndex > 0}
                countIcon="note-2"
              >
                <CardRail className={styles.cards} label={`${dayTitle(day)} OT notes`}>
                  {records.flatMap(({ key, items }) => recordCards({ recordKey: key, items, controller }))}
                </CardRail>
              </DayGroup>
            ))}
          </div>
        )}
      </ScopeRoot>
      {toolbar}
    </>
  );
}
