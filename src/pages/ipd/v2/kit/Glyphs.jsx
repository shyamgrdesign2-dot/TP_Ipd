/**
 * The owner's exact glyphs (07-Dec-2026), used everywhere in v2:
 *   PlusGlyph   straight / linear / essential / add       (every "add" / "new" CTA)
 *   KebabGlyph  straight / bold / settings / 3-dots-more, turned 90deg (vertical three dots)
 */
import React from "react";
import { TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import styles from "./Glyphs.module.css";

export function PlusGlyph({ size = 18, className }) {
  return <TPLibraryIcon name="add" family="essential" corner="straight" variant="linear" size={size} className={className} />;
}

export function KebabGlyph({ size = 18, className }) {
  return (
    <TPLibraryIcon
      name="3-dots-more"
      family="settings"
      corner="straight"
      variant="bold"
      size={size}
      className={[styles.vertical, className].filter(Boolean).join(" ")}
    />
  );
}

/** Owner's download glyph (07-Dec-2026): straight / linear / arrow / download-arrow, everywhere. */
export function DownloadGlyph({ size = 18, className }) {
  return <TPLibraryIcon name="download-arrow" family="arrow" corner="straight" variant="linear" size={size} className={className} />;
}

/** Owner's letterhead glyph (09-Dec-2026): rounded / linear / school-learning / note-2. */
export function LetterheadGlyph({ size = 18, className }) {
  return <TPLibraryIcon name="note-2" family="school-learning" variant="linear" size={size} className={className} />;
}

/** Icon element for an action name: the owner's glyphs where they exist, else the library icon. */
export function actionGlyph(name, variant = "bulk", size = 18) {
  if (name === "download-arrow") return <DownloadGlyph size={size} />;
  return <TPLibraryIcon name={name} variant={variant} size={size} />;
}
