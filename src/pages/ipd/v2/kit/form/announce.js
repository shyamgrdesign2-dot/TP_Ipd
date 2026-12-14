/**
 * announce(message, { politeness }): reads a change out to screen readers through one shared,
 * visually hidden live region pair on <body> (ported from HMS tesseract-kit/feedback/announce).
 * The text is cleared and set on the next tick so the same sentence is announced again.
 */
const REGION_ATTR = "data-ipd-v2-announcer";

function region(politeness) {
  if (typeof document === "undefined" || !document.body) return null;
  const kind = politeness === "assertive" ? "assertive" : "polite";
  let node = document.querySelector(`[${REGION_ATTR}="${kind}"]`);
  if (node) return node;
  node = document.createElement("div");
  node.setAttribute(REGION_ATTR, kind);
  node.setAttribute("role", kind === "assertive" ? "alert" : "status");
  node.setAttribute("aria-live", kind);
  node.setAttribute("aria-atomic", "true");
  node.style.cssText =
    "position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;";
  document.body.appendChild(node);
  return node;
}

export function announce(message, { politeness = "polite" } = {}) {
  const text = String(message || "").trim();
  if (!text) return;
  const node = region(politeness);
  if (!node) return;
  node.textContent = "";
  setTimeout(() => {
    node.textContent = text;
  }, 30);
}

export default announce;
