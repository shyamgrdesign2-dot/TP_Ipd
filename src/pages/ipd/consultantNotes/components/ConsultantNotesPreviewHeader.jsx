import React from "react";
import { defaultIcons as icons } from "../../../../assets/images/icons/index.js";
import useOnlyViewMode from "../../../../hooks/useOnlyViewMode.js";

const ConsultantNotesPreviewHeader = ({
  dateText,
  timeText,
  onDownload,
  onPrint,
  onEdit,
  // Typed entries in the Tab Form card shell carry their actions in the card header.
  showActions = true,
  // Edit lives on the card (top bar) on the Write Form timeline.
  showEdit = true,
}) => {
  const isOnlyViewMode = useOnlyViewMode();
  return (
    <div className="cnp-group-header">
      <div className="cnp-gh-left">
        <img
          className="cnp-gh-calendar"
          src={icons.calendarDarkIcon}
          alt="Calendar"
        />
        <span className="cnp-gh-date">{dateText}</span>
        {timeText ? <span className="cnp-gh-time">{timeText}</span> : null}
      </div>
      {showActions && (
      <div className="cnp-gh-actions">
        <img
          className="cnp-gh-action"
          src={icons.downloadIcon}
          alt="Download"
          title="Download"
          onClick={onDownload}
        />
        <img
          className="cnp-gh-action"
          src={icons.printerIcon}
          alt="Print"
          title="Print"
          onClick={onPrint}
        />
        {showEdit && !isOnlyViewMode ? (
          <img
            className="cnp-gh-action"
            src={icons.editIcon}
            alt="Edit"
            title="Edit"
            onClick={onEdit}
          />
        ) : null}
      </div>
      )}
    </div>
  );
};

export default ConsultantNotesPreviewHeader;
