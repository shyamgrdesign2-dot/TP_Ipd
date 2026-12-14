/**
 * Diagnosis & Surgery section of the v2 Discharge Summary editor.
 * Legacy (DiagnosisAndSurgery.jsx): remote CollapsibleWrapper > per child, in modelData order:
 *   finalDiagnosis        FinalDiagnosis.jsx: remote RichTextEditWrapper (templates, erase) whose
 *                         body is the ICD DiagnosisPickerTable
 *   provisionalDiagnosis  ProvisionalDiagnosis.jsx: same, plus the "Autofilled from Admission
 *                         Asses. Form" pill (useDischargeSummaryData.showLastUpdatedAt)
 *   surgeriesPerformed    SurgeriesPerformed.jsx: read-only list "Procedure (date)" from OT notes,
 *                         or the "-No OT notes available..." hint
 * v2: kit FormSection > parts with dashed dividers. The two diagnosis parts keep the remote
 * RichTextEditWrapper + DiagnosisPickerTable (bridges: ICD domain picker with templates) with the
 * SAME props as legacy, every value and handler from the shared controllers. Surgeries Performed
 * is rebuilt (sub heading + list), same text and the same hide rule.
 */
import React from "react";
import useFinalDiagnosisController from "../../../../dischargeSummary/components/useFinalDiagnosisController";
import useProvisionalDiagnosisController from "../../../../dischargeSummary/components/useProvisionalDiagnosisController";
import useSurgeriesPerformedController from "../../../../dischargeSummary/components/useSurgeriesPerformedController";
import DiagnosisPickerTable from "../../../../components/DiagnosisPickerTable/DiagnosisPickerTable";
import { defaultIcons as dischargeSummaryIcons, dischargeSummaryIcons as provisionalIcons } from "../../../../../../assets/images/indices";
import { isEmptyRichText } from "../../../../../../utils/utils";
import { setFinalDiagnosis, setProvisionalDiagnosis } from "../../../../../../redux/ipd/dischargeSummarySlice";
import EditorSection, { PartHeading, RemoteEditorFrame, SectionParts } from "./EditorSection";
import { RichTextEditWrapper } from "./remote";
import { cleanCopy } from "../../../kit";
import styles from "./Sections.module.css";

const EMPTY_PARAGRAPH = () => [
  {
    type: "paragraph",
    children: [{ text: "" }],
  },
];

export function FinalDiagnosisPartV2(props) {
  const {
    isEditable,
    sectionData,
    dispatch,
    finalDiagnosis,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    normalizedTemplates,
    templatesLoading,
    handleTemplateSelected,
    handleAddTemplate,
    handleUpdateTemplate,
    handleDeleteTemplate,
    refreshTemplates,
  } = useFinalDiagnosisController(props);

  if (!isEditable && isEmptyRichText(finalDiagnosis)) return null;

  return (
    <RemoteEditorFrame kind="picker">
      <RichTextEditWrapper
        readOnly={!isEditable}
        showToolbar={isEditable}
        showActionBtns={isEditable}
        showMicrophone={false}
        initialValue={finalDiagnosis || EMPTY_PARAGRAPH()}
        icon={dischargeSummaryIcons?.[`${sectionData?.id}Pc`]}
        title={sectionData?.title}
        placeholder="Enter final diagnosis"
        isDataPresent={finalDiagnosis?.length > 0}
        onErase={() => {
          dispatch(setFinalDiagnosis([]));
        }}
        templates={normalizedTemplates}
        templateType={"finalDiagnosis"}
        showTempButtons={true}
        onSave={() => {}}
        onTemplate={refreshTemplates}
        onTemplateSelected={handleTemplateSelected}
        addTemplate={handleAddTemplate}
        updateTemplate={handleUpdateTemplate}
        onDeleteTemplateClicked={handleDeleteTemplate}
        loading={templatesLoading}
        data={finalDiagnosis || []}
        newAutoFillTextToAppend={autoFillTextToAppend}
        setNewAutoFillTextToAppend={setAutoFillTextToAppend}
        renderBody={() => <DiagnosisPickerTable itemId={"finalDiagnosis"} />}
      />
    </RemoteEditorFrame>
  );
}

