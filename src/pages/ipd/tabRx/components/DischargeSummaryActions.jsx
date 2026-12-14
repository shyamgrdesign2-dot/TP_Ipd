import React from "react";
import {
  Button,
  SegmentedControl,
  TesseractThemeProvider,
  TPLibraryIcon,
} from "@dhspl-tatvacare/tesseract-ui";
import "@dhspl-tatvacare/tesseract-ui/styles.css";
import ToolbarActions from "../../components/ToolbarActions/ToolbarActions";
import { WrittenView } from "./TabRxEntryCard";
import TabRxAuthorStrip from "./TabRxAuthorStrip";
import DigitizedContent from "./DigitizedContent";
import useDischargeWrittenController, { INNER } from "./useDischargeWrittenController";
import "./TabRxEntryCard.scss";
import "./DischargeSummaryActions.scss";

// Discharge Summary tab, two summaries that never share data:
//   AI Smart Summary  the existing automated summary. Unchanged.
//   Written Summary   one handwritten summary for the admission.

export const DISCHARGE_VIEWS = { SMART: "smart", WRITTEN: "written" };

export const DischargeViewSwitch = ({ value, onChange }) => (
  <TesseractThemeProvider colorScheme="light" className="ds-header-switch">
    <SegmentedControl
      size="sm"
      theme="primary"
      radius={10}
      className="tabrx-card__mode ds-header-switch__control"
      aria-label="Discharge summary"
      value={value}
      onValueChange={onChange}
      options={[
        { value: DISCHARGE_VIEWS.SMART, label: "AI Smart Summary" },
        { value: DISCHARGE_VIEWS.WRITTEN, label: "Written Summary" },
      ]}
    />
  </TesseractThemeProvider>
);

export const DischargeWrittenView = ({
  patientDetails,
  patient_data,
  fromTab,
  readOnly = false,
}) => {
  const {
    entry,
    inner,
    setInner,
    urls,
    hasPages,
    digitized,
    onDigitizedTab,
    openEditor,
    toolbarModel,
    digitizeOrWrite,
  } = useDischargeWrittenController({ patientDetails, patient_data, fromTab, readOnly });

  const innerSwitch = (
    <TesseractThemeProvider colorScheme="light">
      <SegmentedControl
        size="sm"
        theme="neutral"
        radius={10}
        className="tabrx-card__mode tabrx-card__mode--floating"
        aria-label="Written summary view"
        value={inner}
        onValueChange={setInner}
        options={[
          { value: INNER.WRITTEN, label: "Written" },
          { value: INNER.DIGITIZED, label: "Digitized" },
        ]}
      />
    </TesseractThemeProvider>
  );

  const model = toolbarModel();
  const toolbarProps = model ? { leading: innerSwitch, ...model } : null;

  const renderWritten = () =>
    hasPages ? (
      <WrittenView key={entry.id} pageCount={urls.length} urls={urls} />
    ) : (
      <div className="ds-written-empty">
        <TesseractThemeProvider colorScheme="light">
          <div className="ds-written-empty__body">
            <span className="ds-written-empty__icon">
              <TPLibraryIcon name="essential:e-pen" variant="linear" size={32} />
            </span>
            <h3 className="ds-written-empty__title">No written summary yet</h3>
            <p className="ds-written-empty__desc">
              Write the summary by hand, then digitize it to get the digitized summary.
            </p>
            {!readOnly && (
              <Button
                variant="solid"
                theme="primary"
                size="md"
                leftIcon={
                  <TPLibraryIcon name="essential:e-pen" variant="linear" size={18} />
                }
                onClick={openEditor}
              >
                Write summary
              </Button>
            )}
          </div>
        </TesseractThemeProvider>
      </div>
    );

  const renderDigitized = () =>
    digitized ? (
      <div className="ds-written-digital">
        <DigitizedContent data={entry.digitization.data.__values} />
      </div>
    ) : (
      <div className="ds-written-empty">
        <TesseractThemeProvider colorScheme="light">
          <div className="ds-written-empty__body">
            <span className="ds-written-empty__icon">
              <TPLibraryIcon name="magicpen" variant="linear" size={32} />
            </span>
            <h3 className="ds-written-empty__title">Not digitized yet</h3>
            <p className="ds-written-empty__desc">
              Digitize the handwritten summary to see it here as a summary document.
            </p>
            {!readOnly && (
              <Button
                variant="solid"
                theme="primary"
                size="md"
                leftIcon={<TPLibraryIcon name="magicpen" variant="linear" size={18} />}
                onClick={digitizeOrWrite}
              >
                Digitize
              </Button>
            )}
          </div>
        </TesseractThemeProvider>
      </div>
    );

  return (
    <div className="tabrx-card tabrx-card--fill tabrx-card--bare ds-written">
      {hasPages && (
        <TabRxAuthorStrip
          name={entry?.createdBy?.name}
          role={entry?.createdBy?.role}
          at={entry?.entryDate || entry?.createdAt}
        />
      )}
      <div className={`tabrx-card__content ${onDigitizedTab && digitized ? "" : "is-written"}`}>
        {onDigitizedTab && (entry || hasPages) ? renderDigitized() : renderWritten()}
      </div>
      {toolbarProps && (
        <div className="ipd-toolbar-edit-custom-print-download tabrx-floating-toolbar">
          <ToolbarActions {...toolbarProps} />
        </div>
      )}
    </div>
  );
};