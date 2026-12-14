/**
 * A doctor-defined custom module inside the v2 Progress Notes form.
 *
 * BRIDGE: the module body comes from useIpdCustomModules().renderCustomModuleSection (returned by
 * useProgressNotesController as renderCustomModuleComponent), which owns its own editor, title
 * and rename / delete behaviour. It renders unchanged; v2 only adds the section anchor so the
 * section nav can reach it, and opts it out of fieldFlow (its rich text needs Enter).
 */
import React from "react";
import { sectionAnchorId } from "../editorSections";
import styles from "./EditorSection.module.css";

export default function CustomModuleSectionV2({ section, render }) {
  const body = render(section);
  if (!body) return null;
  return (
    <div id={sectionAnchorId(section?.id)} className={styles.anchor} data-pn-section={section?.id} data-field-flow="off" data-pn-bridge="custom-module">
      {body}
    </div>
  );
}
