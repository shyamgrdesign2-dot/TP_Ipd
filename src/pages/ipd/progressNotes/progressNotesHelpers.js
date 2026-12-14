/**
 * progressNotesHelpers: pure helpers of the Progress Notes editor, shared by the legacy view
 * (progressNotes.jsx) and the v2 view (v2/progress/editor/ProgressNotesEditorV2.jsx) through
 * useProgressNotesController.
 * Moved VERBATIM from progressNotes.jsx lines 63-78 (git HEAD 69d3d75dc).
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { isEmptyRichText } from "../../../components/PDFGenerator/index.js";
import { isWrittenProgressNote } from "../tabRx/services/writtenEntriesApi";

export const vitalHasValue = (vitals) =>
  !!vitals &&
  typeof vitals === "object" &&
  Object.values(vitals).some((value) => value != null && String(value).trim() !== "");

// Header Autofill copies a previous typed note. A written or empty note has nothing to copy.
export const progressNoteHasTypedData = (row) => {
  if (!row || isWrittenProgressNote(row)) return false;
  const bag = row.progressNotes || {};
  return (
    !isEmptyRichText(bag.chiefComplaint) ||
    !isEmptyRichText(bag.findings) ||
    !isEmptyRichText(bag.additionalRemarks) ||
    vitalHasValue(bag.vitals)
  );
};
