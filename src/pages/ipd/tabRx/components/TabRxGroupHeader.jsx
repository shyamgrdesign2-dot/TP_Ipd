import React from "react";
import dayjs from "dayjs";
import { defaultIcons } from "../../../../assets/images/icons";
import VersionChoiceMenu from "./VersionChoiceMenu";

// Timeline group header for a Tab Rx entry: same look as the typed-entry headers
// (cnp-group-header). With `onOutput(action, choice)`, Download and Print sit on
// the date row and first ask which version (Written / Digital).
const TabRxGroupHeader = ({ timestamp, onOutput = null, noun = "note" }) => {
  const d = dayjs(timestamp);
  const actions = [
    { key: "download", label: "Download", icon: defaultIcons.downloadIcon },
    { key: "print", label: "Print", icon: defaultIcons.printerIcon },
  ];
  return (
    <div className="cnp-group-header">
      <div className="cnp-gh-left">
        <img className="cnp-gh-calendar" src={defaultIcons.calendarDarkIcon} alt="Calendar" />
        <span className="cnp-gh-date">{d.format("D MMM, YYYY")}</span>
        <span className="cnp-gh-time">{d.format("hh:mm A")}</span>
      </div>
      {onOutput && (
        <div className="cnp-gh-actions">
          {actions.map((a) => (
            <VersionChoiceMenu
              key={a.key}
              heading={a.label}
              align="end"
              onSelect={(choice) => onOutput(a.key, choice)}
            >
              <button
                type="button"
                className="pn-date-action"
                aria-label={`${a.label} this ${noun}`}
                title={`${a.label} this ${noun}`}
              >
                <img className="cnp-gh-action" src={a.icon} alt="" />
              </button>
            </VersionChoiceMenu>
          ))}
        </div>
      )}
    </div>
  );
};

export default TabRxGroupHeader;
