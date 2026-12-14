/**
 * WrittenRecordCardV2: a handwritten (Stylus) entry as ONE record card in a day's CardRail, for
 * the timelines whose legacy record row (the stepper group header) carries its own actions on top
 * of the entry card: Consultant Notes and OT Notes (Print / Download with the Written | Digital
 * choice). Owner, 07-Dec-2026: no card inside a card. The record row's actions move INTO the entry
 * card's header (relocated, never dropped), next to the entry card's own actions.
 *
 * Used as the controllers' `EntryCard` (same props as the legacy TabRxEntryCard). The record row's
 * actions arrive through WrittenRecordActions (a React context the preview puts around
 * item.renderStepItem()), because the controller builds the entry element with fixed props.
 * Without record actions it renders the shared TabRxEntryCardV2 unchanged.
 *
 * With record actions it renders the timeline branch of TabRxEntryCardV2 (same controller,
 * useTabRxEntryCardController, same views, same CSS module) with one header:
 *   [period icon] Morning [11:00 AM] ...... [Written | Digital] [Digitize] [Edit] [kebab]
 * Body: the page viewer / digitized values.
 *   kebab: the entry's Print / Download / Repeat, then the record's "Print" and "Download PDF"
 *          choice sections (Written | Digital), then Delete (danger, last).
 * Footer: AuthorLine (doctor name, role tag; right: record facts, Stylus).
 *
 * Kept in step with handwritten/TabRxEntryCardV2.jsx (timeline branch). Delete this file once
 * TabRxEntryCardV2 takes record actions itself (see consultant/preview/legacyBridges.md).
 */
