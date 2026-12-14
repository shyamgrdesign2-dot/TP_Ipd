/**
 * CrossReferralPreviewV2: the Cross Referral workspace tab in the v2 UI.
 * Rendered by patientDetails.jsx renderContentV2 case "crossReferral" when useIpdUiV2() is true.
 *
 * Behaviour is the legacy timeline's, through the SAME hook: useCrossReferralTimelineController
 * (crossReferral/useCrossReferralTimelineController.js). Data, the date filter, the mapped typed +
 * written items (with their TabRxEntryCard gates), add / edit consultant note, cancel referral
 * (API, toasts, refetch), and the day print / download handler all come from it. Day grouping is
 * the legacy stepper groupBy / sortGroups (crossReferralTimelineHelpers.js).
 *
 * Layout (owner, 07-Dec-2026: the Progress Notes information architecture):
 *   record-locked notice (host node)
 *   filter row: "Filter by date" + "All dates" / "Filtered: DD-MM-YYYY - DD-MM-YYYY"
 *   DayGroup per calendar day (calendar icon, date, referral-count tag; Print /
 *   Download for the day with the Written | Digital choice when Write Notes is on), holding ONE
 *   CardRail row of equal-height (520px) cards:
 *     typed referral  -> ReferralRecordV2 card (tag sections, Referred By author footer)
 *     written entry   -> the handwritten TabRxEntryCard itself (no outer card around it)
 *   Cancel confirmation (CancelReferralDialogV2, legacy copy)
 * The floating ToolbarActions node (`toolbar`) renders unchanged after the content, outside the
 * ScopeRoot, exactly once.
 *
 * Props contract (unchanged from the stub): isWriteNotesEnabled, canEditReferredPatientDetails,
 * lockedBanner, lockState, onAddCrossReferral, onPrintPreview, onPrint, onSettings, onDownload,
 * printChoices, toolbar. Tab-level add / print handlers belong to `toolbar` (as legacy).
 */
import React, { useMemo } from "react";
import TabRxEntryCardV2 from "../../handwritten/TabRxEntryCardV2";
import { useSelector } from "react-redux";
import {
  HeroTools,
  CardRail,
  DayGroup,
  EmptyState,
  LoadingSkeleton,
  ScopeRoot,
  V2Alert,
  V2_ICONS,
} from "../../kit";
import useCrossReferralTimelineController from "../../../crossReferral/useCrossReferralTimelineController";
import {
  crossReferralTimelineGroupBy,
  crossReferralTimelineSortGroups,
} from "../../../crossReferral/crossReferralTimelineHelpers";
import { versionChoicesFor } from "../../../tabRx/components/VersionChoiceMenu";
import { getTokenData } from "../../../../../utils/utils";
import CancelReferralDialogV2 from "./CancelReferralDialogV2";
import DateRangeFilterV2 from "./DateRangeFilterV2";
import RecordActions from "./RecordActions";
import ReferralRecordV2, { RECORD_ICON } from "./ReferralRecordV2";
import { dayTitle } from "./crossReferralDisplay";
import styles from "./CrossReferralPreviewV2.module.css";

export const COPY = Object.freeze({
  filterPlaceholder: "Filter by date",
  writtenTitle: "Cross Referral",
  printDay: "Print this date's cross referral",
  downloadDay: "Download this date's cross referral",
  printHeading: "Print",
  downloadHeading: "Download PDF",
  empty: "No cross referrals for the selected dates",
  emptyHint: "Clear the date filter to see every cross referral.",
});

export const lockText = ({ discharged, recordLabel }) =>
  discharged
    ? `Patient discharged: ${recordLabel} is view & print only`
    : `Hospital billing is cleared: ${recordLabel} is locked (print only)`;

/**
 * Stepper groups: items grouped by the legacy groupBy (first-appearance order inside a day, the
 * controller already sorted them newest first), days sorted by the legacy sortGroups.
 */
export function buildDayGroups(mappedData = []) {
  const groups = new Map();
  mappedData.forEach((item) => {
    const key = crossReferralTimelineGroupBy(item);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  });
  return Array.from(groups.keys())
    .sort(crossReferralTimelineSortGroups)
    .map((key) => ({ key, items: groups.get(key) }));
}

/** A written entry is its own card in the rail (no outer "Cross Referral" card around it). */
function WrittenRecord({ item }) {
  return (
    <div className={styles.bridge} data-record-kind="written" aria-label={COPY.writtenTitle}>
      {item.renderStepItem?.()}
    </div>
  );
}

