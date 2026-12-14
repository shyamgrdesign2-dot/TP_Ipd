import React, { useState, useMemo } from "react";
import AgentCardShell from "./AgentCardShell";
import MiniLineChart from "./MiniLineChart";

var ALL_VITALS = [
  { key: "bp", label: "BP (systolic)", unit: "mmHg", color: "#6366f1", refHigh: 140, refLow: 90, extract: function (v) { return parseInt(v.bp); } },
  { key: "dbp", label: "BP (diastolic)", unit: "mmHg", color: "#8b5cf6", refHigh: 90, refLow: 60, extract: function (v) { var parts = String(v.bp).split("/"); return parts[1] ? parseInt(parts[1]) : null; } },
  { key: "hr", label: "Heart Rate", unit: "bpm", color: "#f59e0b", refHigh: 100, refLow: 60, extract: function (v) { return v.hr; } },
  { key: "spo2", label: "SpO2", unit: "%", color: "#10b981", refLow: 95, extract: function (v) { return v.spo2; } },
  { key: "temp", label: "Temperature", unit: "°C", color: "#ef4444", refHigh: 38, extract: function (v) { return v.temp; } },
  { key: "rr", label: "Resp. Rate", unit: "/min", color: "#06b6d4", refHigh: 20, refLow: 12, extract: function (v) { return v.rr; } },
];

var VitalTrendsCard = function ({ data, loading, error }) {
  var trends = Array.isArray(data) ? data : [];

  var availableVitals = useMemo(function () {
    if (trends.length < 2) return [];
    return ALL_VITALS.filter(function (v) {
      var vals = trends.map(v.extract).filter(function (x) { return x != null && !isNaN(x); });
      return vals.length >= 2;
    });
  }, [trends]);

  var activeState = useState("bp");
  var activeVital = activeState[0];
  var setActiveVital = activeState[1];

  if (availableVitals.length === 0 && !loading) return (
    <AgentCardShell icon="chart" title="Vital Trends" loading={false} infoTooltip="Displays trend lines for abnormal vitals and critical lab parameters that have more than one data point.">
      <p className="da-card-empty">Not enough data points to plot trends</p>
    </AgentCardShell>
  );

  var vital = availableVitals.find(function (v) { return v.key === activeVital; }) || availableVitals[0];
  if (!vital) return null;

  var reversed = [].concat(trends).reverse();
  var labels = reversed.map(function (v) {
    var datePart = (v.date || "").slice(5);
    var t = v.time || "";
    if (t) {
      var parts = t.split(":");
      var h = parseInt(parts[0], 10);
      var m = parts[1] || "00";
      var ampm = h >= 12 ? "PM" : "AM";
      var h12 = h % 12 || 12;
      t = h12 + ":" + m + " " + ampm;
    }
    return datePart + " " + t;
  });
  var values = reversed.map(vital.extract);

  return (
    <AgentCardShell icon="chart" title="Vital Trends" loading={loading} infoTooltip="Displays trend lines for abnormal vitals and critical lab parameters that have more than one data point.">
      {error ? (
        <p className="da-card-error">{error}</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div className="da-chart-tabs">
            {availableVitals.map(function (v) {
              return (
                <button
                  key={v.key}
                  type="button"
                  className={"da-chart-tab" + (vital.key === v.key ? " da-chart-tab--active" : "")}
                  onClick={function () { setActiveVital(v.key); }}
                >
                  {v.label}
                </button>
              );
            })}
          </div>
          <MiniLineChart
            labels={labels}
            datasets={[{ label: vital.label, data: values, color: vital.color }]}
            height={140}
            refHigh={vital.refHigh}
            refLow={vital.refLow}
          />
          <div className="da-chart-legend">
            <span className="da-chart-legend-item">
              <span className="da-chart-legend-dot" style={{ background: vital.color }} />
              {vital.label} ({vital.unit})
            </span>
            {(vital.refHigh != null || vital.refLow != null) && (
              <span className="da-chart-legend-item">
                <span className="da-chart-legend-line" />
                Ref range
              </span>
            )}
          </div>
        </div>
      )}
    </AgentCardShell>
  );
};

export default VitalTrendsCard;
