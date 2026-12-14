import React from "react";
import { TPIcon } from "@dhspl-tatvacare/tesseract-ui";
import styles from "./IpdEmptyState.module.scss";

// One empty state for every IPD list and tab: large bulk icon, no tile behind
// it. Copy and actions stay with the caller.
export default function IpdEmptyState({ icon = "document-text", title, children, action }) {
  return (
    <div className={styles.empty} role="status">
      <span className={styles.icon} aria-hidden="true"><TPIcon name={icon} variant="bulk" size={56} /></span>
      {title && <p className={styles.title}>{title}</p>}
      {children && <p className={styles.text}>{children}</p>}
      {action}
    </div>
  );
}
