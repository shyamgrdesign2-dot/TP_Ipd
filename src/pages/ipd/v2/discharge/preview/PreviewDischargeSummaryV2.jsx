/**
 * PreviewDischargeSummaryV2: v2 chrome of the Discharge Summary print preview page (route
 * /ipd/discharge-summary/preview, the shared preview route and the history version preview).
 * Rendered by dischargeSummary/PreviewDischargeSummary.jsx through IpdUiSwitch when the flag is on.
 *
 * Behaviour is the legacy page's, through usePreviewDischargeSummaryController (moved verbatim):
 * shared-route admission lookup, summary fetch, PDF build (PDFGenerator body unchanged), the v0.6
 * print gate, print, download, Configure Print Setting navigation and back. Only chrome changes:
 *
 *   loading admission          "Loading admission details..." (legacy text)
 *   failed read                error alert "Unable to load discharge summary preview" + reason
 *   shared route               the PDF full page in an iframe, "Generating PDF..." while building
 *   page header                back (tonal icon, hidden on the shared route as legacy) + title
 *                              18/26: "Print Preview (Discharge Summary)" or, for a version
 *                              preview, "Discharge Summary: v3" (legacy em dash re-punctuated)
 *   actions panel              shown unless a version preview that is not printable (legacy):
 *                              Configure Print Setting (not on version previews), the approval
 *                              notice, Print and Download (disabled under the legacy conditions)
 *   preview panel              "Preview" heading + the PDF pages (react-pdf, legacy props)
 * Container based: the panels sit side by side when there is room, stacked otherwise.
 */
import React from "react";
import { Document, Page } from "react-pdf";
import { Button, LoadingIndicator, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import { ActionIcon, ScopeRoot, V2Alert } from "../../kit";
import usePreviewDischargeSummaryController from "../../../dischargeSummary/usePreviewDischargeSummaryController";
import { noop } from "../../../../../utils/reactPdfSafety";
import { DISCHARGE_ICONS } from "./dischargeIcons";
import styles from "./PreviewDischargeSummaryV2.module.css";

export const PRINT_PREVIEW_TITLE = "Print Preview (Discharge Summary)";
export const APPROVAL_NOTICE = "Printing is available after the summary is approved.";
export const LOAD_ERROR_TITLE = "Unable to load discharge summary preview";

/** Version preview title: legacy "Discharge Summary — v3" with the em dash re-punctuated. */
export const versionPreviewTitle = (version) =>
  `Discharge Summary${version ? `: v${version}` : ""}`;

const PdfLoading = ({ label = "Loading PDF..." }) => (
  <div className={styles.pdfState}>
    <LoadingIndicator label={label} />
  </div>
);

export default function PreviewDischargeSummaryV2() {
  const {
    divRef,
    divWidth,
    numPages,
    printBlob,
    pdfFile,
    pdfUrl,
    patientDetailsLoading,
    patientDetailsError,
    summaryError,
    versionPreview,
    isVersionPreview,
    versionAllowPrint,
    isSharedPreviewRoute,
    patientDetails,
    dsPrintAllowed,
    effectivePrintAllowed,
    handleDrawerConfigureSettings,
    onDocumentLoadSuccess,
    handlePrintClick,
    handleDownloadClick,
    handleBackToSummary,
  } = usePreviewDischargeSummaryController();

  if (patientDetailsLoading || (isSharedPreviewRoute && !patientDetails)) {
    return (
      <ScopeRoot surface="discharge-print-preview" className={styles.fullState}>
        <LoadingIndicator label="Loading admission details..." />
      </ScopeRoot>
    );
  }

  if (patientDetailsError || summaryError) {
    return (
      <ScopeRoot surface="discharge-print-preview" className={styles.errorPage}>
        <V2Alert tone="error" title={LOAD_ERROR_TITLE}>
          {patientDetailsError || summaryError}
        </V2Alert>
      </ScopeRoot>
    );
  }

  if (isSharedPreviewRoute) {
    return (
      <ScopeRoot surface="discharge-print-preview" className={styles.sharedPage}>
        {pdfUrl ? (
          <iframe title="Discharge Summary PDF" src={pdfUrl} className={styles.sharedFrame} />
        ) : (
          <div className={styles.fullState}>
            <LoadingIndicator label="Generating PDF..." />
          </div>
        )}
      </ScopeRoot>
    );
  }

  const showActions = !isVersionPreview || versionAllowPrint;
  const title = isVersionPreview ? versionPreviewTitle(versionPreview?.version) : PRINT_PREVIEW_TITLE;

  return (
    <ScopeRoot surface="discharge-print-preview" fill className={styles.page}>
      <header className={styles.header}>
        {!isSharedPreviewRoute && (
          <ActionIcon
            icon={DISCHARGE_ICONS.back}
            label="Back"
            theme="neutral"
            onClick={handleBackToSummary}
          />
        )}
        <h1 className={styles.title}>{title}</h1>
      </header>

      <div className={styles.body}>
        <div className={styles.layout} data-actions={showActions || undefined}>
          {showActions && (
            <aside className={styles.actions} aria-label="Print actions">
              {!isSharedPreviewRoute && !isVersionPreview && (
                <Button
                  variant="link"
                  theme="primary"
                  leftIcon={<TPLibraryIcon name={DISCHARGE_ICONS.settings} variant="linear" size={18} />}
                  onClick={handleDrawerConfigureSettings}
                >
                  Configure Print Setting
                </Button>
              )}
              {!isVersionPreview && !dsPrintAllowed && (
                <V2Alert tone="info" title={APPROVAL_NOTICE} />
              )}
              <Button
                variant="outline"
                theme="neutral"
                fullWidth
                leftIcon={<TPLibraryIcon name={DISCHARGE_ICONS.print} variant="linear" size={18} />}
                onClick={handlePrintClick}
                disabled={!printBlob || !effectivePrintAllowed}
              >
                Print
              </Button>
              <Button
                variant="outline"
                theme="neutral"
                fullWidth
                leftIcon={<TPLibraryIcon name={DISCHARGE_ICONS.download} variant="linear" size={18} />}
                onClick={handleDownloadClick}
                disabled={!pdfUrl || !effectivePrintAllowed}
              >
                Download
              </Button>
            </aside>
          )}

          <section className={styles.preview} aria-labelledby="discharge-print-preview-title">
            <h2 className={styles.previewTitle} id="discharge-print-preview-title">
              Preview
            </h2>
            <div className={styles.pdfFrame}>
              <div ref={divRef} className={styles.pdfPages}>
                <Document
                  loading={<PdfLoading />}
                  error={<PdfLoading />}
                  noData={<PdfLoading />}
                  file={pdfFile}
                  onLoadSuccess={onDocumentLoadSuccess}
                  onLoadError={noop}
                  onSourceError={noop}
                >
                  {Array.from({ length: numPages || 0 }, (_, i) => i + 1).map((page) => (
                    <Page
                      key={page}
                      className={styles.pdfPage}
                      loading={null}
                      width={divWidth}
                      pageNumber={page}
                      renderTextLayer={false}
                      renderAnnotationLayer={false}
                      onRenderError={noop}
                    />
                  ))}
                </Document>
              </div>
            </div>
          </section>
        </div>
      </div>
    </ScopeRoot>
  );
}
