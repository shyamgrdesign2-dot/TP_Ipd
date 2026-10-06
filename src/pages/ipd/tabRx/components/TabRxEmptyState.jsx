import React from "react";
import { Empty, TesseractThemeProvider, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import "@dhspl-tatvacare/tesseract-ui/styles.css";
import EntryModeButton from "./EntryModeButton";
import "./TabRxEmptyState.scss";

// Empty state for the forms that support written entries: Tesseract Empty with a
// linear icon, and the Write / Type split button as its action.
const TabRxEmptyState = ({
  title,
  description,
  buttonLabel,
  noun,
  onSelect,
  readOnly,
  typeMeta = null,
  hint = "Write it by hand, or type it into the form",
}) => (
  <div className="tabrx-empty">
    <TesseractThemeProvider colorScheme="light">
      <Empty
        icon={<TPLibraryIcon name="clipboard-text" variant="linear" size={32} />}
        title={`No ${title} added yet`}
        description={
          description ? (
            <>
              Add {title}
              {" "}
              {description}
            </>
          ) : null
        }
        action={
          readOnly ? null : (
            <div className="tabrx-empty__action">
              <EntryModeButton label={buttonLabel} noun={noun} onSelect={onSelect} typeMeta={typeMeta} />
              <span className="tabrx-empty__hint">{hint}</span>
            </div>
          )
        }
      />
    </TesseractThemeProvider>
  </div>
);

export default TabRxEmptyState;
