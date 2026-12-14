/**
 * ConsultantNotesPreviewV2: the Consultant Notes workspace tab in the v2 UI.
 * Rendered by patientDetails.jsx renderContentV2 case "consultantNotes" when useIpdUiV2() is true.
 *
 * Behaviour is the legacy timeline's, through the SAME hook: useConsultantNotesTimelineController
 * (consultantNotes/useConsultantNotesTimelineController.js). Data, filter request, edit / print /
 * download / digitize handlers, the Written | Digital choices and every gate come from it. The
 * per-record header model (date, time, choices, handlers, showEdit) is read from the controller's
 * own renderCustomGroupHeader element, so the v2 header can never drift from legacy.
 *
 * Layout (owner, 07-Dec-2026: the Progress Notes information architecture):
 *   filter row (Filter by Date + "All dates" / "Filtered: ..." summary)
 *   DayGroup per calendar day (calendar icon, date, note-count tag) holding ONE CardRail row:
 *     typed note: PreviewCard, title "Afternoon" + a "2:05 PM" time tag, Edit > Print > Download
 *       (kebab when narrow), tag sections (ConsultantNoteBodyV2), author footer (Last Filled By /
 *       Created By, role tags, times, Typed);
 *     written note: the entry card itself (WrittenRecordCardV2): no outer record card any more;
 *       the record row's Print / Download (Written | Digital) sit in its header kebab.
 *   Cards are one height (520px) and scroll inside, like Progress Notes.
 * The floating ToolbarActions node (`toolbar`) renders unchanged after the content, outside the
 * ScopeRoot so its fonts and colours stay exactly as legacy.
 *
 * Props contract (unchanged from the stub): isWriteNotesEnabled, lockedBanner, lockState,
 * onPrintPreview, onPrint, onSettings, onDownload, printChoices, toolbar. The tab-level print
 * handlers belong to `toolbar`; this view does not re-implement them. `lockedBanner` is replaced
 * by a V2Alert built from `lockState` (same wording, em dash re-punctuated).
 */
import React, { useMemo } from "react";
import SourceTag from "../../kit/SourceTag";
import { useSelector } from "react-redux";
import {
  HeroTools,
  AuthorLine,
  CardRail,
  DayGroup,
  EmptyState,
  LoadingSkeleton,
  PreviewCard,
  ScopeRoot,
  V2Alert,
  V2_ICONS,
  formatDateShort,
  formatDateTime12,
  sectionIcon,
} from "../../kit";
import useConsultantNotesTimelineController from "../../../consultantNotes/useConsultantNotesTimelineController";
import { periodForHour } from "../../../tabRx/components/periodTitleHelpers";
import { HW_ICONS } from "../../handwritten/handwrittenIcons";
import ConsultantNoteBodyV2, { noteHasContent } from "./ConsultantNoteBodyV2";
import DateRangeFilterV2, { fromIsoDay } from "./DateRangeFilterV2";
import RecordActions from "./RecordActions";
import WrittenRecordCardV2, { WrittenRecordActions } from "./WrittenRecordCardV2";
import { filledByModel } from "./noteDisplayRules";
import styles from "./ConsultantNotesPreviewV2.module.css";

export const EMPTY_TEXT = "No Consultant Notes available for the selected date range";
export const LOAD_ERROR_TEXT = "Could not load consultant notes.";
const RECORD_TITLE = "Consultant Note";
const RECORD_ICON = sectionIcon("Consultant");
const PERIOD_ICONS = {
  Morning: HW_ICONS.morning,
  Afternoon: HW_ICONS.afternoon,
  Evening: HW_ICONS.evening,
  Night: HW_ICONS.night,
};

/** Legacy ReusableStepper groupBy (ConsultantNotesTimeline.jsx). */
export const groupKeyOf = (item) => item._id || item.timestamp?.split(" ")[0] || "Unknown";

