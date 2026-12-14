/**
 * AI affordances docked at the bottom right of the v2 Consultant Notes editor (legacy
 * renderBottomSection, minus renderCustomModulesFooter which the editor renders under the last
 * section). Same switch as legacy:
 *   no panel   -> GlobalVoiceAI launcher (Voice, Snap Rx)
 *   "voice"    -> AgentAlexVoicePanel (onSubmit = handleAIRecordingComplete)
 *   "snaprx"   -> AgentAlexSnapRxPanel (previousOutput = consultantNotesRequestData,
 *                 schemaKey "CONSULTANT_NOTES", onSuccess = handleDigitizationSuccess)
 * and, exactly while showProgressSummary (no Agent Alex panel, no assistant panel, at least one
 * progress note), the "Progress Summary" button after the launcher, which opens Agent Alex
 * (handleProgressSummaryClick). The three launcher / panel components are legacy bridges (AI
 * internals are out of scope). v2 only positions the dock above the sticky Save bar, draws the
 * scrim while a panel is open, and rebuilds the Progress Summary pill (violet, AI) with Tesseract.
 */
import React from "react";
import { Button, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import GlobalVoiceAI from "../../../components/GlobalVoiceAI";
import AgentAlexVoicePanel from "../../../components/AgentAlexVoicePanel";
import AgentAlexSnapRxPanel from "../../../components/AgentAlexSnapRxPanel";
import { EDITOR_ICONS } from "./editorIcons";
import styles from "./VoiceAssistV2.module.css";

export const PROGRESS_SUMMARY_LABEL = "Progress Summary";

export default function VoiceAssistV2({
  activeAssistantPanel,
  setActiveAssistantPanel,
  handleAIRecordingComplete,
  consultantNotesRequestData,
  handleDigitizationSuccess,
  showProgressSummary,
  onProgressSummaryClick,
}) {
  return (
    <>
      {activeAssistantPanel && <div className={styles.scrim} aria-hidden="true" />}
      <div className={styles.dock} data-cn-voice="" data-with-summary={showProgressSummary || undefined}>
        <div className={styles.launcher}>
          {activeAssistantPanel === "voice" ? (
            <AgentAlexVoicePanel onSubmit={handleAIRecordingComplete} onClose={() => setActiveAssistantPanel(null)} />
          ) : activeAssistantPanel === "snaprx" ? (
            <AgentAlexSnapRxPanel
              onClose={() => setActiveAssistantPanel(null)}
              previousOutput={consultantNotesRequestData}
              schemaKey="CONSULTANT_NOTES"
              onSuccess={handleDigitizationSuccess}
            />
          ) : (
            <GlobalVoiceAI onVoiceClick={() => setActiveAssistantPanel("voice")} onSnapRxClick={() => setActiveAssistantPanel("snaprx")} />
          )}
        </div>
        {showProgressSummary ? (
          <Button
            variant="outline"
            theme="neutral"
            size="md"
            className={styles.summary}
            leftIcon={<TPLibraryIcon name={EDITOR_ICONS.ai} variant="bulk" size={20} />}
            onClick={onProgressSummaryClick}
            data-cn-progress-summary=""
          >
            {PROGRESS_SUMMARY_LABEL}
          </Button>
        ) : null}
      </div>
    </>
  );
}
