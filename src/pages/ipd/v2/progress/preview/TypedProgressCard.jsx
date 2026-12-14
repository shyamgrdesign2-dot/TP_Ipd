/**
 * TypedProgressCard: one typed (Type Notes) progress note in the v2 timeline.
 *
 * Replaces the legacy TypedEntryCard shell + shared_ui ReusableProgressCard body:
 *   header  period title ("Morning") with the record icon, a "Typed" badge, and the actions
 *           Edit (or a disabled Edit carrying the 24 hour reason), Print, Download PDF;
 *   meta    author | role | time (the day group above already carries the date);
 *   body    Chief Complaint, Findings, Vitals, General Examination (only when recorded, as
 *           PNExaminationSection hid itself), Additional Remarks, then custom modules with
 *           content. Empty sections show "-" (legacy "--").
 *
 * Behaviour comes from the shared controller / helpers: `gate` is typedEntryGate(item),
 * `onEdit`, `onPrint`, `onDownload` are the controller handlers. The busy guard and the two
 * fallback toasts are the ones TypedEntryCard wrapped around Print / Download.
 */
import React, { useRef, useState } from "react";
import cardStyles from "./TypedProgressCard.module.css";
import SourceTag from "../../kit/SourceTag";
import {
  InlineFacts,
  AuthorLine,
  PreviewCard,
  PreviewSection,
  PreviewValue,
  SectionStack,
  V2_ICONS,
  cleanCopy,
  formatTime12,
  sectionIcon,
} from "../../kit";
import { RichTextView } from "../../kit/bridges";
import richTextPlain from "../../kit/richTextPlain";
import toast from "../../../tabRx/components/tabRxToast";
import { IPD } from "../../../../../utils/locale";
import {
  customSections,
  isEmptyRich,
  periodOf,
  readableExamination,
  richValue,
  vitalFacts,
} from "./progressDisplay";
import styles from "./ProgressNotesPreviewV2.module.css";
import { HW_ICONS } from "../../handwritten/handwrittenIcons";

const EXAMINATION_SECTION = IPD.DEFAULT_PROGRESS_NOTES_FORM_STRUCTURE[3];

function RichSection({ title, data }) {
  return (
    <PreviewSection title={title} icon={sectionIcon(title)}>
      {isEmptyRich(data) ? <PreviewValue>{null}</PreviewValue> : <RichTextView value={richValue(data)} label={title} />}
    </PreviewSection>
  );
}

function VitalsSection({ vitals }) {
  const facts = vitalFacts(vitals);
  return (
    <PreviewSection title="Vitals" icon={sectionIcon("Vitals")}>
      {typeof facts === "string" ? (
        <PreviewValue>{facts}</PreviewValue>
      ) : facts.length ? (
        <InlineFacts items={facts} />
      ) : (
        <PreviewValue>{null}</PreviewValue>
      )}
    </PreviewSection>
  );
}

/* General Examination as one flowing line, as the Consultant and Admission Assessment previews
   (owner, 07-Dec-2026): "Pallor: Absent (Conjunctiva pink) | Clubbing: Absent (No clubbing)". */
function ExaminationSection({ examination }) {
  const rows = readableExamination(examination, EXAMINATION_SECTION);
  if (!rows.length) return null;
  const title = EXAMINATION_SECTION?.title || "General Examination";
  return (
    <PreviewSection title={title} icon={sectionIcon(title)}>
      <InlineFacts
        items={rows.map((row) => {
          const note = richTextPlain(richValue(row.notes));
          return {
            id: row.id,
            label: row.title,
            value:
              row.value || note ? (
                <>
                  {row.value || null}
                  {note ? <span className={styles.examNote}>{`${row.value ? " " : ""}(${note})`}</span> : null}
                </>
              ) : (
                ""
              ),
          };
        })}
      />
    </PreviewSection>
  );
}


const PERIOD_ICONS = { Morning: HW_ICONS.morning, Afternoon: HW_ICONS.afternoon, Evening: HW_ICONS.evening, Night: HW_ICONS.night };
export default function TypedProgressCard({ item, gate, onEdit, onPrint, onDownload }) {
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  // TypedEntryCard.run: one export at a time, fallback toast if the handler throws.
  const run = async (fn, errorMessage) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast.error(errorMessage);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const { timestampSource, canEditTyped, lockReason } = gate;
  const period = periodOf(null, timestampSource);
  const showEdit = canEditTyped || Boolean(lockReason);

  const actions = [
    showEdit
      ? {
          id: "edit",
          label: "Edit progress note",
          icon: V2_ICONS.edit,
          onClick: canEditTyped ? onEdit : undefined,
          disabled: !canEditTyped,
          disabledReason: lockReason || undefined,
          primary: true,
        }
      : null,
    onPrint
      ? {
          id: "print",
          label: "Print",
          icon: V2_ICONS.print,
          disabled: busy,
          primary: !canEditTyped,
          onClick: () => run(onPrint, "Could not open the print view. Try again."),
        }
      : null,
    onDownload
      ? {
          id: "download",
          label: "Download PDF",
          icon: V2_ICONS.download,
          disabled: busy,
          onClick: () => run(onDownload, "Could not create the PDF. Try again."),
        }
      : null,
  ].filter(Boolean);

  const custom = customSections(item.raw?.progressNotes?.customModules);

  return (
    <PreviewCard
      icon={PERIOD_ICONS[period] || V2_ICONS.progress}
      title={
        timestampSource ? (
          <span className={cardStyles.periodTitle}>
            <span>{period || "Progress Note"}</span>
            <span className={cardStyles.timeTag}>{formatTime12(timestampSource)}</span>
          </span>
        ) : (
          period || "Progress Note"
        )
      }
      // No Written | Digital switch on a typed note, so its source sits in that spot as a tag
      // (owner, 07-Dec-2026); the time moves next to the period title.
      badge={<SourceTag />}
      actions={actions}
      metaInFooter
      meta={<AuthorLine name={cleanCopy(item.filledBy)} role={cleanCopy(item.role)} />}
      data-entry-kind="typed"
    >
      <SectionStack divider="tags">
        <RichSection title="Chief Complaint" data={item.chiefComplaint} />
        <RichSection title="Findings" data={item.findings} />
        <VitalsSection vitals={item.vitals} />
        <ExaminationSection examination={item.examination} />
        <RichSection title="Additional Remarks" data={item.additionalRemarks} />
        {custom.map((section) => (
          <RichSection key={section.key} title={section.title} data={section.data} />
        ))}
      </SectionStack>
    </PreviewCard>
  );
}
