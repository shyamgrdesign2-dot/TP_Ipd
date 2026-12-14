/**
 * InfoStrip: the one thin "who and when" strip for every v2 preview and form (owner feedback
 * 07-Dec-2026: replace the big Filled By card everywhere with one short, reusable strip).
 *
 *   [darker tonal box + user icon] Filled by  Dr Name | Role ............ Created at: 04 Dec'26, 11:25 AM
 *
 * Props
 *   label     string  lead label ("Filled by", "Being filled by")
 *   name      node    person name
 *   role      node    role, shown as a soft tag (the existing role tag, owner 07-Dec-2026)
 *   items     array   right-side facts: strings or { label, value }
 *   variant   "card" (rounded tonal strip) | "band" (full-width band glued under a header) |
 *             "fade" (a band across the top of the workspace card, fading down into it; it
 *             scrolls away with the record)
 *   icon      string  optional lead icon (installed Tesseract name); none by default
 *   children  node    right-side controls (forms: date, time, period fields)
 *   className string
 */
import React from "react";
import { Badge, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import styles from "./InfoStrip.module.css";

function Fact({ item }) {
  if (item == null || item === "") return null;
  if (typeof item === "string") return <span className={styles.fact}>{item}</span>;
  return (
    <span className={styles.fact} data-fact={item.id || undefined}>
      {item.label ? <span className={styles.factLabel}>{`${item.label}:`}</span> : null}
      <span className={styles.factValue}>{item.value}</span>
    </span>
  );
}

export default function InfoStrip({ label = "Filled by", name, role, items = [], icon = null, variant = "card", children, className }) {
  const facts = (items || []).filter((it) => it != null && it !== "");
  return (
    <div className={[styles.strip, className].filter(Boolean).join(" ")} data-kit="info-strip" data-variant={variant}>
      {icon ? (
        <span className={styles.lead} aria-hidden="true">
          <TPLibraryIcon name={icon} variant="bulk" size={18} />
        </span>
      ) : null}
      <p className={styles.who}>
        {label ? <span className={styles.label}>{label}</span> : null}
        {name ? <span className={styles.name}>{name}</span> : null}
        {role ? (
          <Badge className={styles.role} variant="soft" color="violet" size="sm" icons="none">
            {role}
          </Badge>
        ) : null}
      </p>
      {facts.length || children ? (
        <div className={styles.end}>
          {facts.map((item, i) => (
            <Fact key={typeof item === "string" ? item : item.label || i} item={item} />
          ))}
          {children}
        </div>
      ) : null}
    </div>
  );
}
