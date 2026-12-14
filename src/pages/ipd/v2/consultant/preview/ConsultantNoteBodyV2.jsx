/**
 * ConsultantNoteBodyV2: the sections of ONE typed consultant note inside its PreviewCard.
 * Same sections, order, visibility rules and value text as the legacy ConsultantNotesPreview.jsx
 * (git HEAD 69d3d75dc):
 *   Clinical Assessment & Plan > Vitals > Meds (Rx) > Fluid Balance > General Examination >
 *   Lab Investigation > Additional Remarks > custom modules.
 * Shared rules come from consultantNotesPreviewHelpers / labInvestigationHelpers (next to the
 * legacy files) and the ported rules in medicationRows.js / noteDisplayRules.js.
 *
 * Cluster decision (owner, 07-Dec-2026, the Progress Notes card body): every section is a violet
 * section tag with its content right below (SectionStack divider="tags"), no inner boxes, no
 * hairlines. Meds (Rx) and Lab Investigation are inline Rx lists (numbered, name, one details
 * line), not tables.
 */
import React from "react";
import {
  EMPTY_VALUE,
  InlineFacts,
  PreviewSection,
  PreviewValue,
  RxRows,
  SectionStack,
  sectionIcon,
} from "../../kit";
import { RichTextView } from "../../kit/bridges";
import richTextPlain from "../../kit/richTextPlain";
import { isEmptyRichText } from "../../../../../components/PDFGenerator/utils/pdfUtils";
import { groupIpdCustomModulesById } from "../../../../../utils/utils";
import { IPD } from "../../../../../utils/locale";
import useCheckExaminationData from "../../../../../hooks/useCheckExaminationData";
import {
  camelToTitle,
  formatVitalsItems,
  hasConsultantNoteContent,
  hasVitalValues,
} from "../../../consultantNotes/consultantNotesPreviewHelpers";
import {
  recurringFrequency,
  toLabInvestigationRow,
} from "../../../consultantNotes/components/labInvestigationHelpers";
import {
  formatDose,
  formatDuration,
  getMedicationFrequencyLines,
  groupMedicationsForPreview,
  isBlankValue,
  printable,
} from "./medicationRows";
import { readOnlyExaminationRows } from "./noteDisplayRules";
import styles from "./ConsultantNoteBodyV2.module.css";

/** Legacy ConsultantNotesPreview reads the examination config at index 3. */
const EXAMINATION_SECTION = IPD.DEFAULT_CONSULTANT_NOTES_FORM_STRUCTURE[3];

/** True when legacy ConsultantNotesPreview would render anything for this entry. */
export function noteHasContent(entry) {
  const consultationData = entry?.consultationNotes || {};
  const vitals = consultationData?.vitals || {};
  return hasConsultantNoteContent({
    clinicalAssessmentPlan: consultationData?.clinicalAssessmentPlan,
    hasVitals: hasVitalValues(vitals),
    medication: consultationData?.medication || [],
    labInvestigation: consultationData?.labInvestigation || [],
    additionalRemarks: consultationData?.additionalRemarks,
    customModulesArray: groupIpdCustomModulesById(consultationData?.customModules),
  });
}

/** Row parts: the filled values (empty and "-" dropped), one per detail. */
const partsOf = (values) =>
  values
    .flat()
    .map((value) => (value == null ? "" : String(value).trim()))
    .filter((value) => value && value !== EMPTY_VALUE)
    .map((value, index) => ({ key: `p${index}`, value, plain: true }));

/**
 * Meds (Rx) as kit RxRows (owner, 07-Dec-2026: repeating rows are not tables): numbered, the
 * medicine name (generic after it), then "Dose | Frequency | Duration | Notes". One row per dose
 * row of a grouped medicine. Same values and grouping as the legacy MedicationReadonlyTable
 * (medicationRows.js).
 */
function MedicationListV2({ medications }) {
  const groups = groupMedicationsForPreview(medications);
  if (!groups.length) return null;
  const rows = groups.flatMap((group) => {
    const generic = !isBlankValue(group.medicine?.tmm_generic) ? ` (${printable(group.medicine?.tmm_generic)})` : "";
    const name = `${printable(group.medicine?.tmm_medicine_name)}${generic}`;
    return group.items.map((item) => ({
      name,
      parts: partsOf([formatDose(item), getMedicationFrequencyLines(item), formatDuration(item), printable(item?.tmm_remarks)]),
    }));
  });
  return <RxRows rows={rows} label="Meds (Rx)" />;
}

