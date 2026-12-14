/**
 * A doctor-defined custom module in the v2 Admission Assessment form.
 * BRIDGE: the module body comes from useIpdCustomModules().renderCustomModuleSection (returned by
 * useAssessmentsFormController as renderCustomModuleComponent), which owns its editor, title and
 * rename / delete behaviour. It renders unchanged inside the remote-editor frame; v2 only adds
 * the section anchor for the section nav and opts it out of fieldFlow (its rich text needs Enter).
 */
import React from "react";
import { sectionAnchorId } from "../useSectionNav";
import { RemoteEditorFrame } from "./EditorSection";
import styles from "./EditorSection.module.css";

export default function CustomModuleSectionV2({ section, render }) {
  const body = render(section);
  if (!body) return null;
  return (
    <div id={sectionAnchorId(section?.id)} className={styles.anchor} data-aa-section={section?.id} data-testid={`aa-custom-${section?.id}`}>
      <RemoteEditorFrame kind="custom-module">{body}</RemoteEditorFrame>
    </div>
  );
}
