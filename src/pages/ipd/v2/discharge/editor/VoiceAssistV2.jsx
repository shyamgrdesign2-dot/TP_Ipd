/**
 * Voice AI / Snap Rx affordances of the v2 Discharge Summary editor (legacy renderBottomSection).
 * Same switch: no panel -> GlobalVoiceAI launcher (Voice, Snap Rx); "voice" ->
 * AgentAlexVoicePanel (onSubmit = handleAIRecordingComplete); "snaprx" -> AgentAlexSnapRxPanel
 * (previousOutput = reqData, schemaKey "DISCHARGED_SUMMARY", onSuccess =
 * handleDigitizationSuccess, as legacy). The three are legacy bridges (AI internals are out of
 * scope). v2 only positions the launcher above the sticky Save bar so it never covers the
 * primary action, and draws the scrim while a panel is open.
 */
import React from "react";
import GlobalVoiceAI from "../../../components/GlobalVoiceAI";
import AgentAlexVoicePanel from "../../../components/AgentAlexVoicePanel";
import AgentAlexSnapRxPanel from "../../../components/AgentAlexSnapRxPanel";
import styles from "./VoiceAssistV2.module.css";

export default function VoiceAssistV2({ activeAssistantPanel, setActiveAssistantPanel, handleAIRecordingComplete, handleDigitizationSuccess, reqData }) {
  return (
    <>
      {activeAssistantPanel && <div className={styles.scrim} aria-hidden="true" />}
      <div className={styles.dock} data-ds-voice="">
        {activeAssistantPanel === "voice" ? (
          <AgentAlexVoicePanel onSubmit={handleAIRecordingComplete} onClose={() => setActiveAssistantPanel(null)} />
        ) : activeAssistantPanel === "snaprx" ? (
          <AgentAlexSnapRxPanel
            onClose={() => setActiveAssistantPanel(null)}
            previousOutput={reqData}
            schemaKey="DISCHARGED_SUMMARY"
            onSuccess={handleDigitizationSuccess}
          />
        ) : (
          <GlobalVoiceAI onVoiceClick={() => setActiveAssistantPanel("voice")} onSnapRxClick={() => setActiveAssistantPanel("snaprx")} />
        )}
      </div>
    </>
  );
}
