import React from "react";
import AgentCardShell from "./AgentCardShell";

const DialysisCard = ({ data, loading, error }) => {
  const sessions = Array.isArray(data) ? data : [];

  return (
    <AgentCardShell icon="activity" title="Dialysis" loading={loading}>
      {error ? (
        <p className="da-card-error">{error}</p>
      ) : (
        sessions.length === 0 ? (
          <p className="da-card-empty">No dialysis sessions recorded</p>
        ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {sessions.map((s) => (
            <div key={s.id}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{s.modality}</span>
                <span className={`da-chip da-chip--${s.status === "Completed" ? "green" : "orange"}`}>{s.status}</span>
              </div>
              <div className="da-notes-fields">
                <div className="da-notes-field">
                  <span className="da-notes-label">Access</span>
                  <span className="da-notes-value">{s.access}</span>
                </div>
                <div className="da-notes-field">
                  <span className="da-notes-label">Duration</span>
                  <span className="da-notes-value">{s.duration}</span>
                </div>
                <div className="da-notes-field">
                  <span className="da-notes-label">UF goal / achieved</span>
                  <span className="da-notes-value">{s.ufAchieved}/{s.ufGoal} mL</span>
                </div>
                <div className="da-notes-field">
                  <span className="da-notes-label">Dry weight</span>
                  <span className="da-notes-value">{s.dryWeight} kg</span>
                </div>
              </div>
              <div className="da-labs-table-wrap" style={{ marginTop: 8 }}>
                <table className="da-labs-table">
                  <thead>
                    <tr>
                      <th></th>
                      <th>Pre</th>
                      <th>Post</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="da-labs-param">BP</td>
                      <td>{s.preBP}</td>
                      <td>{s.postBP}</td>
                    </tr>
                    <tr>
                      <td className="da-labs-param">HR</td>
                      <td>{s.preHR}</td>
                      <td>{s.postHR}</td>
                    </tr>
                    <tr>
                      <td className="da-labs-param">Weight</td>
                      <td>{s.preWeight} kg</td>
                      <td>{s.postWeight} kg</td>
                    </tr>
                    {s.postSpo2 && (
                      <tr>
                        <td className="da-labs-param">SpO2</td>
                        <td>-</td>
                        <td>{s.postSpo2}%</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="da-notes-fields" style={{ marginTop: 6 }}>
                <div className="da-notes-field">
                  <span className="da-notes-label">Complication</span>
                  <span className={`da-notes-value ${s.complication ? "da-c-red" : "da-c-green"}`}>{s.complication || "None"}</span>
                </div>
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

export default DialysisCard;
