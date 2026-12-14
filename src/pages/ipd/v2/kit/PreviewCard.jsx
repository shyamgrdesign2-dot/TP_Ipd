/**
 * PreviewCard: the OUTER record cluster (one note, one assessment, one referral). Box level 1 of
 * at most 2 (SPEC.md 3). Built on the DS SectionCard:
 *   - header band (slate-50 tint, the only tinted surface in a preview) visually separated from
 *     the body by a 1px divider;
 *   - 1px slate-200 border, radius 12, NO shadow;
 *   - header row 36px: 20px bulk icon, title 16/24 semibold heading font, actions on the right
 *     (ActionGroup, collapses into a kebab when the header is narrow);
 *   - meta line (author, role, time) on its own row under the title row.
 *
 * Props
 *   title      node     required; record heading (e.g. "Progress Note", a date for day cards)
 *   icon       string   registry icon name (V2_ICONS / sectionIcon()); blue, bulk, 20px
 *   meta       node     usually <MetaLine .../>
 *   badge      node     a Tesseract Badge placed between the title and the actions
 *   actions    array    ActionGroup actions (Edit > Print > Download > More > destructive)
 *   headerEnd  node     custom right-side content instead of `actions` (rare)
 *   footer     node     footer band (rare)
 *   metaInFooter boolean  show `meta` (author, role) as a quiet footer pinned to the card bottom
 *                         instead of under the title (owner, 07-Dec-2026: timeline cards)
 *   flush      boolean  body without padding (full-bleed tables, handwritten pages)
 *   collapsible / defaultCollapsed / collapsed / onCollapsedChange   SectionCard collapse
 *   id, className, data-*, aria-*   pass through to the <section>
 *
 * @example
 *   <PreviewCard icon={V2_ICONS.progress} title="Progress Note"
 *     meta={<MetaLine author="Dr. Rao" role="Physician" time="10:30 AM" />}
 *     actions={[{ id: "print", label: "Print", icon: V2_ICONS.print, onClick }]}>
 *     <PreviewSection ...>...</PreviewSection>
 *   </PreviewCard>
 */
import React from "react";
import { SectionCard, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import ActionGroup from "./ActionGroup";
import styles from "./PreviewCard.module.css";

export default function PreviewCard({
  title,
  icon,
  meta,
  badge,
  actions,
  headerEnd,
  footer,
  metaInFooter = false,
  flush = false,
  collapsible = false,
  defaultCollapsed,
  collapsed,
  onCollapsedChange,
  className,
  children,
  ...rest
}) {
  const end =
    headerEnd ??
    (actions?.length || badge ? <ActionGroup actions={actions || []} extra={badge} /> : undefined);
  return (
    <SectionCard
      className={[styles.card, className].filter(Boolean).join(" ")}
      title={title}
      icon={icon ? <TPLibraryIcon name={icon} variant="bulk" size={20} /> : undefined}
      tone="neutral"
      headerFill="none"
      bordered
      divided
      headerActions={end}
      headerExtra={!metaInFooter && meta ? meta : undefined}
      footer={
        metaInFooter && meta ? (
          <div className={styles.metaFooter} data-kit="meta-footer">
            {meta}
            {footer}
          </div>
        ) : (
          footer
        )
      }
      collapsible={collapsible}
      defaultCollapsed={defaultCollapsed}
      collapsed={collapsed}
      onCollapsedChange={onCollapsedChange}
      data-kit="preview-card"
      data-flush={flush || undefined}
      {...rest}
    >
      {children}
    </SectionCard>
  );
}
