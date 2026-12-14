# Legacy restore: consultant-editor

All owned legacy files now render the HEAD (69d3d75dc) markup; behaviour moved verbatim into
controllers next to them.

ConsultantNotes.jsx
- REVERTED: `data-ipd-editor={isEditable ? "" : undefined}` on the root div (presentation hook for the
  in-place restyle; present on ipd-inplace-restyle-snapshot, not at HEAD).
- MOVED: lines 75 and 81-197 -> consultantNotesEditorHelpers.js; lines 200-599, 695-697, 728-844,
  901-910 -> useConsultantNotesController.js. renderSections / renderFilledBySection /
  renderBottomSection and the JSX stay, byte-identical. Only hook-order change: renderSections'
  useCallback now runs after all controller hooks (no side effects; no behaviour change).
- KEPT behaviour hunks: none (no working-tree behaviour change existed in this file).

ProgressSummary.jsx
- REVERTED: div -> button / span semantic swap and alt="" (restyle-era a11y/presentation hunk).
  The file is byte-identical to HEAD.

Vitals.jsx, ClinicalAssessment.jsx, AdditionalRemarks.jsx, AgentAlex.jsx
- No working-tree hunks existed. Behaviour moved verbatim into useVitalsController.js (lines 10-16),
  useClinicalAssessmentController.js (16-107), useAdditionalRemarksController.js (16-104),
  useAgentAlexController.js (11-31). JSX unchanged.
