import React from "react";

const PendantTranscriptView = ({ conversation }) => {
  if (!conversation?.length) {
    return (
      <div className="da-pendant-empty">
        No conversation transcript available.
      </div>
    );
  }

  return (
    <div className="da-pendant-transcript">
      {conversation.map((turn, i) => {
        const isDoctor = turn.speaker === "Doctor";
        return (
          <div
            key={i}
            className={`da-pendant-turn ${isDoctor ? "da-pendant-turn--doctor" : "da-pendant-turn--patient"}`}
          >
            <span className="da-pendant-turn-speaker">{turn.speaker}</span>
            <p className="da-pendant-turn-text">{turn.text}</p>
          </div>
        );
      })}
    </div>
  );
};

export default React.memo(PendantTranscriptView);
