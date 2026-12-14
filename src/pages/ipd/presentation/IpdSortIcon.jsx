import React from "react";
import { TPIcon } from "@dhspl-tatvacare/tesseract-ui";

export default function IpdSortIcon({ sortOrder }) {
  return <TPIcon name={sortOrder === "ascend" ? "sort-ascending" : sortOrder === "descend" ? "sort-descending" : "sort"}
    size={14} aria-hidden="true" style={{ color: sortOrder ? "var(--tesseract-fg-link)" : "var(--tesseract-fg-tertiary)" }} />;
}
