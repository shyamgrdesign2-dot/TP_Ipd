import React from "react";
import AgentCardShell from "./AgentCardShell";

const STATUS_COLORS = { Completed: "green", Running: "orange", Pending: "grey" };

const ChemoCard = ({ data, loading, error }) => {
  const sessions = Array.isArray(data) ? data : [];

  return (
    <AgentCardShell icon="alert" title="Chemotherapy" loading={loading}>
      {error ? (
        <p className="da-card-error">{error}</p>
      ) : (
        sessions.length === 0 ? (
          <p className="da-card-empty">No chemotherapy sessions recorded</p>
        ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {sessions.map((s) => (
            <div key={s.id || s.regimen}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{s.regimen}</span>
                <span className="da-chip da-chip--blue" style={{ fontSize: 10, fontWeight: 600 }}>{s.cycle}</span>
              </div>
              <div className="da-c-muted" style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Drugs</div>
              <div className="da-med-list">
                {s.drugs.map((d, j) => (
                  <div key={j} className="da-med-row">
                    <span className="da-med-name" style={{ fontSize: 12 }}>{d.name}</span>
                    <span className={`da-chip da-chip--${STATUS_COLORS[d.status] || "grey"}`}>{d.status}</span>
                  </div>
                ))}
              </div>
              {s.toxicities?.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  <div className="da-c-muted" style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Toxicities (CTCAE)</div>
                  <div className="da-labs-table-wrap">
                    <table className="da-labs-table">
                      <thead>
                        <tr>
                          <th>Symptom</th>
                          <th>Grade</th>
                        </tr>
                      </thead>
                      <tbody>
                        {s.toxicities.map((t, j) => (
                          <tr key={j}>
                            <td className="da-labs-param">{t.symptom}</td>
                            <td className={t.grade >= 3 ? "da-labs-value--flagged" : ""}>{t.grade >= 3 ? `Grade ${t.grade}` : `Grade ${t.grade}`}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              <div className="da-notes-fields" style={{ marginTop: 6 }}>
                <div className="da-notes-field">
                  <span className="da-notes-label">Nadir expected</span>
                  <span className="da-notes-value">Day {s.nadirExpectedDays}</span>
                </div>
                {s.nextCycleDate && (
                  <div className="da-notes-field">
                    <span className="da-notes-label">Next cycle</span>
                    <span className="da-notes-value">{s.nextCycleDate}</span>
                  </div>
                )}
                <div className="da-notes-field">
                  <span className="da-notes-label">Recorded by</span>
                  <span className="da-notes-value">{s.recordedBy}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
        )
      )}
    </AgentCardShell>
  );
};

export default ChemoCard;
