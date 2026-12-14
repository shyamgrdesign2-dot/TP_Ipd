/**
 * Who filled the discharge summary, the strip at the top of the EditorShell scroll area.
 * Legacy (DischargeSummary.jsx renderHeaderSection): the remote FilledByCard, only when
 * currentDischargeSummaryFilledByDetails.createdByName exists: name, role, "being filled"
 * until the record has createdAt, then the filled-on date.
 * v2: the kit FilledByStrip ("Filled By" or "Being Filled By", name, role, and the filled-on
 * date and time as a read-only fact). Discharge has no date / time / period controls, so none
 * are passed.
 */
import React from "react";
import { FilledByStrip, formatDateTime12 } from "../../../kit";
import { filledByOf } from "../dischargeEditorV2Helpers";

export default function FilledByLineV2({ details }) {
  const filled = filledByOf(details);
  if (!filled) return null;
  return (
    <div data-testid="ds-filled-by">
      <FilledByStrip
        label={filled.label.replace(/:$/, "")}
        name={filled.author}
        role={filled.role}
        items={filled.time ? [formatDateTime12(filled.time)] : []}
      />
    </div>
  );
}