export function ProvisionalDiagnosisPartV2(props) {
  const {
    isEditable,
    sectionData,
    dispatch,
    showLastUpdatedAt,
    provisionalDiagnosis,
    diagnosisPickerTableRef,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    normalizedTemplates,
    templatesLoading,
    handleTemplateSelected,
    handleAddTemplate,
    handleUpdateTemplate,
    handleDeleteTemplate,
    refreshTemplates,
  } = useProvisionalDiagnosisController(props);

  if (!isEditable && provisionalDiagnosis.length === 0) return null;

  return (
    <RemoteEditorFrame kind="picker">
      <RichTextEditWrapper
        readOnly={!isEditable}
        showToolbar={isEditable}
        showActionBtns={isEditable}
        showMicrophone={false}
        title={sectionData?.title}
        icon={provisionalIcons[`${sectionData?.id}Pc`]}
        isDataPresent={provisionalDiagnosis?.length}
        onErase={() => {
          dispatch(setProvisionalDiagnosis([]));
        }}
        initialValue={provisionalDiagnosis || EMPTY_PARAGRAPH()}
        placeholder="Enter provisional diagnosis"
        headerComponent={!!provisionalDiagnosis.length && showLastUpdatedAt}
        templates={normalizedTemplates}
        templateType={"provisionalDiagnosis"}
        showTempButtons={true}
        onSave={() => {}}
        onTemplate={refreshTemplates}
        onTemplateSelected={handleTemplateSelected}
        addTemplate={handleAddTemplate}
        updateTemplate={handleUpdateTemplate}
        onDeleteTemplateClicked={handleDeleteTemplate}
        loading={templatesLoading}
        data={provisionalDiagnosis || []}
        newAutoFillTextToAppend={autoFillTextToAppend}
        setNewAutoFillTextToAppend={setAutoFillTextToAppend}
        renderBody={() => (
          <DiagnosisPickerTable itemId={"provisionalDiagnosis"} isEditable={isEditable} ref={diagnosisPickerTableRef} />
        )}
      />
    </RemoteEditorFrame>
  );
}

export function SurgeriesPerformedPartV2(props) {
  const { isEditable, sectionData, surgeriesPerformed } = useSurgeriesPerformedController(props);
  if (!isEditable && (!surgeriesPerformed || surgeriesPerformed.length === 0)) return null;
  return (
    <div data-testid={sectionData?.id}>
      <PartHeading>{sectionData?.title}</PartHeading>
      {surgeriesPerformed?.length ? (
        <ul className={styles.list}>
          {surgeriesPerformed.map((surgery) => (
            <li className={styles.listItem} key={surgery.otNoteId}>
              {cleanCopy(`${surgery.procedureName} (${surgery.surgeryDate})`)}
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.muted}>
          -No <strong> OT notes </strong> available. Once you <strong> start adding OT notes </strong>, the surgery name &amp; date will
          automatically show here.
        </p>
      )}
    </div>
  );
}

export default function DiagnosisSurgerySectionV2({ icon, ...props }) {
  const { sectionData, isEditable = true } = props;
  return (
    <EditorSection id={sectionData?.id} title={sectionData?.title} icon={icon} collapsible={isEditable}>
      <SectionParts>
        {(sectionData?.children || []).map((item) => {
          switch (item?.id) {
            case "finalDiagnosis":
              return <FinalDiagnosisPartV2 key={item.id} {...props} sectionData={item} />;
            case "provisionalDiagnosis":
              return <ProvisionalDiagnosisPartV2 key={item.id} {...props} sectionData={item} />;
            case "surgeriesPerformed":
              return <SurgeriesPerformedPartV2 key={item.id} {...props} sectionData={item} />;
            default:
              return null;
          }
        })}
      </SectionParts>
    </EditorSection>
  );
}
