/**
 * Bridged sections of the v2 Consultant Notes form: bodies that belong to other areas or shared
 * components with no shared controller yet. Each renders the legacy component unchanged, with the
 * same props the legacy renderSections passed, inside a kit FormSection (BridgeFrame hides the
 * duplicate legacy title where it is safe to and opts the body out of Enter-to-next-field).
 *
 *   ExaminationSectionV2      CNExaminationSection (assessment-editor area)
 *   FluidBalanceSectionV2     FluidBalanceSection (assessment-editor area); collapsible exactly
 *                             when legacy was (collapsible={isEditable}), open by default
 *   MedicationSectionV2       MedicationBoxIpd on touch devices (isMobile), MedicationsBox otherwise
 *   LabInvestigationSectionV2 TabInvestigationBox on touch devices, InvestigationBox otherwise
 *   CustomModuleSectionV2     useIpdCustomModules().renderCustomModuleSection (owns its own card,
 *                             title, rename and delete); only the anchor is added
 */
import React from "react";
import { isMobile } from "react-device-detect";
import CNExaminationSection from "../../../../assessmentForm/CNExaminationSection";
import FluidBalanceSection from "../../../../assessmentForm/FluidBalanceSection";
import MedicationsBox from "../../../../../../components/MedicationsBox";
import MedicationBoxIpd from "../../../../../../components/medicationBoxIpd";
import InvestigationBox from "../../../../../../components/InvestigationBox";
import TabInvestigationBox from "../../../../../../components/tab_design/TabInvestigationBox";
import { isGenxIntegratedIpdHospital } from "../../../../../../utils/utils";
import EditorSection from "./EditorSection";
import { editorSectionIcon } from "../editorIcons";
import { sectionAnchorId } from "../editorSections";
import styles from "./EditorSection.module.css";

export function ExaminationSectionV2({ sectionData, ...props }) {
  return (
    <EditorSection id={sectionData?.id} title={sectionData?.title} icon={editorSectionIcon(sectionData)} bridge="examination">
      <CNExaminationSection isConsultantNotes={true} {...props} sectionData={sectionData} patientDetails={props.patientDetails} />
    </EditorSection>
  );
}

export function FluidBalanceSectionV2({ sectionData, ...props }) {
  const isEditable = props.isEditable ?? true;
  return (
    <EditorSection id={sectionData?.id} title={sectionData?.title} icon={editorSectionIcon(sectionData)} bridge="fluid" collapsible={isEditable}>
      <FluidBalanceSection {...props} sectionData={sectionData} />
    </EditorSection>
  );
}

export function MedicationSectionV2({ sectionData, isEditable }) {
  return (
    <EditorSection id={sectionData?.id} title={sectionData?.title} icon={editorSectionIcon(sectionData)} bridge="picker">
      {isMobile ? (
        <MedicationBoxIpd isEditable={isEditable} isIpd={isGenxIntegratedIpdHospital()} />
      ) : (
        <MedicationsBox isEditable={isEditable} isIpd={isGenxIntegratedIpdHospital()} />
      )}
    </EditorSection>
  );
}

export function LabInvestigationSectionV2({ sectionData, investigationData, setInvestigationData, onAutofill }) {
  return (
    <EditorSection id={sectionData?.id} title={sectionData?.title} icon={editorSectionIcon(sectionData)} bridge="picker">
      {isMobile ? (
        <TabInvestigationBox
          investigationData={investigationData || []}
          setInvestigationData={setInvestigationData}
          diagnosisData={[]}
          isIpd={isGenxIntegratedIpdHospital()}
        />
      ) : (
        <InvestigationBox
          onAutofill={onAutofill}
          investigationData={investigationData || []}
          setInvestigationData={setInvestigationData}
          diagnosisData={[]}
          isIpd={isGenxIntegratedIpdHospital()}
        />
      )}
    </EditorSection>
  );
}

export function CustomModuleSectionV2({ section, render }) {
  const body = render(section);
  if (!body) return null;
  return (
    <div
      id={sectionAnchorId(section?.id)}
      className={styles.anchor}
      data-cn-section={section?.id}
      data-field-flow="off"
      data-cn-bridge="custom-module"
    >
      {body}
    </div>
  );
}
