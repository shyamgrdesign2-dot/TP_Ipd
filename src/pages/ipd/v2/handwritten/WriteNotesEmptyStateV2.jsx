/**
 * WriteNotesEmptyStateV2: empty state of a Write Notes tab (Progress / Consultant / OT) with the
 * Stylus | Type entry button (v2). Same props and copy as legacy WriteNotesEmptyState:
 * title "Add <formTitle>", the host's emptyStateText, and the "Write <noun>" split button (shown
 * as "Stylus <noun>" by EntryModeButtonV2, SPEC 18.7).
 *
 * Props: formKey, emptyStateText, formTitle, onSelect(mode).
 */
import React from "react";
import { EmptyState, ScopeRoot, sectionIcon } from "../kit";
import { entryNounFor } from "../../tabRx/constants";
import EntryModeButtonV2 from "./EntryModeButtonV2";

export default function WriteNotesEmptyStateV2({ formKey, emptyStateText, formTitle, onSelect }) {
  const noun = entryNounFor(formKey);
  const title = formTitle || "Notes";
  return (
    <ScopeRoot surface="handwritten-empty">
      <EmptyState
        icon={sectionIcon(title, formKey)}
        title={`Add ${title}`}
        description={emptyStateText}
        action={<EntryModeButtonV2 label={`Write ${noun}`} noun={noun} onSelect={onSelect} />}
      />
    </ScopeRoot>
  );
}
