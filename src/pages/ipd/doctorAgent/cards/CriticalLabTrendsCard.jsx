import React, { useState } from "react";
import AgentCardShell from "./AgentCardShell";
import MiniLineChart from "./MiniLineChart";

var COLORS = ["#6366f1", "#ef4444", "#f59e0b", "#10b981", "#8b5cf6", "#ec4899", "#14b8a6"];

function parseRefRange(refRange) {
  if (!refRange) return { refLow: undefined, refHigh: undefined };
  var s = String(refRange).replace(/[%\s]/g, "").trim();
  if (s.startsWith("<")) {
    var val = parseFloat(s.slice(1));
    return { refLow: undefined, refHigh: isNaN(val) ? undefined : val };
  }
  if (s.startsWith(">")) {
    var val2 = parseFloat(s.slice(1));
    return { refLow: isNaN(val2) ? undefined : val2, refHigh: undefined };
  }
  var parts = s.split("-");
  if (parts.length === 2) {
    var lo = parseFloat(parts[0]);
    var hi = parseFloat(parts[1]);
    return { refLow: isNaN(lo) ? undefined : lo, refHigh: isNaN(hi) ? undefined : hi };
  }
  return { refLow: undefined, refHigh: undefined };
}

function parseValue(v) {
  if (typeof v === "number") return v;
  return parseFloat(String(v).replace(/,/g, ""));
}

var CriticalLabTrendsCard = function ({ data, loading, error }) {
  var labs = Array.isArray(data) ? data : [];
  var activeState = useState(0);
  var activeLab = activeState[0];
  var setActiveLab = activeState[1];

  if (labs.length === 0 && !loading) return (
    <AgentCardShell icon="clipboard" title="Critical Lab Trends" loading={false}>
      <p className="da-card-empty">Not enough data points to plot trends</p>
    </AgentCardShell>
  );

  var lab = labs[activeLab] || labs[0];
  if (!lab) return null;

  var reversed = [].concat(lab.readings || []).reverse();
  var labels = reversed.map(function (r) { return r.date ? r.date.slice(5) : ""; });
  var values = reversed.map(function (r) { return parseValue(r.value); });

  var ref = parseRefRange(lab.refRange);

  return (
    <AgentCardShell icon="clipboard" title="Critical Lab Trends" loading={loading}>
      {error ? (
        <p className="da-card-error">{error}</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div className="da-chart-tabs">
            {labs.map(function (l, i) {
              return (
                <button
                  key={i}
                  type="button"
                  className={"da-chart-tab" + (activeLab === i ? " da-chart-tab--active" : "")}
                  onClick={function () { setActiveLab(i); }}
                >
                  {l.name}
                </button>
              );
            })}
          </div>
          <MiniLineChart
            labels={labels}
            datasets={[{ label: lab.name, data: values, color: COLORS[activeLab % COLORS.length] }]}
            height={140}
            refHigh={ref.refHigh}
            refLow={ref.refLow}
          />
          <div className="da-chart-legend">
            <span className="da-chart-legend-item">
              <span className="da-chart-legend-dot" style={{ background: COLORS[activeLab % COLORS.length] }} />
              {lab.name} ({lab.unit})
            </span>
            <span className="da-chart-legend-item">
              <span className="da-chart-legend-line" />
              Ref: {lab.refRange}
            </span>
          </div>
        </div>
      )}
    </AgentCardShell>
  );
};

export default CriticalLabTrendsCard;
