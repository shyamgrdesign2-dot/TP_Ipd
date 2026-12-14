import React from "react";
import { Button, LoadingIndicator } from "@dhspl-tatvacare/tesseract-ui";
import { TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import styles from "../NeoCaptureDetail.module.scss";

const SOAP_THEMES = {
  subjective: {
    letter: "S",
    badge: "var(--tesseract-blue-600, #4b4ad5)",
    bullet: "var(--tesseract-blue-400, #818cf8)",
    head: "var(--tesseract-blue-50, #eef2ff)",
  },
  objective: {
    letter: "O",
    badge: "var(--tesseract-violet-600, #7c3aed)",
    bullet: "var(--tesseract-violet-400, #a78bfa)",
    head: "var(--tesseract-violet-50, #f5f3ff)",
  },
  assessment: {
    letter: "A",
    badge: "var(--tesseract-warning-600, #d97706)",
    bullet: "var(--tesseract-warning-400, #fbbf24)",
    head: "var(--tesseract-warning-50, #fffbeb)",
  },
  plan: {
    letter: "P",
    badge: "var(--tesseract-success-600, #16a34a)",
    bullet: "var(--tesseract-success-400, #4ade80)",
    head: "var(--tesseract-success-50, #f0fdf4)",
  },
};

function SoapNotesPanel({
  sections,
  loading,
  error,
  onCopyModule,
  copyingKey,
  onRetry,
}) {
  const SOAP_COPY_KEY = "soapNotes";

  if (loading) {
    return (
      <div className={styles.notes}>
        <div className={styles.loadingWrap || ""} style={{ padding: "40px 0", display: "flex", justifyContent: "center" }}>
          <LoadingIndicator size="sm" label="Generating SOAP notes..." />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.notes}>
        <div className={styles.noteCard}>
          <div className={styles.noteCardBody} style={{ textAlign: "center", padding: "24px" }}>
            <p style={{ color: "var(--tesseract-fg-secondary, #64748b)", margin: "0 0 12px" }}>{error}</p>
            {onRetry && (
              <Button size="sm" variant="outline" theme="primary" onClick={onRetry}>
                Retry
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!sections.length) {
    return (
      <div className={styles.notes}>
        <div className={styles.noteCard}>
          <div className={styles.noteCardBody} style={{ textAlign: "center", padding: "24px" }}>
            <p style={{ color: "var(--tesseract-fg-tertiary, #94a3b8)", margin: 0 }}>
              No SOAP notes extracted for this capture yet.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.notes}>
      {sections.map((section) => {
        const theme = SOAP_THEMES[section.key] || SOAP_THEMES.subjective;

        return (
          <section key={section.key} className={styles.soapCard}>
            <div className={styles.soapHead} style={{ background: theme.head }}>
              <span
                className={styles.soapBadge}
                style={{ background: theme.badge }}
              >
                {theme.letter}
              </span>
              <span className={styles.soapTitle}>{section.label}</span>
              <button
                type="button"
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  padding: "4px",
                  marginLeft: "auto",
                  display: "flex",
                  alignItems: "center",
                }}
                aria-label={`Copy ${section.label} to RxPad`}
                disabled={copyingKey === SOAP_COPY_KEY}
                onClick={() => onCopyModule?.(SOAP_COPY_KEY)}
              >
                <TPLibraryIcon name="copy" variant="linear" size={14} />
              </button>
            </div>
            <ul className={styles.soapList}>
              {section.items.map((item, index) => (
                <li key={`${section.key}-${index}`} className={styles.soapListItem}>
                  <span
                    className={styles.soapBullet}
                    style={{ background: theme.bullet }}
                    aria-hidden
                  />
                  {item}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export default SoapNotesPanel;
