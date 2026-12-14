import React from "react";
import emptyFileIcon from "../../../../assets/images/empty-file.svg";
import EntryModeButton from "./EntryModeButton";
import { entryNounFor } from "../constants";
import "./WriteNotesEmptyState.scss";

/**
 * Empty-state CTA for Write Form tabs (Progress / Consultant / OT).
 * Replaces the remote layout's single "+ Add …" button with Write | Type.
 */
const WriteNotesEmptyState = ({
  formKey,
  emptyStateText,
  formTitle,
  onSelect,
}) => {
  const noun = entryNounFor(formKey);
  const title = formTitle || "Notes";

  return (
    <div className="write-notes-empty">
      <div className="write-notes-empty__content">
        <img
          src={emptyFileIcon}
          alt=""
          className="write-notes-empty__icon"
        />
        <p className="write-notes-empty__text">
          Add <strong>{title}</strong>
          {emptyStateText}
        </p>
        <div className="write-notes-empty__cta">
          <EntryModeButton
            label={`Write ${noun}`}
            noun={noun}
            onSelect={onSelect}
          />
        </div>
      </div>
    </div>
  );
};

export default WriteNotesEmptyState;
