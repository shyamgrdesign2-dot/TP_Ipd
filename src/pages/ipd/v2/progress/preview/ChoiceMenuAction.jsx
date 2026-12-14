/**
 * ChoiceMenuAction: a blue tonal icon action that either runs at once or, when `choices` are
 * given, opens a small menu to pick a version first (the Written | Digital chooser of the legacy
 * VersionChoiceMenu: heading, one row per choice with its hint, disabled rows explained by
 * their hint). Built from the kit ActionIcon + Tesseract icons + CSS Modules, because the kit
 * OverflowMenu has no heading or hint line and rotates its trigger icon.
 * Candidate for the kit (reported as promote_to_kit).
 *
 * Props
 *   icon      string   trigger icon (registry name)
 *   label     string   trigger tooltip + aria-label
 *   heading   string   menu heading ("Print", "Download PDF")
 *   choices   [{ key, label, hint, icon, disabled }] | null   null / [] = act immediately
 *   onSelect  fn(choiceKey | undefined)
 *   disabled  boolean
 *
 * Parity with VersionChoiceMenu: without choices the click calls onSelect() with no argument;
 * with choices a disabled row does nothing and an enabled row calls onSelect(key) on the next
 * tick, after the menu has closed (legacy setTimeout 0, keeps the UI clickable during print).
 */
import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import { ActionIcon, scopeRootClassName } from "../../kit";
import styles from "./ChoiceMenuAction.module.css";

const GAP = 6;

export default function ChoiceMenuAction({ icon, label, heading, choices, onSelect, disabled = false }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const menuId = useId();
  const headingId = useId();
  const hasChoices = Array.isArray(choices) && choices.length > 0;

  const close = useCallback((returnFocus = true) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus?.();
  }, []);

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = menuRef.current?.offsetWidth || 0;
    const height = menuRef.current?.offsetHeight || 0;
    let top = rect.bottom + GAP;
    if (height && top + height > window.innerHeight - 8 && rect.top - GAP - height > 8) {
      top = rect.top - GAP - height;
    }
    const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
    setPos({ top, left });
  }, []);

  useLayoutEffect(() => {
    if (!open) return undefined;
    place();
    menuRef.current?.querySelector('[role="menuitem"]:not([aria-disabled="true"])')?.focus?.();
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
    const list = Array.from(menuRef.current?.querySelectorAll('[role="menuitem"]') || []);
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
    }
  };

  if (!hasChoices) {
    return <ActionIcon icon={icon} label={label} disabled={disabled} onClick={() => onSelect?.()} />;
  }

  return (
    <>
      <ActionIcon
        ref={triggerRef}
        icon={icon}
        label={label}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        data-open={open || undefined}
        className={styles.trigger}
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
              aria-labelledby={headingId}
              className={`${scopeRootClassName} ${styles.menu}`}
              data-ipd-v2="menu"
              style={{ top: pos.top, left: pos.left }}
              onKeyDown={onMenuKeyDown}
            >
              <h6 className={styles.heading} id={headingId}>
                {heading}
              </h6>
              {choices.map((choice) => (
                <button
                  key={choice.key}
                  type="button"
                  role="menuitem"
                  className={styles.item}
                  aria-disabled={choice.disabled ? "true" : undefined}
                  data-disabled={choice.disabled || undefined}
                  onClick={() => {
                    if (choice.disabled) return;
                    close(true);
                    setTimeout(() => onSelect?.(choice.key), 0);
                  }}
                >
                  {choice.icon ? (
                    <span className={styles.icon} aria-hidden="true">
                      <TPLibraryIcon name={choice.icon} variant="linear" size={20} />
                    </span>
                  ) : null}
                  <span className={styles.text}>
                    <span className={styles.label}>{choice.label}</span>
                    {choice.hint ? <span className={styles.hint}>{choice.hint}</span> : null}
                  </span>
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
