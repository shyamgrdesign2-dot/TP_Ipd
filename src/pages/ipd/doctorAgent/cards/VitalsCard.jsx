import React from "react";
import AgentCardShell from "./AgentCardShell";
import { TIER_COLORS } from "../constants";
import { normalizeVitals } from "../utils/vitals";

const FlagArrow = ({ direction }) => (
  <svg width="8" height="8" viewBox="0 0 8 8" fill="none" style={{ display: "inline-block", verticalAlign: "middle", marginRight: 2 }}>
    {direction === "low" ? (
      <path d="M4 7L1 3h6L4 7Z" fill="#dc2626" />
    ) : (
      <path d="M4 1L7 5H1L4 1Z" fill="#dc2626" />
    )}
  </svg>
);

const VITAL_DEFS = [
  {
    key: "bp",
    label: "Blood Pressure",
    extract: (d) => {
      const sys = d.systolicBP;
      const dia = d.diastolicBP;
      return sys != null || dia != null ? `${sys ?? "-"}/${dia ?? "-"}` : null;
    },
    tier: (d) => {
      const sys = Number(d.systolicBP);
      if (!Number.isFinite(sys)) return "stable";
      if (sys > 180 || sys < 90) return "critical";
      if (sys > 140 || sys < 100) return "warning";
      return "stable";
    },
    direction: (d) => {
      const sys = Number(d.systolicBP);
      if (!Number.isFinite(sys)) return null;
      if (sys > 140) return "high";
      if (sys < 100) return "low";
      return null;
    },
    unit: "mmHg",
  },
  {
    key: "hr",
    label: "Heart Rate",
    extract: (d) => d.heartRate,
    tier: (d) => {
      const v = Number(d.heartRate);
      if (!Number.isFinite(v)) return "stable";
      if (v > 120 || v < 50) return "critical";
      if (v > 100 || v < 60) return "warning";
      return "stable";
    },
    direction: (d) => {
      const v = Number(d.heartRate);
      if (!Number.isFinite(v)) return null;
      if (v > 100) return "high";
      if (v < 60) return "low";
      return null;
    },
    unit: "bpm",
  },
  {
    key: "temp",
    label: "Temperature",
    extract: (d) => d.temperature,
    tier: (d) => {
      const v = Number(d.temperature);
      if (!Number.isFinite(v)) return "stable";
      if (v > 39) return "critical";
      if (v > 38) return "warning";
      return "stable";
    },
    direction: (d) => {
      const v = Number(d.temperature);
      if (!Number.isFinite(v)) return null;
      if (v > 38) return "high";
      return null;
    },
    unit: "°C",
  },
  {
    key: "spo2",
    label: "SpO2",
    extract: (d) => d.spO2,
    tier: (d) => {
      const v = Number(d.spO2);
      if (!Number.isFinite(v)) return "stable";
      if (v < 90) return "critical";
      if (v < 94) return "warning";
      return "stable";
    },
    direction: (d) => {
      const v = Number(d.spO2);
      if (!Number.isFinite(v)) return null;
      if (v < 94) return "low";
      return null;
    },
    unit: "%",
  },
  {
    key: "rr",
    label: "Respiratory Rate",
    extract: (d) => d.respiratoryRate,
    tier: (d) => {
      const v = Number(d.respiratoryRate);
      if (!Number.isFinite(v)) return "stable";
      if (v > 25 || v < 10) return "critical";
      if (v > 22 || v < 12) return "warning";
      return "stable";
    },
    direction: (d) => {
      const v = Number(d.respiratoryRate);
      if (!Number.isFinite(v)) return null;
      if (v > 22) return "high";
      if (v < 12) return "low";
      return null;
    },
    unit: "/min",
  },
  {
    key: "pain",
    label: "Pain Score",
    extract: (d) => d.painScore,
    tier: (d) => {
      const v = Number(d.painScore);
      if (!Number.isFinite(v)) return "stable";
      if (v >= 7) return "critical";
      if (v >= 4) return "warning";
      return "stable";
    },
    direction: (d) => {
      const v = Number(d.painScore);
      if (!Number.isFinite(v)) return null;
      if (v >= 4) return "high";
      return null;
    },
    unit: "/10",
  },
  {
    key: "bloodGlucose",
    label: "Blood Glucose",
    extract: (d) => d.bloodGlucose ?? d.blood_glucose ?? null,
    tier: (d) => {
      const v = Number(d.bloodGlucose ?? d.blood_glucose);
      if (!Number.isFinite(v)) return "stable";
      if (v > 250 || v < 60) return "critical";
      if (v > 180 || v < 70) return "warning";
      return "stable";
    },
    direction: (d) => {
      const v = Number(d.bloodGlucose ?? d.blood_glucose);
      if (!Number.isFinite(v)) return null;
      if (v > 180) return "high";
      if (v < 70) return "low";
      return null;
    },
    unit: "mg/dL",
  },
  {
    key: "weight",
    label: "Weight",
    extract: (d) => d.weight ?? null,
    tier: () => "stable",
    direction: () => null,
    unit: "kg",
  },
  {
    key: "gcs",
    label: "GCS",
    extract: (d) => {
      const gcs = d.gcs || d.GCS;
      if (!gcs) return null;
      const e = gcs.eye ?? gcs.e;
      const v = gcs.verbal ?? gcs.v;
      const m = gcs.motor ?? gcs.m;
      if (e == null && v == null && m == null) return null;
      const total = (Number(e) || 0) + (Number(v) || 0) + (Number(m) || 0);
      return `${total} (E${e}/V${v}/M${m})`;
    },
    tier: (d) => {
      const gcs = d.gcs || d.GCS;
      if (!gcs) return "stable";
      const e = Number(gcs.eye ?? gcs.e) || 0;
      const v = Number(gcs.verbal ?? gcs.v) || 0;
      const m = Number(gcs.motor ?? gcs.m) || 0;
      const total = e + v + m;
      if (total <= 8) return "critical";
      if (total <= 12) return "warning";
      return "stable";
    },
    direction: (d) => {
      const gcs = d.gcs || d.GCS;
      if (!gcs) return null;
      const total = (Number(gcs.eye ?? gcs.e) || 0) + (Number(gcs.verbal ?? gcs.v) || 0) + (Number(gcs.motor ?? gcs.m) || 0);
      if (total <= 12) return "low";
      return null;
    },
    unit: "",
  },
  {
    key: "mews",
    label: "MEWS",
    extract: (d) => d.mews ?? d.MEWS ?? null,
    tier: (d) => {
      const v = Number(d.mews ?? d.MEWS);
      if (!Number.isFinite(v)) return "stable";
      if (v >= 5) return "critical";
      if (v >= 3) return "warning";
      return "stable";
    },
    direction: (d) => {
      const v = Number(d.mews ?? d.MEWS);
      if (!Number.isFinite(v)) return null;
      if (v >= 3) return "high";
      return null;
    },
    unit: "",
  },
];

