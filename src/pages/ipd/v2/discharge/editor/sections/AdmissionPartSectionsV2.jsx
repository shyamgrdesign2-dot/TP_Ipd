/**
 * Physical Examination and Functional Assessment sections of the v2 Discharge Summary editor.
 * Both are the Admission Assessment parts, shown read-only here and edited in a linked drawer.
 * Legacy (DischargeSummary.jsx renderSections):
 *   physicalExamination   PhysicalExamination (isEditable false, isDischargeSummary,
 *                         isCollapsible; remounted when vitals / basic / others data change)
 *                         with an "Add/Edit Physical Examination" GenericCard as its children
 *   functionalAssessment  FunctionalAssessment (isEditable false, isCollapsible, hideBorder,
 *                         showAddEditButton -> its own "Add/Edit Functional Assessment" card;
 *                         remounted when functionalAssessmentData changes)
 *   Each part rendered its OWN collapsible wrapper and returned null when it had no data, so the
 *   whole section (and its Add/Edit card) disappeared.
 * v2: kit FormSection (hideWhenEmpty) > the same bridged part with its remote wrapper flattened
 * (bareWrapper). Add/Edit is a Tesseract outline Button with the legacy label and handler:
 * passed as PhysicalExamination's children (the legacy slot), and rendered under
 * FunctionalAssessment in place of its own card (showAddEditButton is off for the bridge, so the
 * card never shows twice). When the part renders nothing, the section hides (as legacy).
 */
import React from "react";
import { Button, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import PhysicalExamination from "../../../../assessmentForm/PhysicalExamination";
import FunctionalAssessment from "../../../../assessmentForm/FunctionalAssessment";
import { EDITOR_ICONS } from "../editorIcons";
import { LABELS } from "../dischargeEditorV2Helpers";
import EditorSection, { RemoteEditorFrame } from "./EditorSection";
import styles from "./Sections.module.css";

export const FUNCTIONAL_ASSESSMENT_ADD_EDIT = "Add/Edit Functional Assessment";

function AddEditButton({ label, onClick }) {
  return (
    <div className={styles.cta}>
      <Button variant="outline" theme="primary" size="md" className={styles.addEditBar} onClick={onClick} leftIcon={<TPLibraryIcon name={EDITOR_ICONS.edit} variant="linear" size={18} />}>
        {label}
      </Button>
    </div>
  );
}

export function PhysicalExaminationSectionV2({ icon, data, assessmentData, onAddEdit, ...props }) {
  return (
    <EditorSection id={data?.id} title={data?.title} icon={icon} hideWhenEmpty>
      <RemoteEditorFrame
        kind="physical-examination"
        bareWrapper
        key={`${JSON.stringify(assessmentData?.physicalExaminationOthersData)}-${JSON.stringify(
          assessmentData?.physicalExaminationBasicData,
        )}-${JSON.stringify(assessmentData?.vitalsData)}`}
      >
        <PhysicalExamination isEditable={false} {...props} sectionData={data} isDischargeSummary={true} isCollapsible={true}>
          <AddEditButton label={LABELS.addEditPhysicalExamination} onClick={() => onAddEdit(data)} />
        </PhysicalExamination>
      </RemoteEditorFrame>
    </EditorSection>
  );
}

export function FunctionalAssessmentSectionV2({ icon, data, assessmentData, onAddEdit, ...props }) {
  return (
    <EditorSection id={data?.id} title={data?.title} icon={icon} hideWhenEmpty>
      <RemoteEditorFrame kind="functional-assessment" bareWrapper key={JSON.stringify(assessmentData?.functionalAssessmentData)}>
        <FunctionalAssessment
          isEditable={false}
          isCollapsible={true}
          {...props}
          sectionData={data}
          hideBorder={true}
          showAddEditButton={false}
          onAddEditClick={() => onAddEdit(data)}
        />
      </RemoteEditorFrame>
      <AddEditButton label={FUNCTIONAL_ASSESSMENT_ADD_EDIT} onClick={() => onAddEdit(data)} />
    </EditorSection>
  );
}
