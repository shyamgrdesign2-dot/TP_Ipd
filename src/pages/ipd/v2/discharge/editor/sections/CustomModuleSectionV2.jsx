/**
 * A doctor-defined custom module in the v2 Discharge Summary form.
 * BRIDGE: the module body comes from useIpdCustomModules().renderCustomModuleSection (returned by
 * useDischargeSummaryController as renderCustomModuleComponent), which owns its editor, title
 * and rename / delete behaviour. It renders unchanged inside the remote-editor frame; v2 only
 * adds the section anchor for the section nav and opts it out of fieldFlow.
 */
import React from "react";
import { sectionAnchorId } from "../useSectionNav";
import { RemoteEditorFrame } from "./EditorSection";
import styles from "./EditorSection.module.css";

export default function CustomModuleSectionV2({ section, render }) {
  const body = render(section);
  if (!body) return null;
  return (
    <div id={sectionAnchorId(section?.id)} className={styles.anchor} data-ds-section={section?.id} data-testid={`ds-custom-${section?.id}`}>
      <RemoteEditorFrame kind="custom-module">{body}</RemoteEditorFrame>
    </div>
  );
}
