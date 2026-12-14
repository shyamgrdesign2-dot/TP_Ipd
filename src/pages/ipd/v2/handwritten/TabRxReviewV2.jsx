/**
 * TabRxReviewV2: the digitize review page, v2. Route element for
 * /ipd/patient-details/tab-rx/review (inside WriteNotesGate, wired by App.js).
 *
 * Behaviour is the shared useIpdTabRxReviewController (entry load, digitize run with stale-run
 * guard, reviewed-values reopen, Progress-only fallback form, save of the reviewed values,
 * navigation, resizable split with arrow keys). Presentation:
 *
 *   header  [Back] Digitize <entry> / Review <form> + patient line ................. [Save]
 *   split   Written pages (viewer, author line) | handle | Digitized <entry> (form or state)
 *
 * The split stacks (written on top) when the page is narrower than 720px.
 */
import React from "react";
import { Button, TPLibraryIcon, Tooltip } from "@dhspl-tatvacare/tesseract-ui";
import {
  ActionIcon,
  EmptyState,
  FormSection,
  MetaLine,
  ScopeRoot,
  SectionCardForm,
  TextAreaField,
  TextField,
  FieldGrid,
  formatDateTime12,
} from "../kit";
import useIpdTabRxReviewController from "../../tabRx/useIpdTabRxReviewController";
import { SPLIT_MAX, SPLIT_MIN } from "../../tabRx/ipdTabRxReviewHelpers";
import WrittenViewV2 from "./WrittenViewV2";
import FormSheetV2 from "./FormSheetV2";
import GenRXLoaders from "../../../../components/GenRxLoaders";
import { patientLineOf } from "./TabRxEditorV2";
import { HW_ICONS } from "./handwrittenIcons";
import styles from "./TabRxReviewV2.module.css";

export const REVIEW_COPY = Object.freeze({
  waitDigitizing: "Wait until digitizing finishes",
  nothingToSave: "Nothing to save yet",
  noPages: "No handwritten pages",
  loadErrorTitle: "Could not open this entry",
  loadErrorText: "Check your connection and try again.",
  failedTitle: "Could not read the handwriting",
  failedText: "Digitize failed. Retry, or open the editor to adjust the pages.",
  nothingReadTitle: "Nothing was read",
  nothingReadText: "Digitize returned empty values. Retry or type the fields by hand.",
  unavailableTitle: "Template form unavailable",
  unavailableText: "This Presco template has no formJson. Publish the form in Form Studio, then retry digitize.",
  tryAgain: "Try again",
  retry: "Retry digitize",
  openEditor: "Open handwriting editor",
  fillByHand: "Fill by hand",
});

function StatePanel({ title, text, alert, children }) {
  return (
    <div className={styles.statePanel} role={alert ? "alert" : undefined}>
      <EmptyState icon={HW_ICONS.digitize} title={title} description={text} action={children} />
    </div>
  );
}

