/**
 * Agent Alex side panel of the v2 Consultant Notes editor (legacy AgentAlex.jsx, shown by the
 * remote LayoutWithMenu as its aux panel while showAgentAlex). Behaviour comes from
 * useAgentAlexController (shared with the legacy view): close, View Progress Notes (expand) and
 * View Less (collapse), the latest progress note and the route's patientDetails / fromTab.
 *
 * Same content, same order: avatar, "Agent Alex", "Your personal medical assistant", close
 * ("Close Agent Alex panel"), "Progress Notes Timeline", the latest progress note (collapsed and
 * faded until expanded), "View Less" while expanded, "View Progress Notes" while collapsed.
 * The note body is the legacy ProgressNotesView in summary mode (bridge: a content renderer with
 * its own print / record behaviour). The panel stays violet (owner: AI panels are violet).
 */
import React from "react";
import { Avatar, Button, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import { ActionIcon } from "../../kit";
import ProgressNotesView from "../../../progressNotes/progressNotesView/progressNotesView";
import useAgentAlexController from "../../../consultantNotes/useAgentAlexController";
import agentAlex from "../../../../../assets/images/agent-alex.png";
import { EDITOR_ICONS } from "./editorIcons";
import styles from "./AgentAlexPanelV2.module.css";

export const AGENT_ALEX_COPY = Object.freeze({
  name: "Agent Alex",
  role: "Your personal medical assistant",
  close: "Close Agent Alex panel",
  timeline: "Progress Notes Timeline",
  expand: "View Progress Notes",
  collapse: "View Less",
});

export default function AgentAlexPanelV2({ onClose, onViewProgressNotes }) {
  const { isTimelineExpanded, progressNotes, patientDetails, fromTab, handleCloseClick, handleViewProgressNotesClick, handleViewLessClick } =
    useAgentAlexController({ onClose, onViewProgressNotes });

  return (
    <section className={styles.panel} aria-label={AGENT_ALEX_COPY.name} data-expanded={isTimelineExpanded || undefined} data-cn-agent-alex="">
      <header className={styles.head}>
        <Avatar src={agentAlex} name={AGENT_ALEX_COPY.name} alt={AGENT_ALEX_COPY.name} size={40} color="violet" />
        <div className={styles.who}>
          <h2 className={styles.name}>{AGENT_ALEX_COPY.name}</h2>
          <p className={styles.role}>{AGENT_ALEX_COPY.role}</p>
        </div>
        <ActionIcon icon={EDITOR_ICONS.close} label={AGENT_ALEX_COPY.close} theme="neutral" tooltipSide="left" onClick={handleCloseClick} />
      </header>

      <div className={styles.body}>
        <h3 className={styles.timelineTitle}>{AGENT_ALEX_COPY.timeline}</h3>
        <div className={styles.timeline} data-state={isTimelineExpanded ? "expanded" : "collapsed"} data-field-flow="off">
          <ProgressNotesView
            progressNotes={[progressNotes[progressNotes.length - 1]]}
            patientDetails={patientDetails}
            fromTab={fromTab}
            isProgressNotesSummary
          />
        </div>
        {isTimelineExpanded && (
          <Button
            variant="ghost"
            theme="neutral"
            size="sm"
            className={styles.toggle}
            rightIcon={<TPLibraryIcon name={EDITOR_ICONS.collapse} variant="linear" size={18} />}
            onClick={handleViewLessClick}
          >
            {AGENT_ALEX_COPY.collapse}
          </Button>
        )}
      </div>

      {!isTimelineExpanded && (
        <footer className={styles.foot}>
          <Button
            variant="outline"
            theme="neutral"
            size="sm"
            className={styles.expand}
            rightIcon={<TPLibraryIcon name={EDITOR_ICONS.expand} variant="linear" size={18} />}
            onClick={handleViewProgressNotesClick}
          >
            {AGENT_ALEX_COPY.expand}
          </Button>
        </footer>
      )}
    </section>
  );
}
