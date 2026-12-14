/**
 * AuthorLine: the record card footer (owner, 07-Dec-2026). The doctor's name at the left end with
 * their role as a soft tag; anything else about the record (its source: Stylus / Typed) at the
 * right end.
 *
 * Props: name, role, end (node), label (optional lead, e.g. "By"), className.
 */
import React from "react";
import { Badge } from "@dhspl-tatvacare/tesseract-ui";
import { isEmptyValue } from "./format";
import styles from "./AuthorLine.module.css";

export default function AuthorLine({ name, role, end, label, className }) {
  const hasName = !isEmptyValue(name);
  const hasRole = !isEmptyValue(role);
  if (!hasName && !hasRole && !end) return null;
  return (
    <div className={[styles.line, className].filter(Boolean).join(" ")} data-kit="author-line">
      <p className={styles.who}>
        {label && hasName ? <span className={styles.label}>{label}</span> : null}
        {hasName ? <span className={styles.name}>{name}</span> : null}
        {hasRole ? (
          <Badge className={styles.role} variant="soft" color="violet" size="sm" icons="none">
            {role}
          </Badge>
        ) : null}
      </p>
      {end ? <span className={styles.end}>{end}</span> : null}
    </div>
  );
}
