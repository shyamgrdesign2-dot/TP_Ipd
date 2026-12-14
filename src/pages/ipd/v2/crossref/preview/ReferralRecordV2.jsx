/**
 * ReferralRecordV2: one TYPED cross referral as a v2 record card (box level 1). Rebuilds the
 * legacy typed timeline item (useCrossReferralTimelineController CollapsibleContent +
 * ReferralInformationView + renderConsultantNotes + the typed group header) on the kit.
 *
 * Card anatomy (owner, 07-Dec-2026: the Progress Notes record card, equal height in the day rail):
 *   header   [team icon] "Referred To: <name>"  [Cancelled]      [Edit][Cancel] (kebab when narrow)
 *   body     tag sections in the legacy key order of entry.crossReferral:
 *              Referral Information (Referred To / Referring Department facts, Reason for
 *              Referral, relatives-informed sentence)
 *              Consultant Notes (one section per note, its own Edit / Cancel at the right)
 *              custom modules
 *            then the awaiting-notes notice and the "Add Consultant Notes" CTA.
 *   footer   AuthorLine: Referred By name + speciality tag; right: Referral Date, Informed On
 *            Time (the legacy header facts), Typed.
 * No inner boxes.
 *
 * Behaviour comes from the SHARED hooks: the timeline handlers are passed in from
 * useCrossReferralTimelineController (handleAddConsultantNotesClick, handleCancelIconClick), and
 * the referral edit handler is useReferralInformationViewController (called here with the exact
 * props the legacy timeline passes to ReferralInformationView). Gates: crossReferralGates.js.
 */
