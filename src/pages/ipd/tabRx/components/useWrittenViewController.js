import { useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * useWrittenViewController: behaviour of the handwritten page viewer (zoom, pinch, trackpad
 * pinch, double-click zoom, expand to window, page tracking), shared by the legacy view
 * (TabRxEntryCard.jsx WrittenView) and the v2 view (v2/handwritten/WrittenViewV2.jsx).
 * Moved VERBATIM from TabRxEntryCard.jsx lines 39-56 (constants) and 58-308 (WrittenView
 * body, git HEAD 69d3d75dc). The only change: the two DOM selectors the viewer queries
 * (page figure, expand toggle) are read from `selectors` (default: the legacy class names), so
 * the v2 markup can mark its own nodes. Do not edit behaviour here. Presentation lives in the
 * views.
 */

export const VIEWER_SELECTORS = {
  page: ".tabrx-viewer__page",
  toggle: ".tabrx-viewer__toggle",
};

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;
export const PAGE_PAD = 24; // space around the page inside the viewer

const clampZoom = (z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

// Touch screens (iPad) get larger viewer controls.
export const isCoarsePointer = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;


export default function useWrittenViewController({ pageCount, urls = [] }, selectors = VIEWER_SELECTORS) {
  const selectorsRef = useRef(selectors);
  selectorsRef.current = selectors;
  const viewportRef = useRef(null);
  // The viewer root, used as the tooltips' portal target while expanded (the overlay
  // sits above the default tooltip layer).
  const [rootEl, setRootEl] = useState(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  // Page height / width per page (A4 until each image loads): pages can differ in
  // size and orientation (A3, landscape, mixed letterheads).
  const [ratios, setRatios] = useState({});
  const [zoom, setZoom] = useState(1); // 1 = whole page fits
  const [page, setPage] = useState(1);
  // Expanded = the viewer covers the whole window (an in-app overlay rather than the
  // Fullscreen API, which embedded webviews and iPad Safari don't reliably allow).
  const [isFull, setIsFull] = useState(false);
  const [coarse] = useState(isCoarsePointer);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  // Latest zoom requested this frame. Wheel events must build on this, not on
  // the last committed zoom, or a pinch drops most of its movement.
  const targetZoomRef = useRef(zoom);
  const zoomRafRef = useRef(0);
  // Scroll position to restore after the page size changes, so zoom stays under the pointer.
  const zoomAnchorRef = useRef(null);
  const pageRef = useRef(page);
  pageRef.current = page;
  // Expand / collapse remounts the viewer: bring the same page back into view and
  // move focus to the toggle in the new tree.
  const pendingPageRef = useRef(null);
  const toggledRef = useRef(false);
  const openedUrlsRef = useRef("");

  const toggleFull = () => {
    pendingPageRef.current = pageRef.current;
    toggledRef.current = true;
    setIsFull((v) => !v);
  };

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;
    const frame = el.parentElement || el;
    const measure = () => {
      const w = frame.clientWidth;
      const h = frame.clientHeight;
      setBox((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(frame);
    return () => ro.disconnect();
  }, [isFull, pageCount]);

  // One zoom commit per frame. Snapping to steps made pinch feel stuck, then jump.
  const queueZoom = (next, clientX, clientY) => {
    const el = viewportRef.current;
    const clamped = clampZoom(next);
    const from = zoomRef.current || 1;
    if (el && clientX != null && clientY != null && Math.abs(clamped - from) > 0.001) {
      const rect = el.getBoundingClientRect();
      const contentX = clientX - rect.left + el.scrollLeft;
      const contentY = clientY - rect.top + el.scrollTop;
      const ratio = clamped / from;
      zoomAnchorRef.current = {
        left: contentX * ratio - (clientX - rect.left),
        top: contentY * ratio - (clientY - rect.top),
      };
    }
    targetZoomRef.current = clamped;
    if (zoomRafRef.current) return;
    zoomRafRef.current = requestAnimationFrame(() => {
      zoomRafRef.current = 0;
      const value = targetZoomRef.current;
      if (Math.abs(value - zoomRef.current) < 0.002) return;
      setZoom(value);
    });
  };

  useEffect(() => () => cancelAnimationFrame(zoomRafRef.current), []);

  // Pinch to zoom inside the viewer instead of zooming the whole IPD page.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;
    let start = null;
    const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const mid = (t) => ({
      x: (t[0].clientX + t[1].clientX) / 2,
      y: (t[0].clientY + t[1].clientY) / 2,
    });
    const onStart = (e) => {
      if (e.touches.length === 2) start = { d: dist(e.touches) || 1, z: targetZoomRef.current };
    };
    const onMove = (e) => {
      if (!start || e.touches.length !== 2) return;
      e.preventDefault();
      const point = mid(e.touches);
      queueZoom(start.z * (dist(e.touches) / start.d), point.x, point.y);
    };
    const onEnd = (e) => {
      if (e.touches.length < 2) start = null;
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
    // queueZoom is recreated each render and only reads refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFull, pageCount]);

  // Trackpad pinch (Ctrl + wheel in Chrome/Edge/Firefox) and Safari gesture events.
  // A plain wheel still scrolls the pages. Double-click toggles fit / 2x on the scroller.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;
    let gestureStart = null;
    const onWheel = (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.012);
      queueZoom(targetZoomRef.current * factor, e.clientX, e.clientY);
    };
    const onGestureStart = (e) => {
      e.preventDefault();
      gestureStart = targetZoomRef.current;
    };
    const onGestureChange = (e) => {
      if (gestureStart == null) return;
      e.preventDefault();
      queueZoom(gestureStart * e.scale, e.clientX, e.clientY);
    };
    const onGestureEnd = () => {
      gestureStart = null;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("gesturestart", onGestureStart, { passive: false });
    el.addEventListener("gesturechange", onGestureChange, { passive: false });
    el.addEventListener("gestureend", onGestureEnd);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("gesturestart", onGestureStart);
      el.removeEventListener("gesturechange", onGestureChange);
      el.removeEventListener("gestureend", onGestureEnd);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFull, pageCount]);

  // Expanded: Esc closes it (without also closing a drawer behind it) and the page
  // behind does not scroll.
  useEffect(() => {
    if (!isFull) return undefined;
    const onKey = (e) => {
      if (e.key === "Tab") {
        // Keep focus inside the expanded viewer (the page behind is covered).
        const root = rootEl;
        if (!root) return;
        const focusables = [
          ...root.querySelectorAll('button:not([disabled]), [tabindex="0"]'),
        ];
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const inside = root.contains(document.activeElement);
        if (e.shiftKey && (document.activeElement === first || !inside)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
          e.preventDefault();
          first.focus();
        }
        return;
      }
      if (e.key !== "Escape") return;
      e.stopPropagation();
      e.preventDefault();
      pendingPageRef.current = pageRef.current;
      toggledRef.current = true;
      setIsFull(false);
    };
    document.addEventListener("keydown", onKey, true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = prevOverflow;
    };
  }, [isFull, rootEl]);

  useEffect(() => {
    if (!toggledRef.current || !rootEl?.isConnected) return;
    toggledRef.current = false;
    rootEl.querySelector(selectorsRef.current.toggle)?.focus();
  }, [isFull, rootEl]);

  // First time these pages load, start on page 1. Later scroll and expand restore stay.
  useLayoutEffect(() => {
    const key = (urls || []).filter(Boolean).join("|");
    if (!key || openedUrlsRef.current === key || pendingPageRef.current) return;
    const el = viewportRef.current;
    if (!el) return;
    openedUrlsRef.current = key;
    el.scrollTop = 0;
    setPage(1);
  }, [urls]);

  // After expand / collapse, once the new size is measured, scroll back to the page
  // the doctor was reading.
  useLayoutEffect(() => {
    const target = pendingPageRef.current;
    const el = viewportRef.current;
    if (!target || !el) return;
    const frame = el.parentElement || el;
    if (box.w !== frame.clientWidth || box.h !== frame.clientHeight) return;
    pendingPageRef.current = null;
    const node = el.querySelectorAll(selectorsRef.current.page)[target - 1];
    if (node) el.scrollTop = Math.max(0, node.offsetTop - PAGE_PAD);
  });

  // Keep the point under the pointer in place after the page grows or shrinks.
  useLayoutEffect(() => {
    const anchor = zoomAnchorRef.current;
    const el = viewportRef.current;
    if (!anchor || !el) return;
    zoomAnchorRef.current = null;
    el.scrollLeft = Math.max(0, anchor.left);
    el.scrollTop = Math.max(0, anchor.top);
  }, [zoom]);

  // Fit each whole page in the visible area (by its own shape), then apply the zoom.
  const pageWidthFor = (url) => {
    const ratio = ratios[url] || 1.414;
    const fitWidth = Math.max(120, Math.min(box.w - PAGE_PAD * 2, (box.h - PAGE_PAD * 2) / ratio));
    return Math.round(fitWidth * zoom);
  };

  const onScroll = (e) => {
    const el = e.currentTarget;
    const pages = [...el.querySelectorAll(selectorsRef.current.page)];
    const mid = el.scrollTop + el.clientHeight / 3;
    const idx = pages.findIndex((p) => p.offsetTop + p.offsetHeight > mid);
    const next = Math.max(1, idx + 1);
    setPage((prev) => (prev === next ? prev : next));
  };

  return {
    viewportRef,
    rootEl,
    setRootEl,
    box,
    ratios,
    setRatios,
    zoom,
    setZoom,
    page,
    isFull,
    coarse,
    zoomRef,
    targetZoomRef,
    zoomAnchorRef,
    toggleFull,
    pageWidthFor,
    onScroll,
  };
}
