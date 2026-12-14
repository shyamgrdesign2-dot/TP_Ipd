/**
 * TabRxEntryCardV2: a handwritten (Stylus) entry and its digitized version, v2. Drop-in for the
 * legacy TabRxEntryCard: SAME props, SAME behaviour (useTabRxEntryCardController: author gates,
 * remembered Written / Digital view, print / download / delete / edit / digitize / repeat, the
 * floating-toolbar model), new presentation:
 *
 *   PreviewCard (1px slate-200, radius 12, no shadow)
 *     header band: [icon] Title 16/24 ......... [Digitize] [Edit][Print][Download][Repeat][Delete]
 *                  MetaLine: By: Dr. Name | Role | 04-Dec-2026, 2:05 PM
 *     body: Written | Digital switch, then the page viewer or the digitized values
 *
 * Title: the period ("Morning, 10:30 AM") when `periodHeader` is set, else the form's entry
 * label. Actions follow SPEC 5 (Edit > Print > Download > others > Delete, Edit primary, the rest
 * fold into a kebab under 560px of header). `floatingToolbar` cards (Admission Assessment) keep
 * the legacy grammar: no card header, the switch and actions live in the floating glass
 * ToolbarActions, rendered with the same props as legacy.
 */
import React, { useRef } from "react";
import { Button, SegmentedControl, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import {
  ActionGroup,
  AuthorLine,
  InfoStrip,
  PreviewCard,
  RecordFactsContext,
  ScopeRoot,
  formatDateTime12,
  formatTime12,
} from "../kit";
import useTabRxEntryCardController, { VIEWS } from "../../tabRx/components/useTabRxEntryCardController";
import { periodTitleOf } from "../../tabRx/components/periodTitleHelpers";
import ToolbarActions from "../../components/ToolbarActions/ToolbarActions";
import useV2TabRxConfirm from "./useV2TabRxConfirm";
import WrittenViewV2 from "./WrittenViewV2";
import DigitalPreviewV2 from "./DigitalPreviewV2";
import { HW_ICONS } from "./handwrittenIcons";
import styles from "./TabRxEntryCardV2.module.css";

export const MODE_OPTIONS = [
  { value: VIEWS.WRITTEN, label: "Written" },
  { value: VIEWS.DIGITAL, label: "Digital" },
];

const PERIOD_ICONS = {
  Morning: HW_ICONS.morning,
  Afternoon: HW_ICONS.afternoon,
  Evening: HW_ICONS.evening,
  Night: HW_ICONS.night,
};

/** "Morning, 10:30 AM" (period from the entry or its time; 12-hour time). */
export function periodHeading(period, at) {
  const { when, valid, timeOfDay } = periodTitleOf(period, at);
  const time = valid ? formatTime12(when.toDate()) : "";
  return {
    text: [timeOfDay, time].filter(Boolean).join(", "),
    period: timeOfDay,
    time,
    icon: PERIOD_ICONS[timeOfDay] || HW_ICONS.clock,
  };
}

/** The not-yet-digitized Digital tab: same copy and Digitize call to action as legacy. */
function NotDigitized({ entry, entryLabel, urls, lockedReason, onDigitize }) {
  const hint = `${lockedReason && !onDigitize ? `${lockedReason}. ` : ""}${
    onDigitize
      ? `${urls.length ? "It exists only as handwriting for now. " : ""}Digitize it to see it as a structured digital form you can read and print.`
      : urls.length
        ? "Only the handwritten version is available. See the Written tab."
        : "There is nothing to show on this entry yet."
  }`;
  return (
    <div className={styles.notDigitized} data-v2-card="not-digitized">
      <span className={styles.notDigitizedIcon} aria-hidden="true">
        <TPLibraryIcon name={HW_ICONS.digitize} variant="bulk" size={24} />
      </span>
      <h5 className={styles.notDigitizedTitle}>This {entryLabel} is not digitized yet</h5>
      <p className={styles.notDigitizedHint}>{hint}</p>
      {onDigitize ? (
        <Button
          variant="solid"
          theme="primary"
          size="md"
          leftIcon={<TPLibraryIcon name={HW_ICONS.digitize} variant="linear" size={18} />}
          onClick={() => onDigitize(entry)}
        >
          Digitize {entryLabel}
        </Button>
      ) : null}
    </div>
  );
}

export default function TabRxEntryCardV2(props) {
  const c = useTabRxEntryCardController(props, useV2TabRxConfirm);
  // Owner, 09-Dec-2026: long Digital content scrolls vertically inside the card (no "View more").
  const bodyRef = useRef(null);
  const {
    entry,
    showTitle,
    digitalFallback,
    fillPage,
    fillViewport,
    floatingToolbar,
    periodHeader,
    actionsInFooter,
    outputOnDateRow,
    showAuthorDate,
    canEdit,
    canDelete,
    onDigitize,
    lockedReason,
    cardRef,
    confirmDialog,
    pageHeight,
    urls,
    isDigitized,
    activeView,
    setActiveView,
    form,
    entryLabel,
    onDigital,
    exporting,
    handlePrint,
    handleDownload,
    editAction,
    handleDelete,
    author,
    floatingToolbarModel,
    editLabel,
    canDigitize,
    onRepeat,
  } = c;

  const renderDigital = () => {
    if (isDigitized) return <DigitalPreviewV2 entry={entry} />;
    if (digitalFallback) return digitalFallback;
    return (
      <NotDigitized entry={entry} entryLabel={entryLabel} urls={urls} lockedReason={lockedReason} onDigitize={onDigitize} />
    );
  };

  const content = (
    <div className={styles.content} data-view={onDigital ? "digital" : "written"}>
      {onDigital ? renderDigital() : <WrittenViewV2 key={entry.id} pageCount={urls.length} urls={urls} />}
    </div>
  );

  const modeSwitch = (
    <SegmentedControl
      size="sm"
      theme="primary"
      aria-label="Preview mode"
      value={activeView}
      onValueChange={setActiveView}
      options={MODE_OPTIONS}
    />
  );

  // --hw-fill-h: the measured shell height, read by the Admission Assessment Written viewer.
  const rootStyle = fillPage && pageHeight ? { height: pageHeight, "--hw-fill-h": `${pageHeight}px` } : undefined;
  const fill = fillPage ? "page" : fillViewport ? "viewport" : undefined;

  /* ---- Single-form pages (Admission Assessment): floating glass toolbar ------------------ */
  if (floatingToolbar) {
    const { props: toolbarProps, digitizeLead } = floatingToolbarModel();
    const leading = digitizeLead ? (
      <span className={styles.floatingLeading}>
        {modeSwitch}
        <Button
          variant="tonal"
          theme="primary"
          size="sm"
          leftIcon={<TPLibraryIcon name={HW_ICONS.digitize} variant="linear" size={18} />}
          onClick={() => onDigitize(entry)}
        >
          Digitize
        </Button>
      </span>
    ) : (
      modeSwitch
    );
    const at = entry.entryDate || entry.createdAt;
    return (
      <ScopeRoot surface="handwritten-card">
        <div ref={cardRef} className={styles.bare} data-fill={fill} style={rootStyle}>
        {/* Admission Assessment: one Filled by / Created at strip on Written and Digital
            (owner, 07-Dec-2026). */}
        <InfoStrip
          className={styles.filledBy}
          variant="card"
          label="Filled by"
          name={entry.createdBy?.name || ""}
          role={entry.createdBy?.role || ""}
          items={at ? [{ label: "Created at", value: formatDateTime12(at) }] : []}
        />
        {/* The strip's Created at is the record time; the body does not repeat a date / time. */}
        <RecordFactsContext.Provider value="strip">{content}</RecordFactsContext.Provider>
        {confirmDialog}
        <div className={`ipd-toolbar-edit-custom-print-download ${styles.floatingToolbar}`}>
          <ToolbarActions leading={leading} {...toolbarProps} />
        </div>
        </div>
      </ScopeRoot>
    );
  }

  /* ---- Timeline / standalone record card --------------------------------------------------- */
  const downloadLabel = actionsInFooter && onDigital ? "Download PDF" : "Download handwritten PDF";
  const showOutput = actionsInFooter || !outputOnDateRow;
  const editable = !!(canEdit && editAction);
  const locked = !editable && !!lockedReason && (!onDigital || isDigitized);
  const actions = [
    editable
      ? { id: "edit", label: editLabel, icon: HW_ICONS.edit, onClick: editAction, primary: true }
      : locked
        ? { id: "edit", label: editLabel, icon: HW_ICONS.edit, disabled: true, disabledReason: lockedReason, primary: true }
        : null,
    showOutput
      ? { id: "print", label: "Print", icon: HW_ICONS.print, onClick: handlePrint, disabled: exporting, primary: !editable && !locked }
      : null,
    showOutput
      ? { id: "download", label: downloadLabel, icon: HW_ICONS.download, onClick: handleDownload, disabled: exporting }
      : null,
    onRepeat
      ? {
          id: "repeat",
          label: "Repeat",
          icon: HW_ICONS.repeat,
          onClick: () => onRepeat(entry, { withDigital: onDigital && isDigitized }),
        }
      : null,
    canDelete ? { id: "delete", label: "Delete", icon: HW_ICONS.delete, onClick: handleDelete, danger: true } : null,
  ].filter(Boolean);

  const digitizeCta = canDigitize ? (
    <Button
      variant="tonal"
      theme="primary"
      size="sm"
      className={styles.digitizeCta}
      leftIcon={<TPLibraryIcon name={HW_ICONS.digitize} variant="linear" size={18} />}
      onClick={() => onDigitize(entry)}
    >
      Digitize
    </Button>
  ) : null;

  const period = periodHeader ? periodHeading(periodHeader.period, periodHeader.at) : null;
  // Period, then its time as a small tag (owner, 07-Dec-2026): "Night [10:45 PM]".
  const title =
    period?.period && period?.time ? (
      <span className={styles.periodTitle} aria-label={period.text}>
        <span>{period.period}</span>
        <span className={styles.timeTag}>{period.time}</span>
      </span>
    ) : (
      period?.text || (showTitle ? form?.entryLabel : null) || entryLabel
    );
  // Legacy author strip: outside footer mode it shows name / role and (showAuthorDate) the date;
  // footer mode shows it only when there is a name, never with the date (it is in the header).
  const showTime = !!showAuthorDate && !actionsInFooter;
  const showAuthor = !!author && (actionsInFooter ? !!author.name : !!(author.name || author.role || (showTime && author.at)));
  // Footer (owner, 07-Dec-2026): doctor name left with the role as a tag; the record's source
  // (Stylus) and, where legacy showed it, the time on the right.
  const meta =
    showAuthor ? (
      <AuthorLine
        name={author.name}
        role={author.role}
        end={
          <>
            {showTime && author.at ? <span>{formatDateTime12(author.at)}</span> : null}
            <TPLibraryIcon name={HW_ICONS.pen} variant="bulk" size={14} />
            <span>Stylus</span>
          </>
        }
      />
    ) : null;

  return (
    <ScopeRoot surface="handwritten-card">
      <div
        ref={cardRef}
        className={styles.root}
        data-fill={fill}
        style={rootStyle}
      >
      <PreviewCard
        className={styles.card}
        title={title}
        icon={period?.icon || HW_ICONS.pen}
        meta={meta}
        metaInFooter
        headerEnd={
          // Header (owner, 07-Dec-2026): Written | Digital beside the actions; Edit folds into the
          // kebab when the header is tight.
          <span className={styles.headerTools}>
            <span className={styles.headerSwitch}>{modeSwitch}</span>
            <ActionGroup actions={actions} extra={digitizeCta} />
          </span>
        }
        flush
      >
        <div
          ref={bodyRef}
          className={styles.body}
        >
          {content}
        </div>
      </PreviewCard>
      {confirmDialog}
      </div>
    </ScopeRoot>
  );
}
