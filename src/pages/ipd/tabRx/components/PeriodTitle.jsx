import React from "react";
import dayjs from "dayjs";

import morningIcon from "../assets/morning.svg";
import afternoonIcon from "../assets/afternoon.svg";
import eveningIcon from "../assets/evening.svg";
import nightIcon from "../assets/night.svg";

// The legacy progress card's period icons (copied from the shared UI, which does
// not export them).
const PERIOD_ICON = {
  morning: morningIcon,
  afternoon: afternoonIcon,
  evening: eveningIcon,
  night: nightIcon,
};

// Same boundaries as the legacy card (Night is 21:00 to 03:59).
const periodForHour = (h) =>
  h >= 4 && h < 12 ? "morning" : h >= 12 && h < 17 ? "afternoon" : h >= 17 && h < 21 ? "evening" : "night";

// Left side of a progress note card header, as on the legacy card: period icon,
// "Afternoon" and the time pill. Without an explicit period it follows the time, as
// the legacy card does.
const PeriodTitle = ({ period, at }) => {
  const when = at ? dayjs(at) : null;
  const valid = !!when && when.isValid();
  const key = String(period || (valid ? periodForHour(when.hour()) : "")).toLowerCase();
  const label = key ? key.charAt(0).toUpperCase() + key.slice(1) : "";
  const icon = PERIOD_ICON[key];
  return (
    <div className="progress-notes-card__header-left tabrx-period">
      {icon && <img className="progress-notes-card__time-icon" src={icon} alt="" />}
      {label && <span className="progress-notes-card__time-of-day">{label}</span>}
      {valid && <span className="progress-notes-card__timestamp">{when.format("hh:mm A")}</span>}
    </div>
  );
};

export default PeriodTitle;
