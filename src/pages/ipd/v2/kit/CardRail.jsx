/**
 * CardRail: one horizontal row of record cards for a day (owner, 07-Dec-2026: morning, afternoon,
 * evening, night ... stay in one row; more than fit scroll sideways). Cards snap to the start;
 * the visible count follows the container: 3 when wide, 2 on iPad landscape, about 1 and a peek
 * when narrow; when there are more cards than that, the next card peeks in and the row's right
 * edge fades out (owner, 07-Dec-2026: no arrows, a fade says there is more). Trackpad, touch,
 * keyboard (the row is focusable) and Shift + wheel scroll it natively.
 *
 * Row height (owner, 09-Dec-2026): the row is as tall as its tallest TEXT card (typed, or a written
 * entry on Digital), at most --v2-record-h (520px), at least RAIL_FLOOR. A card on Written never
 * sets the height: its page viewer fits inside, so switching Written | Digital keeps the row
 * height. The value lands on the track as --v2-rail-h; a row of written cards only keeps 520px.
 *
 * Props
 *   label     string  accessible name of the row (e.g. "07 Dec'26 notes")
 *   children  the cards (each becomes one rail item)
 *   className string
 */
import React, { Children, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import styles from "./CardRail.module.css";

const RAIL_FLOOR = 320;

/** A card's height with its body at its content height. Clipped or scrolling boxes add back what
 *  they hide; otherwise the lowest leaf element counts (so a stretched body or a fixed card height
 *  never counts). The "View more" row ([data-rail-more]) is left out either way. */
function naturalCardHeight(section) {
  const body = section.querySelector(":scope > div[id]");
  if (!body) return section.offsetHeight;
  const more = body.querySelector("[data-rail-more]");
  let hidden = 0;
  [body, ...body.querySelectorAll("*")].forEach((el) => {
    if (more && more.contains(el)) return;
    const overflow = getComputedStyle(el).overflowY;
    if (overflow === "visible") return;
    hidden = Math.max(hidden, el.scrollHeight - el.clientHeight);
  });
  // Clipped: grow by what is hidden, keeping the View more row's space for now. Once the card fits,
  // the row goes and the next pass settles on the leaf height (no clip / unclip loop).
  if (hidden > 2) return section.offsetHeight + hidden;
  const top = body.getBoundingClientRect().top;
  let bottom = top;
  let last = null;
  body.querySelectorAll("*").forEach((el) => {
    if (el.childElementCount || (more && more.contains(el))) return;
    const rect = el.getBoundingClientRect();
    if (rect.height > 0 && rect.bottom >= bottom) {
      bottom = rect.bottom;
      last = el;
    }
  });
  // Bottom padding and border of every wrapper from the last line up to the body, plus 2px so
  // a card that just fits never trips a "View more" overflow check.
  let below = 2;
  for (let el = last?.parentElement; el && body.contains(el); el = el.parentElement) {
    const cs = getComputedStyle(el);
    below += (parseFloat(cs.paddingBottom) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
    if (el === body) break;
  }
  return section.offsetHeight - body.offsetHeight + (bottom - top) + below;
}

export default function CardRail({ label, children, className }) {
  const trackRef = useRef(null);
  const [edges, setEdges] = useState({ start: false, end: false, thumb: 1, pos: 0 });

  const measure = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const start = el.scrollLeft > 2;
    const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    // Minimal position indicator (owner, 07-Dec-2026): thumb size and position as fractions.
    const thumb = el.scrollWidth > 0 ? Math.min(1, el.clientWidth / el.scrollWidth) : 1;
    const max = el.scrollWidth - el.clientWidth;
    const pos = max > 0 ? el.scrollLeft / max : 0;
    setEdges((prev) =>
      prev.start === start && prev.end === end && Math.abs(prev.thumb - thumb) < 0.01 && Math.abs(prev.pos - pos) < 0.01
        ? prev
        : { start, end, thumb, pos },
    );
  }, []);

  const textHeights = useRef(new WeakMap());
  const sizeRow = useCallback(() => {
    const track = trackRef.current;
    if (!track || typeof window === "undefined") return;
    const ceiling = parseFloat(getComputedStyle(track).getPropertyValue("--v2-record-h")) || 520;
    let tallest = 0;
    track.querySelectorAll(":scope > [role='listitem']").forEach((item) => {
      const card = item.querySelector('section[data-kit="preview-card"]');
      if (!card) return;
      // On Written, a card keeps the text height it had on Digital, so a switch never moves the row.
      if (item.querySelector('[data-view="written"]')) {
        const known = textHeights.current.get(card);
        if (known) tallest = Math.max(tallest, known);
        return;
      }
      const height = naturalCardHeight(card);
      textHeights.current.set(card, height);
      tallest = Math.max(tallest, height);
    });
    const next = tallest ? `${Math.round(Math.min(ceiling, Math.max(RAIL_FLOOR, tallest)))}px` : "";
    if (track.style.getPropertyValue("--v2-rail-h") !== next) {
      if (next) track.style.setProperty("--v2-rail-h", next);
      else track.style.removeProperty("--v2-rail-h");
    }
  }, []);

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    sizeRow();
    // Re-size when a card switches Written | Digital, content changes, or the row width changes.
    // Batched to the next frame: sizing inside the observer callback would resize the observed
    // track in the same frame (a ResizeObserver loop).
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        sizeRow();
      });
    };
    const mo = typeof MutationObserver === "function" ? new MutationObserver(schedule) : null;
    mo?.observe(track, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["data-view", "data-expanded"] });
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
    ro?.observe(track);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      mo?.disconnect();
      ro?.disconnect();
    };
  }, [sizeRow, children]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return undefined;
    measure();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [measure, children]);

  const items = Children.toArray(children).filter(Boolean);
  return (
    <div
      className={[styles.rail, className].filter(Boolean).join(" ")}
      data-kit="card-rail"
      data-count={items.length}
      data-fade-start={edges.start || undefined}
      data-fade-end={edges.end || undefined}
      data-overflow={edges.thumb < 0.99 || undefined}
    >
      <div ref={trackRef} className={styles.track} role="list" aria-label={label} tabIndex={0} onScroll={measure}>
        {items.map((child, i) => (
          <div role="listitem" className={styles.item} key={child.key ?? i}>
            {child}
          </div>
        ))}
      </div>
      {edges.thumb < 0.99 ? (
        <div className={styles.indicator} aria-hidden="true">
          <span
            className={styles.indicatorThumb}
            style={{ width: `${edges.thumb * 100}%`, left: `${edges.pos * (1 - edges.thumb) * 100}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}
