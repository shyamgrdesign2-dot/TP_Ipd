/**
 * EditorShell: the one frame for every v2 IPD form, on the TatvaPractice form architecture
 * (legacy LayoutWithMenu) rebuilt in Tesseract:
 *
 *   DS Header 52px: outline back arrow + divider, title (+ subtitle), actions on the right
 *                   (secondary CTAs, then the primary Save / Add, as legacy)
 *   body: ModuleRail of the form sections (scroll-spy) | the one scroll owner: the who-and-when
 *         band (FilledByStrip) pinned at the top of the canvas, then the section cards
 *
 * Props
 *   surface    string  ScopeRoot surface name
 *   title      node    form title ("Progress Notes")
 *   subtitle   node    optional second line
 *   onBack     fn      back handler (the form's own guard dialog)
 *   actions    node    header CTAs (DS Buttons); keep at most two visible, the rest in `more`
 *   more       node    overflow (kit OverflowMenu), shown only on narrow headers
 *   sections   [{ id, label, icon }]  the rail; omit or one item = no rail
 *   activeId, onSelect  rail state (useSectionNav)
 *   strip      node    the InfoStrip under the header
 *   readOnly   bool    marks the form read-only (data attribute for styles)
 *   children   node    section cards
 *   after      node    overlays rendered outside the scroll area (drawers, dialogs, voice dock)
 */
import React from "react";
import { Header } from "@dhspl-tatvacare/tesseract-ui";
import ScopeRoot from "./ScopeRoot";
import ModuleRail from "./ModuleRail";
import styles from "./EditorShell.module.css";

export default function EditorShell({
  surface,
  title,
  subtitle,
  onBack,
  actions,
  more,
  sections = [],
  activeId,
  onSelect,
  strip,
  readOnly = false,
  className,
  children,
  after,
}) {
  const showRail = sections.length > 1;
  return (
    <ScopeRoot
      surface={surface}
      className={[styles.shell, className].filter(Boolean).join(" ")}
      data-readonly={readOnly || undefined}
      data-rail={showRail ? "" : undefined}
    >
      <Header
        className={styles.header}
        height={52}
        back
        onBack={onBack}
        backIcon="arrow-left3"
        backIconVariant="outline"
        title={<span className={styles.title}>{title}</span>}
        subtitle={
          subtitle ? (
            <span className={styles.subtitle}>{subtitle}</span>
          ) : undefined
        }
        trailing={
          actions || more ? (
            <div className={styles.actions}>
              {actions ? (
                <div className={styles.actionsWide}>{actions}</div>
              ) : null}
              {more ? <div className={styles.actionsMore}>{more}</div> : null}
            </div>
          ) : undefined
        }
      />
      <div className={styles.body}>
        {showRail ? (
          <ModuleRail
            items={sections}
            activeId={activeId}
            onSelect={onSelect}
            label="Form sections"
          />
        ) : null}
        <main className={styles.main} data-shell-scroll="">
          {/* The who-and-when band belongs to the form canvas: pinned at its top, never over the rail. */}
          {strip ? <div className={styles.strip}>{strip}</div> : null}
          <div className={styles.content}>{children}</div>
        </main>
      </div>
      {after}
    </ScopeRoot>
  );
}
