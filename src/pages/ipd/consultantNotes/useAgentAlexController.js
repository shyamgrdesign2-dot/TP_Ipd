/**
 * useAgentAlexController: behaviour of the Agent Alex side panel (timeline expand / collapse,
 * latest progress note, route state, close), shared by the legacy view (AgentAlex.jsx) and the
 * v2 view (v2/consultant/editor/AgentAlexPanelV2.jsx).
 * Moved VERBATIM from AgentAlex.jsx lines 11-31 (git HEAD 69d3d75dc).
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useState } from "react";
import { useSelector } from "react-redux";
import { useLocation } from "react-router-dom";

export default function useAgentAlexController({ onClose, onViewProgressNotes }) {
  const [isTimelineExpanded, setIsTimelineExpanded] = useState(false);
  const { progressNotes } = useSelector((state) => state.progressNotes);
  const { state } = useLocation();
  const { patientDetails, fromTab } = state || {};

  const handleCloseClick = () => {
    if (onClose) {
      onClose();
    }
  };

  const handleViewProgressNotesClick = () => {
    setIsTimelineExpanded(true);
    if (onViewProgressNotes) {
      onViewProgressNotes();
    }
  };

  const handleViewLessClick = () => {
    setIsTimelineExpanded(false);
  };

  return {
    isTimelineExpanded,
    setIsTimelineExpanded,
    progressNotes,
    state,
    patientDetails,
    fromTab,
    handleCloseClick,
    handleViewProgressNotesClick,
    handleViewLessClick,
  };
}