/** Newest calendar day first; "Unknown" (no date) last. Stable for equal keys. */
const compareDaysDesc = (a, b) => {
  if (a.day === b.day) return 0;
  if (a.day === "Unknown") return 1;
  if (b.day === "Unknown") return -1;
  return a.day < b.day ? 1 : -1;
};

/**
 * Records (stepper groups) in first-appearance order of the controller's sorted mappedData,
 * bucketed by calendar day; the day buckets are ordered newest first. The controller sorts typed
 * rows by sortTime, which is 0 for "HH:mm:ss" times (legacy quirk), so its order alone can put an
 * older day above a newer one. Display grouping only: records keep the controller order inside a
 * day and no data changes.
 */
export function buildDays(mappedData = []) {
  const records = new Map();
  mappedData.forEach((item) => {
    const key = groupKeyOf(item);
    if (!records.has(key)) records.set(key, []);
    records.get(key).push(item);
  });
  const days = new Map();
  records.forEach((items, key) => {
    const day = items[0]?.date || "Unknown";
    if (!days.has(day)) days.set(day, []);
    days.get(day).push({ key, items });
  });
  return Array.from(days, ([day, dayRecords]) => ({ day, records: dayRecords })).sort(compareDaysDesc);
}

/** Legacy group header time is "hh:mm A"; v2 shows "h:mm A". */
const time12 = (text) => (text ? String(text).replace(/^0(\d)/, "$1") : "");

const dayTitle = (day) => {
  const date = fromIsoDay(day);
  return date ? formatDateShort(date) : "-";
};

export const lockText = ({ discharged, recordLabel }) =>
  discharged
    ? `Patient discharged: ${recordLabel} is view & print only`
    : `Hospital billing is cleared: ${recordLabel} is locked (print only)`;

/**
 * Period of a typed note: the saved period, else the one its time falls in (the same boundaries
 * as the handwritten cards). `timeText` is the legacy "hh:mm A" header time.
 */
export function periodOfNote(period, timeText) {
  const saved = String(period || "").trim();
  if (saved) return saved.charAt(0).toUpperCase() + saved.slice(1).toLowerCase();
  const match = String(timeText || "").match(/^(\d{1,2}):(\d{2})\s*([AaPp][Mm])$/);
  if (!match) return "";
  const hour = (Number(match[1]) % 12) + (/^p/i.test(match[3]) ? 12 : 0);
  return periodForHour(hour);
}

/**
 * Card footer of a typed note (owner, 07-Dec-2026: the author line at the card bottom): Last
 * Filled By (last update only, legacy) and Created By, each the doctor's name with the role tag on
 * the left and the time on the right; the source (Typed) is a tag in the card header.
 */
function AuthorFooter({ entry, showFilledBy }) {
  const updates = Array.isArray(entry?.updates) && entry.updates.length ? [entry.updates[entry.updates.length - 1]] : [];
  const model = showFilledBy
    ? filledByModel({
        updates,
        createdByRole: entry?.createdByRole,
        createdByName: entry?.createdByName,
        createdAt: entry?.createdAt,
      })
    : null;
  if (!model) return null;
  return (
    <div className={styles.authors}>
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
        end={<span>{formatDateTime12(model.created.at)}</span>}
      />
    </div>
  );
}

/**
 * One record (legacy stepper group) as its rail card(s). Typed: one PreviewCard (period and time
 * title, the legacy record actions, tag sections, author footer). Written: the entry card itself,
 * with the record row's actions moved into its header (WrittenRecordCardV2), so there is no card
 * around a card.
 */
