/**
 * EditorSection: one top-level section of the v2 Discharge Summary form (Patient Information,
 * Diagnosis & Surgery, Patient History, Physical Examination, Functional Assessment, Course in
 * Hospital, OT Notes, Discharge Notes, Discharge Advice, Follow Up).
 * Legacy: the remote CollapsibleWrapper (title, dark section icon, collapsible, open by default).
 * v2: an anchor watched by the section nav around a kit FormSection (violet chip + 14/20 title,
 * 1px divider, body), collapsible exactly when legacy was, open by default.
 *
 * Inside a section the parts are stacked with dashed dividers (SPEC.md 3: inner parts are not
 * boxed again); a part only gets its own heading when it needs one.
 *
 * RemoteEditorFrame: the frame around a legacy remote editor or a bridged clinical part
 * (RichTextEditWrapper, the domain pickers, assessment sub-sections). It opts the bridge out of
 * fieldFlow (Enter keeps inserting a line in rich text), drops remote shadows and puts the
 * remote card on the v2 field stroke. `bareWrapper` flattens a bridged part's own remote
 * CollapsibleWrapper (its header goes: the FormSection already carries the title and toggle).
 * `hideWhenEmpty` hides the whole section when the bridge renders nothing (the legacy part
 * returned null, so legacy showed no section).
 */
import React, { Children } from "react";
import { FormSection } from "../../../kit";
import { sectionAnchorId } from "../useSectionNav";
import styles from "./EditorSection.module.css";

export function RemoteEditorFrame({ children, kind = "rich-text", bareWrapper = false }) {
  return (
    <div className={styles.remote} data-field-flow="off" data-ds-bridge={kind} data-bare-wrapper={bareWrapper || undefined}>
      {children}
    </div>
  );
}

/** Parts of a section, dashed hairline between them (empty parts drop out, legacy returned null). */
export function SectionParts({ children }) {
  const parts = Children.toArray(children).filter(Boolean);
  if (!parts.length) return null;
  return (
    <div className={styles.parts} data-kit-parts="">
      {parts.map((part, index) => (
        <div key={part.key ?? index} className={styles.part}>
          {part}
        </div>
      ))}
    </div>
  );
}

/** A plain sub heading for a part that has no remote header of its own. */
export function PartHeading({ children }) {
  return <h3 className={styles.partHeading}>{children}</h3>;
}

export default function EditorSection({ id, title, icon, collapsible = true, actions, testId, hideWhenEmpty = false, children }) {
  return (
    <div
      id={sectionAnchorId(id)}
      className={styles.anchor}
      data-ds-section={id}
      data-testid={testId || id}
      data-hide-empty={hideWhenEmpty || undefined}
    >
      <FormSection title={title} icon={icon} actions={actions} collapsible={collapsible} defaultCollapsed={false}>
        {children}
      </FormSection>
    </div>
  );
}
