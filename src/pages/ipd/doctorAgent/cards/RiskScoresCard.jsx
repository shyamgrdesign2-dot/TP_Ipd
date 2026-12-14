import React from "react";
import AgentCardShell from "./AgentCardShell";
import { getAlertTier } from "../engine/alertEngine";
import { TIER_COLORS } from "../constants";

const SCORE_DEFS = [
  {
    key: "braden",
    label: "Braden Scale",
    extract: (d) => d.bradenScore ?? d.braden_score ?? d.braden,
    scale: "6-23 (lower = higher risk)",
    tier: (v) => {
      const n = Number(v);
      if (n <= 12) return "critical";
      if (n <= 15) return "warning";
      return "stable";
    },
  },
  {
    key: "fall",
    label: "Fall Risk (Morse)",
    extract: (d) => d.fallScore ?? d.fall_score ?? d.fall,
    scale: "0-125 (higher = higher risk)",
    tier: (v) => {
      const n = Number(v);
      if (n >= 45) return "critical";
      if (n >= 25) return "warning";
      return "stable";
    },
  },
  {
    key: "pain",
    label: "Pain Score",
    extract: (d) => d.painScore ?? d.pain_score ?? d.pain,
    scale: "0-10",
    tier: (v) => {
      const n = Number(v);
      if (n >= 7) return "critical";
      if (n >= 4) return "warning";
      return "stable";
    },
  },
  {
    key: "qsofa",
    label: "qSOFA",
    extract: (d) => d.qsofaScore ?? d.qsofa_score ?? d.qsofa ?? d.qSOFA,
    scale: "0-3",
    tier: (v) => {
      const n = Number(v);
      if (n >= 2) return "critical";
      if (n >= 1) return "warning";
      return "stable";
    },
  },
];

const RiskScoresCard = ({ data, loading, error }) => {
  const record = Array.isArray(data) ? data[0] : data;
  const tier = getAlertTier("riskScores", data);
  const ts = record?.recordedAt ?? record?.recorded_at ?? record?.timestamp;

  return (
    <AgentCardShell icon="shield" title="Risk Scores" loading={loading}>
      {error ? (
        <p className="da-card-error">{error}</p>
      ) : !record ? (
        <p className="da-card-empty">No risk assessments completed</p>
      ) : (
        <div className="da-risk-list">
          {SCORE_DEFS.map((def) => {
            const val = def.extract(record);
            if (val == null) return null;
            const t = def.tier(val);
            const color = TIER_COLORS[t]?.text;
            return (
              <div key={def.key} className="da-risk-row">
                <div className="da-risk-info">
                  <span className="da-risk-label">{def.label}</span>
                  <span className="da-risk-scale">{def.scale}</span>
                </div>
                <span className="da-risk-value" style={color ? { color } : undefined}>
                  {val}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </AgentCardShell>
  );
};

export default RiskScoresCard;
