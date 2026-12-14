import React from "react";
import AgentCardShell from "./AgentCardShell";
import { getAlertTier } from "../engine/alertEngine";
import { TIER_COLORS } from "../constants";

const PainCard = ({ data, loading, error }) => {
  const records = Array.isArray(data) ? data : data ? [data] : [];
  const latest = records[0] || null;
  const tier = getAlertTier("pain", data);
  const ts = latest?.recordedAt ?? latest?.recorded_at ?? latest?.timestamp;

  const score = latest?.painScore ?? latest?.pain_score ?? latest?.score;
  const location = latest?.painLocation ?? latest?.pain_location ?? latest?.location;
  const severity = latest?.severity ?? latest?.painSeverity ?? latest?.pain_severity;
  const scaleType = latest?.scaleType ?? latest?.scale_type ?? latest?.scale;
  const color = TIER_COLORS[tier]?.text;

  return (
    <AgentCardShell icon="alert" title="Pain" loading={loading}>
      {error ? (
        <p className="da-card-error">{error}</p>
      ) : !latest ? (
        <p className="da-card-empty">No pain assessments recorded</p>
      ) : (
        <div className="da-pain-wrap">
          {score != null && (
            <div className="da-pain-score-row">
              <span className="da-pain-big-score" style={color ? { color } : undefined}>
                {score}
              </span>
              <span className="da-pain-out-of">/10</span>
            </div>
          )}
          <div className="da-pain-details">
            {location && (
              <div className="da-pain-detail">
                <span className="da-pain-detail-label">Location</span>
                <span>{location}</span>
              </div>
            )}
            {severity && (
              <div className="da-pain-detail">
                <span className="da-pain-detail-label">Severity</span>
                <span>{severity}</span>
              </div>
            )}
            {scaleType && (
              <div className="da-pain-detail">
                <span className="da-pain-detail-label">Scale</span>
                <span>{scaleType}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </AgentCardShell>
  );
};

export default PainCard;
