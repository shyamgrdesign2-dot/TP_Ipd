import React from "react";
import { defaultIcons as icons } from "../../../../assets/images/icons/index.js";

const ResearchNoteDateHeader = ({ dateText, timeText }) => {
  if (!dateText && !timeText) return null;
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
    </div>
  );
};

export default ResearchNoteDateHeader;
