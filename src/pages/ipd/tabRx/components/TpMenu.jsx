import React, {
  cloneElement,
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import "./TpMenu.scss";

// Action menu with the Tesseract Menu API (Menu / MenuTrigger / MenuContent /
// MenuItem). The vendored tesseract-ui 1.0.6 ships only the Menu types, not the
// component, so this stands in with the same props and Tesseract styling. Swap the
// imports to "@dhspl-tatvacare/tesseract-ui" once the package exports it.

const MenuCtx = createContext(null);

export const Menu = ({ children, open: openProp, onOpenChange }) => {
  const [openState, setOpenState] = useState(false);
  const controlled = openProp !== undefined;
  const open = controlled ? openProp : openState;
  const triggerRef = useRef(null);
  const setOpen = useCallback(
    (next) => {
      if (!controlled) setOpenState(next);
      onOpenChange?.(next);
    },
    [controlled, onOpenChange]
  );
  return <MenuCtx.Provider value={{ open, setOpen, triggerRef }}>{children}</MenuCtx.Provider>;
};

// Forwards the ref and any props (e.g. a wrapping Tooltip's hover/focus handlers)
// onto the trigger element, merging event handlers.
export const MenuTrigger = forwardRef(({ asChild, children, ...rest }, forwardedRef) => {
  const ctx = useContext(MenuCtx);
  const child = asChild ? React.Children.only(children) : null;
  const childProps = child?.props || {};
  const setRefs = (node) => {
    ctx.triggerRef.current = node;
    [forwardedRef, child?.ref].forEach((r) => {
      if (typeof r === "function") r(node);
      else if (r) r.current = node;
    });
  };
  const merged = { ...rest };
  // Chain any handler both the wrapper and the child define.
  Object.keys(rest).forEach((k) => {
    if (/^on[A-Z]/.test(k) && typeof childProps[k] === "function" && typeof rest[k] === "function") {
      merged[k] = (e) => {
        childProps[k](e);
        rest[k](e);
      };
    }
  });
  const props = {
    ...merged,
    ref: setRefs,
    "aria-haspopup": "menu",
    "aria-expanded": ctx.open,
    onClick: (e) => {
      childProps.onClick?.(e);
      rest.onClick?.(e);
      if (e.defaultPrevented) return;
      e.stopPropagation();
      ctx.setOpen(!ctx.open);
    },
    onKeyDown: (e) => {
      childProps.onKeyDown?.(e);
      rest.onKeyDown?.(e);
      if (e.key === "ArrowDown" && !ctx.open) {
        e.preventDefault();
        ctx.setOpen(true);
      }
    },
  };
  if (asChild) return cloneElement(child, props);
  return (
    <button type="button" {...props}>
      {children}
    </button>
  );
});
MenuTrigger.displayName = "MenuTrigger";

export const MenuContent = ({ children, side = "bottom", align = "start", className = "", onClick, sideOffset = 6 }) => {
  const ctx = useContext(MenuCtx);
  const panelRef = useRef(null);
  const [pos, setPos] = useState(null);

  useLayoutEffect(() => {
    if (!ctx.open) return undefined;
    const place = () => {
      const t = ctx.triggerRef.current?.getBoundingClientRect();
      const p = panelRef.current;
      if (!t || !p) return;
      const w = p.offsetWidth;
      const h = p.offsetHeight;
      let top = side === "top" ? t.top - h - sideOffset : t.bottom + sideOffset;
      if (side === "bottom" && top + h > window.innerHeight - 8) top = t.top - h - sideOffset;
      if (side === "top" && top < 8) top = t.bottom + sideOffset;
      let left = align === "end" ? t.right - w : align === "center" ? t.left + t.width / 2 - w / 2 : t.left;
      left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
      setPos({ top: Math.max(8, top), left });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [ctx.open, ctx.triggerRef, side, align, sideOffset]);

  useEffect(() => {
    if (!ctx.open) return undefined;
    const onDown = (e) => {
      if (panelRef.current?.contains(e.target) || ctx.triggerRef.current?.contains(e.target)) return;
      ctx.setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        ctx.setOpen(false);
        ctx.triggerRef.current?.focus?.();
        return;
      }
      if (e.key === "Tab") {
        // The panel is portaled to <body>: Tab would leave it open behind the focus.
        e.preventDefault();
        ctx.setOpen(false);
        ctx.triggerRef.current?.focus?.();
        return;
      }
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
      const items = [...(panelRef.current?.querySelectorAll('[role="menuitem"]:not([aria-disabled="true"])') || [])];
      if (!items.length) return;
      e.preventDefault();
      const i = items.indexOf(document.activeElement);
      let next;
      if (e.key === "Home") next = 0;
      else if (e.key === "End") next = items.length - 1;
      else next = e.key === "ArrowDown" ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
      items[next].focus();
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [ctx]);

  // Opening moves focus to the first item, so arrows, Enter and Esc work right away.
  useEffect(() => {
    if (!ctx.open) return undefined;
    const id = requestAnimationFrame(() => {
      panelRef.current?.querySelector('[role="menuitem"]:not([aria-disabled="true"])')?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [ctx.open]);

  if (!ctx.open) return null;
  return createPortal(
    <div
      ref={panelRef}
      role="menu"
      className={`tp-menu ${className}`}
      style={pos ? { top: pos.top, left: pos.left } : { visibility: "hidden", top: 0, left: 0 }}
      onClick={onClick}
    >
      {children}
    </div>,
    document.body
  );
};

export const MenuItem = ({ children, onSelect, disabled = false, className = "", danger = false }) => {
  const ctx = useContext(MenuCtx);
  return (
    <button
      type="button"
      role="menuitem"
      aria-disabled={disabled || undefined}
      disabled={disabled}
      className={`tp-menu__item ${danger ? "is-danger" : ""} ${className}`}
      onClick={(e) => {
        e.stopPropagation();
        if (disabled) return;
        onSelect?.(e);
        ctx?.setOpen(false);
      }}
    >
      {children}
    </button>
  );
};

export default Menu;