/** Lab Investigation as kit RxRows: name, then "Recurring | Every ... | Till ... | Notes". */
function LabListV2({ items }) {
  const rows = items.map((item, index) => {
    const row = toLabInvestigationRow(item, index);
    const recurring = row.recurringDetails;
    const every = recurring ? recurringFrequency(recurring) : "";
    return {
      name: printable(row.investigation),
      parts: partsOf([
        recurring ? "Recurring" : "",
        every ? `Every ${every}` : "",
        recurring?.duration ? `Till ${recurring.duration}` : "",
        row.notes,
      ]),
    };
  });
  return <RxRows rows={rows} label="Lab Investigation" />;
}

/* General Examination as one flowing line (owner, 07-Dec-2026, as the Admission Assessment):
   "Pallor: Absent (Conjunctiva pink) | Clubbing: Absent (No clubbing) | ...". */
function ExaminationV2({ examination }) {
  const rows = readOnlyExaminationRows(EXAMINATION_SECTION, examination);
  return (
    <InlineFacts
      items={rows.map((row) => {
        const note = richTextPlain(row.notes);
        return {
          id: row.id,
          label: row.label,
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
  );
}

export default function ConsultantNoteBodyV2({ entry }) {
  const consultationData = entry?.consultationNotes || {};

  const clinicalAssessmentPlan = consultationData?.clinicalAssessmentPlan;
  const vitals = consultationData?.vitals || {};
  const medication = consultationData?.medication || [];
  const fluidBalance = consultationData?.fluidBalance || [];
  const examination = consultationData?.examination || [];
  const labInvestigation = consultationData?.labInvestigation || [];
  const additionalRemarks = consultationData?.additionalRemarks;

  const customModulesArray = groupIpdCustomModulesById(consultationData?.customModules);

  const checkExaminationDataPresent = useCheckExaminationData(examination);
  const hasVitals = hasVitalValues(vitals);

  const hasAnyContent = hasConsultantNoteContent({
    clinicalAssessmentPlan,
    hasVitals,
    medication,
    labInvestigation,
    additionalRemarks,
    customModulesArray,
  });

  if (!hasAnyContent) {
    return <PreviewValue>{null}</PreviewValue>;
  }

  const sections = [];

  if (!isEmptyRichText(clinicalAssessmentPlan)) {
    sections.push(
      <PreviewSection key="plan" title="Clinical Assessment & Plan" icon={sectionIcon("Clinical Assessment & Plan")}>
        <RichTextView value={clinicalAssessmentPlan} label="Clinical Assessment & Plan" />
      </PreviewSection>,
    );
  }

  if (hasVitals) {
    sections.push(
      <PreviewSection key="vitals" title="Vitals" icon={sectionIcon("Vitals")}>
        <InlineFacts items={formatVitalsItems(vitals, hasVitals).map((item) => ({ label: item.label, value: item.value }))} />
      </PreviewSection>,
    );
  }

  if (Array.isArray(medication) && medication.length > 0) {
    sections.push(
      <PreviewSection key="meds" title="Meds (Rx)" icon={sectionIcon("Meds (Rx)")}>
        <MedicationListV2 medications={medication} />
      </PreviewSection>,
    );
  }

  if (fluidBalance && Object.values(fluidBalance).some((value) => value)) {
    sections.push(
      <PreviewSection key="fluid" title="Fluid Balance" icon={sectionIcon("Fluid Balance")}>
        <InlineFacts items={Object.entries(fluidBalance).map(([key, value]) => ({ id: key, label: camelToTitle(key), value }))} />
      </PreviewSection>,
    );
  }

  if (checkExaminationDataPresent) {
    sections.push(
      <PreviewSection key="exam" title={EXAMINATION_SECTION?.title} icon={sectionIcon(EXAMINATION_SECTION?.title)}>
        <ExaminationV2 examination={examination} />
      </PreviewSection>,
    );
  }

  if (Array.isArray(labInvestigation) && labInvestigation.length > 0) {
    sections.push(
      <PreviewSection key="lab" title="Lab Investigation" icon={sectionIcon("Lab Investigation")}>
        <LabListV2 items={labInvestigation} />
      </PreviewSection>,
    );
  }

  if (!isEmptyRichText(additionalRemarks)) {
    sections.push(
      <PreviewSection key="remarks" title="Additional Remarks" icon={sectionIcon("Additional Remarks")}>
        <RichTextView value={additionalRemarks} label="Additional Remarks" />
      </PreviewSection>,
    );
  }

  customModulesArray
    .filter(({ content }) => !isEmptyRichText(content))
    .forEach(({ moduleId, content = [], moduleName }) => {
      sections.push(
        <PreviewSection key={`module-${moduleId}`} title={moduleName} icon={sectionIcon(moduleName)}>
          <RichTextView value={content} label={moduleName} />
        </PreviewSection>,
      );
    });

  return <SectionStack divider="tags">{sections}</SectionStack>;
}
