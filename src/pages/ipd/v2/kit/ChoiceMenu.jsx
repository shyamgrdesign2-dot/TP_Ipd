/**
 * ChoiceMenu (kit; promoted by the integrator from the identical consultant / ot / crossref
 * preview copies, crossref's superset with `danger` items).
 *
 * ChoiceMenu: an icon-only action (kit ActionIcon) that opens a small menu of sectioned choices
 * in a portal popover. Built for the per-record Print / Download "Written | Digital" choice
 * (legacy tabRx VersionChoiceMenu: heading, options with a hint line, disabled options) and for
 * the narrow-header kebab that has to carry those choices too. The kit OverflowMenu has no
 * headings, hints or nested choices.
 *
 * Props
 *   icon       string  registry icon name of the trigger
 *   label      string  trigger tooltip + aria-label (and the menu's accessible name)
 *   theme      trigger theme, default "primary" (blue tonal); the kebab passes "neutral"
 *   kebab      boolean rotate the trigger icon (3-dots-more reads vertical)
 *   sections   [{ id, heading?, items: [{ id, label, hint?, icon?, disabled?, danger?, onSelect }] }]
 *
 * Selecting an item closes the menu first and runs `onSelect` on the next tick (legacy
 * VersionChoiceMenu does the same so heavy print work never blocks the menu from unmounting).
 * Keyboard: Enter / Space / ArrowDown open; ArrowUp / ArrowDown / Home / End move; Escape closes
 * and returns focus to the trigger; Tab closes.
 */
import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import { KebabGlyph } from "./Glyphs";
import ActionIcon from "./ActionIcon";
import { scopeRootClassName } from "./ScopeRoot";
import styles from "./ChoiceMenu.module.css";

const GAP = 6;

export default function ChoiceMenu({ icon, label, theme = "primary", kebab = false, sections = [], className }) {
  const visibleSections = sections.filter((section) => section && section.items?.length);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const menuId = useId();

  const close = useCallback((returnFocus = true) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus?.();
  }, []);

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = menu?.offsetWidth || 0;
    const height = menu?.offsetHeight || 0;
    let top = rect.bottom + GAP;
    if (height && top + height > window.innerHeight - 8 && rect.top - GAP - height > 8) {
      top = rect.top - GAP - height;
    }
    let left = rect.right - width;
    left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
    setPos({ top, left });
  }, []);

  useLayoutEffect(() => {
    if (!open) return undefined;
    place();
    const first = menuRef.current?.querySelector('[role="menuitem"]:not([disabled])');
    first?.focus?.();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, place]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event) => {
      if (menuRef.current?.contains(event.target) || triggerRef.current?.contains(event.target)) return;
      close(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
    };
  }, [open, close]);

  const onMenuKeyDown = (event) => {
    const list = Array.from(menuRef.current?.querySelectorAll('[role="menuitem"]:not([disabled])') || []);
    const at = list.indexOf(document.activeElement);
    if (event.key === "Escape") {
      event.preventDefault();
      close(true);
    } else if (event.key === "Tab") {
      close(false);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      list[(at + 1) % list.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      list[(at - 1 + list.length) % list.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      list[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      list[list.length - 1]?.focus();
    }
  };

  if (!visibleSections.length) return null;

  return (
    <>
      <ActionIcon
        ref={triggerRef}
        icon={icon}
        label={label}
        theme={theme}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        data-open={open || undefined}
        data-kebab={kebab || undefined}
        glyph={kebab ? <KebabGlyph /> : undefined}
        className={[styles.trigger, className].filter(Boolean).join(" ")}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      />
      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={menuRef}
              id={menuId}
              role="menu"
              aria-label={label}
              className={`${scopeRootClassName} ${styles.menu}`}
              data-ipd-v2="choice-menu"
              style={{ top: pos.top, left: pos.left }}
              onKeyDown={onMenuKeyDown}
            >
              {visibleSections.map((section, index) => (
                <div
                  key={section.id || index}
                  role="group"
                  aria-label={section.heading || undefined}
                  className={styles.section}
                  data-divided={index > 0 || undefined}
                >
                  {section.heading ? (
                    <p className={styles.heading} aria-hidden="true">
                      {section.heading}
                    </p>
                  ) : null}
                  {section.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      className={styles.item}
                      disabled={item.disabled}
                      data-danger={item.danger || undefined}
                      onClick={() => {
                        if (item.disabled) return;
                        close(true);
                        setTimeout(() => item.onSelect?.(), 0);
                      }}
                    >
                      {item.icon ? (
                        <span className={styles.itemIcon} aria-hidden="true">
                          <TPLibraryIcon name={item.icon} variant="linear" size={18} />
                        </span>
                      ) : null}
                      <span className={styles.itemText}>
                        <span className={styles.itemLabel}>{item.label}</span>
                        {item.hint ? <span className={styles.itemHint}>{item.hint}</span> : null}
                      </span>
                    </button>
                  ))}
                </div>
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
