import React from "react";
import { defaultIcons as icons } from "../../../../assets/images/icons/index.js";
import useOnlyViewMode from "../../../../hooks/useOnlyViewMode.js";
import VersionChoiceMenu from "../../tabRx/components/VersionChoiceMenu";

const ConsultantNotesPreviewHeader = ({
  dateText,
  timeText,
  onDownload,
  onPrint,
  onEdit,
  showEdit = true,
  choices,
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
      <div className="cnp-gh-actions">
        <VersionChoiceMenu
          heading="Download PDF"
          side="bottom"
          align="end"
          choices={choices}
          onSelect={(choice) => onDownload?.(choice)}
        >
          <img
            className="cnp-gh-action"
            src={icons.downloadIcon}
            alt="Download"
            title="Download"
          />
        </VersionChoiceMenu>
        <VersionChoiceMenu
          heading="Print"
          side="bottom"
          align="end"
          choices={choices}
          onSelect={(choice) => onPrint?.(choice)}
        >
          <img
            className="cnp-gh-action"
            src={icons.printerIcon}
            alt="Print"
            title="Print"
          />
        </VersionChoiceMenu>
        {!isOnlyViewMode && showEdit ? (
          <img
            className="cnp-gh-action"
            src={icons.editIcon}
            alt="Edit"
            title="Edit"
            onClick={onEdit}
          />
        ) : null}
      </div>
    </div>
  );
};

export default ConsultantNotesPreviewHeader;
