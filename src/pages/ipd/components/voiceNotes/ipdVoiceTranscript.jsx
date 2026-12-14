import { useMemo } from "react";
import {
  ConversationTranscript,
  DictationTranscript,
  hasDiarizedTranscript,
  hasTranscriptContent,
  transcriptToDictationText,
} from "../../../../components/dr-agent/voicerx/VoiceTranscriptProcessingCard";
import canvasStyles from "../../../../components/dr-agent/voicerx/VoiceRxCanvas.module.scss";
import transcriptStyles from "./ipdVoiceTranscript.module.scss";

export function formatDuration(ms) {
  if (!ms || ms < 0) return "0:00";
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function formatTranscriptTimeLabel(createdAt) {
  if (!createdAt) return null;
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export function downloadTranscript({ heading, body, durationMs }) {
  const transcriptBody = transcriptToDictationText(body);
  if (typeof document === "undefined" || typeof URL === "undefined" || !transcriptBody) return;
  const safeHeading =
    (heading || "conversation")
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase() || "conversation";
  const content = [
    heading || "Conversation",
    durationMs > 0 ? `Duration: ${formatDuration(durationMs)}` : null,
    "",
    transcriptBody,
  ]
    .filter((line) => line !== null)
    .join("\n");
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${safeHeading}-${new Date().toISOString().slice(0, 10)}.txt`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function getConversationHeading(segment = {}, index = 0, total = 1) {
  const isAmbient =
    segment.mode === "ambient_consultation" || hasDiarizedTranscript(segment.body);
  const baseTitle = isAmbient ? "Conversation Transcript" : "Dictation Transcript";
  return total > 1 ? `${baseTitle} ${index + 1}` : baseTitle;
}

export function TranscriptCard({ heading, body, durationMs = 0, timeLabel, onDownload }) {
  const isDiarized = hasDiarizedTranscript(body);
  const hasBody = hasTranscriptContent(body);

  return (
    <div className={canvasStyles.transcriptCard}>
      <div className={["vrx-transcript-frame", canvasStyles.transcriptCardFrame].join(" ")}>
        <p className={canvasStyles.transcriptCardHeading}>{heading}</p>
        {hasBody ? (
          isDiarized ? (
            <ConversationTranscript raw={body} />
          ) : (
            <DictationTranscript raw={body} animate={false} />
          )
        ) : (
          <p className={canvasStyles.transcriptEmptyText}>No conversation captured.</p>
        )}
        {hasBody ? (
          <>
            <div className={canvasStyles.transcriptCardDivider} />
            <div className={[canvasStyles.transcriptCardMeta, transcriptStyles.audioMeta].join(" ")}>
              <span>
                Audio{" "}
                <span className={transcriptStyles.audioDuration}>
                  ({formatDuration(durationMs)})
                </span>
              </span>
            </div>
          </>
        ) : null}
      </div>
      {hasBody ? (
        <div className={canvasStyles.transcriptCardActions}>
          <button
            type="button"
            onClick={onDownload}
            aria-label="Download conversation"
            title="Download conversation"
            className={canvasStyles.downloadBtn}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
          </button>
          {timeLabel ? <span className={canvasStyles.timeLabel}>{timeLabel}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

export function useTranscriptHeading(transcriptSegments, transcript) {
  return useMemo(() => {
    if (Array.isArray(transcriptSegments) && transcriptSegments.length > 0) {
      return transcriptSegments.map((seg, idx) => ({
        key: seg.id ?? seg.key ?? idx,
        heading: getConversationHeading(seg, idx, transcriptSegments.length),
        body: seg.body,
        durationMs: seg.durationMs ?? 0,
        timeLabel: formatTranscriptTimeLabel(seg.createdAt),
      }));
    }
    if (transcript) {
      const segment = { body: transcript };
      return [
        {
          key: "single",
          heading: getConversationHeading(segment, 0, 1),
          body: transcript,
          durationMs: 0,
          timeLabel: null,
        },
      ];
    }
    return [];
  }, [transcript, transcriptSegments]);
}