function DayActions({ groupKey, items, controller }) {
  const { writeNotesEnabled, handleGroupHeaderAction } = controller;
  // renderCustomGroupHeader: Written | Digital choices only when Write Notes is on.
  const choices = writeNotesEnabled ? versionChoicesFor(items, "crossReferral") : null;
  return (
    <RecordActions
      actions={[
        {
          id: "print-day",
          label: COPY.printDay,
          icon: V2_ICONS.print,
          choices,
          choiceHeading: COPY.printHeading,
          onChoice: (choice) => handleGroupHeaderAction("Print", groupKey, items, choice),
          onClick: () => handleGroupHeaderAction("Print", groupKey, items, undefined),
          primary: true,
        },
        {
          id: "download-day",
          label: COPY.downloadDay,
          icon: V2_ICONS.download,
          choices,
          choiceHeading: COPY.downloadHeading,
          onChoice: (choice) => handleGroupHeaderAction("Download", groupKey, items, choice),
          onClick: () => handleGroupHeaderAction("Download", groupKey, items, undefined),
        },
      ]}
    />
  );
}

export default function CrossReferralPreviewV2({ lockedBanner, lockState, toolbar }) {
  const controller = useCrossReferralTimelineController({ EntryCard: TabRxEntryCardV2 });
  const {
    mappedData,
    dateRange,
    dateStatus,
    onRangeChange,
    handleDateCancel,
    isOnlyViewMode,
    handleAddConsultantNotesClick,
    handleCancelIconClick,
    cancelModalOpen,
    handleCancelModalClose,
    handleConfirmCancel,
  } = controller;
  const loading = useSelector((state) => state.crossReferral?.loading);

  // The legacy mapped items read getTokenData().user_id each time they are built.
  const userId = useMemo(() => (getTokenData() || {}).user_id, [mappedData]); // eslint-disable-line react-hooks/exhaustive-deps
  const days = useMemo(() => buildDayGroups(mappedData), [mappedData]);

  // ReusableStepper toolbar label (legacy).
  const isEmpty = !mappedData.length;

  const lockNotice =
    lockedBanner ??
    (lockState?.locked ? (
      <V2Alert tone="info" className={styles.alert}>
        {lockText(lockState)}
      </V2Alert>
    ) : null);

  return (
    <>
      <ScopeRoot surface="crossref-preview" className={styles.root}>
        {lockNotice}

        <HeroTools label="Filter cross referrals">
          <DateRangeFilterV2
            dateRange={dateRange}
            dateStatus={dateStatus}
            onRangeChange={onRangeChange}
            onCancel={handleDateCancel}
            placeholder={COPY.filterPlaceholder}
          />
        </HeroTools>

        {isEmpty && loading ? (
          <LoadingSkeleton layout="timeline" label="Loading cross referrals" />
        ) : isEmpty ? (
          <EmptyState
            title={COPY.empty}
            description={dateRange ? COPY.emptyHint : undefined}
            icon={RECORD_ICON}
          />
        ) : (
          <div className={styles.days}>
            {days.map(({ key, items }, dayIndex) => (
              <DayGroup
                key={key}
                title={dayTitle(key)}
                count={items.length}
                noun={["referral", "referrals"]}
                icon="calendar"
                timeline
                collapsible
                defaultCollapsed={dayIndex > 0}
                countIcon="note-2"
                headerEnd={<DayActions groupKey={key} items={items} controller={controller} />}
              >
                <CardRail className={styles.cards} label={`${dayTitle(key)} cross referrals`}>
                {items.map((item, index) =>
                  item.isTabRx ? (
                    <WrittenRecord key={item._id || `written-${index}`} item={item} />
                  ) : (
                    <ReferralRecordV2
                      key={item.originalEntry?._id || `typed-${index}`}
                      entry={item.originalEntry}
                      userId={userId}
                      isOnlyViewMode={isOnlyViewMode}
                      onAddConsultantNotes={handleAddConsultantNotesClick}
                      onCancelReferral={handleCancelIconClick}
                    />
                  ),
                )}
                </CardRail>
              </DayGroup>
            ))}
          </div>
        )}
      </ScopeRoot>
      <CancelReferralDialogV2 open={cancelModalOpen} onCancel={handleCancelModalClose} onConfirm={handleConfirmCancel} />
      {toolbar}
    </>
  );
}
