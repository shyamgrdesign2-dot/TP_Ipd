import React from "react";
import AgentCardShell from "./AgentCardShell";
import { getAlertTier } from "../engine/alertEngine";
import { TIER_COLORS } from "../constants";

const BloodSugarCard = ({ data, loading, error }) => {
  const readings = Array.isArray(data) ? data : data ? [data] : [];
  const tier = getAlertTier("bloodSugar", data);
  const latest = readings[0];
  const ts = latest?.recordedAt ?? latest?.recorded_at ?? latest?.timestamp;

  return (
    <AgentCardShell icon="chart" title="Blood Sugar" loading={loading}>
      {error ? (
        <p className="da-card-error">{error}</p>
      ) : readings.length === 0 ? (
        <p className="da-card-empty">No blood sugar readings recorded</p>
      ) : (
        <div className="da-bs-list">
          {readings.slice(0, 5).map((r, i) => {
            const type = r.readingType ?? r.reading_type ?? r.type ?? "RBS";
            const value = r.bloodSugar ?? r.blood_sugar ?? r.value ?? "-";
            const insulin = r.insulinGiven ?? r.insulin_given ?? r.insulin;
            const valNum = Number(value);
            let valTier = "stable";
            if (valNum > 300 || valNum < 70) valTier = "critical";
            else if (valNum > 200) valTier = "warning";
            const color = TIER_COLORS[valTier]?.text;

            return (
              <div key={r.id || i} className="da-bs-row">
                <span className="da-bs-type">{type}</span>
                <span className="da-bs-value" style={color ? { color } : undefined}>
                  {value} <span className="da-bs-unit">mg/dL</span>
                </span>
                {insulin != null && (
                  <span className="da-bs-insulin">
                    Insulin: {insulin}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </AgentCardShell>
  );
};

export default BloodSugarCard;