function recordCards({ recordKey, items, controller }) {
  const { renderCustomGroupHeader, isOnlyViewMode } = controller;
  const header = renderCustomGroupHeader(recordKey, items)?.props || {};
  const first = items[0] || {};
  const isWritten = !!first.isTabRx;
  const entry = first.raw;
  const editVisible = !isOnlyViewMode && header.showEdit !== false;
  const time = time12(header.timeText);
  const label = [RECORD_TITLE, dayTitle(first.date), time].filter((part) => part && part !== "-").join(", ");

  const actions = [
    { id: "edit", label: "Edit", icon: V2_ICONS.edit, onClick: header.onEdit, hidden: !editVisible, primary: editVisible },
    {
      id: "print",
      label: "Print",
      icon: V2_ICONS.print,
      choices: header.choices,
      choiceHeading: "Print",
      onChoice: (choice) => header.onPrint?.(choice),
      onClick: () => header.onPrint?.(),
      primary: !editVisible,
    },
    {
      id: "download",
      label: "Download",
      icon: V2_ICONS.download,
      choices: header.choices,
      choiceHeading: "Download PDF",
      onChoice: (choice) => header.onDownload?.(choice),
      onClick: () => header.onDownload?.(),
    },
  ];

  if (isWritten) {
    return items.map((item, index) => (
      <WrittenRecordActions.Provider key={`${recordKey}-${item._id || index}`} value={{ actions }}>
        <div className={styles.bridge} data-record-kind="written" aria-label={label}>
          {item.renderStepItem?.()}
        </div>
      </WrittenRecordActions.Provider>
    ));
  }

  const period = periodOfNote(first.period, header.timeText);
  // Period, then the time as a small tag, like the handwritten cards: "Afternoon [2:05 PM]".
  const title =
    period && time ? (
      <span className={styles.periodTitle} aria-label={`${period}, ${time}`}>
        <span>{period}</span>
        <span className={styles.timeTag}>{time}</span>
      </span>
    ) : (
      [period, time].filter(Boolean).join(", ") || RECORD_TITLE
    );
  return [
    <PreviewCard
      key={recordKey}
      title={title}
      icon={PERIOD_ICONS[period] || RECORD_ICON}
      period={period || undefined}
      headerEnd={<RecordActions actions={actions} extra={<SourceTag />} />}
      metaInFooter
      meta={<AuthorFooter entry={entry} showFilledBy={noteHasContent(entry)} />}
      aria-label={label}
      data-record-kind="typed"
    >
      {items.map((item, index) => (
        <ConsultantNoteBodyV2 key={item._id || index} entry={item.originalEntry || item.raw} />
      ))}
    </PreviewCard>,
  ];
}

export default function ConsultantNotesPreviewV2({ lockState, toolbar }) {
  const controller = useConsultantNotesTimelineController({ EntryCard: WrittenRecordCardV2 });
  const { mappedData, dateRange, dateStatus, onDateRangeChange, onDateCancel } = controller;
  const { loading, error } = useSelector((state) => state.consultantNotes || {});
  const days = useMemo(() => buildDays(mappedData), [mappedData]);

  const isEmpty = !mappedData.length;

  return (
    <>
      <ScopeRoot surface="consultant-preview" className={styles.root}>
        {lockState?.locked ? (
          <V2Alert tone="info" className={styles.alert}>
            {lockText(lockState)}
          </V2Alert>
        ) : null}

        <HeroTools label="Filter consultant notes">
          <DateRangeFilterV2
            dateRange={dateRange}
            dateStatus={dateStatus}
            onRangeChange={onDateRangeChange}
            onCancel={onDateCancel}
            placeholder="Filter by Date"
          />
        </HeroTools>

        {isEmpty && loading ? (
          <LoadingSkeleton layout="timeline" label="Loading consultant notes" />
        ) : isEmpty ? (
          <div className={styles.empty}>
            {error ? (
              <V2Alert tone="error" className={styles.alert}>
                {LOAD_ERROR_TEXT}
              </V2Alert>
            ) : null}
            <EmptyState title={EMPTY_TEXT} icon={RECORD_ICON} />
          </div>
        ) : (
          <div className={styles.days}>
            {days.map(({ day, records }, dayIndex) => (
              <DayGroup
                key={day}
                title={dayTitle(day)}
                count={records.length}
                noun={["note", "notes"]}
                icon="calendar"
                timeline
                collapsible
                defaultCollapsed={dayIndex > 0}
                countIcon="note-2"
              >
                <CardRail className={styles.cards} label={`${dayTitle(day)} consultant notes`}>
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