import React, { createContext, useContext } from "react";
import { Button, SegmentedControl, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import { ActionGroup, AuthorLine, ChoiceMenu, PreviewCard, ScopeRoot, V2_ICONS, formatDateTime12, formatTime12 } from "../../kit";
import TabRxEntryCardV2 from "../../handwritten/TabRxEntryCardV2";
import useV2TabRxConfirm from "../../handwritten/useV2TabRxConfirm";
import WrittenViewV2 from "../../handwritten/WrittenViewV2";
import DigitalPreviewV2 from "../../handwritten/DigitalPreviewV2";
import { HW_ICONS } from "../../handwritten/handwrittenIcons";
import useTabRxEntryCardController, { VIEWS } from "../../../tabRx/components/useTabRxEntryCardController";
import { periodTitleOf } from "../../../tabRx/components/periodTitleHelpers";
import cardStyles from "../../handwritten/TabRxEntryCardV2.module.css";
import styles from "./WrittenRecordCardV2.module.css";

/**
 * Record row actions for the entry cards rendered inside it: { actions, facts }.
 *   actions  RecordActions-shaped [{ id, label, icon, choices?, choiceHeading?, onChoice?, onClick?, hidden? }]
 *   facts    node shown at the right of the footer, before "Stylus" (e.g. the OT surgery time)
 */
export const WrittenRecordActions = createContext(null);

const MODE_OPTIONS = [
  { value: VIEWS.WRITTEN, label: "Written" },
  { value: VIEWS.DIGITAL, label: "Digital" },
];

const PERIOD_ICONS = {
  Morning: HW_ICONS.morning,
  Afternoon: HW_ICONS.afternoon,
  Evening: HW_ICONS.evening,
  Night: HW_ICONS.night,
};

/** "Morning, 10:30 AM" (same rule as TabRxEntryCardV2 periodHeading). */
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

/** The not-yet-digitized Digital tab (same copy and Digitize call to action as TabRxEntryCardV2). */
function NotDigitized({ entry, entryLabel, urls, lockedReason, onDigitize }) {
  const hint = `${lockedReason && !onDigitize ? `${lockedReason}. ` : ""}${
    onDigitize
      ? `${urls.length ? "It exists only as handwriting for now. " : ""}Digitize it to see it as a structured digital form you can read and print.`
      : urls.length
        ? "Only the handwritten version is available. See the Written tab."
        : "There is nothing to show on this entry yet."
  }`;
  return (
    <div className={cardStyles.notDigitized} data-v2-card="not-digitized">
      <span className={cardStyles.notDigitizedIcon} aria-hidden="true">
        <TPLibraryIcon name={HW_ICONS.digitize} variant="bulk" size={24} />
      </span>
      <h5 className={cardStyles.notDigitizedTitle}>This {entryLabel} is not digitized yet</h5>
      <p className={cardStyles.notDigitizedHint}>{hint}</p>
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

/** Kebab sections: the entry's plain actions, the record's choice sections, then danger. */
export function recordKebabSections({ entryActions = [], recordActions = [] }) {
  const visibleRecord = recordActions.filter((action) => action && !action.hidden);
  const plain = [
    ...entryActions.filter((action) => !action.danger),
    ...visibleRecord.filter((action) => !action.choices?.length),
  ].map((action) => ({
    id: action.id,
    label: action.label,
    icon: action.icon,
    disabled: !!action.disabled,
    onSelect: action.onClick,
  }));
  const choiceSections = visibleRecord
    .filter((action) => action.choices?.length)
    .map((action) => ({
      id: action.id,
      heading: action.choiceHeading || action.label,
      items: action.choices.map((choice) => ({
        id: `${action.id}-${choice.key}`,
        label: choice.label,
        hint: choice.hint,
        icon: choice.icon,
        disabled: !!choice.disabled,
        onSelect: () => action.onChoice?.(choice.key),
      })),
    }));
  const danger = entryActions
    .filter((action) => action.danger)
    .map((action) => ({ id: action.id, label: action.label, icon: action.icon, danger: true, onSelect: action.onClick }));
  return [
    plain.length ? { id: "entry", items: plain } : null,
    ...choiceSections,
    danger.length ? { id: "danger", items: danger } : null,
  ].filter(Boolean);
}

function RecordEntryCard({ record, ...props }) {
  const c = useTabRxEntryCardController(props, useV2TabRxConfirm);
  const {
    entry,
    showTitle,
    digitalFallback,
    fillPage,
    fillViewport,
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
    editLabel,
    canDigitize,
    onRepeat,
  } = c;

  const renderDigital = () => {
    if (isDigitized) return <DigitalPreviewV2 entry={entry} />;
    if (digitalFallback) return digitalFallback;
    return <NotDigitized entry={entry} entryLabel={entryLabel} urls={urls} lockedReason={lockedReason} onDigitize={onDigitize} />;
  };

  const content = (
    <div className={cardStyles.content} data-view={onDigital ? "digital" : "written"}>
      {onDigital ? renderDigital() : <WrittenViewV2 key={entry.id} pageCount={urls.length} urls={urls} />}
    </div>
  );

  const rootStyle = fillPage && pageHeight ? { height: pageHeight } : undefined;
  const fill = fillPage ? "page" : fillViewport ? "viewport" : undefined;

  // Same gates as the TabRxEntryCardV2 timeline card.
  const downloadLabel = actionsInFooter && onDigital ? "Download PDF" : "Download handwritten PDF";
  const showOutput = actionsInFooter || !outputOnDateRow;
  const editable = !!(canEdit && editAction);
  const locked = !editable && !!lockedReason && (!onDigital || isDigitized);
  const edit = editable
    ? { id: "edit", label: editLabel, icon: HW_ICONS.edit, onClick: editAction, primary: true }
    : locked
      ? { id: "edit", label: editLabel, icon: HW_ICONS.edit, disabled: true, disabledReason: lockedReason, primary: true }
      : null;
  const entryActions = [
    showOutput ? { id: "print", label: "Print", icon: HW_ICONS.print, onClick: handlePrint, disabled: exporting } : null,
    showOutput ? { id: "download", label: downloadLabel, icon: HW_ICONS.download, onClick: handleDownload, disabled: exporting } : null,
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
  const sections = recordKebabSections({ entryActions, recordActions: record.actions || [] });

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

  // Header (owner, 07-Dec-2026, as in TabRxEntryCardV2): Written | Digital beside the actions.
  const headerEnd = (
    <span className={`${cardStyles.headerTools} ${styles.headerActions}`} data-kit="record-actions">
      <span className={cardStyles.headerSwitch}>{modeSwitch}</span>
      {canDigitize ? (
        <Button
          variant="tonal"
          theme="primary"
          size="sm"
          className={cardStyles.digitizeCta}
          leftIcon={<TPLibraryIcon name={HW_ICONS.digitize} variant="linear" size={18} />}
          onClick={() => onDigitize(entry)}
        >
          Digitize
        </Button>
      ) : null}
      {edit ? <ActionGroup actions={[edit]} collapse="never" /> : null}
      {sections.length ? <ChoiceMenu icon={V2_ICONS.more} label="More actions" theme="neutral" kebab sections={sections} /> : null}
    </span>
  );

  const period = periodHeader ? periodHeading(periodHeader.period, periodHeader.at) : null;
  // Period, then its time as a small tag (owner, 07-Dec-2026): "Night [10:45 PM]".
  const title =
    period?.period && period?.time ? (
      <span className={cardStyles.periodTitle} aria-label={period.text}>
        <span>{period.period}</span>
        <span className={cardStyles.timeTag}>{period.time}</span>
      </span>
    ) : (
      period?.text || (showTitle ? form?.entryLabel : null) || entryLabel
    );
  const showTime = !!showAuthorDate && !actionsInFooter;
  const showAuthor = !!author && (actionsInFooter ? !!author.name : !!(author.name || author.role || (showTime && author.at)));
  const meta =
    showAuthor || record.facts ? (
      <AuthorLine
        name={showAuthor ? author.name : null}
        role={showAuthor ? author.role : null}
        end={
          <>
            {record.facts || null}
            {showAuthor && showTime && author.at ? <span>{formatDateTime12(author.at)}</span> : null}
            <TPLibraryIcon name={HW_ICONS.pen} variant="bulk" size={14} />
            <span>Stylus</span>
          </>
        }
      />
    ) : null;


  return (
    <ScopeRoot surface="handwritten-card">
      <div ref={cardRef} className={cardStyles.root} data-fill={fill} style={rootStyle}>
        <PreviewCard
          className={cardStyles.card}
          title={title}
          icon={period?.icon || HW_ICONS.pen}
          meta={meta}
          metaInFooter
          headerEnd={headerEnd}
          flush
          data-entry-kind="written"
        >
          <div className={cardStyles.body}>{content}</div>
        </PreviewCard>
        {confirmDialog}
      </div>
    </ScopeRoot>
  );
}

/** The controllers' EntryCard: record actions from context, else the shared card unchanged. */
export default function WrittenRecordCardV2(props) {
  const record = useContext(WrittenRecordActions);
  const hasRecordActions = !!record && ((record.actions || []).some((action) => action && !action.hidden) || !!record.facts);
  if (!hasRecordActions || props.floatingToolbar) return <TabRxEntryCardV2 {...props} />;
  return <RecordEntryCard {...props} record={record} />;
}
