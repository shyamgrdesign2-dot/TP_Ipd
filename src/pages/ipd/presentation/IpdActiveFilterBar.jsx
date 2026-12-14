import React, { useLayoutEffect, useRef } from "react";
import { Button, Chip } from "@dhspl-tatvacare/tesseract-ui";
import styles from "./IpdFilters.module.scss";

// Applied state is owned by each screen. This component never stores selections
// or changes a query; chip removal invokes the screen's existing handler.
export default function IpdActiveFilterBar({ items = [], onClearAll }) {
  const list = items.filter(Boolean);
  const barRef = useRef(null);
  const pendingFocus = useRef(null);
  const key = list.map((item) => item.id).join("|");
  const findTrigger = () => {
    let parent = barRef.current?.parentElement;
    for (let level = 0; parent && level < 5; level += 1, parent = parent.parentElement) {
      const trigger = parent.querySelector('[data-ipd-filter-trigger], .ipd-search-input input');
      if (trigger) return trigger;
    }
    return null;
  };
  useLayoutEffect(() => {
    if (pendingFocus.current === null) return;
    const chips = barRef.current?.querySelectorAll('[data-ipd-filter-chip]') || [];
    const chip = chips[Math.min(pendingFocus.current, chips.length - 1)];
    (chip?.querySelector('[role="button"], button') || chip)?.focus();
    pendingFocus.current = null;
  }, [key]);
  if (!list.length) return null;
  const remove = (item, index) => {
    const trigger = findTrigger();
    pendingFocus.current = list.length > 1 ? index : null;
    item.onRemove?.();
    if (list.length === 1) requestAnimationFrame(() => trigger?.focus());
  };
  const clear = () => {
    const trigger = findTrigger();
    onClearAll();
    requestAnimationFrame(() => trigger?.focus());
  };
  return (
    <div className={styles.barScope}>
      <div ref={barRef} className={styles.bar} role="region" aria-label="Applied filters">
        <span className={styles.count}>Filter: {list.length}</span>
        <span className={styles.divider} aria-hidden="true" />
        <div className={styles.chips}>
          {list.map((item, index) => {
            const text = item.value == null ? item.label : `${item.label}: ${item.value}`;
            return <Chip key={item.id} size="sm" variant="soft" color="primary"
              label={text} title={text} data-ipd-filter-chip={item.id}
              aria-label={`Remove ${text}`}
              onDelete={item.onRemove ? () => remove(item, index) : undefined} />;
          })}
        </div>
        {onClearAll && <Button variant="link" theme="neutral" size="sm" className={styles.clear} onClick={clear}>Clear all</Button>}
      </div>
    </div>
  );
}
