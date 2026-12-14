/**
 * General Examination section of the v2 Progress Notes form.
 *
 * BRIDGE (not rebuilt yet): PNExaminationSection belongs to the assessment-editor area and has no
 * shared controller, so its behaviour (finding values, per-finding notes, Voice AI, Clear) cannot
 * be reused without copying it. The legacy component renders unchanged inside a kit FormSection;
 * its own duplicate icon + title are hidden by RemoteEditorFrame. Rebuild the finding choices as
 * SegmentedField once usePNExaminationController exists next to PNExaminationSection.jsx.
 */
import React from "react";
import PNExaminationSection from "../../../../assessmentForm/PNExaminationSection";
import EditorSection from "./EditorSection";
import { editorSectionIcon } from "../editorIcons";

export default function ExaminationSectionV2({ sectionData, ...props }) {
  return (
    <EditorSection id={sectionData?.id} title={sectionData?.title} icon={editorSectionIcon(sectionData)} bridge="examination">
      <PNExaminationSection {...props} sectionData={sectionData} />
    </EditorSection>
  );
}
