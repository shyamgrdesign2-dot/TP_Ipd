/**
 * EditorSection: one top-level section of the v2 Admission Assessment form (Basic Info, Physical
 * Examination, Functional Assessment, Provisional Diagnosis, Treatment Plan, Additional Notes).
 * Legacy: the remote CollapsibleWrapper (title, dark section icon, collapsible while editable,
 * open by default). v2: an anchor watched by the section nav around a kit FormSection (violet
 * chip + 14/20 title, 1px divider, body), collapsible exactly when legacy was, open by default.
 *
 * Inside a section the parts are stacked with dashed dividers (SPEC.md 3: inner parts are not
 * boxed again); a part only gets its own header when it needs one.
 *
 * RemoteEditorFrame: the frame around a legacy remote editor (RichTextEditWrapper and the domain
 * pickers that render inside it). It opts the remote out of fieldFlow (Enter keeps inserting a
 * line in the rich text editor), drops the remote card's shadow and puts it on the v2 field stroke.
 * `hideTitle` hides the remote header's own icon + title when the FormSection already says it.
 */
import React, { Children } from "react";
import { FormSection } from "../../../kit";
import { sectionAnchorId } from "../useSectionNav";
import styles from "./EditorSection.module.css";

export function RemoteEditorFrame({ children, kind = "rich-text", hideTitle = false }) {
  return (
    <div className={styles.remote} data-field-flow="off" data-aa-bridge={kind} data-hide-title={hideTitle || undefined}>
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

/** A plain sub heading for a part that has no remote header of its own (Vitals). */
export function PartHeading({ children }) {
  return <h3 className={styles.partHeading}>{children}</h3>;
}

export default function EditorSection({ id, title, icon, collapsible = true, actions, testId, children }) {
  return (
    <div id={sectionAnchorId(id)} className={styles.anchor} data-aa-section={id} data-testid={testId || id}>
      <FormSection title={title} icon={icon} actions={actions} collapsible={collapsible} defaultCollapsed={false}>
        {children}
      </FormSection>
    </div>
  );
}
