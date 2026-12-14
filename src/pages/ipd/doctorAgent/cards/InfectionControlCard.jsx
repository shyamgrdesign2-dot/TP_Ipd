import React from "react";
import AgentCardShell from "./AgentCardShell";

const InfectionControlCard = ({ data, loading, error }) => {
  const ic = data && typeof data === "object" && !Array.isArray(data) ? data : {};

  return (
    <AgentCardShell icon="shield" title="Infection Control" loading={loading}>
      {error ? (
        <p className="da-card-error">{error}</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="da-notes-fields">
            <div className="da-notes-field">
              <span className="da-notes-label">Isolation</span>
              <span className={`da-notes-value ${ic.isolationStatus === "Active" ? "da-c-red" : "da-c-green"}`}>
                {ic.isolationStatus || "None"}
              </span>
            </div>
            {ic.isolationType && (
              <div className="da-notes-field">
                <span className="da-notes-label">Type</span>
                <span className="da-notes-value">{ic.isolationType}</span>
              </div>
            )}
            <div className="da-notes-field">
              <span className="da-notes-label">Risk level</span>
              <span className={`da-notes-value ${ic.screeningRisk === "High" ? "da-c-red" : ic.screeningRisk === "Low" ? "da-c-green" : "da-c-amber"}`}>
                {ic.screeningRisk || "Not assessed"}
              </span>
            </div>
          </div>

          {ic.ppe && (
            <div>
              <div className="da-c-muted" style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>PPE required</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                {ic.ppe.gloves && <span className="da-chip da-chip--red">Gloves</span>}
                {ic.ppe.gown && <span className="da-chip da-chip--red">Gown</span>}
                {ic.ppe.n95 && <span className="da-chip da-chip--red">N95</span>}
                {ic.ppe.eyeProtection && <span className="da-chip da-chip--red">Eye protection</span>}
              </div>
            </div>
          )}

          {ic.alerts?.length > 0 && (
            <div>
              <div className="da-c-muted" style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Active alerts</div>
              {ic.alerts.map((alert, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 6, padding: "3px 0" }}>
                  <span className="da-c-red" style={{ fontSize: 12, fontWeight: 600 }}>{alert.pathogen}</span>
                  <span className="da-chip da-chip--red">{alert.status}</span>
                  <span className="da-c-muted" style={{ fontSize: 11 }}>Detected {alert.detectedAt}</span>
                </div>
              ))}
            </div>
          )}

          {ic.symptoms?.length > 0 && (
            <div>
              <div className="da-c-muted" style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Positive symptoms</div>
              <ul style={{ margin: 0, paddingLeft: 16 }}>
                {ic.symptoms.map((s, i) => (
                  <li key={i} className="da-c-red" style={{ fontSize: 12, lineHeight: 1.6 }}>{s}</li>
                ))}
              </ul>
            </div>
          )}

          {ic.screening && (
            <div>
              <div className="da-c-muted" style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Screening ({ic.screening.date})</div>
              <div className="da-notes-fields">
                <div className="da-notes-field">
                  <span className="da-notes-label">MRSA</span>
                  <span className={`da-notes-value ${ic.screening.mrsa === "Positive" ? "da-c-red" : "da-c-green"}`}>{ic.screening.mrsa}</span>
                </div>
                <div className="da-notes-field">
                  <span className="da-notes-label">CPre</span>
                  <span className={`da-notes-value ${ic.screening.cpre === "Positive" ? "da-c-red" : "da-c-green"}`}>{ic.screening.cpre}</span>
                </div>
                <div className="da-notes-field">
                  <span className="da-notes-label">COVID</span>
                  <span className={`da-notes-value ${ic.screening.covid === "Positive" ? "da-c-red" : "da-c-green"}`}>{ic.screening.covid}</span>
                </div>
              </div>
            </div>
          )}

          {ic.handHygiene && (
            <div className="da-notes-fields">
              <div className="da-notes-field">
                <span className="da-notes-label">Hand hygiene compliance</span>
                <span className="da-notes-value">{ic.handHygiene.compliance}% ({ic.handHygiene.observed}/{ic.handHygiene.totalOpportunities})</span>
              </div>
            </div>
          )}
        </div>
      )}
    </AgentCardShell>
  );
};

export default InfectionControlCard;
