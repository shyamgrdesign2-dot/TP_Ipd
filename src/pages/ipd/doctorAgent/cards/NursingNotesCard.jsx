import React from "react";
import AgentCardShell from "./AgentCardShell";

const FIELD_DEFS = [
  { key: "generalCondition", fallback: "general_condition", label: "General Condition" },
  { key: "consciousness", fallback: "consciousness_level", label: "Consciousness" },
  { key: "diet", fallback: "diet_type", label: "Diet" },
  { key: "mobility", fallback: "mobility_status", label: "Mobility" },
  { key: "painScore", fallback: "pain_score", label: "Pain Score" },
  { key: "nursingPlan", fallback: "nursing_plan", label: "Nursing Plan" },
];

const NursingNotesCard = ({ data, loading, error }) => {
  const notes = Array.isArray(data) ? data : data?.notes || [];
  const latest = notes[0] || null;
  const ts = latest?.recordedAt ?? latest?.recorded_at ?? latest?.timestamp;
  const shift = latest?.shift ?? latest?.shiftType ?? latest?.shift_type;
  const recordedBy = latest?.recordedBy ?? latest?.recorded_by ?? latest?.nurse;

  return (
    <AgentCardShell icon="clipboard" title="Nursing Notes" loading={loading}>
      {error ? (
        <p className="da-card-error">{error}</p>
      ) : !latest ? (
        <p className="da-card-empty">No nursing notes recorded yet</p>
      ) : (
        <div className="da-notes-wrap">
          <div className="da-notes-fields">
            {FIELD_DEFS.map((f) => {
              const val = latest[f.key] ?? latest[f.fallback];
              if (val == null || val === "") return null;
              return (
                <div key={f.key} className="da-notes-field">
                  <span className="da-notes-label">{f.label}</span>
                  <span className="da-notes-value">{val}</span>
                </div>
              );
            })}
          </div>
          <div className="da-notes-meta">
            {shift && <span className="da-chip da-chip--grey">{shift}</span>}
            {recordedBy && (
              <span className="da-card-footer-note">Recorded by {recordedBy}</span>
            )}
          </div>
        </div>
      )}
    </AgentCardShell>
  );
};

export default NursingNotesCard;
