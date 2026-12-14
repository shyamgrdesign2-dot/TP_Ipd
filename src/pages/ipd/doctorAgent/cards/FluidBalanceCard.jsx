import React, { useState } from "react";
import AgentCardShell from "./AgentCardShell";

function safe(val) {
  const n = Number(val);
  return isNaN(n) ? 0 : n;
}

function formatRecordedAt(value) {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

const FluidSummary = ({ totalIntake, totalOutput, net }) => {
  const netCls = net > 0 ? "da-fluid-net--positive" : net < 0 ? "da-fluid-net--negative" : "";
  return (
    <div className="da-fluid-summary-box">
      <div className="da-fluid-summary">
        <div className="da-fluid-col">
          <span className="da-fluid-label">Total Intake</span>
          <span className="da-fluid-value">{totalIntake} ml</span>
        </div>
        <div className="da-fluid-col">
          <span className="da-fluid-label">Total Output</span>
          <span className="da-fluid-value">{totalOutput} ml</span>
        </div>
        <div className="da-fluid-col">
          <span className="da-fluid-label">Net Balance</span>
          <span className={`da-fluid-value da-fluid-net ${netCls}`}>
            {net > 0 ? "+" : ""}{net} ml
          </span>
        </div>
      </div>
    </div>
  );
};

// Fluid balance charted by a doctor in consultant notes. Same collapse behaviour as the
// nursing progress notes list: newest open, the rest closed.
const ConsultantFluidEntries = ({ entries }) => {
  const [expanded, setExpanded] = useState(0);

  return (
    <div className="da-fluid-consultant">
      <div className="da-fluid-section-tag">Consultant Notes</div>
      {entries.map((entry, i) => {
        const isExpanded = expanded === i;
        return (
          <div
            key={entry.id || i}
            className={"da-pn-item" + (isExpanded ? " da-pn-item--expanded" : "")}
          >
            <div
              className="da-pn-header"
              role="button"
              tabIndex={0}
              onClick={() => setExpanded(isExpanded ? -1 : i)}
            >
              <div className="da-pn-meta">
                <span className="da-pn-time">{formatRecordedAt(entry.recordedAt)}</span>
                {entry.recordedBy && (
                  <span className="da-pn-author-row">
                    <span className="da-pn-author">{entry.recordedBy}</span>
                    {entry.recordedByRole && (
                      <span className="da-pn-footer-tag">{entry.recordedByRole}</span>
                    )}
                  </span>
                )}
              </div>
              <span
                className={
                  "da-card-collapse-btn" + (!isExpanded ? " da-card-collapse-btn--collapsed" : "")
                }
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                  <path d="M18 15l-6-6-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </div>
            {isExpanded && (
              <div className="da-fluid-consultant-body">
                <FluidSummary
                  totalIntake={safe(entry.totalIntake)}
                  totalOutput={safe(entry.totalOutput)}
                  net={safe(entry.net)}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

const FluidBalanceCard = ({ data, loading, error }) => {
  const record = Array.isArray(data) ? data[0] : data;
  const ts = record?.recordedAt ?? record?.recorded_at ?? record?.timestamp;
  const consultantEntries = record?.consultantEntries || [];
  // The nursing record is the primary source; a card can also be consultant-only.
  const hasNursingRecord = !!record && (ts != null || record?.totalIntake != null || record?.total_intake_ml != null);

  const totalIntake = safe(record?.totalIntake ?? record?.total_intake ?? record?.total_intake_ml);
  const totalOutput = safe(record?.totalOutput ?? record?.total_output ?? record?.total_output_ml);
  const net = record?.net != null ? safe(record.net) : totalIntake - totalOutput;

  const ivFluids = record?.ivFluids ?? record?.iv_fluids ?? record?.iv_fluids_ml ?? null;
  const oral = record?.oral ?? record?.oralIntake ?? record?.oral_ml ?? null;
  const enteralFeeds = record?.enteralFeeds ?? record?.enteral_feeds_ml ?? null;
  const bloodProducts = record?.bloodProducts ?? record?.blood_products_ml ?? null;
  const urine = record?.urine ?? record?.urineOutput ?? record?.urine_ml ?? null;
  const drain = record?.drain ?? record?.drainOutput ?? record?.drains_ml ?? null;

  const creatinine = record?.creatinine ?? null;
  const sodium = record?.sodium ?? null;
  const potassium = record?.potassium ?? null;

  const intakeItems = [
    ivFluids != null && { label: "IV Fluids", value: safe(ivFluids) },
    oral != null && { label: "Oral", value: safe(oral) },
    enteralFeeds != null && safe(enteralFeeds) > 0 && { label: "Enteral feeds", value: safe(enteralFeeds) },
    bloodProducts != null && safe(bloodProducts) > 0 && { label: "Blood products", value: safe(bloodProducts) },
  ].filter(Boolean);

  const outputItems = [
    urine != null && { label: "Urine", value: safe(urine) },
    drain != null && { label: "Drains", value: safe(drain) },
  ].filter(Boolean);

  const electrolytes = [
    creatinine != null && { label: "Creatinine", value: creatinine },
    sodium != null && { label: "Na+", value: sodium },
    potassium != null && { label: "K+", value: potassium },
  ].filter(Boolean);

  // The wrapper only carries its class — and so its divider — when it actually renders
  // something; a consultant-only card must not show a rule above an empty block.
  const hasNursingData =
    hasNursingRecord ||
    intakeItems.length > 0 ||
    outputItems.length > 0 ||
    electrolytes.length > 0;

  return (
    <AgentCardShell icon="droplet" title="Fluid Balance" loading={loading}>
      {error ? (
        <p className="da-card-error">{error}</p>
      ) : !record ? (
        <p className="da-card-empty">No fluid balance data recorded</p>
      ) : (
        <div className="da-fluid-wrap">
          <div className={hasNursingData ? "da-fluid-nursing-data-wrap" : ""}>
            {hasNursingRecord && (
              <>
                {ts && (
                  <p className="da-fluid-period">
                    Last 24h {" "}
                    <span className="da-c-muted" style={{ fontSize: 10 }}>
                      as of {new Date(ts).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true })}
                    </span>
                  </p>
                )}
                <FluidSummary totalIntake={totalIntake} totalOutput={totalOutput} net={net} />
              </>
            )}
            {intakeItems.length > 0 && (
              <div className="da-fluid-breakdown">
                <div className="da-fluid-section-tag">Intake</div>
                {intakeItems.map((item) => (
                  <div key={item.label} className="da-fluid-detail">
                    <span className="da-fluid-detail-label">{item.label}</span>
                    <span>{item.value} ml</span>
                  </div>
                ))}
              </div>
            )}
            {outputItems.length > 0 && (
              <div className="da-fluid-breakdown">
                <div className="da-fluid-section-tag">Output</div>
                {outputItems.map((item) => (
                  <div key={item.label} className="da-fluid-detail">
                    <span className="da-fluid-detail-label">{item.label}</span>
                    <span>{item.value} ml</span>
                  </div>
                ))}
              </div>
            )}
            {electrolytes.length > 0 && (
              <div className="da-fluid-breakdown">
                <div className="da-fluid-section-tag">Electrolytes</div>
                {electrolytes.map((item) => (
                  <div key={item.label} className="da-fluid-detail">
                    <span className="da-fluid-detail-label">{item.label}</span>
                    <span>{item.value}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          {consultantEntries.length > 0 && (
            <ConsultantFluidEntries entries={consultantEntries} />
          )}
        </div>
      )}
    </AgentCardShell>
  );
};

export default FluidBalanceCard;
