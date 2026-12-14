import React from "react";
import AgentCardShell from "./AgentCardShell";

var STATUS_MAP = {
  administered: { label: "Given", cls: "da-chip--green" },
  given: { label: "Given", cls: "da-chip--green" },
  due: { label: "Due", cls: "da-chip--orange" },
  pending: { label: "Due", cls: "da-chip--orange" },
  missed: { label: "Missed", cls: "da-chip--red" },
  skipped: { label: "Missed", cls: "da-chip--red" },
};

function normalizeStatus(raw) {
  var key = String(raw || "").toLowerCase().trim();
  return STATUS_MAP[key] || { label: raw || "Unknown", cls: "da-chip--grey" };
}

function formatTime(isoStr) {
  if (!isoStr) return "";
  var d = new Date(isoStr);
  if (isNaN(d)) return "";
  var h = d.getHours();
  var m = String(d.getMinutes()).padStart(2, "0");
  var ampm = h >= 12 ? "PM" : "AM";
  var h12 = h % 12 || 12;
  var day = d.getDate();
  var mon = d.toLocaleString("en-IN", { month: "short" });
  return h12 + ":" + m + " " + ampm + ", " + day + " " + mon;
}

var MedicationCard = function ({ data, loading, error }) {
  var meds = Array.isArray(data) ? data : data?.orders || data?.medications || data?.drugs || [];

  var medications = [];
  var infusions = [];
  meds.forEach(function (med) {
    var isInfusion = med.isInfusion || (med.route === "IV" && (
      med.frequency === "Continuous" || med.frequency === "PRN"
    ));
    if (isInfusion) {
      infusions.push(med);
    } else {
      medications.push(med);
    }
  });

  function renderSection(items, title, badge) {
    if (items.length === 0) return null;
    return (
      <div className="da-mar-section">
        <div className="da-mar-section-title">
          {title}
          {badge && <span className="da-mar-infusion-badge">{badge}</span>}
        </div>
        <div className="da-labs-table-wrap">
          <table className="da-labs-table da-mar-table">
            <thead>
              <tr>
                <th>Medication</th>
                <th>Status</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {items.map(function (med, i) {
                var name = med.drugName ?? med.drug_name ?? med.medication ?? med.name ?? "Unknown";
                var status = normalizeStatus(med.status);
                var timeLabel = formatTime(med.administeredAt || med.administeredTime) || formatTime(med.scheduledAt || med.scheduledTime);
                return (
                  <tr key={med.id || i}>
                    <td className="da-labs-param-cell" title={name}>{name}</td>
                    <td><span className={"da-chip " + status.cls}>{status.label}</span></td>
                    <td className="da-labs-date-cell">{timeLabel}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <AgentCardShell icon="medical/tablets" title="MAR" loading={loading}>
      {error ? (
        <p className="da-card-error">{error}</p>
      ) : meds.length === 0 ? (
        <p className="da-card-empty">No active medications on record</p>
      ) : (
        <div className="da-mar-wrap">
          {renderSection(medications, "Medications")}
          {renderSection(infusions, "Infusions", "IV")}
        </div>
      )}
    </AgentCardShell>
  );
};

export default MedicationCard;
