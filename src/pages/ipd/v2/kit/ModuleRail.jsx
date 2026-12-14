/**
 * ModuleRail: the white 80px navigation rail of the IPD home pages, as one kit component for the
 * v2 patient workspace (tabs) and the v2 forms (sections). Values mirror
 * presentation/IpdSidebar.module.scss: 40px slate icon chip, 20px glyph (linear, bulk when
 * active), 11px label, blue active state with a 4px left bar.
 *
 * Props
 *   items     [{ id, label, icon, signal? }]  icon = installed Tesseract name; signal = dot
 *   activeId  string
 *   onSelect  (id) => void
 *   label     string  accessible name of the nav
 *   className string
 */
import React from "react";
import { TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import styles from "./ModuleRail.module.css";

export default function ModuleRail({ items = [], activeId, onSelect, label = "Sections", className }) {
  return (
    <nav className={[styles.rail, className].filter(Boolean).join(" ")} aria-label={label} data-kit="module-rail">
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            className={styles.item}
            data-active={active || undefined}
            aria-current={active ? "page" : undefined}
            onClick={() => onSelect?.(item.id)}
          >
            <span className={styles.chip} aria-hidden="true">
              <TPLibraryIcon name={item.icon} variant={active ? "bulk" : "linear"} size={20} />
              {item.signal ? <span className={styles.dot} /> : null}
            </span>
            <span className={styles.label}>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
