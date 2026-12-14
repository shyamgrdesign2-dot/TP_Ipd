/**
 * CrossrefEditorPage: the v2 page frame shared by the Cross Referral request form and the
 * consultant response form, on the kit EditorShell (the TatvaPractice form architecture rebuilt in
 * Tesseract). It replaces what the legacy remote LayoutWithMenu drew:
 *
 *   back arrow (onRequestClose)          EditorShell DS Header back (outline arrow + divider)
 *   title "Cross Referral"               header title + patient subtitle "Name (F, 18Y)"
 *   Customise (onCustomiseClick)         header tonal neutral button; folds into "More actions"
 *                                        on narrow headers
 *   mainCta { title, handler, disabled } header primary (solid, last), same label / rule / handler
 *   section menu rail (items)            EditorShell ModuleRail (scroll spy); the rail's
 *                                        onMenuItemClick is called on every section change, as legacy.
 *                                        Owner, 09-Dec-2026: the rail lists only sections that drew
 *                                        something (an empty anchor or a section that rendered null
 *                                        gets no entry), in both the request and response forms.
 *   renderHeaderSection (FilledByCard)   `strip` (kit FilledByStrip under the header)
 *   renderSection(item)                  children (one EditorSection per item, legacy order)
 *   renderBottomSection                  `bottom` (custom module footer) + `dock` (Voice AI)
 *
 * Presentation only: every handler comes from the shared controller through the parent.
 */
import React, { useLayoutEffect, useState } from "react";
import { Button } from "@dhspl-tatvacare/tesseract-ui";
import { CustomiseButton, EditorShell, OverflowMenu, SectionCardForm } from "../../kit";
import { EDITOR_ICONS, editorSectionIcon } from "./editorIcons";
import { sectionAnchorId, useSectionNav } from "./editorSections";
import styles from "./CrossrefEditorPage.module.css";

export const EDITOR_TITLE = "Cross Referral";
export const CUSTOMISE_LABEL = "Customise";

export default function CrossrefEditorPage({
  surface,
  title = EDITOR_TITLE,
  patientLine,
  onBack,
  onCustomise,
  onMenuItemClick,
  sections = [],
  strip,
  bottom,
  primary,
  dock,
  children,
}) {
  const ids = sections.map((section) => section.id).filter(Boolean);
  const nav = useSectionNav(ids);
  const goTo = (id) => {
    if (!id) return;
    if (id !== nav.activeId) onMenuItemClick?.(id);
    nav.goTo(id);
  };
  // Which sections actually drew content, read after each render (null until the first read, so the
  // first paint lists every section). State only changes when the set does, so no render loop.
  const [drawn, setDrawn] = useState(null);
  useLayoutEffect(() => {
    const next = ids
      .filter((id) => {
        const node = typeof document !== "undefined" ? document.getElementById(sectionAnchorId(id)) : null;
        return Boolean(node && node.childElementCount > 0);
      })
      .join("|");
    setDrawn((prev) => (prev === next ? prev : next));
  });
  const drawnIds = drawn === null ? null : new Set(drawn.split("|").filter(Boolean));
  const railSections = (drawnIds ? sections.filter((section) => drawnIds.has(section.id)) : sections).map((section) => ({ id: section.id, label: section.title, icon: editorSectionIcon(section) }));
  const moreItems = [{ id: "customise", label: CUSTOMISE_LABEL, icon: EDITOR_ICONS.customise, onClick: onCustomise }];

  return (
    <EditorShell
      surface={surface}
      title={title}
      subtitle={patientLine || undefined}
      onBack={onBack}
      actions={
        <>
          <CustomiseButton onClick={onCustomise} />
          {primary ? (
            <Button variant="solid" theme="primary" size="sm" onClick={primary.onClick} disabled={primary.disabled} data-cr-primary="">
              {primary.label}
            </Button>
          ) : null}
        </>
      }
      more={<OverflowMenu items={moreItems} label="More actions" />}
      sections={railSections}
      activeId={nav.activeId}
      onSelect={goTo}
      strip={strip}
      after={dock}
    >
      <SectionCardForm className={styles.form}>
        {children}
        {bottom ? (
          <div className={styles.footer} data-field-flow="off" data-cr-bridge="custom-module-footer">
            {bottom}
          </div>
        ) : null}
      </SectionCardForm>
    </EditorShell>
  );
}
