/**
 * Feedback states for v2 surfaces.
 *
 * <EmptyState title description icon action size>
 *     DS Empty. Context-specific copy ("No progress notes for this admission"), bulk icon,
 *     optional action (a Tesseract Button) only when the legacy empty state had one.
 * <LoadingSkeleton sections lines>
 *     DS Skeleton shaped like the real content: a record header, then one block per REAL
 *     section title (pass the titles you will render, e.g. ["Vitals", "Findings"]) so the
 *     layout does not jump when data lands. role="status" + "Loading" for screen readers.
 * <V2Alert tone title action onDismiss>
 *     DS Alert (soft). tone: "info" | "warning" | "error" | "success". Use for record-level
 *     notices (record locked, read-only reason). Never repeats a status the header already shows.
 */
import React from "react";
import { Alert, Empty, Skeleton, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import { V2_ICONS } from "./icons";
import styles from "./Feedback.module.css";

export function EmptyState({ title, description, icon = V2_ICONS.empty, action, size = "md", className }) {
  // Owner, 14-Dec-2026: every empty state shows its icon the same way, as a bulk violet glyph in a
  // soft violet disc (the section-icon style), not a small grey line icon.
  const glyph = typeof icon === "string" ? <TPLibraryIcon name={icon} variant="bulk" size={size === "sm" ? 22 : 28} /> : icon;
  return (
    <div className={[styles.empty, className].filter(Boolean).join(" ")} data-kit="empty-state">
      <Empty icon={glyph} iconSize={size === "sm" ? 22 : 28} title={title} description={description} action={action} size={size} />
    </div>
  );
}

/**
 * LoadingSkeleton: wave shimmer shaped like the screen that is loading (owner, 07-Dec-2026:
 * better loading shimmers).
 *   layout "default"  a record card: header, then section titles and lines
 *   layout "timeline" day clusters: a header row, then a row of 2 record cards (tags + lines)
 *   layout "document" the assessment: a Filled by band, then section cards with tags and facts
 *   layout "form"     an editor: the Being filled by band, then form section cards (header with
 *                     tonal tool squares, a grid of label + field boxes, a rich-text area)
 *   layout "canvas"   the Stylus canvas: a tool row, then an A4 page
 *   layout "table"    a results page: filter row, table header and rows
 *   layout "gallery"  records: category pills, then a grid of document tiles
 *   layout "list"     a log: rows with an icon chip and two lines
 */
const WAVE = { animation: "wave" };

function SkCard({ sections = 3 }) {
  return (
    <div className={styles.skCard} aria-hidden="true">
      <div className={styles.skHead}>
        <Skeleton {...WAVE} variant="circular" width={20} height={20} />
        <Skeleton {...WAVE} variant="text" width="38%" height={14} />
        <span className={styles.skPush} />
        <Skeleton {...WAVE} variant="rectangular" width={32} height={32} radius="10" />
        <Skeleton {...WAVE} variant="rectangular" width={32} height={32} radius="10" />
      </div>
      <Skeleton {...WAVE} variant="rectangular" width={116} height={28} radius="pill" />
      {Array.from({ length: sections }, (_, i) => (
        <div className={styles.skSection} key={i}>
          <Skeleton {...WAVE} variant="rectangular" width={84} height={22} radius="10" />
          <Skeleton {...WAVE} variant="text" count={2} height={12} />
        </div>
      ))}
      <div className={styles.skFoot}>
        <Skeleton {...WAVE} variant="text" width={110} height={12} />
        <Skeleton {...WAVE} variant="rectangular" width={68} height={18} radius="10" />
      </div>
    </div>
  );
}

export function LoadingSkeleton({ sections = [], lines = 2, label = "Loading", layout = "default", page = false, className: extraClass }) {
  // `page`: the skeleton stands in for a whole route (editors), so it gets page padding.
  const className = [page ? styles.skPageWrap : null, extraClass].filter(Boolean).join(" ") || undefined;
  if (layout === "timeline") {
    return (
      <div className={[styles.skTimeline, className].filter(Boolean).join(" ")} role="status" aria-live="polite" data-kit="loading-skeleton">
        <span className={styles.srOnly}>{label}</span>
        {[0, 1].map((day) => (
          <div className={styles.skDay} key={day} aria-hidden="true">
            <div className={styles.skHead}>
              <Skeleton {...WAVE} variant="rectangular" width={32} height={32} radius="10" />
              <Skeleton {...WAVE} variant="text" width={96} height={16} />
              <Skeleton {...WAVE} variant="rectangular" width={64} height={20} radius="10" />
            </div>
            <div className={styles.skRow}>
              <SkCard />
              <SkCard />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (layout === "document") {
    const list = sections.length ? sections : [null, null, null];
    return (
      <div className={[styles.skDocument, className].filter(Boolean).join(" ")} role="status" aria-live="polite" data-kit="loading-skeleton">
        <span className={styles.srOnly}>{label}</span>
        <div className={styles.skBand} aria-hidden="true">
          <Skeleton {...WAVE} variant="text" width={220} height={14} />
          <span className={styles.skPush} />
          <Skeleton {...WAVE} variant="text" width={180} height={14} />
        </div>
        {list.map((title, index) => (
          <div className={styles.skCard} key={title || index} aria-hidden="true">
            <div className={styles.skHead}>
              <Skeleton {...WAVE} variant="circular" width={18} height={18} />
              {title ? <h4 className={styles.skTitle}>{title}</h4> : <Skeleton {...WAVE} variant="text" width="28%" height={14} />}
            </div>
            <Skeleton {...WAVE} variant="rectangular" width={72} height={20} radius="10" />
            <Skeleton {...WAVE} variant="text" count={lines} height={12} />
          </div>
        ))}
      </div>
    );
  }
  if (layout === "form") {
    const list = sections.length ? sections : [null, null, null];
    return (
      <div className={[styles.skDocument, className].filter(Boolean).join(" ")} role="status" aria-live="polite" data-kit="loading-skeleton">
        <span className={styles.srOnly}>{label}</span>
        <div className={styles.skStrip} aria-hidden="true">
          <Skeleton {...WAVE} variant="text" width={200} height={14} />
          <span className={styles.skPush} />
          <Skeleton {...WAVE} variant="rectangular" width={168} height={32} radius="10" />
          <Skeleton {...WAVE} variant="rectangular" width={140} height={32} radius="10" />
        </div>
        {list.map((title, index) => (
          <div className={styles.skCard} key={title || index} aria-hidden="true">
            <div className={styles.skHead}>
              <Skeleton {...WAVE} variant="rectangular" width={20} height={20} radius="6" />
              {title ? <h4 className={styles.skTitle}>{title}</h4> : <Skeleton {...WAVE} variant="text" width="24%" height={14} />}
              <span className={styles.skPush} />
              {[0, 1, 2].map((k) => (
                <Skeleton key={k} {...WAVE} variant="rectangular" width={32} height={32} radius="10" />
              ))}
            </div>
            <div className={styles.skFields}>
              {[0, 1, 2].map((k) => (
                <div className={styles.skField} key={k}>
                  <Skeleton {...WAVE} variant="text" width="40%" height={12} />
                  <Skeleton {...WAVE} variant="rectangular" width="100%" height={36} radius="10" />
                </div>
              ))}
            </div>
            {index === 0 ? <Skeleton {...WAVE} variant="rectangular" width="100%" height={88} radius="12" /> : null}
          </div>
        ))}
      </div>
    );
  }
  if (layout === "canvas") {
    return (
      <div className={[styles.skCanvas, className].filter(Boolean).join(" ")} role="status" aria-live="polite" data-kit="loading-skeleton">
        <span className={styles.srOnly}>{label}</span>
        <div className={styles.skStrip} aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <Skeleton key={k} {...WAVE} variant="rectangular" width={36} height={36} radius="10" />
          ))}
          <span className={styles.skPush} />
          <Skeleton {...WAVE} variant="rectangular" width={96} height={36} radius="10" />
        </div>
        <div className={styles.skPage} aria-hidden="true">
          <Skeleton {...WAVE} variant="text" width="46%" height={16} />
          <Skeleton {...WAVE} variant="text" width="30%" height={12} />
          <Skeleton {...WAVE} variant="text" count={8} height={12} />
        </div>
      </div>
    );
  }
  if (layout === "table") {
    return (
      <div className={[styles.skDocument, className].filter(Boolean).join(" ")} role="status" aria-live="polite" data-kit="loading-skeleton">
        <span className={styles.srOnly}>{label}</span>
        <div className={styles.skHead} aria-hidden="true">
          <Skeleton {...WAVE} variant="rectangular" width={240} height={36} radius="10" />
          <Skeleton {...WAVE} variant="rectangular" width={160} height={36} radius="10" />
          <span className={styles.skPush} />
          <Skeleton {...WAVE} variant="rectangular" width={36} height={36} radius="10" />
        </div>
        <div className={styles.skTable} aria-hidden="true">
          {Array.from({ length: 7 }, (_, r) => (
            <div className={styles.skTableRow} data-head={r === 0 || undefined} key={r}>
              {[0, 1, 2, 3, 4].map((c) => (
                <Skeleton key={c} {...WAVE} variant="text" width={c === 0 ? "70%" : "50%"} height={12} />
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (layout === "gallery") {
    return (
      <div className={[styles.skDocument, className].filter(Boolean).join(" ")} role="status" aria-live="polite" data-kit="loading-skeleton">
        <span className={styles.srOnly}>{label}</span>
        <div className={styles.skHead} aria-hidden="true">
          {[72, 92, 92, 104, 72].map((w, k) => (
            <Skeleton key={k} {...WAVE} variant="rectangular" width={w} height={32} radius="10" />
          ))}
        </div>
        <div className={styles.skGrid} aria-hidden="true">
          {Array.from({ length: 8 }, (_, k) => (
            <div className={styles.skTile} key={k}>
              <Skeleton {...WAVE} variant="rectangular" width="100%" height={120} radius="10" />
              <Skeleton {...WAVE} variant="text" width="50%" height={12} />
              <Skeleton {...WAVE} variant="text" width="36%" height={12} />
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (layout === "list") {
    return (
      <div className={[styles.skDocument, className].filter(Boolean).join(" ")} role="status" aria-live="polite" data-kit="loading-skeleton">
        <span className={styles.srOnly}>{label}</span>
        {Array.from({ length: 6 }, (_, k) => (
          <div className={styles.skListRow} key={k} aria-hidden="true">
            <Skeleton {...WAVE} variant="rectangular" width={32} height={32} radius="10" />
            <div className={styles.skListText}>
              <Skeleton {...WAVE} variant="text" width="42%" height={14} />
              <Skeleton {...WAVE} variant="text" width="64%" height={12} />
            </div>
            <Skeleton {...WAVE} variant="text" width={72} height={12} />
          </div>
        ))}
      </div>
    );
  }
  const list = sections.length ? sections : [null, null];
  return (
    <div className={[styles.skeleton, className].filter(Boolean).join(" ")} role="status" aria-live="polite" data-kit="loading-skeleton">
      <span className={styles.srOnly}>{label}</span>
      <div className={styles.skHead} aria-hidden="true">
        <Skeleton {...WAVE} variant="circular" width={20} height={20} />
        <Skeleton {...WAVE} variant="text" width="40%" height={16} />
      </div>
      {list.map((title, index) => (
        <div className={styles.skSection} key={title || index} aria-hidden="true">
          {title ? <h4 className={styles.skTitle}>{title}</h4> : <Skeleton {...WAVE} variant="rectangular" width={84} height={22} radius="10" />}
          <Skeleton {...WAVE} variant="text" count={lines} height={12} />
        </div>
      ))}
    </div>
  );
}

export function V2Alert({ tone = "info", title, children, action, onDismiss, className }) {
  return (
    <div className={[styles.alert, className].filter(Boolean).join(" ")} data-kit="v2-alert">
      <Alert status={tone} variant="soft" title={title} action={action} onDismiss={onDismiss}>
        {children}
      </Alert>
    </div>
  );
}
