/**
 * Patient Information section of the v2 Discharge Summary editor.
 * Legacy (PatientInformation.jsx): remote CollapsibleWrapper > one MemberChip per ENABLED child
 * that has a value (icon, label, value; empty values hidden) > divider > "Date of Discharge"
 * antd DatePicker (format "D MMM YYYY", placeholder DD/MM/YYYY, clearable). Before the
 * patient information loads it showed the text "patient info".
 * v2: kit FormSection > ValueGrid of the same label / value pairs (same order, same hiding rule)
 * > dashed divider > DateField. Values come from convertPatientDataToIpdFormat (utils, bridge b)
 * and the date change goes through the shared controller's handleDischargeDateChange with the
 * dayjs the antd picker handed it (redux keeps the "D MMM YYYY" string).
 */
import React from "react";
import { DateField, FieldGrid, ValueGrid, ValueItem, cleanCopy } from "../../../kit";
import usePatientInformationController from "../../../../dischargeSummary/components/usePatientInformationController";
import { normalizeDate } from "../../../../dischargeSummary/utils/dischargeEditorHelpers";
import { convertPatientDataToIpdFormat } from "../../../../../../utils/utils";
import { LABELS, displayDateToDate, toDayjs } from "../dischargeEditorV2Helpers";
import EditorSection, { SectionParts } from "./EditorSection";
import styles from "./Sections.module.css";

export default function PatientInformationSectionV2({ icon, ...props }) {
  const { isEditable, sectionData, dischargeSummaryData, handleDischargeDateChange } = usePatientInformationController(props);

  const ready = Boolean(sectionData?.children && dischargeSummaryData?.patientInformation);
  const patientInfo = ready ? convertPatientDataToIpdFormat(dischargeSummaryData.patientInformation) : {};
  const facts = ready
    ? sectionData.children
        .filter((child) => child.enabled)
        .map((child) => ({ id: child.id, label: child.title, value: patientInfo[child.id] }))
        .filter((fact) => Boolean(fact.value))
    : [];
  const normalizedDischargeDate = ready ? normalizeDate(patientInfo?.dateOfDischarge) : "";

  return (
    <EditorSection id={sectionData?.id} title={sectionData?.title} icon={icon} collapsible={isEditable}>
      {ready ? (
        <SectionParts>
          {facts.length ? (
            <ValueGrid key="facts" columns={4}>
              {facts.map((fact) => (
                <ValueItem key={fact.id} label={fact.label} value={cleanCopy(String(fact.value))} />
              ))}
            </ValueGrid>
          ) : null}
          <FieldGrid key="discharge-date" columns={4}>
            <DateField
              label={LABELS.dateOfDischarge}
              placeholder={LABELS.dischargeDatePlaceholder}
              value={displayDateToDate(normalizedDischargeDate)}
              onChange={(date) => handleDischargeDateChange(toDayjs(date))}
            />
          </FieldGrid>
        </SectionParts>
      ) : (
        <p className={styles.muted}>{LABELS.patientInfoFallback}</p>
      )}
    </EditorSection>
  );
}
