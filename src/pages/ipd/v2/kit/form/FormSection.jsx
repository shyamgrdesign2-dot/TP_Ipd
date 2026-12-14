/**
 * SectionCardForm / FormSection: sectioned clinical forms on the DS RxPadSection, the same
 * section shell the VoiceRx Rx pad uses (owner, 07-Dec-2026: "Chief Complaint is a section like
 * Symptoms there").
 *
 * FormSection anatomy (SPEC.md 19):
 *   - RxPadSection header: 32px chip with a 24px violet-500 bulk icon, title 16/24 semibold,
 *     header actions on the right (DS tonal neutral sm icon buttons), the collapse chevron on the
 *     left when collapsible. Its default Repeat / Template / Save / Clear set is OFF: in IPD the
 *     remote rich-text editor owns those actions.
 *   - v2 skin on top (FormSection.module.css): compact HMS padding, a neutral stroke that fades on
 *     the left and right edges, and the soft violet glow at the header.
 *
 * <SectionCardForm>  the vertical stack (gap = --v2-space-tight); also the fieldFlow region
 * <FormSection title subtitle icon collapsible defaultCollapsed actions columns footer id>
 *     columns 1-4 wraps children in a FieldGrid. Keep legacy section order and titles.
 *     `collapsed` / `onCollapsedChange` are accepted for API compatibility; RxPadSection is
 *     uncontrolled (defaultCollapsed), and no v2 form controls it.
 */
import React from "react";
import { RxPadSection } from "@dhspl-tatvacare/tesseract-ui";
import { FieldGrid } from "./Field";
import { useFieldFlow } from "./fieldFlow";
import styles from "./FormSection.module.css";

export function SectionCardForm({ children, className, ...rest }) {
  useFieldFlow();
  return (
    <div className={[styles.stack, className].filter(Boolean).join(" ")} data-kit="section-card-form" data-field-flow="" {...rest}>
      {children}
    </div>
  );
}

export function FormSection({
  title,
  subtitle,
  icon,
  collapsible = false,
  defaultCollapsed = false,
  collapsed,
  onCollapsedChange,
  actions,
  columns,
  footer,
  children,
  className,
  ...rest
}) {
  return (
    <RxPadSection
      className={[styles.section, className].filter(Boolean).join(" ")}
      title={title}
      subtitle={subtitle || undefined}
      icon={icon ? `bulk/${icon}` : "bulk/document-text"}
      iconColor="var(--tesseract-violet-500)"
      showRepeat={false}
      showTemplate={false}
      showSave={false}
      showClear={false}
      headerActions={actions || null}
      collapsible={collapsible}
      defaultCollapsed={defaultCollapsed}
      data-kit="form-section"
      {...rest}
    >
      <>
        {columns ? <FieldGrid columns={columns}>{children}</FieldGrid> : children}
        {footer ? <div className={styles.footer}>{footer}</div> : null}
      </>
    </RxPadSection>
  );
}

export default FormSection;
