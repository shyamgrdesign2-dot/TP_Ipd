/**
 * Provisional Diagnosis section (v2). Behaviour: useProvisionalDiagnosisWrapperController (shared
 * with the legacy provisinalDiagnosisWrapper.jsx).
 * Legacy: CollapsibleWrapper (collapsible while editable, open) around the Discharge Summary
 * ProvisionalDiagnosis editor with sectionData = the section's first child; hidden in read-only
 * use when no diagnosis exists.
 * v2: EditorSection around the same ProvisionalDiagnosis editor (bridge: ICD diagnosis picker
 * table + templates + rich text, owned by discharge-editor; rebuilding it risks the picker's
 * behaviour). Its own header title is hidden because the section header already says it.
 */
import React from "react";
import ProvisionalDiagnosis from "../../../../dischargeSummary/components/ProvisionalDiagnosis";
import useProvisionalDiagnosisWrapperController from "../../../../assessmentForm/useProvisionalDiagnosisWrapperController";
import EditorSection, { RemoteEditorFrame } from "./EditorSection";
import { editorSectionIcon } from "../editorIcons";

export default function ProvisionalDiagnosisSectionV2(props) {
  const { sectionData, isEditable, provisionalDiagnosis } = useProvisionalDiagnosisWrapperController(props);

  if (!isEditable && provisionalDiagnosis.length === 0) return null;

  return (
    <EditorSection id={sectionData?.id} title={sectionData?.title} icon={editorSectionIcon(sectionData)} collapsible={Boolean(isEditable)}>
      <RemoteEditorFrame kind="diagnosis-picker" hideTitle>
        <ProvisionalDiagnosis {...props} sectionData={sectionData?.children[0]} />
      </RemoteEditorFrame>
    </EditorSection>
  );
}
