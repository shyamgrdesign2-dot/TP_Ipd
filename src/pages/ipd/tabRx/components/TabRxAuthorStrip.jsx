import React from "react";
import dayjs from "dayjs";
import { Chip, TesseractThemeProvider, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";

// One-line author footer for Tab Form cards: "By: Dr X [Doctor]" on the left and a
// short date on the right. Long names are always shortened (full name on hover).
// `note`: a quiet status shown just left of the date, e.g. "(Draft saved 5 Oct, 2:41 PM)".
const TabRxAuthorStrip = ({ name, role, at, compact = false, showDate = true, note = null }) => {
  const when = at ? dayjs(at) : null;
  const valid = when && when.isValid();
  const date = valid
    ? `${when.format(when.year() === dayjs().year() ? "D MMM" : "D MMM YYYY")}, ${when.format("h:mm A")}`
    : null;
  return (
    <TesseractThemeProvider colorScheme="light">
      <div className={`tabrx-author ${compact ? "tabrx-author--compact" : ""}`}>
        {(name || role) && (
          <span className="tabrx-author__who">
            {name ? (
              <span className="tabrx-author__name-block">
                <span className="tabrx-author__by-line">
                  <span className="tabrx-author__by">By:</span>
                  <strong className="tabrx-author__name" title={name}>
                    {name}
                  </strong>
                </span>
                {role ? (
                  <Chip
                    size="sm"
                    variant="soft"
                    className="tabrx-author__role"
                    label={role}
                  />
                ) : null}
              </span>
            ) : (
              role && (
                <Chip
                  size="sm"
                  variant="soft"
                  className="tabrx-author__role"
                  label={role}
                />
              )
            )}
          </span>
        )}
        {(note || (showDate && date)) && (
          <span className="tabrx-author__end">
            {note && <span className="tabrx-author__note">{note}</span>}
            {showDate && date && (
              <span className="tabrx-author__when" title={when.format("DD MMM YYYY, hh:mm A")}>
                <TPLibraryIcon name="calendar" variant="bulk" size={14} />
                {date}
              </span>
            )}
          </span>
        )}
      </div>
    </TesseractThemeProvider>
  );
};

export default TabRxAuthorStrip;
