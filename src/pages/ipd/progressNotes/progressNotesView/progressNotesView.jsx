import React from "react";
import { Card, Empty } from "antd";
import { RemoteComponents } from "../../../../shared/remoteComponents";
import { defaultIcons } from "../../../../assets/images/icons/index.js";
import "./progressNotesView.scss";
// Date-row multi-column layout for Typed / Written cards (Tab Form timeline grid).
import "../../tabRx/components/TabRxEntryCard.scss";
import DateRangeFilter from "../../components/DateRangeFilter.js";
import PNExaminationSection from "../../assessmentForm/PNExaminationSection.jsx";
import { IPD } from "../../../../utils/locale.js";
import {
  groupIpdCustomModulesById,
  isEmptyRichText,
} from "../../../../utils/utils.js";
import TabRxEntryCard from "../../tabRx/components/TabRxEntryCard";
import TypedEntryCard from "../../tabRx/components/TypedEntryCard";
import VersionChoiceMenu from "../../tabRx/components/VersionChoiceMenu";
import useProgressNotesViewController from "./useProgressNotesViewController";
import {
  progressTimelineGroupKey,
  sortProgressTimelineGroups,
  tabRxEntryGate,
  typedEntryGate,
} from "./progressNotesViewHelpers";

const { ReusableStepper, ReusableProgressCard, RichTextEditor } =
  RemoteComponents;

function ProgressNotesView({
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
  // Behaviour lives in the shared controller (docs/ipd-v2/SPEC.md 10).
  const {
    dateStatus,
    dateRange,
    pickerModal,
    isOnlyViewMode,
    disabledDate,
    handleDateRangeChange,
    handlePickerModal,
    handleDateCancel,
    mappedData,
    resolvedTabRxCardProps,
    handleReusableItemEvent,
    handleGroupHeaderAction,
    getGroupPrintChoices,
    typedPrintHandler,
    typedDownloadHandler,
  } = useProgressNotesViewController({
    progressNotes,
    filteredProgressNotes,
    patientDetails,
    fromTab,
    patient_data: patientDataProp,
    isProgressNotesSummary,
    tabRxEntries,
    tabRxCardProps,
  });

  // Custom render functions for ReusableStepper
  const renderCustomGroupHeader = (groupKey, groupData, emit) => {
    const date = new Date(groupKey);
    const hasValidDate = !Number.isNaN(date.getTime());
    const formattedDate = hasValidDate
      ? `${date.getDate()} ${date.toLocaleString("default", {
          month: "short",
        })}, ${date.getFullYear()}`
      : groupKey || "Unknown";

    const printChoices = getGroupPrintChoices(groupData);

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
          {!isProgressNotesSummary && (
            <>
              {" "}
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
                  title="Download this date's progress notes"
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
                  title="Print this date's progress notes"
                />
              </VersionChoiceMenu>
            </>
          )}
        </div>
      </Card>
    );
  };

  const renderCustomItem = (item, itemIndex, groupKey, items, emit) => {
    if (item?.isTabRx) {
      const gate = tabRxEntryGate(
        item,
        resolvedTabRxCardProps,
        isProgressNotesSummary
      );
      return (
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
          // Same fixed-height shell as TypedEntryCard so Written / Digital match in a row.
          fillViewport
        />
      );
    }

    const value = item.period || item.timeOfDay || "";
    const formattedTimeOfDay = value.charAt(0).toUpperCase() + value.slice(1);

    const typedGate = typedEntryGate(item, isOnlyViewMode);
    const { timestampSource } = typedGate;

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
              ?.map((mod) => ({
                key: mod.moduleId,
                title: mod.moduleName,
                data: mod.content,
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
        actions={[]}
        onAction={(eventName, payload) =>
          emit(eventName, { ...payload, data: item })
        }
        className={isProgressNotesSummary ? "agent-alex-card" : undefined}
      />
    );

    if (isProgressNotesSummary) return card;

    const { canEditTyped } = typedGate;
    return (
      <TypedEntryCard
        periodHeader={{ at: timestampSource }}
        author={{ name: item.filledBy, role: item.role, at: timestampSource }}
        onEdit={canEditTyped ? () => emit("edit", { data: item }) : null}
        editLabel="Edit progress note"
        actionsInFooter
        lockReason={typedGate.lockReason}
        onPrint={typedPrintHandler(item)}
        onDownload={typedDownloadHandler(item)}
      >
        {card}
      </TypedEntryCard>
    );
  };


  return (
    <div
      style={{
        paddingTop: !isProgressNotesSummary ? 20 : 0,
        maxWidth: "1400px",
        margin: "0 auto",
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
            groupBy={progressTimelineGroupKey}
            sortGroups={sortProgressTimelineGroups}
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
