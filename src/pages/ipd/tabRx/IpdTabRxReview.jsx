import React from "react";
import {
  Button,
  TesseractThemeProvider,
  TPLibraryIcon,
  Tooltip,
} from "@dhspl-tatvacare/tesseract-ui";
import "@dhspl-tatvacare/tesseract-ui/styles.css";
import GenRXLoaders from "../../../components/GenRxLoaders";
import { WrittenView } from "./components/TabRxEntryCard";
import TabRxAuthorStrip from "./components/TabRxAuthorStrip";
import { FormSheet } from "./review/formSheet";
import "./components/TabRxEntryCard.scss";
import "./IpdTabRxReview.scss";
import { SPLIT_MAX, SPLIT_MIN } from "./ipdTabRxReviewHelpers";
import useIpdTabRxReviewController from "./useIpdTabRxReviewController";

/**
 * Digitize review (TP_Ipd layout):
 * Left = handwritten page images + scan while digitizing.
 * Right = Form Studio FormSheet from Presco formJson (fallback: Progress legacy form).
 * Digitize API runs on this page (not before navigation).
 */
const IpdTabRxReview = () => {
  const {
    title,
    entryLabel,
    patientDetails,
    entry,
    schema,
    flatValues,
    legacyForm,
    schemaUnavailable,
    digitizing,
    digitizeFailed,
    nothingRead,
    loadError,
    saving,
    leftPercent,
    splitRef,
    formPaneRef,
    hasEditableForm,
    setFlatValue,
    pageUrls,
    goPatient,
    openEditor,
    setRoot,
    setVital,
    handleSave,
    startResize,
    saveDisabled,
    retryLoad,
    retryDigitize,
    fillByHand,
    onSplitKeyDown,
  } = useIpdTabRxReviewController();

  if (!patientDetails) return null;

  return (
    <TesseractThemeProvider colorScheme="light">
      <div className="tabrx-review">
        <header className="tabrx-review__header">
          <div className="tabrx-review__header-left">
            <Button
              variant="ghost"
              theme="neutral"
              size="sm"
              aria-label="Back"
              icon={
                <TPLibraryIcon name="chevron-left" variant="linear" size={20} />
              }
              onClick={goPatient}
              disabled={saving}
            />
            <div className="tabrx-review__title">
              {digitizing ? `Digitize ${entryLabel}` : `Review ${title}`}
            </div>
          </div>
          <div className="tabrx-review__actions">
            <Tooltip
              content={
                digitizing
                  ? "Wait until digitizing finishes"
                  : !hasEditableForm
                    ? "Nothing to save yet"
                    : ""
              }
            >
              <span>
                <Button
                  variant="solid"
                  theme="primary"
                  size="md"
                  leftIcon={
                    <TPLibraryIcon
                      name="check-mark---tick"
                      variant="linear"
                      size={20}
                    />
                  }
                  loading={saving}
                  disabled={saveDisabled}
                  onClick={handleSave}
                >
                  Save
                </Button>
              </span>
            </Tooltip>
          </div>
        </header>

        <div className="tabrx-review__split" ref={splitRef}>
          <div
            className="tabrx-review__left"
            id="tabrx-review-written-pane"
            style={{ width: `${leftPercent}%` }}
          >
            {digitizing && <div className="tabrx-scan" aria-hidden="true" />}
            {pageUrls.length > 0 ? (
              <WrittenView
                pageCount={pageUrls.length}
                urls={pageUrls}
                expandable={false}
              />
            ) : (
              !digitizing && (
                <p className="tabrx-review__no-pages">No handwritten pages</p>
              )
            )}
            {entry && (
              <TabRxAuthorStrip
                name={entry.createdBy?.name}
                role={entry.createdBy?.role}
                at={entry.entryDate || entry.createdAt}
              />
            )}
          </div>

          <div
            className="tabrx-review__divider"
            style={{ left: `${leftPercent}%` }}
            onPointerDown={startResize}
            onKeyDown={onSplitKeyDown}
            tabIndex={0}
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize panes"
            aria-controls="tabrx-review-written-pane"
            aria-valuemin={SPLIT_MIN}
            aria-valuemax={SPLIT_MAX}
            aria-valuenow={Math.round(leftPercent)}
          >
            <span>
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                {[5, 12, 19].flatMap((y) => [
                  <circle key={`l${y}`} cx="9" cy={y} r="1.4" />,
                  <circle key={`r${y}`} cx="15" cy={y} r="1.4" />,
                ])}
              </svg>
            </span>
          </div>

          <div
            className={`tabrx-review__right ${digitizing ? "is-digitizing" : ""}`}
            style={{ width: `${100 - leftPercent}%` }}
          >
            <div className="tabrx-review__pane-head tabrx-review__pane-head--digital">
              <span className="tabrx-review__pane-title">
                <TPLibraryIcon
                  name="magicpen"
                  variant="bulk"
                  size={20}
                  color="#581C87"
                />
                Digitized {entryLabel}
              </span>
            </div>

            <div
              ref={formPaneRef}
              className={`tabrx-review__form ${digitizing ? "is-loading" : ""}`}
            >
              {digitizing && <div className="tabrx-aura" aria-hidden="true" />}
              <span className="tabrx-sr-only" role="status">
                {digitizing
                  ? "Reading handwriting"
                  : hasEditableForm
                    ? "Form ready"
                    : ""}
              </span>

              {digitizing ? (
                <div className="tabrx-review__loading">
                  <GenRXLoaders
                    isProcessing={digitizing}
                    isSnapRx
                    containerStyle={{ height: "100%", minHeight: 420 }}
                    stepTexts={[
                      "Reading the handwritten pages...",
                      "Converting the handwriting...",
                      `Structuring the ${entryLabel}...`,
                      `Filling the ${entryLabel} form...`,
                    ]}
                  />
                </div>
              ) : (
                <>
                  {loadError && (
                    <div className="tabrx-review__failed">
                      <TPLibraryIcon
                        name="magicpen"
                        variant="linear"
                        size={36}
                        color="#581C87"
                      />
                      <div className="tabrx-dp__title">Could not open this entry</div>
                      <p className="tabrx-dp__hint">
                        Check your connection and try again.
                      </p>
                      <Button
                        variant="solid"
                        theme="primary"
                        size="md"
                        onClick={retryLoad}
                      >
                        Try again
                      </Button>
                    </div>
                  )}

                  {!loadError && digitizeFailed && !hasEditableForm && (
                    <div className="tabrx-review__failed" role="alert">
                      <TPLibraryIcon
                        name="magicpen"
                        variant="linear"
                        size={36}
                        color="#581C87"
                      />
                      <div className="tabrx-dp__title">
                        Could not read the handwriting
                      </div>
                      <p className="tabrx-dp__hint">
                        Digitize failed. Retry, or open the editor to adjust the
                        pages.
                      </p>
                      <div className="tabrx-review__failed-actions">
                        <Button
                          variant="solid"
                          theme="primary"
                          size="md"
                          onClick={retryDigitize}
                        >
                          Retry digitize
                        </Button>
                        <Button
                          variant="outline"
                          theme="neutral"
                          size="md"
                          onClick={openEditor}
                        >
                          Open handwriting editor
                        </Button>
                      </div>
                    </div>
                  )}

                  {!loadError && nothingRead && !hasEditableForm && (
                    <div className="tabrx-review__failed">
                      <TPLibraryIcon
                        name="magicpen"
                        variant="linear"
                        size={36}
                        color="#581C87"
                      />
                      <div className="tabrx-dp__title">Nothing was read</div>
                      <p className="tabrx-dp__hint">
                        Digitize returned empty values. Retry or type the fields
                        by hand.
                      </p>
                      <div className="tabrx-review__failed-actions">
                        <Button
                          variant="solid"
                          theme="primary"
                          size="md"
                          onClick={retryDigitize}
                        >
                          Retry digitize
                        </Button>
                        <Button
                          variant="outline"
                          theme="neutral"
                          size="md"
                          onClick={fillByHand}
                        >
                          Fill by hand
                        </Button>
                      </div>
                    </div>
                  )}

                  {!loadError &&
                    schemaUnavailable &&
                    !hasEditableForm &&
                    !digitizeFailed &&
                    !nothingRead && (
                      <div className="tabrx-review__failed" role="alert">
                        <TPLibraryIcon
                          name="magicpen"
                          variant="linear"
                          size={36}
                          color="#581C87"
                        />
                        <div className="tabrx-dp__title">
                          Template form unavailable
                        </div>
                        <p className="tabrx-dp__hint">
                          This Presco template has no formJson. Publish the form
                          in Form Studio, then retry digitize.
                        </p>
                        <div className="tabrx-review__failed-actions">
                          <Button
                            variant="solid"
                            theme="primary"
                            size="md"
                            onClick={retryDigitize}
                          >
                            Retry digitize
                          </Button>
                        </div>
                      </div>
                    )}

                  {schema && flatValues && (
                    <main className="tabrx-review__fields tabrx-form-sheet">
                      <FormSheet
                        form={schema}
                        values={flatValues}
                        setValue={setFlatValue}
                        readOnly={false}
                      />
                    </main>
                  )}

                  {legacyForm && !schema && (
                    <main className="tabrx-review__fields">
                      <section className="tabrx-review__section">
                        <h2>Progress note</h2>
                        <label>
                          Date
                          <input
                            type="text"
                            value={legacyForm.date}
                            onChange={(e) => setRoot("date", e.target.value)}
                          />
                        </label>
                        <label>
                          Time
                          <input
                            type="text"
                            value={legacyForm.time}
                            onChange={(e) => setRoot("time", e.target.value)}
                          />
                        </label>
                        <label>
                          Chief complaint
                          <textarea
                            rows={3}
                            value={legacyForm.chiefComplaint}
                            onChange={(e) =>
                              setRoot("chiefComplaint", e.target.value)
                            }
                          />
                        </label>
                        <label>
                          Findings
                          <textarea
                            rows={4}
                            value={legacyForm.findings}
                            onChange={(e) =>
                              setRoot("findings", e.target.value)
                            }
                          />
                        </label>
                        <label>
                          Additional remarks
                          <textarea
                            rows={3}
                            value={legacyForm.additionalRemarks}
                            onChange={(e) =>
                              setRoot("additionalRemarks", e.target.value)
                            }
                          />
                        </label>
                      </section>

                      <section className="tabrx-review__section">
                        <h2>Vitals</h2>
                        <label>
                          Blood pressure
                          <input
                            type="text"
                            value={legacyForm.vitals.bloodPressure}
                            onChange={(e) =>
                              setVital("bloodPressure", e.target.value)
                            }
                          />
                        </label>
                        <label>
                          Temperature
                          <input
                            type="text"
                            value={legacyForm.vitals.temperature}
                            onChange={(e) =>
                              setVital("temperature", e.target.value)
                            }
                          />
                        </label>
                        <label>
                          Heart rate
                          <input
                            type="text"
                            value={legacyForm.vitals.heartRate}
                            onChange={(e) =>
                              setVital("heartRate", e.target.value)
                            }
                          />
                        </label>
                        <label>
                          Respiratory rate
                          <input
                            type="text"
                            value={legacyForm.vitals.respiratoryRate}
                            onChange={(e) =>
                              setVital("respiratoryRate", e.target.value)
                            }
                          />
                        </label>
                      </section>
                    </main>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </TesseractThemeProvider>
  );
};

export default IpdTabRxReview;
