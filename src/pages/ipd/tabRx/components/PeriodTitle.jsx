import React, { Suspense } from "react";
import { RemoteComponents } from "../../../../shared/remoteComponents";
import { periodTitleOf } from "./periodTitleHelpers";

const { ReusableProgressCard, RichTextEditor } = RemoteComponents;

// Period row for Tab Form timeline cards. Icons + label come from the shared
// ReusableProgressCard header (no local morning/afternoon SVGs).
const PeriodTitle = ({ period, at }) => {
  const { when, valid, timeOfDay } = periodTitleOf(period, at);

  if (!timeOfDay && !valid) return null;

  return (
    <div className="progress-notes-card__header-left tabrx-period">
      <Suspense fallback={<span className="progress-notes-card__time-of-day">{timeOfDay}</span>}>
        <ReusableProgressCard
          record={{
            id: "tabrx-period",
            sections: [],
            timeOfDay: timeOfDay || undefined,
            timestamp: valid ? when.toISOString() : at,
          }}
          components={{ RichTextEditor }}
          actions={[]}
          className="tabrx-period-shared"
        />
      </Suspense>
    </div>
  );
};

export default PeriodTitle;