const VitalsCard = ({ data, loading, error }) => {
  const latest = normalizeVitals(data);
  const vitalsItems = latest
    ? VITAL_DEFS.map((def) => {
        const val = def.extract(latest);
        return val == null ? null : { def, val };
      }).filter(Boolean)
    : [];
  const ts = latest?.recordedAt;
  const recordedBy = latest?.recordedBy;

  return (
    <AgentCardShell icon="activity" title="Latest Vitals" loading={loading}>
      {error ? (
        <p className="da-card-error">{error}</p>
      ) : !latest || vitalsItems.length === 0 ? (
        <p className="da-card-empty">No vitals charted yet</p>
      ) : (
        <>
          <div className="da-vitals-grid">
            {vitalsItems.map(({ def, val }) => {
              const t = def.tier(latest);
              const dir = def.direction ? def.direction(latest) : null;
              const color = dir ? "#dc2626" : TIER_COLORS[t]?.text;
              return (
                <div key={def.key} className="da-vitals-item">
                  <span className="da-vitals-label">{def.label}</span>
                  <span className="da-vitals-value" style={color ? { color } : undefined}>
                    {dir && <FlagArrow direction={dir} />}
                    {val}
                    <span className={`da-vitals-unit${dir ? " da-vitals-unit--flagged" : ""}`}> {def.unit}</span>
                  </span>
                </div>
              );
            })}
          </div>
          {latest?.remarks && (
            <p className="da-vitals-remarks" style={{ fontSize: 11, color: "#64748b", margin: "6px 0 2px", fontStyle: "italic" }}>
              {latest.remarks}
            </p>
          )}
          {(recordedBy || ts) && (
            <p className="da-card-footer-note">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" style={{ display: "inline-block", verticalAlign: "middle", marginRight: 3 }}>
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5" />
                <path d="M12 6v6l4 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              {ts && new Date(ts).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true })}
              {recordedBy && ts ? " · " : ""}
              {recordedBy}
            </p>
          )}
        </>
      )}
    </AgentCardShell>
  );
};

export default VitalsCard;
