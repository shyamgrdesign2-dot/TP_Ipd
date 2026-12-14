import React, { useState } from "react";

var TP_ICON_CDN = "https://pmdoctorportal.tatvacare.in/tp-icons/rounded";

var TpCardIcon = function ({ name, size }) {
  size = size || 14;
  return (
    <span
      aria-hidden="true"
      className="da-tp-icon da-card-tp-icon"
      style={{
        display: "inline-block",
        width: size,
        height: size,
        flexShrink: 0,
        backgroundColor: "currentcolor",
        WebkitMaskImage: "url(" + TP_ICON_CDN + "/bulk/" + name + ".svg)",
        WebkitMaskRepeat: "no-repeat",
        WebkitMaskPosition: "center",
        WebkitMaskSize: "contain",
        maskImage: "url(" + TP_ICON_CDN + "/bulk/" + name + ".svg)",
        maskRepeat: "no-repeat",
        maskPosition: "center",
        maskSize: "contain",
      }}
    />
  );
};

var ICON_MAP = {
  activity: "medical/heart-rate",
  pill: "medical/tablets",
  droplet: "weather/drop",
  chart: "medical/heart-rate",
  shield: "security/shield-tick",
  clipboard: "content-edit/clipboard-text",
  alert: "essential/info-circle",
};

const FeedbackRow = () => (
  <div className="da-feedback-row">
    <button type="button" className="da-feedback-btn da-feedback-btn--up" aria-label="Helpful">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
        <path d="m7.48 18.35 3.1 2.4c.4.4 1.3.6 1.9.6h3.8c1.2 0 2.5-.9 2.8-2.1l2.4-7.3c.5-1.4-.4-2.6-1.9-2.6h-4c-.6 0-1.1-.5-1-1.2l.5-3.2c.2-.9-.4-1.9-1.3-2.2-.8-.3-1.8.1-2.2.7l-4.1 6.1" stroke="currentColor" strokeWidth="1.5" strokeMiterlimit="10" />
        <path d="M2.38 18.35v-9.8c0-1.4.6-1.9 2-1.9h1c1.4 0 2 .5 2 1.9v9.8c0 1.4-.6 1.9-2 1.9h-1c-1.4 0-2-.5-2-1.9Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
    <button type="button" className="da-feedback-btn da-feedback-btn--down" aria-label="Not helpful">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
        <path d="m16.52 5.65-3.1-2.4c-.4-.4-1.3-.6-1.9-.6h-3.8c-1.2 0-2.5.9-2.8 2.1l-2.4 7.3c-.5 1.4.4 2.6 1.9 2.6h4c.6 0 1.1.5 1 1.2l-.5 3.2c-.2.9.4 1.9 1.3 2.2.8.3 1.8-.1 2.2-.7l4.1-6.1" stroke="currentColor" strokeWidth="1.5" strokeMiterlimit="10" />
        <path d="M21.62 5.65v9.8c0 1.4-.6 1.9-2 1.9h-1c-1.4 0-2-.5-2-1.9v-9.8c0-1.4.6-1.9 2-1.9h1c1.4 0 2 .5 2 1.9Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
    <div className="da-feedback-divider" />
    <button type="button" className="da-feedback-source" aria-label="View data sources">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points="14 2 14 8 20 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Source
    </button>
  </div>
);

const InfoTooltip = ({ text }) => {
  const [show, setShow] = useState(false);
  return (
    <span
      className="da-card-info-wrap"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
      onClick={(e) => { e.stopPropagation(); setShow((s) => !s); }}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="da-card-info-icon">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5" />
        <path d="M12 16v-4m0-4h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      {show && <span className="da-card-info-tooltip">{text}</span>}
    </span>
  );
};

const AgentCardShell = ({
  icon = "activity",
  title = "",
  children,
  loading = false,
  collapsible = true,
  infoTooltip,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="da-card">
      <div className="da-card-header" role="button" tabIndex={0} onClick={() => collapsible && setCollapsed((c) => !c)}>
        <span className="da-card-icon-wrap">
          <TpCardIcon name={ICON_MAP[icon] || ICON_MAP.activity} />
        </span>
        <span className="da-card-title" title={title}>{title}</span>
        {infoTooltip && <InfoTooltip text={infoTooltip} />}
        {collapsible && (
          <span
            className={`da-card-collapse-btn ${collapsed ? "da-card-collapse-btn--collapsed" : ""}`}
            role="button"
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand" : "Collapse"}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path d="M18 15l-6-6-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        )}
      </div>
      {!collapsed && (
        <div className="da-card-body">
          {loading ? (
            <div className="da-card-skeleton">
              <div className="da-skeleton-line da-skeleton-line--w80" />
              <div className="da-skeleton-line da-skeleton-line--w60" />
              <div className="da-skeleton-line da-skeleton-line--w70" />
            </div>
          ) : (
            children
          )}
        </div>
      )}
    </div>
  );
};

export default AgentCardShell;
