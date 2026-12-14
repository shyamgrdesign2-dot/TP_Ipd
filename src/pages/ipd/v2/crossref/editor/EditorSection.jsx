/**
 * EditorSection: one section of the v2 Cross Referral forms. An anchor (<div> with the section id,
 * scroll margin under the sticky header, watched by the section nav) around a kit FormSection
 * (violet chip + 14/20 title, divider, body).
 *
 * RemoteEditorFrame: the frame for a legacy remote rich text editor (RichTextEditWrapper). It
 *   - opts the remote out of fieldFlow (data-field-flow="off"), so Enter keeps inserting a new
 *     line in the editor instead of jumping to the next field;
 *   - hides the remote header's own icon + title when the FormSection header already says it
 *     (`hideTitle`); otherwise keeps it as the sub label (Additional Remarks inside the
 *     "Additional Remarks & Follow Up" section);
 *   - drops the remote card's shadow and puts it on the v2 field stroke.
 * SectionAnchor: the same anchor with no card (a section legacy left empty, or a custom module
 * that draws its own card).
 */
import React from "react";
import { FormSection } from "../../kit";
import { sectionAnchorId } from "./editorSections";
import styles from "./EditorSection.module.css";

export function RemoteEditorFrame({ children, hideTitle = true, kind = "rich-text" }) {
  return (
    <div className={styles.remote} data-field-flow="off" data-cr-bridge={kind} data-hide-title={hideTitle || undefined}>
      {children}
    </div>
  );
}

export function SectionAnchor({ id, children, ...rest }) {
  return (
    <div id={sectionAnchorId(id)} className={styles.anchor} data-cr-section={id} {...rest}>
      {children}
    </div>
  );
}

/* `collapsible`: the legacy CollapsibleWrapper toggle (open by default), only where legacy had one. */
export default function EditorSection({ id, title, icon, subtitle, actions, collapsible = false, children }) {
  return (
    <SectionAnchor id={id}>
      <FormSection title={title} icon={icon} subtitle={subtitle} actions={actions} collapsible={collapsible} defaultCollapsed={false}>
        {children}
      </FormSection>
    </SectionAnchor>
  );
}
