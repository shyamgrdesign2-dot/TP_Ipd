import { useEffect } from "react";

/* A software keyboard takes a large bite out of the window; a browser chrome
   change (an address bar collapsing) takes a small one. Only the former should
   resize the drawer, so the shrink has to clear a height no toolbar reaches. */
const KEYBOARD_MIN_SHRINK_PX = 120;

/* Breathing room kept between a revealed field and the drawer body's edges. */
const REVEAL_MARGIN_PX = 16;

/* The nearest scrolling ancestor of `el` inside `panel` — the drawer body. */
const findScroller = (el, panel) => {
  for (let node = el.parentElement; node && node !== panel; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight) {
      return node;
    }
  }
  return null;
};

/**
 * Keeps a fixed, full-height drawer inside the *visible* part of the window
 * while an on-screen keyboard is open.
 *
 * Tesseract pins a side drawer with `position: fixed; top: 0; height: 100vh`,
 * which is measured against the layout viewport. iPadOS leaves that viewport
 * alone when the keyboard opens and shrinks the visual viewport instead, then
 * scrolls it to reveal the focused field. The drawer is still a full window
 * tall and still anchored to the layout viewport's top, so its header slides
 * out of sight above the screen — and because the drawer's own scroller is
 * already at the top, there is nothing left to scroll back to.
 *
 * Following `visualViewport` puts the drawer back inside what the user can
 * actually see, so its header and close button stay reachable and the body
 * scrolls over the shortened height.
 *
 * Desktop is untouched by construction: with no software keyboard the visual
 * and layout viewports match, the shrink never clears the threshold, and the
 * inline styles are never written.
 *
 * @param {boolean} active  Whether the drawer is open.
 * @param {string}  selector  CSS selector for the drawer's fixed panel.
 */
export function useKeyboardAwareDrawer(active, selector) {
  useEffect(() => {
    if (!active || typeof window === "undefined") return undefined;
    const viewport = window.visualViewport;
    if (!viewport || !selector) return undefined;

    let panel = null;
    let appliedHeight = null;
    let revealFrame = 0;
    const clear = () => {
      appliedHeight = null;
      if (!panel) return;
      panel.style.removeProperty("height");
      panel.style.removeProperty("top");
    };

    /* Shrinking the panel leaves its body at the old scroll position, so the
       field the doctor just tapped can end up below the new bottom edge. Scroll
       the body (only the body — scrollIntoView would also move the page and
       the visual viewport) so the focused field sits in the middle of it. */
    const revealFocused = () => {
      cancelAnimationFrame(revealFrame);
      revealFrame = requestAnimationFrame(() => {
        const field = document.activeElement;
        if (!panel || !field || field === document.body || !panel.contains(field)) return;
        const scroller = findScroller(field, panel);
        if (!scroller) return;
        const box = scroller.getBoundingClientRect();
        const rect = field.getBoundingClientRect();
        const outOfView =
          rect.top < box.top + REVEAL_MARGIN_PX || rect.bottom > box.bottom - REVEAL_MARGIN_PX;
        if (!outOfView) return;
        scroller.scrollTop += rect.top - box.top - (box.height - rect.height) / 2;
      });
    };

    const sync = () => {
      /* The drawer mounts through a portal, so it may not exist on the first
         pass; re-query until it does rather than caching a miss. */
      if (!panel || !panel.isConnected) panel = document.querySelector(selector);
      if (!panel) return;

      const shrunkBy = window.innerHeight - viewport.height;
      if (shrunkBy < KEYBOARD_MIN_SHRINK_PX) {
        clear();
        return;
      }
      /* `important` because index.css pins side drawers to `100dvh !important`,
         which outranks a plain inline height. dvh does not shrink for the iOS
         keyboard, so without this the panel keeps its full height and its
         bottom — and the last fields — stay behind the keyboard. */
      panel.style.setProperty("height", `${viewport.height}px`, "important");
      panel.style.setProperty("top", `${viewport.offsetTop}px`, "important");

      /* Only when the height actually changes (the keyboard opening or
         resizing), never on a plain viewport scroll — otherwise the drawer
         would fight the doctor's own scrolling. */
      if (appliedHeight !== viewport.height) {
        appliedHeight = viewport.height;
        revealFocused();
      }
    };

    /* Moving between fields with the keyboard already up does not resize
       anything, so a newly focused field has to be revealed on its own. */
    const onFocusIn = () => {
      if (appliedHeight !== null) revealFocused();
    };

    sync();
    viewport.addEventListener("resize", sync);
    /* The visual viewport scrolls on its own as the browser chases the focused
       field, so the drawer has to follow that too, not just the resize. */
    viewport.addEventListener("scroll", sync);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      viewport.removeEventListener("resize", sync);
      viewport.removeEventListener("scroll", sync);
      document.removeEventListener("focusin", onFocusIn);
      cancelAnimationFrame(revealFrame);
      clear();
    };
  }, [active, selector]);
}

export default useKeyboardAwareDrawer;
