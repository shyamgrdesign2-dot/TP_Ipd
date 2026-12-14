import React from "react";
import ReactDOM from "react-dom";
import {
  matchNeoConsultationPatient,
} from "../../../../api/services/ApiNeoSapienVoice";
import { buildNeoPatientLinkPayload } from "../../neoCaptures/utils/patientPickerUtils";

var TP_ICON_CDN = "https://pmdoctorportal.tatvacare.in/tp-icons/rounded";

const AgentSparkIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 375 375" fill="none" aria-hidden="true" className="da-agent-spark">
    <defs>
      <linearGradient id="da-spark-grad-pnc" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="3%" stopColor="#d565ea" />
        <stop offset="67%" stopColor="#673aac" />
        <stop offset="100%" stopColor="#1a1994" />
      </linearGradient>
    </defs>
    <path d="M290.387 195.649C240.198 200.476 200.481 240.165 195.649 290.32L187.497 375L179.351 290.326C174.521 240.179 134.803 200.478 84.6131 195.642L0 187.503L84.6199 179.358C134.807 174.53 174.519 134.834 179.351 84.6805L187.503 0L195.649 84.6737C200.479 134.821 240.197 174.522 290.387 179.358L375 187.497L290.387 195.649Z" fill="url(#da-spark-grad-pnc)" />
  </svg>
);

