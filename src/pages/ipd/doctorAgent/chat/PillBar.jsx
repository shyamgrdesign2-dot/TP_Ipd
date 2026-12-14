import React from "react";

const IPD_PILLS = [
  { id: "vitals", label: "Latest vitals", priority: 1 },
  { id: "critical", label: "Critical alerts", priority: 2 },
  { id: "meds-due", label: "Medications due", priority: 3 },
  { id: "fluid", label: "Fluid balance", priority: 4 },
  { id: "nursing", label: "Nursing updates", priority: 5 },
  { id: "pain", label: "Pain assessment", priority: 6 },
  { id: "risk", label: "Risk scores", priority: 7 },
];

const PillBar = ({ pills = IPD_PILLS, onPillClick }) => (
  <div className="da-pill-bar">
    {pills
      .sort((a, b) => a.priority - b.priority)
      .map((pill) => (
        <button
          key={pill.id}
          type="button"
          className="da-pill"
          onClick={() => onPillClick?.(pill)}
        >
          <span className="da-pill-text">{pill.label}</span>
        </button>
      ))}
  </div>
);

export default PillBar;
