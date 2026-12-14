/**
 * Voice AI / Snap Rx affordances of the v2 Cross Referral forms (legacy renderBottomSection).
 * Same switch: no panel -> GlobalVoiceAI launcher (Voice, Snap Rx); "voice" ->
 * AgentAlexVoicePanel (onSubmit = the controller's whole-form Voice AI handler); "snaprx" ->
 * AgentAlexSnapRxPanel (previousOutput = reqData, schemaKey "CROSS_REFERRAL",
 * onSuccess = handleDigitizationSuccess). The three components are legacy bridges (AI internals
 * are out of scope). v2 only positions the launcher above the sticky CTA bar so it never covers
 * the primary action, and draws the scrim.
 */
import React from "react";
import GlobalVoiceAI from "../../../components/GlobalVoiceAI";
import AgentAlexVoicePanel from "../../../components/AgentAlexVoicePanel";
import AgentAlexSnapRxPanel from "../../../components/AgentAlexSnapRxPanel";
import styles from "./VoiceAssistV2.module.css";

export const VOICE_SCHEMA_KEY = "CROSS_REFERRAL";

export default function VoiceAssistV2({ activeAssistantPanel, setActiveAssistantPanel, onVoiceSubmit, reqData, handleDigitizationSuccess }) {
  return (
    <>
      {activeAssistantPanel && <div className={styles.scrim} aria-hidden="true" />}
      <div className={styles.dock} data-cr-voice="">
        {activeAssistantPanel === "voice" ? (
          <AgentAlexVoicePanel onSubmit={onVoiceSubmit} onClose={() => setActiveAssistantPanel(null)} />
        ) : activeAssistantPanel === "snaprx" ? (
          <AgentAlexSnapRxPanel
            onClose={() => setActiveAssistantPanel(null)}
            previousOutput={reqData}
            schemaKey={VOICE_SCHEMA_KEY}
            onSuccess={handleDigitizationSuccess}
          />
        ) : (
          <GlobalVoiceAI onVoiceClick={() => setActiveAssistantPanel("voice")} onSnapRxClick={() => setActiveAssistantPanel("snaprx")} />
        )}
      </div>
    </>
  );
}