const ConfirmAssignModal = ({ capture, patientName, onConfirm, onCancel, assigning }) => {
  return ReactDOM.createPortal(
    <div className="da-pendant-confirm-overlay" onClick={onCancel}>
      <div className="da-pendant-confirm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="da-pendant-confirm-header">
          <span
            aria-hidden="true"
            className="da-tp-icon"
            style={{
              display: "inline-block",
              width: 20,
              height: 20,
              flexShrink: 0,
              backgroundColor: "#4B4AD5",
              WebkitMaskImage: `url(${TP_ICON_CDN}/bulk/ai/ai-audio.svg)`,
              WebkitMaskRepeat: "no-repeat",
              WebkitMaskPosition: "center",
              WebkitMaskSize: "contain",
              maskImage: `url(${TP_ICON_CDN}/bulk/ai/ai-audio.svg)`,
              maskRepeat: "no-repeat",
              maskPosition: "center",
              maskSize: "contain",
            }}
          />
          <span className="da-pendant-confirm-title">Assign Pendant Capture</span>
        </div>

        <p className="da-pendant-confirm-text">
          Are you sure you want to assign this voice capture to <strong>{patientName}</strong>?
        </p>

        <div className="da-pendant-confirm-summary">
          <div className="da-pendant-confirm-summary-row">
            <span className="da-pendant-confirm-label">Capture</span>
            <span className="da-pendant-confirm-value">{capture.title || "Voice capture"}</span>
          </div>
          {capture.snippet ? (
            <div className="da-pendant-confirm-summary-row da-pendant-confirm-summary-row--full">
              <span className="da-pendant-confirm-label">Summary</span>
              <span className="da-pendant-confirm-value da-pendant-confirm-snippet">
                {capture.snippet}
              </span>
            </div>
          ) : null}
          {(capture.duration || capture.time) ? (
            <div className="da-pendant-confirm-tags">
              {capture.duration ? (
                <span className="da-pendant-confirm-tag">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M12 8v4l2.5 1.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2"/></svg>
                  {capture.duration}
                </span>
              ) : null}
              {capture.time ? (
                <span className="da-pendant-confirm-tag">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M12 7v5l3 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M3.05 11a9 9 0 1118 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
                  {capture.time}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="da-pendant-confirm-actions">
          <button
            type="button"
            className="da-pendant-confirm-btn da-pendant-confirm-btn--cancel"
            onClick={onCancel}
            disabled={assigning}
          >
            Cancel
          </button>
          <button
            type="button"
            className="da-pendant-confirm-btn da-pendant-confirm-btn--confirm"
            onClick={onConfirm}
            disabled={assigning}
          >
            {assigning ? "Assigning..." : "Yes, Assign"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

function formatCaptureTime(ts) {
  if (!ts) return "Transcript and notes ready";
  const d = new Date(ts);
  if (isNaN(d.getTime())) return "Transcript and notes ready";
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const isYesterday = d.toDateString() === yesterday.toDateString();
  const time = d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
  if (isToday) return `Captured today at ${time}`;
  if (isYesterday) return `Captured yesterday at ${time}`;
  const date = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  return `Captured ${date} at ${time}`;
}

const PendantNotesCard = ({ onViewNotes, captureTime, unmatchedCapture, patientId, patientName, onAssigned }) => {
  const [assigning, setAssigning] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);
  const [justAssigned, setJustAssigned] = React.useState(false);

  const handleAssign = async () => {
    if (!unmatchedCapture?.consultationId || !patientId) return;
    setAssigning(true);
    try {
      const candidates = unmatchedCapture.dbMatchCandidates || [];
      const match = candidates.find(
        (m) => Number(m.patient_unique_id) === Number(patientId)
      );
      const payload = match
        ? buildNeoPatientLinkPayload(match)
        : { patientUniqueId: patientId, patientLabel: patientName, patientName };
      await matchNeoConsultationPatient({
        consultationId: unmatchedCapture.consultationId,
        ...payload,
      });
      setShowConfirm(false);
      setJustAssigned(true);
      setTimeout(() => {
        onAssigned?.();
      }, 600);
    } catch {
      // silent
    } finally {
      setAssigning(false);
    }
  };

  if (unmatchedCapture && !onViewNotes) {
    if (justAssigned) {
      return (
        <div className="da-ward-bubble">
          <div className="da-agent-msg">
            <AgentSparkIcon />
            <p className="da-agent-text">
              Pendant capture assigned to {patientName || "this patient"}. Loading notes...
            </p>
          </div>
          <div className="da-ward-bubble-content">
            <div className="da-card da-pendant-card da-pendant-card--assigned-success">
              <div className="da-pendant-card-body">
                <span className="da-pendant-card-icon da-pendant-card-icon--success">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path d="M12 2C6.49 2 2 6.49 2 12s4.49 10 10 10 10-4.49 10-10S17.51 2 12 2zm4.78 7.7l-5.67 5.67a.75.75 0 01-1.06 0l-2.83-2.83a.754.754 0 010-1.06c.29-.29.77-.29 1.06 0l2.3 2.3 5.14-5.14c.29-.29.77-.29 1.06 0 .29.29.29.76 0 1.06z" fill="currentColor"/>
                  </svg>
                </span>
                <div className="da-pendant-card-text">
                  <span className="da-pendant-card-title">
                    Capture assigned successfully
                  </span>
                  <span className="da-pendant-card-subtitle">
                    {unmatchedCapture.title || "Voice capture"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <>
        <div className="da-ward-bubble">
          <div className="da-agent-msg">
            <AgentSparkIcon />
            <p className="da-agent-text">
              A Tatva Pendant capture may belong to {patientName || "this patient"}.
              Assign to view digitized notes.
            </p>
          </div>
          <div className="da-ward-bubble-content">
            <div className="da-card da-pendant-card da-pendant-card--unassigned">
              <div className="da-pendant-card-body">
                <span className="da-pendant-card-icon da-pendant-card-icon--warning">
                  <span
                    aria-hidden="true"
                    className="da-tp-icon"
                    style={{
                      display: "inline-block",
                      width: 18,
                      height: 18,
                      flexShrink: 0,
                      backgroundColor: "currentcolor",
                      WebkitMaskImage: `url(${TP_ICON_CDN}/bulk/ai/ai-audio.svg)`,
                      WebkitMaskRepeat: "no-repeat",
                      WebkitMaskPosition: "center",
                      WebkitMaskSize: "contain",
                      maskImage: `url(${TP_ICON_CDN}/bulk/ai/ai-audio.svg)`,
                      maskRepeat: "no-repeat",
                      maskPosition: "center",
                      maskSize: "contain",
                    }}
                  />
                </span>
                <div className="da-pendant-card-text">
                  <span className="da-pendant-card-title">
                    Unassigned pendant capture
                  </span>
                  <span className="da-pendant-card-subtitle">
                    {unmatchedCapture.title || "Voice capture available"}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="da-pendant-cta da-pendant-cta--warning"
                onClick={() => setShowConfirm(true)}
                disabled={assigning}
              >
                Assign to This Patient
              </button>
            </div>
          </div>
        </div>

        {showConfirm && (
          <ConfirmAssignModal
            capture={unmatchedCapture}
            patientName={patientName}
            onConfirm={handleAssign}
            onCancel={() => setShowConfirm(false)}
            assigning={assigning}
          />
        )}
      </>
    );
  }

  return (
    <div className="da-ward-bubble">
      <div className="da-agent-msg">
        <AgentSparkIcon />
        <p className="da-agent-text">
          Your Tatva Pendant notes are ready for this patient.
        </p>
      </div>
      <div className="da-ward-bubble-content">
        <div className="da-card">
          <div className="da-card-header da-card-header--pendant" role="button" tabIndex={0} onClick={onViewNotes}>
            <span className="da-card-icon-wrap">
              <span
                aria-hidden="true"
                className="da-tp-icon"
                style={{
                  display: "inline-block",
                  width: 15,
                  height: 15,
                  flexShrink: 0,
                  backgroundColor: "currentcolor",
                  WebkitMaskImage: `url(${TP_ICON_CDN}/bulk/ai/ai-audio.svg)`,
                  WebkitMaskRepeat: "no-repeat",
                  WebkitMaskPosition: "center",
                  WebkitMaskSize: "contain",
                  maskImage: `url(${TP_ICON_CDN}/bulk/ai/ai-audio.svg)`,
                  maskRepeat: "no-repeat",
                  maskPosition: "center",
                  maskSize: "contain",
                }}
              />
            </span>
            <div className="da-card-title-group">
              <span className="da-card-title">Pendant Capture</span>
              <span className="da-snapshot-ts">{formatCaptureTime(captureTime)}</span>
            </div>
            <span className="da-card-collapse-btn">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M8.91 19.92l6.52-6.52c.77-.77.77-2.03 0-2.8L8.91 4.08" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </div>
          <div className="da-card-body">
            <button
              type="button"
              className="da-pendant-cta"
              onClick={onViewNotes}
            >
              View Pendant Notes
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
                <path d="M8.91 19.92l6.52-6.52c.77-.77.77-2.03 0-2.8L8.91 4.08" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default React.memo(PendantNotesCard);
