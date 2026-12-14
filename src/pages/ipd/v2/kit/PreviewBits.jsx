/**
 * PreviewBits: the read-only vocabulary inside a PreviewCard. Ported from the HMS kit
 * (tesseract-kit/feedback/PreviewBits.jsx) and re-tuned to the IPD v2 type scale (SPEC.md 2).
 *
 * <PreviewSection title icon trailing boxed>
 *     An inner section (box level 2 at most). Header = 28px violet-50 chip with an 18px violet-600
 *     bulk icon + 14/20 semibold heading title, separated from the content. `boxed` draws a 1px
 *     soft outline (use it only when the section holds several groups or a table); default is
 *     unboxed: header, then content, siblings separated by SectionStack dividers.
 * <SectionStack divider>   vertical stack of sections/groups; divider "solid" (default between
 *     sections), "dashed" (between sub groups) or "none".
 * <SectionBand icon label trailing>   neutral band heading alone (group bands in long tables).
 * <SubGroup label>   inner group: 12/16 semibold slate-700 label, content below, NO box.
 *     Put SubGroups in <SectionStack divider="dashed">.
 * <ValueGrid columns min>   responsive label/value grid (container sized, max `columns`).
 * <ValueItem label value full span>   label 12/16 slate-600 over value 14/20 slate-800; "-" empty.
 * <InlineFacts items>   one wrapping line of "Label: value" facts with thin separators
 *     (vitals, short facts). items: [{ label, value, unit }]; empty values show "-".
 * <PreviewValue clamp>   clinical paragraph 14/22, keeps line breaks, "-" when empty.
 */
import React from "react";
import { TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import { EMPTY_VALUE, isEmptyValue } from "./format";
import styles from "./PreviewBits.module.css";

export function SectionHeading({ icon, title, trailing, as: Tag = "h4", id }) {
  return (
    <div className={styles.head} data-kit="section-heading">
      {icon ? (
        <span className={styles.chip} aria-hidden="true">
          <TPLibraryIcon name={icon} variant="bulk" size={18} />
        </span>
      ) : null}
      <Tag className={styles.title} id={id}>
        {title}
      </Tag>
      {trailing ? <span className={styles.trailing}>{trailing}</span> : null}
    </div>
  );
}

export function PreviewSection({ title, icon, trailing, boxed = false, children, className, ...rest }) {
  return (
    <section
      className={[styles.section, className].filter(Boolean).join(" ")}
      data-boxed={boxed || undefined}
      data-kit="preview-section"
      {...rest}
    >
      {title != null ? <SectionHeading icon={icon} title={title} trailing={trailing} /> : null}
      <div className={styles.sectionBody}>{children}</div>
    </section>
  );
}

/** divider: "solid" | "dashed" | "none" | "cards" (each top-level section becomes a violet card)
 *  | "facts" (unboxed sections inside a record card, values as inline facts). */
export function SectionStack({ divider = "solid", gap, children, className }) {
  return (
    <div
      className={[styles.stack, className].filter(Boolean).join(" ")}
      data-divider={divider}
      data-gap={gap || undefined}
      data-kit="section-stack"
    >
      {children}
    </div>
  );
}

export function SectionBand({ icon, label, trailing }) {
  return (
    <div className={styles.band} data-kit="section-band">
      {icon ? <TPLibraryIcon name={icon} variant="linear" size={16} /> : null}
      <h5 className={styles.bandLabel}>{label}</h5>
      {trailing ? <span className={styles.bandTrailing}>{trailing}</span> : null}
    </div>
  );
}

export function SubGroup({ label, icon, trailing, children, className }) {
  return (
    <div className={[styles.subGroup, className].filter(Boolean).join(" ")} data-kit="sub-group">
      {label != null ? (
        <div className={styles.subHead}>
          <h5 className={styles.subLabel}>
            {icon ? <TPLibraryIcon name={icon} variant="bulk" size={14} /> : null}
            {label}
          </h5>
          {trailing ? <span className={styles.subTrailing}>{trailing}</span> : null}
        </div>
      ) : null}
      {children}
    </div>
  );
}

export function ValueGrid({ columns = 4, children, className }) {
  const cols = Math.min(Math.max(Number(columns) || 1, 1), 4);
  return (
    <div className={styles.gridBox}>
      <dl className={[styles.grid, className].filter(Boolean).join(" ")} data-cols={cols} data-kit="value-grid">
        {children}
      </dl>
    </div>
  );
}

/** tone="alert": a safety fact (e.g. a recorded allergy), shown with a warning icon and colour. */
export function ValueItem({ label, value, full = false, span, tone }) {
  const empty = isEmptyValue(value);
  const alert = tone === "alert" && !empty;
  return (
    <div
      className={styles.item}
      data-full={full || undefined}
      data-span={Number(span) === 2 ? "2" : undefined}
      data-tone={alert ? "alert" : undefined}
    >
      {label != null && label !== "" ? (
        <dt className={styles.itemLabel}>
          {alert ? <TPLibraryIcon name="danger" variant="bulk" size={14} className={styles.alertIcon} aria-hidden="true" /> : null}
          {typeof label === "string" ? label.replace(/:\s*$/, "") : label}
        </dt>
      ) : null}
      <dd className={styles.itemValue} data-empty={empty || undefined}>
        {empty ? EMPTY_VALUE : value}
      </dd>
    </div>
  );
}

export function InlineFacts({ items = [], className }) {
  const list = items.filter(Boolean);
  if (!list.length) return null;
  return (
    <dl className={[styles.facts, className].filter(Boolean).join(" ")} data-kit="inline-facts">
      {list.map((item, index) => {
        const empty = isEmptyValue(item.value);
        return (
          <div className={styles.fact} key={item.id || `${item.label}-${index}`}>
            <dt className={styles.factLabel}>{item.label}:</dt>
            <dd className={styles.factValue} data-empty={empty || undefined}>
              {empty ? EMPTY_VALUE : item.value}
              {!empty && item.unit ? <span className={styles.factUnit}> {item.unit}</span> : null}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/**
 * FactTags: record facts (date, time) as small neutral tonal tags with a linear icon, the label
 * quiet and the value strong (owner, 07-Dec-2026). items: [{ id, label, value, icon }].
 */
export function FactTags({ items = [], className }) {
  const list = items.filter((item) => item && !isEmptyValue(item.value));
  if (!list.length) return null;
  return (
    <ul className={[styles.tags, className].filter(Boolean).join(" ")} data-kit="fact-tags">
      {list.map((item, index) => (
        <li className={styles.tag} key={item.id || `${item.label}-${index}`}>
          {item.icon ? <TPLibraryIcon name={item.icon} variant="linear" size={16} /> : null}
          {item.label ? <span className={styles.tagLabel}>{`${item.label}:`}</span> : null}
          <span className={styles.tagValue}>{item.value}</span>
        </li>
      ))}
    </ul>
  );
}

export function PreviewValue({ children, clamp = false, className }) {
  const empty = isEmptyValue(children);
  return (
    <div
      className={[styles.value, className].filter(Boolean).join(" ")}
      data-clamp={clamp || undefined}
      data-empty={empty || undefined}
    >
      {empty ? EMPTY_VALUE : children}
    </div>
  );
}

export default PreviewSection;