import React from "react";
import SourceTag from "../../kit/SourceTag";
import { Badge, Button, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import {
  AuthorLine,
  EMPTY_VALUE,
  PlusGlyph,
  PreviewCard,
  PreviewSection,
  PreviewValue,
  SectionStack,
  SubGroup,
  ValueGrid,
  ValueItem,
  V2_ICONS,
  cleanCopy,
  sectionIcon,
} from "../../kit";
import { RichTextView } from "../../kit/bridges";
import useReferralInformationViewController from "../../../crossReferral/useReferralInformationViewController";
import { groupIpdCustomModulesById, isEmptyRichText } from "../../../../../utils/utils";
import { IPD } from "../../../../../utils/locale";
import RecordActions from "./RecordActions";
import {
  consultantNoteFields,
  crossReferralGates,
  isReferralInformationEmpty,
} from "./crossReferralGates";
import { customModuleTitle, displayDate, displayTime, ensureSlateValue } from "./crossReferralDisplay";
import styles from "./ReferralRecordV2.module.css";

/* Legacy wording (ReferralInformationView.jsx / renderConsultantNotes tooltips and labels). */
export const COPY = Object.freeze({
  referredToLabel: "Referred To:",
  cancelled: "Cancelled",
  referralInformation: "Referral Information",
  referredBy: "Referred By",
  referredTo: "Referred To",
  referringDepartment: "Referring Department",
  reasonForReferral: "Reason for Referral",
  relativesInformed: "Relatives Informed",
  consultantNotes: "Consultant Notes",
  editReferral: "Edit this date's cross referral",
  cancelReferral: "Cancel this cross referral",
  addConsultantNotes: "Add Consultant Notes",
  awaiting: "Referred Doctor's Consultation Notes yet to be filled",
  referralDateLabel: "Referral Date:",
  informedOnTimeLabel: "Informed On Time:",
});

export const RECORD_ICON = V2_ICONS.team;
const CONSULTANT_ICON = sectionIcon("Consultant");

function Person({ name, role }) {
  if (!name) return null;
  return (
    <span className={styles.person}>
      <span className={styles.personName}>{cleanCopy(name)}</span>
      {role ? <span className={styles.personRole}>{cleanCopy(role)}</span> : null}
    </span>
  );
}

/** "{doctor} informed patient’s {relation} regarding the cross reference on {date} at {time}." */
function RelativesInformedSentence({ informedByDoctor, informedTo, informedOnDate, informedOnTime }) {
  return (
    <p className={styles.sentence}>
      <strong className={styles.strong}>{cleanCopy(informedByDoctor?.name)}</strong> informed patient’s{" "}
      <strong className={styles.strong}>{cleanCopy(informedTo || "visitors")}</strong> regarding the cross reference
      {informedOnDate ? (
        <>
          {" "}
          on <strong className={styles.strong}>{displayDate(informedOnDate)}</strong>
        </>
      ) : null}
      {informedOnTime ? (
        <>
          {" "}
          at <strong className={styles.strong}>{displayTime(informedOnTime)}</strong>
        </>
      ) : null}
      .
    </p>
  );
}

/** Referral Information section body (legacy ReferralInformationView content). */
export function ReferralInformationV2({ info }) {
  const { informedByDoctor, referringTo, referringDepartment, reasonForReferral, informedTo, informedOnDate, informedOnTime } = info;
  const hasReason = !isEmptyRichText(reasonForReferral);
  return (
    <PreviewSection title={COPY.referralInformation} icon={sectionIcon("Referral")} data-section="referralInformation">
      <SectionStack divider="dashed">
        {/* Referred By is the card's author line (footer), owner 07-Dec-2026. */}
        <ValueGrid columns={3}>
          <ValueItem label={COPY.referredTo} value={referringTo?.name ? <Person name={referringTo.name} role={referringTo.speciality} /> : null} />
          <ValueItem label={COPY.referringDepartment} value={referringDepartment ? cleanCopy(referringDepartment) : null} />
        </ValueGrid>
        {hasReason ? (
          <SubGroup label={COPY.reasonForReferral}>
            <RichTextView value={reasonForReferral} label={COPY.reasonForReferral} />
          </SubGroup>
        ) : null}
        {informedByDoctor?.name ? (
          <SubGroup label={COPY.relativesInformed}>
            <RelativesInformedSentence
              informedByDoctor={informedByDoctor}
              informedTo={informedTo}
              informedOnDate={informedOnDate}
              informedOnTime={informedOnTime}
            />
          </SubGroup>
        ) : null}
      </SectionStack>
    </PreviewSection>
  );
}

/** One consultant note (legacy renderConsultantNotes). */
export function ConsultantResponseV2({ note, actions }) {
  const fields = consultantNoteFields(note || {}, IPD.DEFAULT_CROSS_REFERRAL_FORM_STRUCTURE_VIEW_DETAILS);
  return (
    <PreviewSection title={COPY.consultantNotes} icon={CONSULTANT_ICON} className={styles.response} data-section="consultantNotes">
      {/* The note's own Edit / Cancel sit at the right of its section tag row (a tag cannot hold
          buttons). */}
      {actions?.length ? (
        <span className={styles.responseActions}>
          <RecordActions actions={actions} collapse="never" />
        </span>
      ) : null}
      {fields.length ? (
        <SectionStack divider="dashed">
          {fields.map((field) => (
            // One line whose label repeats the section title shows the value alone.
            <SubGroup
              key={field.id}
              label={fields.length === 1 && String(field.title || "").trim().toLowerCase() === COPY.consultantNotes.toLowerCase() ? null : field.title}
            >
              {field.kind === "text" ? (
                <PreviewValue>{cleanCopy(field.value)}</PreviewValue>
              ) : (
                <RichTextView value={field.value} label={field.title} />
              )}
            </SubGroup>
          ))}
        </SectionStack>
      ) : (
        <PreviewValue>{null}</PreviewValue>
      )}
    </PreviewSection>
  );
}

function AddConsultantNotesButton({ onClick }) {
  return (
    <div className={styles.cta}>
      <Button
        variant="outline"
        theme="neutral"
        size="md"
        leftIcon={<PlusGlyph size={18} />}
        onClick={onClick}
        data-action="add-consultant-notes"
      >
        {COPY.addConsultantNotes}
      </Button>
    </div>
  );
}

export default function ReferralRecordV2({ entry, userId, isOnlyViewMode, onAddConsultantNotes, onCancelReferral }) {
  const crossReferral = entry?.crossReferral || {};
  const gates = crossReferralGates(entry, { userId, isOnlyViewMode });
  const { isCurrentDoctorReferee, isCancelled } = gates;

  // The exact props the legacy timeline passes to ReferralInformationView.
  const referralInfo = useReferralInformationViewController({
    isCurrentDoctorReferee,
    data: crossReferral["referralInformation"],
    uniqueId: entry?._id,
    isEditable: gates.referralIsEditable,
    handleCancelIconClick: onCancelReferral,
    isCancelled,
  });
  const hasReferralKey = Object.prototype.hasOwnProperty.call(crossReferral, "referralInformation");
  const referralEmpty = isReferralInformationEmpty(referralInfo);
  const referralVisible = hasReferralKey && !referralEmpty;

  const headerInfo = crossReferral?.referralInformation || {};
  const referredToName = headerInfo?.referringTo?.name;
  const referralDate = headerInfo?.referralDate;
  const informedOnTime = headerInfo?.relativesInformed?.informedOnTime;

  const referralActions =
    referralVisible && gates.showReferralActions
      ? [
          {
            id: "edit-referral",
            label: COPY.editReferral,
            icon: V2_ICONS.edit,
            onClick: () => referralInfo.handleEditCrossReferral(referralInfo._id),
            primary: true,
          },
          {
            id: "cancel-referral",
            label: COPY.cancelReferral,
            icon: V2_ICONS.cancel,
            onClick: () => referralInfo.handleCancelIconClick(referralInfo._id),
            danger: true,
          },
        ]
      : [];

  const sections = [];
  Object.keys(crossReferral || {}).forEach((key) => {
    if (key === "referralInformation") {
      if (referralVisible) sections.push(<ReferralInformationV2 key={key} info={referralInfo} />);
      return;
    }
    if (key === "consultantNotes") {
      const notes = crossReferral[key];
      (notes || []).forEach((note, index) => {
        const actions = gates.showResponseActions
          ? [
              {
                id: "edit-response",
                label: COPY.editReferral,
                icon: V2_ICONS.edit,
                onClick: () => onAddConsultantNotes(note, entry?._id, index, crossReferral),
                primary: true,
              },
              {
                id: "cancel-referral",
                label: COPY.cancelReferral,
                icon: V2_ICONS.cancel,
                onClick: () => onCancelReferral(entry?._id),
                danger: true,
              },
            ]
          : [];
        sections.push(<ConsultantResponseV2 key={`note-${index}`} note={note} actions={actions} />);
      });
      if (gates.showAddAfterNotes) {
        sections.push(
          <AddConsultantNotesButton
            key="add-after-notes"
            onClick={() => onAddConsultantNotes(crossReferral["referralInformation"], entry?._id, crossReferral[key]?.length, crossReferral)}
          />,
        );
      }
      return;
    }
    if (key === "customModules") {
      groupIpdCustomModulesById(crossReferral[key])?.forEach((module, index) => {
        const value = ensureSlateValue(module.content);
        if (isEmptyRichText(value)) return;
        const title = customModuleTitle(module);
        sections.push(
          <PreviewSection key={`module-${module.moduleId ?? index}`} title={title} icon={sectionIcon(title)} data-section="customModule">
            <RichTextView value={value} label={title} />
          </PreviewSection>,
        );
      });
    }
  });

  if (gates.showAwaitingNotice) {
    sections.push(
      <p key="awaiting" className={styles.awaiting} data-state="awaiting">
        <span className={styles.awaitingIcon} aria-hidden="true">
          <TPLibraryIcon name={V2_ICONS.clock} variant="linear" size={16} />
        </span>
        {COPY.awaiting}
      </p>,
    );
  }
  if (gates.showAddFirstNote) {
    sections.push(
      <AddConsultantNotesButton
        key="add-first-note"
        onClick={() => onAddConsultantNotes(crossReferral["referralInformation"], entry?._id, 0, crossReferral)}
      />,
    );
  }

  // Footer (owner, 07-Dec-2026: the record's author line): Referred By (name, speciality tag) on
  // the left; the legacy header facts (Referral Date, Informed On Time) and the source on the right.
  const referredBy = referralVisible ? referralInfo.informedByDoctor : null;
  const meta = (
    <AuthorLine
      label={`${COPY.referredBy}:`}
      name={referredBy?.name ? cleanCopy(referredBy.name) : null}
      role={referredBy?.name && referredBy?.speciality ? cleanCopy(referredBy.speciality) : null}
      end={
        <>
          {referralDate ? <span>{`${COPY.referralDateLabel} ${displayDate(referralDate)}`}</span> : null}
          {informedOnTime ? <span>{`${COPY.informedOnTimeLabel} ${displayTime(informedOnTime)}`}</span> : null}
        </>
      }
    />
  );
  const badge = isCancelled ? (
    <Badge variant="soft" color="error" size="sm" data-status="cancelled">
      {COPY.cancelled}
    </Badge>
  ) : null;

  return (
    <PreviewCard
      title={`${COPY.referredToLabel} ${referredToName ? cleanCopy(referredToName) : EMPTY_VALUE}`}
      icon={RECORD_ICON}
      meta={meta}
      metaInFooter
      headerEnd={
        <RecordActions
          actions={referralActions}
          extra={
            <>
              {badge}
              <SourceTag />
            </>
          }
        />
      }
      data-record-kind="typed"
      data-cancelled={isCancelled || undefined}
      className={styles.card}
    >
      {sections.length ? <SectionStack divider="tags">{sections}</SectionStack> : <PreviewValue>{null}</PreviewValue>}
    </PreviewCard>
  );
}
