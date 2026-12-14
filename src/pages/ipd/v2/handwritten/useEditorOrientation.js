/**
 * Orientation-responsive Stylus editor (owner, 09-Dec-2026: the whole page works in portrait and
 * landscape, like Procreate).
 *
 *   portrait   the screen is taller than wide (page padding follows it).
 *   compact    portrait, or too narrow for the full header: Save written and Digitize & Save fold
 *              into one split "Save" button. Letterhead stays an icon.
 *
 * The pen toolbar stays where the doctor put it (owner, 09-Dec-2026): rotating or resizing never
 * re-docks it or flips it between horizontal and vertical. The only correction: when a rotation or
 * resize leaves it partly off-screen, it is nudged back inside the screen, same orientation.
 *
 * The canvas Toolbar (never edited) reads its layout once on mount from the session view memory
 * key `editor:toolbar` ({ position, orientation, minimized }). To nudge it, this hook writes that
 * key and bumps `toolbarKey`; the editor passes the key to TabRxCanvas, which remounts only the
 * Toolbar. Tool settings, undo history and ink live in the canvas, so nothing is lost.
 */
import { useEffect, useRef, useState } from "react";
import { readView, writeView } from "../../tabRx/utils/viewMemory";

export const PORTRAIT_QUERY = "(orientation: portrait)";
export const COMPACT_QUERY = "(orientation: portrait), (max-width: 899px)";
const TOOLBAR_VIEW_KEY = "editor:toolbar";
const EDGE = 10;

function matches(query) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia(query).matches;
}

function readLayout() {
  try {
    return JSON.parse(readView(TOOLBAR_VIEW_KEY) || "null") || {};
  } catch (e) {
    return {};
  }
}

/** The toolbar's top-left kept inside the viewport (EDGE px margin); null when it already fits. */
export function keepOnScreen(rect, viewport) {
  const maxX = Math.max(EDGE, viewport.width - rect.width - EDGE);
  const maxY = Math.max(EDGE, viewport.height - rect.height - EDGE);
  const x = Math.round(Math.min(Math.max(rect.left, EDGE), maxX));
  const y = Math.round(Math.min(Math.max(rect.top, EDGE), maxY));
  if (Math.abs(x - rect.left) <= 1 && Math.abs(y - rect.top) <= 1) return null;
  return { x, y };
}

export default function useEditorOrientation({ canvasHostRef } = {}) {
  const [portrait, setPortrait] = useState(() => matches(PORTRAIT_QUERY));
  const [compact, setCompact] = useState(() => matches(COMPACT_QUERY));
  const [toolbarKey, setToolbarKey] = useState(0);
  const timer = useRef(0);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return undefined;
    const pq = window.matchMedia(PORTRAIT_QUERY);
    const cq = window.matchMedia(COMPACT_QUERY);
    const onPortrait = () => setPortrait(pq.matches);
    const onCompact = () => setCompact(cq.matches);

    // After a resize settles, pull the toolbar back inside the screen if it ended up outside.
    // Timers, not animation frames: frames pause in a hidden or background window.
    const onResize = () => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        const bar = canvasHostRef?.current?.querySelector?.(".tab-rx-toolbar:not(.minimized-button)");
        if (!bar) return;
        const rect = bar.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const position = keepOnScreen(rect, { width: window.innerWidth, height: window.innerHeight });
        if (!position) return;
        writeView(TOOLBAR_VIEW_KEY, JSON.stringify({ ...readLayout(), position }));
        setToolbarKey((k) => k + 1);
      }, 200);
    };

    const add = (mq, fn) => (mq.addEventListener ? mq.addEventListener("change", fn) : mq.addListener(fn));
    const remove = (mq, fn) => (mq.removeEventListener ? mq.removeEventListener("change", fn) : mq.removeListener(fn));
    add(pq, onPortrait);
    add(cq, onCompact);
    window.addEventListener("resize", onResize);
    return () => {
      window.clearTimeout(timer.current);
      remove(pq, onPortrait);
      remove(cq, onCompact);
      window.removeEventListener("resize", onResize);
    };
  }, [canvasHostRef]);

  return { portrait, compact, toolbarKey };
}
