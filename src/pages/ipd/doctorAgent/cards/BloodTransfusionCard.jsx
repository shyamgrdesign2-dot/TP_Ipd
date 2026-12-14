import React from "react";
import AgentCardShell from "./AgentCardShell";

function formatObsTime(t) {
  if (!t) return "";
  var parts = t.split(":");
  var h = parseInt(parts[0], 10);
  var m = parts[1] || "00";
  var ampm = h >= 12 ? "PM" : "AM";
  var h12 = h % 12 || 12;
  return h12 + ":" + m + " " + ampm;
}

const BloodTransfusionCard = ({ data, loading, error }) => {
  const records = Array.isArray(data) ? data : [];

  return (
    <AgentCardShell icon="droplet" title="Blood Transfusion" loading={loading}>
      {error ? (
        <p className="da-card-error">{error}</p>
      ) : (
        records.length === 0 ? (
          <p className="da-card-empty">No blood transfusion records</p>
        ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {records.map((rec) => (
            <div key={rec.id}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                <span className={`da-chip da-chip--${rec.status === "Completed" ? "green" : "orange"}`}>{rec.status}</span>
                <span className="da-chip da-chip--red" style={{ fontWeight: 600 }}>{rec.bloodGroup}</span>
              </div>
              <div className="da-notes-fields">
                <div className="da-notes-field">
                  <span className="da-notes-label">Component</span>
                  <span className="da-notes-value">{rec.component}</span>
                </div>
                <div className="da-notes-field">
                  <span className="da-notes-label">Pack no.</span>
                  <span className="da-notes-value">{rec.packNumber}</span>
                </div>
                <div className="da-notes-field">
                  <span className="da-notes-label">Volume</span>
                  <span className="da-notes-value">{rec.volumeTransfused}/{rec.volume} mL</span>
                </div>
                <div className="da-notes-field">
                  <span className="da-notes-label">Reaction</span>
                  <span className={`da-notes-value ${rec.reaction === "None" ? "da-c-green" : "da-c-red"}`}>{rec.reaction}</span>
                </div>
                <div className="da-notes-field">
                  <span className="da-notes-label">Recorded by</span>
                  <span className="da-notes-value">{rec.recordedBy}</span>
                </div>
              </div>
              {rec.observations?.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  <div className="da-labs-table-wrap">
                    <table className="da-labs-table">
                      <thead>
                        <tr>
                          <th>Time</th>
                          <th>Temp</th>
                          <th>HR</th>
                          <th>BP</th>
                          <th>SpO2</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rec.observations.map((obs, j) => (
                          <tr key={j}>
                            <td className="da-c-muted" style={{ fontSize: 11 }}>{formatObsTime(obs.time)}</td>
                            <td>{obs.temp}</td>
                            <td>{obs.hr}</td>
                            <td>{obs.bp}</td>
                            <td>{obs.spo2}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
        )
      )}
    </AgentCardShell>
  );
};

export default BloodTransfusionCard;
