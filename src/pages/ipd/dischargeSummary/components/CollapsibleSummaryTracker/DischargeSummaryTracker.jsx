import React from "react";
import CollapsibleSummaryTracker from "./CollapsibleSummaryTracker";
import "./styles.scss";
import { useDischargeSummaryTrackerController } from "./useSummaryTrackerController";

export const DischargeSummaryTracker = (props) => {
  // Behaviour (store read, open section, section mapping) lives in the shared controller.
  const { openId, setOpenId, sectionsWithData } =
    useDischargeSummaryTrackerController();

  return (
    <div className="sumtrack-full-container no-scrollbar">
      <div className="sumtrack-headings">
        <div className="sumtrack-title">Summary Progress</div>
        <div className="sumtrack-desc">
          Track completion status of each section
        </div>
      </div>
      <div className="d-flex flex-column summary-tracker-container">
        {sectionsWithData.map((section) => (
          <CollapsibleSummaryTracker
            key={section.id}
            section={section}
            openId={openId}
            setOpenId={setOpenId}
          />
        ))}
      </div>
    </div>
  );
};

export default DischargeSummaryTracker;
