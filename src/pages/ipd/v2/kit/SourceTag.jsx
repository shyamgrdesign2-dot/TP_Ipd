/**
 * SourceTag: the record's source as a quiet neutral tag in the card header (owner, 07-Dec-2026).
 * Typed records have no Written | Digital switch, so this tag takes its place: the type icon and
 * the word "Typed", same height as the header buttons.
 */
import React from "react";
import { TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import styles from "./SourceTag.module.css";

export default function SourceTag({ label = "Typed", icon = "type-text-square" }) {
  return (
    <span className={styles.tag} data-kit="source-tag">
      <TPLibraryIcon name={icon} variant="bulk" size={16} />
      <span>{label}</span>
    </span>
  );
}