export default function TabRxReviewV2() {
  const {
    title,
    entryLabel,
    patientDetails,
    patient_data,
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

  const saveTip = digitizing ? REVIEW_COPY.waitDigitizing : !hasEditableForm ? REVIEW_COPY.nothingToSave : "";
  const saveButton = (
    <Button
      variant="solid"
      theme="primary"
      size="sm"
      leftIcon={<TPLibraryIcon name={HW_ICONS.save} variant="linear" size={18} />}
      loading={saving}
      disabled={saveDisabled}
      onClick={handleSave}
    >
      Save
    </Button>
  );
  const patientLine = patientLineOf(patientDetails, patient_data);
  const at = entry ? entry.entryDate || entry.createdAt : null;

  return (
    <ScopeRoot surface="handwritten-review" fill className={styles.page}>
      <header className={styles.header}>
        <span className={styles.backZone}>
          <ActionIcon
            icon="arrow-left3"
            glyph={<TPLibraryIcon name="arrow-left3" family="arrow" variant="linear" size={20} />}
            label="Back"
            theme="neutral"
            variant="ghost"
            tooltipSide="bottom"
            onClick={goPatient}
            disabled={saving}
          />
        </span>
        <div className={styles.titles}>
          <h1 className={styles.title}>{digitizing ? `Digitize ${entryLabel}` : `Review ${title}`}</h1>
          {patientLine ? <p className={styles.subtitle}>{patientLine}</p> : null}
        </div>
        <div className={styles.headerActions}>
          {saveTip ? (
            <Tooltip content={saveTip} side="bottom">
              <span className={styles.tipWrap}>{saveButton}</span>
            </Tooltip>
          ) : (
            saveButton
          )}
        </div>
      </header>

      <div className={styles.split} ref={splitRef} style={{ "--hw-left": `${leftPercent}%` }}>
        <section className={styles.left} id="tabrx-review-written-pane-v2" aria-label="Handwritten pages" data-scanning={digitizing || undefined}>
          <div className={styles.viewer}>
            {pageUrls.length > 0 ? (
              <WrittenViewV2 pageCount={pageUrls.length} urls={pageUrls} expandable={false} />
            ) : !digitizing ? (
              <EmptyState size="sm" icon={HW_ICONS.pen} title={REVIEW_COPY.noPages} />
            ) : null}
          </div>
          {entry ? (
            <MetaLine
              className={styles.author}
              label={entry.createdBy?.name ? "By:" : undefined}
              author={entry.createdBy?.name}
              role={entry.createdBy?.role}
              time={at ? formatDateTime12(at) : undefined}
            />
          ) : null}
        </section>

        <div
          className={styles.handle}
          onPointerDown={startResize}
          onKeyDown={onSplitKeyDown}
          tabIndex={0}
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize panes"
          aria-controls="tabrx-review-written-pane-v2"
          aria-valuemin={SPLIT_MIN}
          aria-valuemax={SPLIT_MAX}
          aria-valuenow={Math.round(leftPercent)}
        >
          {/* Owner, 09-Dec-2026: the legacy review grip (white pill, six dots). */}
          <span className={styles.grip} aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              {[5, 12, 19].flatMap((y) => [
                <circle key={`l${y}`} cx="9" cy={y} r="1.4" />,
                <circle key={`r${y}`} cx="15" cy={y} r="1.4" />,
              ])}
            </svg>
          </span>
        </div>

        <section className={styles.right} aria-label={`Digitized ${entryLabel}`} data-digitizing={digitizing || undefined}>
          <div className={styles.paneHead}>
            <span className={styles.paneIcon} aria-hidden="true">
              <TPLibraryIcon name={HW_ICONS.digitize} variant="bulk" size={18} />
            </span>
            <h2 className={styles.paneTitle}>Digitized {entryLabel}</h2>
          </div>

          <div ref={formPaneRef} className={styles.form} data-loading={digitizing || undefined}>
            <span className={styles.srOnly} role="status">
              {digitizing ? "Reading handwriting" : hasEditableForm ? "Form ready" : ""}
            </span>

            {digitizing ? (
              // Owner, 09-Dec-2026: the same loader as the legacy review page, unchanged, covering the pane.
              <div className={styles.loading}>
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
                {loadError ? (
                  <StatePanel title={REVIEW_COPY.loadErrorTitle} text={REVIEW_COPY.loadErrorText}>
                    <Button variant="solid" theme="primary" size="md" onClick={retryLoad}>
                      {REVIEW_COPY.tryAgain}
                    </Button>
                  </StatePanel>
                ) : null}

                {!loadError && digitizeFailed && !hasEditableForm ? (
                  <StatePanel alert title={REVIEW_COPY.failedTitle} text={REVIEW_COPY.failedText}>
                    <span className={styles.stateActions}>
                      <Button variant="solid" theme="primary" size="md" onClick={retryDigitize}>
                        {REVIEW_COPY.retry}
                      </Button>
                      <Button variant="outline" theme="neutral" size="md" onClick={openEditor}>
                        {REVIEW_COPY.openEditor}
                      </Button>
                    </span>
                  </StatePanel>
                ) : null}

                {!loadError && nothingRead && !hasEditableForm ? (
                  <StatePanel title={REVIEW_COPY.nothingReadTitle} text={REVIEW_COPY.nothingReadText}>
                    <span className={styles.stateActions}>
                      <Button variant="solid" theme="primary" size="md" onClick={retryDigitize}>
                        {REVIEW_COPY.retry}
                      </Button>
                      <Button variant="outline" theme="neutral" size="md" onClick={fillByHand}>
                        {REVIEW_COPY.fillByHand}
                      </Button>
                    </span>
                  </StatePanel>
                ) : null}

                {!loadError && schemaUnavailable && !hasEditableForm && !digitizeFailed && !nothingRead ? (
                  <StatePanel alert title={REVIEW_COPY.unavailableTitle} text={REVIEW_COPY.unavailableText}>
                    <Button variant="solid" theme="primary" size="md" onClick={retryDigitize}>
                      {REVIEW_COPY.retry}
                    </Button>
                  </StatePanel>
                ) : null}

                {schema && flatValues ? (
                  <FormSheetV2 form={schema} values={flatValues} setValue={setFlatValue} readOnly={false} />
                ) : null}

                {legacyForm && !schema ? (
                  <SectionCardForm>
                    <FormSection title="Progress note" icon={HW_ICONS.pen}>
                      <FieldGrid columns={2}>
                        <TextField label="Date" value={legacyForm.date} onChange={(v) => setRoot("date", v)} />
                        <TextField label="Time" value={legacyForm.time} onChange={(v) => setRoot("time", v)} />
                        <TextAreaField
                          full
                          label="Chief complaint"
                          rows={3}
                          value={legacyForm.chiefComplaint}
                          onChange={(v) => setRoot("chiefComplaint", v)}
                        />
                        <TextAreaField
                          full
                          label="Findings"
                          rows={4}
                          value={legacyForm.findings}
                          onChange={(v) => setRoot("findings", v)}
                        />
                        <TextAreaField
                          full
                          label="Additional remarks"
                          rows={3}
                          value={legacyForm.additionalRemarks}
                          onChange={(v) => setRoot("additionalRemarks", v)}
                        />
                      </FieldGrid>
                    </FormSection>
                    <FormSection title="Vitals" icon="heart-rate">
                      <FieldGrid columns={4}>
                        <TextField
                          label="Blood pressure"
                          value={legacyForm.vitals.bloodPressure}
                          onChange={(v) => setVital("bloodPressure", v)}
                        />
                        <TextField
                          label="Temperature"
                          value={legacyForm.vitals.temperature}
                          onChange={(v) => setVital("temperature", v)}
                        />
                        <TextField
                          label="Heart rate"
                          value={legacyForm.vitals.heartRate}
                          onChange={(v) => setVital("heartRate", v)}
                        />
                        <TextField
                          label="Respiratory rate"
                          value={legacyForm.vitals.respiratoryRate}
                          onChange={(v) => setVital("respiratoryRate", v)}
                        />
                      </FieldGrid>
                    </FormSection>
                  </SectionCardForm>
                ) : null}
              </>
            )}
          </div>
        </section>
      </div>
    </ScopeRoot>
  );
}
