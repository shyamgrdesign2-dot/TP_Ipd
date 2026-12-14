/**
 * fieldFlow: Enter moves to the next field on v2 forms (ported from HMS
 * tesseract-kit/keyboard/fieldFlow.js, same rules).
 *
 * installFieldFlow() adds ONE document keydown listener (idempotent). It acts only for a control
 * inside v2 kit DOM (`[data-ipd-v2] [data-kit]`), so legacy IPD screens are untouched.
 * SectionCardForm and FormDrawer install it on mount (useFieldFlow); a custom v2 form calls
 * useFieldFlow() itself and marks its region with data-field-flow.
 *
 * Rules (shouldAdvance): plain Enter only (no modifiers, not during IME composition), from an
 * input / select / contenteditable; never from a textarea, button, checkbox, radio, file,
 * read-only input, a search box, a control with an open popup, or inside
 * [data-enter="submit"] / [data-field-flow="off"].
 * Landing (nextField): the next reachable input / select / textarea / contenteditable, or the
 * trigger of a kit date / time / select field; other buttons and links are stepped over.
 * advanceFocusFrom(el): for controls that handle Enter themselves (a picker applied by key).
 */
import { useEffect } from "react";

const HUB_KEY = "__IPD_V2_FIELD_FLOW__";
const ADVANCE_FROM = 'input, select, [contenteditable=""], [contenteditable="true"], [role="textbox"], [role="spinbutton"]';
const NON_ADVANCING = new Set(["submit", "button", "reset", "image", "checkbox", "radio", "file", "range", "color"]);
const SEARCH_HINT = /(^|[^a-z])search|filter|lookup/i;
const FOCUSABLE = [
  'input:not([type="hidden"])',
  "select",
  "textarea",
  "button",
  "a[href]",
  "[tabindex]",
  '[contenteditable=""]',
  '[contenteditable="true"]',
].join(", ");
const REGION = 'form, [data-field-flow], [role="dialog"], [role="tabpanel"], section, main, body';
const EXPLICIT_REGION = 'form, [data-field-flow], [role="dialog"], [role="tabpanel"]';
const POPUP_FIELD = '[data-kit="date-field"], [data-kit="time-field"], [data-kit="select-field"], [data-kit="picker-field"]';

const attr = (el, name) => (el?.getAttribute?.(name) ?? "").toLowerCase();
const optedOut = (el) => Boolean(el?.closest?.('[data-enter="submit"], [data-field-flow="off"]'));

function isSearchField(el) {
  if (attr(el, "type") === "search" || attr(el, "role") === "searchbox") return true;
  if (el?.closest?.('[role="search"]')) return true;
  return SEARCH_HINT.test(`${el?.getAttribute?.("placeholder") ?? ""} ${el?.getAttribute?.("aria-label") ?? ""} ${el?.getAttribute?.("name") ?? ""}`);
}

const hasOpenPopup = (el) => attr(el, "aria-expanded") === "true" || Boolean(el?.closest?.('[aria-expanded="true"]'));

function isReachable(el) {
  if (!el || el.disabled || el.type === "hidden") return false;
  if (el.getAttribute?.("tabindex") === "-1") return false;
  if (el.closest?.("[inert]") || el.getAttribute?.("aria-hidden") === "true") return false;
  const rects = el.getClientRects?.();
  return Boolean(rects && rects.length > 0);
}

export function flowRegion(from) {
  const nearest = from?.closest?.(REGION) ?? null;
  if (nearest && nearest.tagName?.toLowerCase() === "section") {
    const explicit = nearest.parentElement?.closest?.(EXPLICIT_REGION);
    if (explicit) return explicit;
  }
  return nearest ?? from?.ownerDocument?.body ?? null;
}

function isFieldButton(button) {
  const popup = attr(button, "aria-haspopup");
  if (!popup || popup === "false") return false;
  return Boolean(button.closest?.(POPUP_FIELD));
}

function isReadOnlyField(el) {
  const tag = el.tagName?.toLowerCase();
  if ((tag === "input" || tag === "textarea") && el.readOnly) return true;
  return attr(el, "aria-readonly") === "true";
}

export function nextField(from) {
  const region = flowRegion(from);
  if (!region) return null;
  const stops = Array.from(region.querySelectorAll(FOCUSABLE));
  const at = stops.indexOf(from);
  if (at === -1 || !isReachable(from)) return null;
  for (let i = at + 1; i < stops.length; i += 1) {
    const candidate = stops[i];
    if (!isReachable(candidate)) continue;
    const tag = candidate.tagName?.toLowerCase();
    if (tag === "a") continue;
    if (tag === "button") {
      if (isFieldButton(candidate)) return candidate;
      continue;
    }
    if (tag === "input" && NON_ADVANCING.has(attr(candidate, "type"))) continue;
    if (isReadOnlyField(candidate)) continue;
    return candidate;
  }
  return null;
}

export function shouldAdvance(event) {
  if (event.key !== "Enter" || event.repeat) return false;
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false;
  if (event.isComposing || event.keyCode === 229 || event.defaultPrevented) return false;
  const el = event.target;
  if (!el || typeof el.matches !== "function" || !el.matches(ADVANCE_FROM)) return false;
  const tag = el.tagName?.toLowerCase();
  if (tag === "textarea") return false;
  if (tag === "input" && NON_ADVANCING.has(attr(el, "type"))) return false;
  if (tag === "input" && el.readOnly) return false;
  if (isSearchField(el) || hasOpenPopup(el) || optedOut(el)) return false;
  return true;
}

function focusField(target) {
  target.focus?.();
  try {
    if (typeof target.select === "function" && target.tagName?.toLowerCase() === "input") target.select();
  } catch {
    /* number / date inputs refuse selection; focus was the point */
  }
}

export function advanceFocusFrom(el) {
  if (!el || optedOut(el)) return false;
  const target = nextField(el);
  if (!target) return false;
  focusField(target);
  return true;
}

export function onFieldFlowKeyDown(event) {
  if (!shouldAdvance(event)) return;
  if (!event.target.closest?.("[data-ipd-v2] [data-kit]")) return;
  const target = nextField(event.target);
  event.preventDefault();
  if (target) focusField(target);
}

export function installFieldFlow(doc = typeof document === "undefined" ? undefined : document) {
  if (!doc?.addEventListener) return null;
  if (doc[HUB_KEY]) return doc[HUB_KEY];
  const hub = { onKeyDown: onFieldFlowKeyDown };
  doc[HUB_KEY] = hub;
  doc.addEventListener("keydown", hub.onKeyDown);
  return hub;
}

export function uninstallFieldFlow(doc = typeof document === "undefined" ? undefined : document) {
  const hub = doc?.[HUB_KEY];
  if (!hub) return;
  doc.removeEventListener("keydown", hub.onKeyDown);
  delete doc[HUB_KEY];
}

/** Installs the listener on mount (idempotent; it stays for the page's life). */
export function useFieldFlow() {
  useEffect(() => {
    installFieldFlow();
  }, []);
}

export default installFieldFlow;
