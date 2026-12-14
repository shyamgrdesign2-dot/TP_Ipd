/**
 * WorkspaceContentV2 (owner: shell): the per-case content wrapper for every v2 workspace tab
 * that patientDetails.jsx renders through renderContentV2.
 *
 * It sits inside the shell's content region (PatientWorkspaceLayoutV2), which is the ONE scroll
 * owner and already carries the bottom clearance for the floating glass toolbar. This wrapper
 * only gives each surface a full-width flex column that is at least as tall as the region, so a
 * surface that fills (the written discharge summary page viewer) can grow with `flex: 1`.
 *
 * Props contract (unchanged from the architect's stub):
 *   activeItemId   string  the workspace menu id ("assessment", "progress", ...)
 *   children       node    the surface (a *PreviewV2 component)
 */
import React from "react";
import styles from "./WorkspaceContentV2.module.css";

export default function WorkspaceContentV2({ activeItemId, children }) {
  return (
    <div className={styles.workspace} data-ipd-v2-workspace={activeItemId || ""}>
      {children}
    </div>
  );
}
