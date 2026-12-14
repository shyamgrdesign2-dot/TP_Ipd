/**
 * EditorSection: one section of the v2 Progress Notes form. An anchor (<div> with the section id,
 * scroll margin under the sticky header, watched by the section nav) around a kit FormSection
 * (violet chip + 14/20 title, divider, body). Pass `bridge` when the body is a legacy remote
 * editor: the body is then wrapped in RemoteEditorFrame.
 *
 * RemoteEditorFrame: the frame for a legacy remote editor (RichTextEditWrapper, the
 * General Examination bridge). It
 *   - opts the remote out of fieldFlow (data-field-flow="off"), so Enter keeps inserting a new
 *     line in the rich text editor instead of jumping to the next field;
 *   - hides the remote header's own icon + title (the FormSection header already says it once;
 *     the remote keeps its template / erase / autofill actions on the right);
 *   - drops the remote card's shadow and puts it on the v2 field stroke.
 */
import React from "react";
import { FormSection } from "../../../kit";
import { sectionAnchorId } from "../editorSections";
import styles from "./EditorSection.module.css";

export function RemoteEditorFrame({ children, kind = "rich-text" }) {
  return (
    <div className={styles.remote} data-field-flow="off" data-pn-bridge={kind}>
      {children}
    </div>
  );
}

export default function EditorSection({ id, title, icon, bridge = false, actions, children }) {
  return (
    <div id={sectionAnchorId(id)} className={styles.anchor} data-pn-section={id}>
      <FormSection title={title} icon={icon} actions={actions}>
        {bridge ? <RemoteEditorFrame kind={bridge === true ? "rich-text" : bridge}>{children}</RemoteEditorFrame> : children}
      </FormSection>
    </div>
  );
}
