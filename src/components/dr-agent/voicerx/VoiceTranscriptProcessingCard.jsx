import { useMemo } from "react";
import styles from "./VoiceTranscriptProcessingCard.module.scss";

export function transcriptToText(raw) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) && Array.isArray(raw.transcript)
    ? raw.transcript
    : raw;
  if (Array.isArray(source)) {
    return source
      .map((turn) => {
        if (typeof turn === "string") return turn.trim();
        const speaker = turn?.speaker ? `${turn.speaker}: ` : "";
        return `${speaker}${turn?.text ?? ""}`.trim();
      })
      .filter(Boolean)
      .join("\n");
  }
  return typeof source === "string" ? source : "";
}

export function getDiarizedTurns(raw) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) && Array.isArray(raw.transcript)
    ? raw.transcript
    : raw;
  if (!Array.isArray(source)) return [];
  return source
    .map((turn) => {
      if (!turn || typeof turn !== "object") return null;
      const text = typeof turn.text === "string" ? turn.text.trim() : "";
      if (!text) return null;
      return {
        speaker: typeof turn.speaker === "string" && turn.speaker.trim() ? turn.speaker.trim() : "Speaker",
        text,
      };
    })
    .filter(Boolean);
}

export function hasDiarizedTranscript(raw) {
  return getDiarizedTurns(raw).length > 0;
}

export function hasTranscriptContent(raw) {
  return transcriptToText(raw).trim().length > 0;
}

export function transcriptToDictationText(raw) {
  const source =
    raw && typeof raw === "object" && !Array.isArray(raw) && Array.isArray(raw.transcript)
      ? raw.transcript
      : raw;

  if (Array.isArray(source)) {
    return source
      .map((turn) => {
        if (typeof turn === "string") return turn.trim();
        return typeof turn?.text === "string" ? turn.text.trim() : "";
      })
      .filter(Boolean)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  }

  return typeof source === "string" ? source.replace(/\n+/g, " ").replace(/\s+/g, " ").trim() : "";
}

export function ConversationTranscript({ raw, shimmer = false, animate = shimmer }) {
  const turns = useMemo(() => getDiarizedTurns(raw), [raw]);
  const shouldRevealWords = shimmer && animate;

  return (
    <ul className={styles.conversationList}>
      {turns.map((t, i) => {
        const normalizedSpeaker = t.speaker.toLowerCase();
        const label = t.speaker.charAt(0).toUpperCase() + t.speaker.slice(1);
        return (
          <li
            key={i}
            className={[
              styles.turnRow,
              normalizedSpeaker === "doctor" ? styles.turnDoctor : styles.turnPatient,
            ].join(" ")}
          >
            <div
              className={[
                animate && "vrx-chat-turn",
                styles.turnBubble,
                normalizedSpeaker === "doctor" ? "vrx-chat-turn--doctor" : "vrx-chat-turn--patient",
                normalizedSpeaker === "doctor" ? styles.turnBubbleDoctor : styles.turnBubblePatient,
                animate && "vrx-chat-turn--in",
              ]
                .filter(Boolean)
                .join(" ")}
              style={animate ? { animationDelay: `${i * 180}ms` } : undefined}
            >
              <span className={styles.turnSpeaker}>{label}:</span>{" "}
              {shimmer ? (
                t.text
                  .split(/\s+/)
                  .filter(Boolean)
                  .map((word, wi) => (
                    <span
                      key={wi}
                      className={shouldRevealWords ? "da-shimmer-word" : undefined}
                      style={shouldRevealWords ? { "--da-delay": `${i * 180 + wi * 70}ms` } : undefined}
                    >
                      {word}
                      {wi < t.text.split(/\s+/).filter(Boolean).length - 1 ? " " : ""}
                    </span>
                  ))
              ) : (
                <span>{t.text}</span>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function DictationTranscript({ raw, animate = true }) {
  const cleaned = transcriptToText(raw).replace(/\n+/g, " ").trim();
  const words = cleaned.split(/\s+/).filter(Boolean);

  return (
    <p aria-label={cleaned} className={styles.dictationText}>
      <span
        aria-hidden="true"
        className={animate ? "da-shimmer-word vrx-dt-word--quote" : undefined}
        style={animate ? { "--da-delay": "0ms" } : undefined}
      >
        {`"`}
      </span>
      {words.map((word, i) => (
        <span key={`${i}-${word}`} aria-hidden="true">
          <span
            className={animate ? "da-shimmer-word" : undefined}
            style={animate ? { "--da-delay": `${(i + 1) * 70}ms` } : undefined}
          >
            {word}
          </span>
          {i < words.length - 1 ? " " : null}
        </span>
      ))}
      <span
        aria-hidden="true"
        className={animate ? "da-shimmer-word" : undefined}
        style={animate ? { "--da-delay": `${(words.length + 1) * 70}ms` } : undefined}
      >
        {`"`}
      </span>
    </p>
  );
}
