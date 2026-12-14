import { useEffect, useState } from "react";
import { message } from "antd";
import styles from "../../../../components/dr-agent/voicerx/VoiceRxCanvas.module.scss";
import "./ipdVoiceAuxPanel.scss";
import { sectionsToPlainText } from "./ipdVoiceNotesUtils";
import IpdVoiceNotesSections from "./IpdVoiceNotesSections";
import {
  TranscriptCard,
  downloadTranscript,
  useTranscriptHeading,
} from "./ipdVoiceTranscript";

const MicrophoneIcon = ({ active }) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill={active ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" aria-hidden>
    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" fill={active ? "currentColor" : "none"} />
    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
    <line x1="12" y1="19" x2="12" y2="23" />
    <line x1="8" y1="23" x2="16" y2="23" />
  </svg>
);

const NotesIcon = ({ active }) => (
  active ? (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="none" aria-hidden>
      <path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" fill="currentColor" opacity="0.95" />
      <path d="M14 2v6h6" fill="currentColor" opacity="0.7" />
      <path d="M8 13h8M8 17h8" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ) : (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
    </svg>
  )
);

const CopyIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

const copyText = async (text, successMessage) => {
  if (!text?.trim()) {
    message.warning("Nothing to copy");
    return;
  }

  try {
    await navigator.clipboard.writeText(text);
    message.success(successMessage);
  } catch {
    message.error("Failed to copy");
  }
};

const IpdVoiceSidebar = ({
  noteSections = [],
  structuredData,
  transcript = "",
  transcriptSegments,
  onCopyToForm,
  onCopySectionToForm,
}) => {
  const transcriptItems = useTranscriptHeading(transcriptSegments, transcript);
  const transcriptCount = transcriptItems.length;
  const hasNotes = noteSections.length > 0;
  const hasTranscript = transcriptCount > 0;
  const [activeTab, setActiveTab] = useState(hasTranscript ? "transcript" : "notes");

  useEffect(() => {
    if (hasTranscript && !hasNotes) {
      setActiveTab("transcript");
    }
  }, [hasNotes, hasTranscript]);

  const handleCopySection = (section) => {
    if (onCopySectionToForm) {
      onCopySectionToForm(section, structuredData);
      message.success(`${section.title} applied to form`);
      return;
    }

    copyText(section.plainText, `${section.title} copied`);
  };

  const handleCopyLine = (section, lineIndex, lineText) => {
    if (onCopySectionToForm) {
      onCopySectionToForm({ ...section, lineIndex }, structuredData);
      message.success(`${section.title} applied to form`);
      return;
    }

    copyText(lineText, "Copied to clipboard");
  };

  const handleCopyAllToRxPad = () => {
    if (onCopyToForm) {
      onCopyToForm(structuredData);
      message.success("Applied all sections to form");
      return;
    }

    copyText(sectionsToPlainText(noteSections), "Copied all to RxPad");
  };

  return (
    <div className={["vrx-canvas vrx-canvas--enter", styles.root].join(" ")}>
      <div className={styles.tabsStripWrap}>
        <div className={["vrx-cn-tabs", styles.tabsList].join(" ")}>
          <button
            type="button"
            onClick={() => setActiveTab("transcript")}
            className={[
              styles.tabBtn,
              activeTab === "transcript" ? styles.tabBtnActive : styles.tabBtnInactive,
            ].join(" ")}
          >
            <MicrophoneIcon active={activeTab === "transcript"} />
            {transcriptCount > 1 ? "Conversations" : "Conversation"}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("notes")}
            className={[
              styles.tabBtn,
              activeTab === "notes" ? styles.tabBtnActive : styles.tabBtnInactive,
            ].join(" ")}
          >
            <NotesIcon active={activeTab === "notes"} />
            Notes
          </button>
        </div>
      </div>

      <div className={styles.body}>
        {activeTab === "transcript" ? (
          <div className={styles.transcriptTabContent}>
            {transcriptItems.length > 0 ? (
              transcriptItems.map((item) => (
                <TranscriptCard
                  key={item.key}
                  heading={item.heading}
                  body={item.body}
                  durationMs={item.durationMs}
                  timeLabel={item.timeLabel}
                  onDownload={() => {
                    downloadTranscript({
                      heading: item.heading,
                      body: item.body,
                      durationMs: item.durationMs,
                    });
                    message.success("Conversation downloaded");
                  }}
                />
              ))
            ) : (
              <div className={["vrx-transcript-frame", styles.transcriptEmpty].join(" ")}>
                <p className={styles.transcriptEmptyText}>No conversation captured.</p>
              </div>
            )}
          </div>
        ) : (
          <div className={styles.emrTabContent}>
            <div className={[styles.emrShell, "vrx-cn-emr-shell"].join(" ")}>
              <div className={styles.emrShellInner}>
                <IpdVoiceNotesSections
                  sections={noteSections}
                  onCopySection={handleCopySection}
                  onCopyLine={handleCopyLine}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {activeTab === "notes" ? (
        <div className={styles.footer}>
          <div className={styles.footerRow}>
            <button
              type="button"
              onClick={handleCopyAllToRxPad}
              disabled={!hasNotes}
              className={["vrx-cn-secondary-blue", styles.footerPrimary].join(" ")}
            >
              <CopyIcon />
              Copy all to RxPad
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default IpdVoiceSidebar;
