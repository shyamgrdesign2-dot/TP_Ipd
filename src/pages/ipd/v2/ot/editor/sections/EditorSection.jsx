/**
 * EditorSection: one section of the v2 OT Notes form. An anchor (section id, scroll margin under
 * the sticky editor header, watched by the section nav) around a kit FormSection (violet chip +
 * 14/20 title, 1px divider, body). Legacy CollapsibleWrapper sections were collapsible and open
 * by default when editable; FormSection keeps that (collapsible, open).
 *
 * RemoteRichTextField: a legacy remote RichTextEditWrapper used for INPUT (bridge: templates,
 * Voice AI, erase), presented as a kit Field: the 14/20 form label above it says what it is, the
 * remote header keeps only its own actions (templates, erase, microphone) on the right. It opts
 * the remote out of fieldFlow so Enter keeps inserting a new line.
 */
import React from "react";
import { Field, FormSection } from "../../../kit";
import { sectionAnchorId } from "../editorSections";
import styles from "./EditorSection.module.css";

export function RemoteRichTextField({ label, fieldId, children }) {
  return (
    <Field label={label} full kind="rich-text-field">
      <div className={styles.remote} data-field-flow="off" data-ot-bridge="rich-text" data-ot-field={fieldId}>
        {children}
      </div>
    </Field>
  );
}

export default function EditorSection({ id, title, icon, collapsible = false, actions, children }) {
  return (
    <div id={sectionAnchorId(id)} className={styles.anchor} data-ot-section={id}>
      <FormSection title={title} icon={icon} actions={actions} collapsible={collapsible}>
        <div className={styles.body}>{children}</div>
      </FormSection>
    </div>
  );
}
