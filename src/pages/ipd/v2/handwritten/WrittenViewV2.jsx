/**
 * WrittenViewV2: the handwritten page viewer (v2). Behaviour (pinch / trackpad /
 * double-click zoom, expand to window with Esc and a focus trap, page tracking) comes from the
 * shared useWrittenViewController; this file is presentation only.
 *
 * Props (same as legacy WrittenView): pageCount, urls, expandable (default true).
 * Layout: a quiet slate surface; pages centred with a 1px slate-200 outline (no shadow); the
 * expand control floats top right as a tonal neutral icon button; the page counter is a small
 * pill at the bottom. Expanded, the viewer portals to <body> as a full-window dialog.
 */
import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Button, LoadingIndicator, TPLibraryIcon, Tooltip } from "@dhspl-tatvacare/tesseract-ui";
import { EmptyState, ScopeRoot } from "../kit";
import useWrittenViewController from "../../tabRx/components/useWrittenViewController";
import { HW_ICONS } from "./handwrittenIcons";
import styles from "./WrittenViewV2.module.css";

/** DOM markers the shared controller queries (page tracking, focus after expand / collapse). */
export const V2_VIEWER_SELECTORS = Object.freeze({
  page: "[data-v2-page]",
  toggle: "[data-v2-toggle]",
});

export const NO_PAGES_TEXT = "No handwritten pages on this entry.";

/* Readable by default (owner, 07-Dec-2026): a page opens at the viewer's width (capped so a wide
   or expanded viewer does not blow it up), not shrunk to fit its whole height. Pinch, trackpad
   and double-click zoom still scale from this base; the user scrolls down the page. */
const PAGE_PAD = 24;
const READABLE_MAX = 880;
const MIN_PAGE = 120;

export default function WrittenViewV2({ pageCount, urls = [], expandable = true }) {
  const {
    viewportRef,
    rootEl,
    setRootEl,
    page,
    isFull,
    coarse,
    zoomRef,
    targetZoomRef,
    zoomAnchorRef,
    setZoom,
    setRatios,
    toggleFull,
    box,
    zoom,
    onScroll,
  } = useWrittenViewController({ pageCount, urls }, V2_VIEWER_SELECTORS);
  // Per-page load state (owner, 07-Dec-2026): a page shows a loading state until its image
  // arrives, and a quiet message if it fails, never an empty grey box.
  const [pageState, setPageState] = useState({});
  const markPage = (url, state) => setPageState((prev) => (prev[url] === state ? prev : { ...prev, [url]: state }));
  const readableWidth = () => {
    const base = Math.max(MIN_PAGE, Math.min((box?.w || 0) - PAGE_PAD * 2, READABLE_MAX));
    return Math.round(base * (zoom || 1));
  };

  if (!pageCount) {
    return (
      <div className={styles.empty} data-v2-written="empty">
        <EmptyState size="sm" icon={HW_ICONS.pen} title={NO_PAGES_TEXT} />
      </div>
    );
  }

  const toggleLabel = isFull ? "Close (Esc)" : "Expand";
  const viewer = (
    <div
      ref={setRootEl}
      className={styles.viewer}
      data-expanded={isFull || undefined}
      data-touch={coarse || undefined}
      role={isFull ? "dialog" : undefined}
      aria-modal={isFull ? true : undefined}
      aria-label={isFull ? "Handwritten pages" : undefined}
    >
      <div
        className={styles.scroll}
        ref={viewportRef}
        // Focusable so keyboard users can scroll the pages; named for screen readers.
        tabIndex={0}
        role="region"
        aria-label={`Handwritten pages, page ${page} of ${pageCount}`}
        onScroll={onScroll}
        onDoubleClick={() => {
          const next = zoomRef.current === 1 ? 2 : 1;
          targetZoomRef.current = next;
          zoomAnchorRef.current = null;
          setZoom(next);
        }}
      >
        {urls.map((url, i) => (
          <figure
            key={url}
            className={styles.page}
            data-v2-page=""
            data-state={pageState[url] || "loading"}
            style={{ width: readableWidth() }}
          >
            <img
              src={url}
              alt={`Handwritten page ${i + 1}`}
              draggable={false}
              onLoad={(e) => {
                const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
                if (w && h) setRatios((prev) => (prev[url] === h / w ? prev : { ...prev, [url]: h / w }));
                markPage(url, "ready");
              }}
              onError={() => markPage(url, "error")}
            />
            {pageState[url] !== "ready" ? (
              <figcaption className={styles.pageState} role="status">
                {pageState[url] === "error" ? (
                  <span>Could not load page {i + 1}. Check the connection and reopen.</span>
                ) : (
                  <LoadingIndicator
                    size="md"
                    color="var(--tesseract-blue-500)"
                    label={`Loading page ${i + 1}`}
                    labelPosition="bottom"
                  />
                )}
              </figcaption>
            ) : null}
          </figure>
        ))}
      </div>
      {expandable ? (
        <div className={styles.float}>
          <Tooltip content={toggleLabel} side="bottom" portalContainer={isFull && rootEl ? rootEl : undefined}>
            <Button
              variant="tonal"
              theme="neutral"
              size="sm"
              className={styles.toggle}
              aria-label={toggleLabel}
              data-v2-toggle=""
              icon={<TPLibraryIcon name={isFull ? HW_ICONS.close : HW_ICONS.expand} variant="linear" size={18} />}
              onClick={toggleFull}
            />
          </Tooltip>
        </div>
      ) : null}
      <span className={styles.pageNo} data-v2-page-no="" aria-hidden="true">
        {page} of {pageCount}
      </span>
    </div>
  );

  if (!isFull) return viewer;
  // Expanded: the viewer moves to <body> (above the page chrome); a quiet placeholder keeps the
  // card's space.
  return (
    <>
      <div className={styles.placeholder} />
      {createPortal(<ScopeRoot surface="handwritten-viewer">{viewer}</ScopeRoot>, document.body)}
    </>
  );
}
