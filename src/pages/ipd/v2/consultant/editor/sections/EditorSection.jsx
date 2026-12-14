/**
 * EditorSection: one section of the v2 Consultant Notes form. An anchor (section id, scroll margin
 * under the sticky header, watched by the section nav) around a kit FormSection (violet chip +
 * 14/20 title, 1px divider, body). Pass `bridge` when the body is a legacy component:
 *   "rich-text"    remote RichTextEditWrapper (Clinical Assessment & Plan, Additional Remarks)
 *   "examination"  CNExaminationSection (a RichTextEditWrapper with the finding radios inside)
 *   "fluid"        FluidBalanceSection (remote CollapsibleWrapper; the FormSection collapses it)
 *   "picker"       medicine / lab search boxes (MedicationsBox, InvestigationBox and the tab variants);
 *                  their own header row stays as the box toolbar (only its legacy icon is hidden)
 * The bridge frame opts the body out of fieldFlow (Enter stays with the remote editor), drops the
 * remote card shadow and hides the remote header's own icon + title, so the title is said once.
 * The remote keeps every action of its header (templates, erase, autofill, Voice AI, switches).
 */
import React from "react";
import { FormSection } from "../../../kit";
import { sectionAnchorId } from "../editorSections";
import styles from "./EditorSection.module.css";

export function BridgeFrame({ children, kind = "rich-text" }) {
  return (
    <div className={styles.bridge} data-field-flow="off" data-cn-bridge={kind}>
      {children}
    </div>
  );
}

export default function EditorSection({ id, title, icon, bridge = false, collapsible = false, actions, children }) {
  return (
    <div id={sectionAnchorId(id)} className={styles.anchor} data-cn-section={id}>
      <FormSection title={title} icon={icon} actions={actions} collapsible={collapsible} defaultCollapsed={false}>
        {bridge ? <BridgeFrame kind={bridge === true ? "rich-text" : bridge}>{children}</BridgeFrame> : children}
      </FormSection>
    </div>
  );
}
