import React, { useState } from "react";
import AgentCardShell from "./AgentCardShell";

function parseRefRange(refRange) {
  if (!refRange) return { display: "-" };
  var s = String(refRange).trim();
  if (s.startsWith("<")) return { display: s };
  if (s.startsWith(">")) return { display: s };
  var parts = s.split("-");
  if (parts.length === 2) {
    var lo = parts[0].trim();
    var hi = parts[1].trim();
    return { display: lo + " - " + hi };
  }
  return { display: s };
}

function formatLabDate(dateStr) {
  if (!dateStr) return "";
  var d = new Date(dateStr);
  if (isNaN(d)) return "";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

var RefTooltip = function ({ lab }) {
  var stateArr = useState(false);
  var show = stateArr[0];
  var setShow = stateArr[1];
  var ref = parseRefRange(lab.refRange);
  return (
    <span
      className="da-labs-ref-wrap"
      onMouseEnter={function () { setShow(true); }}
      onMouseLeave={function () { setShow(false); }}
      onClick={function (e) { e.stopPropagation(); setShow(function (s) { return !s; }); }}
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" className="da-labs-ref-icon">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5" />
        <path d="M12 16v-4m0-4h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      {show && (
        <span className="da-labs-ref-tooltip">
          Ref: {ref.display}{ref.display.includes(lab.unit) ? "" : " " + lab.unit}
        </span>
      )}
    </span>
  );
};

var FlaggedLabsCard = function ({ data, loading, error }) {
  var labs = Array.isArray(data) ? data : data?.keyLabs ?? [];

  return (
    <AgentCardShell icon="clipboard" title="Flagged Labs" loading={loading} infoTooltip="Shows the latest value for each critical lab parameter across all available lab results.">
      {error ? (
        <p className="da-card-error">{error}</p>
      ) : labs.length === 0 ? (
        <p className="da-card-empty">No flagged labs. All results within normal range.</p>
      ) : (
        <div className="da-labs-table-wrap">
          <table className="da-labs-table">
            <thead>
              <tr>
                <th>Parameter</th>
                <th>Value</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {labs.map(function (lab, i) {
                var isHigh = lab.flag === "high";
                var isLow = lab.flag === "low";
                var flagged = isHigh || isLow;
                return (
                  <tr key={lab.name || i}>
                    <td className="da-labs-param-cell" title={lab.name}>{lab.name}</td>
                    <td className={flagged ? "da-labs-val-cell da-c-red" : "da-labs-val-cell"}>
                      {flagged && (
                        <svg width="8" height="8" viewBox="0 0 8 8" fill="none" style={{ display: "inline-block", verticalAlign: "middle", marginRight: 3 }}>
                          {isHigh ? (
                            <path d="M4 1L7 5H1L4 1Z" fill="#dc2626" />
                          ) : (
                            <path d="M4 7L1 3h6L4 7Z" fill="#dc2626" />
                          )}
                        </svg>
                      )}
                      {lab.value} {lab.unit}
                      <RefTooltip lab={lab} />
                    </td>
                    <td className="da-labs-date-cell">{formatLabDate(lab.date)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </AgentCardShell>
  );
};

export default FlaggedLabsCard;
