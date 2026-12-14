/**
 * focusFirstError / useErrorFocus: after a failed save, take the user to the first problem
 * (ported from HMS tesseract-kit/form/focusFirstError.js).
 *
 * focusFirstError(root = document, { count })
 *   Finds, in DOM order inside `root`, the first of: [aria-invalid="true"], a control inside a
 *   kit Field marked data-invalid, or a screen's own [data-error-anchor]; scrolls it into view
 *   (no smooth scroll under prefers-reduced-motion), focuses it and announces
 *   "{n} fields need attention. First: {label}". Returns the focused element or null.
 *
 * useErrorFocus(errors, submitCount, { root })
 *   Calls focusFirstError once per failed submit (submitCount went up and errors has a truthy
 *   entry). Validation itself stays in the controller, unchanged.
 */
import { useEffect, useLayoutEffect, useRef } from "react";
import { announce } from "./announce";

const SELECTOR = [
  '[aria-invalid="true"]',
  "[data-invalid] input",
  "[data-invalid] textarea",
  "[data-invalid] button",
  "[data-error-anchor]",
].join(", ");

const FIELD = '[data-kit$="field"], [data-invalid], [data-error-anchor]';

function usable(el) {
  if (!el || el.disabled === true) return false;
  if (el.closest?.('[inert], [aria-hidden="true"]')) return false;
  if (el.getAttribute?.("type") === "hidden") return false;
  return true;
}

const textOf = (el) => String(el?.textContent || "").replace(/\*/g, "").replace(/\s+/g, " ").trim();

export function fieldLabel(el) {
  if (!el) return "";
  const doc = el.ownerDocument || document;
  const aria = el.getAttribute?.("aria-label");
  if (aria) return aria.trim();
  const labelledBy = el.getAttribute?.("aria-labelledby");
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => textOf(doc.getElementById(id)))
      .filter(Boolean)
      .join(" ");
    if (text) return text;
  }
  if (el.id) {
    const forLabel = doc.querySelector(`label[for="${window.CSS?.escape ? window.CSS.escape(el.id) : el.id}"]`);
    if (forLabel) return textOf(forLabel);
  }
  const field = el.closest?.(FIELD);
  const own = field?.querySelector?.("label, legend");
  if (own) return textOf(own);
  return el.getAttribute?.("data-error-anchor") || el.getAttribute?.("name") || "";
}

export function invalidFields(root = typeof document === "undefined" ? null : document) {
  if (!root?.querySelectorAll) return [];
  const seen = new Set();
  const out = [];
  root.querySelectorAll(SELECTOR).forEach((el) => {
    if (!usable(el)) return;
    const owner = el.closest?.(FIELD) || el;
    if (seen.has(owner)) return;
    seen.add(owner);
    out.push(el);
  });
  return out;
}

const reducedMotion = () => {
  try {
    return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
  } catch {
    return false;
  }
};

export function focusFirstError(root = typeof document === "undefined" ? null : document, { count } = {}) {
  const fields = invalidFields(root);
  const first = fields[0];
  if (!first) return null;
  if (typeof first.scrollIntoView === "function") {
    first.scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
  }
  if (first.hasAttribute?.("data-error-anchor") && !first.hasAttribute("tabindex") && !first.matches?.("input, button, select, textarea, a[href]")) {
    first.setAttribute("tabindex", "-1");
  }
  first.focus?.({ preventScroll: true });
  const n = Number(count) > 0 ? Number(count) : fields.length;
  const label = fieldLabel(first);
  const head = n === 1 ? "1 field needs attention." : `${n} fields need attention.`;
  announce(label ? `${head} First: ${label}` : head, { politeness: "assertive" });
  return first;
}

const errorCount = (errors) => {
  if (!errors) return 0;
  if (Array.isArray(errors)) return errors.filter(Boolean).length;
  if (typeof errors === "object") return Object.values(errors).filter(Boolean).length;
  return errors ? 1 : 0;
};

export function useErrorFocus(errors, submitCount, { root } = {}) {
  const latest = useRef({ errors, root });
  useLayoutEffect(() => {
    latest.current = { errors, root };
  });
  const handled = useRef(submitCount);
  useEffect(() => {
    if (!submitCount || submitCount === handled.current) return undefined;
    const run = () => {
      handled.current = submitCount;
      const { errors: current, root: scope } = latest.current;
      const n = errorCount(current);
      if (n) focusFirstError(scope?.current || document, { count: n });
    };
    if (typeof requestAnimationFrame !== "function") {
      run();
      return undefined;
    }
    const id = requestAnimationFrame(run);
    return () => cancelAnimationFrame(id);
  }, [submitCount]);
}

export default focusFirstError;
