import React from "react";
import styles from "../NeoCaptureDetail.module.scss";

function isPatientSpeaker(speaker = "") {
  const normalized = String(speaker).trim().toLowerCase();
  return normalized === "patient" || normalized.includes("patient");
}

function TranscriptPanel({ conversation = [] }) {
  if (conversation.length === 0) return null;

  return (
    <div className={styles.notes}>
      <p className={styles.transcriptLabel}>
        Diarised transcript. Speaker labels inferred by AI.
      </p>
      <div className={styles.transcriptMessages}>
        {conversation.map((line, index) => {
          const isPatient = isPatientSpeaker(line.speaker);
          const role = isPatient ? "patient" : "doctor";
          return (
            <div
              key={`${line.speaker}-${index}`}
              className={styles.transcriptRow}
            >
              <span className={styles.transcriptSpeaker} data-role={role}>
                {line.speaker || "Unknown"}
                {line.t && (
                  <span style={{ fontWeight: 400, marginLeft: 8, opacity: 0.7 }}>
                    {line.t}
                  </span>
                )}
              </span>
              <div className={styles.transcriptBubble} data-role={role}>
                {line.text}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default TranscriptPanel;
