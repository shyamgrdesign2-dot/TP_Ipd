/**
 * OverflowMenu: a kebab (or any trigger) that opens a list of actions in a portal popover.
 *
 * tesseract-ui 1.0.6 ships the Menu TYPES but not the component, so this is the kit stand-in,
 * built from Tesseract Button + TPLibraryIcon + CSS Modules. Replace its internals with the DS
 * Menu when the package ships it; the props stay.
 *
 * Props
 *   items        [{ id, label, icon?, onClick, disabled?, danger?, hidden? }]  menu order is
 *                the order given; keep destructive items last (danger renders red)
 *   label        string  trigger aria-label + tooltip, default "More actions"
 *   triggerIcon  string  default V2_ICONS.more (rendered vertical)
 *   theme        trigger theme, default "primary" (kebab = tonal blue, linear dots; owner 07-Dec-2026)
 *   align        "end" | "start"  default "end"
 *
 * Keyboard: Enter / Space / ArrowDown opens and focuses the first item; ArrowUp / ArrowDown /
 * Home / End move; Escape closes and returns focus to the trigger; Tab closes.
 */
import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import ActionIcon from "./ActionIcon";
import { KebabGlyph } from "./Glyphs";
import { V2_ICONS } from "./icons";
import { scopeRootClassName } from "./ScopeRoot";
import styles from "./OverflowMenu.module.css";

const GAP = 6;

export default function OverflowMenu({
  items = [],
  label = "More actions",
  triggerIcon = V2_ICONS.more,
  theme = "primary",
  align = "end",
  className,
}) {
  const visible = items.filter((item) => item && !item.hidden);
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
    let left = align === "end" ? rect.right - width : rect.left;
    left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
    setPos({ top, left });
  }, [align]);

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

  if (!visible.length) return null;

  return (
    <>
      <ActionIcon
        ref={triggerRef}
        icon={triggerIcon}
        label={label}
        theme={theme}
        glyph={triggerIcon === V2_ICONS.more ? <KebabGlyph /> : undefined}
        iconVariant="linear"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        data-open={open || undefined}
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
              data-ipd-v2="menu"
              style={{ top: pos.top, left: pos.left }}
              onKeyDown={onMenuKeyDown}
            >
              {visible.map((item) => (
                <button
                  key={item.id || item.label}
                  type="button"
                  role="menuitem"
                  className={styles.item}
                  data-danger={item.danger || undefined}
                  disabled={item.disabled}
                  onClick={() => {
                    close(true);
                    item.onClick?.();
                  }}
                >
                  {item.icon ? <TPLibraryIcon name={item.icon} variant="linear" size={16} /> : null}
                  <span className={styles.itemLabel}>{item.label}</span>
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
