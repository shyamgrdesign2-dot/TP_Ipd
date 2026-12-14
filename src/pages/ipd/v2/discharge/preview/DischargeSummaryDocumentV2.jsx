/**
 * DischargeSummaryDocumentV2: v2 view of dischargeSummary/DischargeSummaryReadonly.jsx (the typed
 * discharge summary in the patient workspace).
 *
 * Behaviour is the legacy component's, through useDischargeSummaryReadonlyController (moved
 * verbatim): the PDF built with PDFGenerator (document body unchanged), print, download and the
 * imperative handle { handlePrintClick, handleDownloadClick } the host's toolbar calls through
 * dischargeSummaryReadonlyRef. So this component forwards that ref to the controller.
 *
 * Layout (container based, no viewport queries):
 *   wide  (container >= 880px): Summary Progress card (296px) beside the document
 *   narrow: Summary Progress above the document, full width
 * The document is the PDF pages (react-pdf Document / Page with the legacy props; bridge: PDF
 * document preview) in one plain frame: 1px border, radius 12, no shadow, no extra header.
 * Loading reads "Loading PDF..." (legacy text) with the DS LoadingIndicator.
 *
 * Props: data, forceDraftWatermark (as legacy)
 */
import React, { forwardRef } from "react";
import { Document, Page } from "react-pdf";
import { LoadingIndicator } from "@dhspl-tatvacare/tesseract-ui";
import useDischargeSummaryReadonlyController from "../../../dischargeSummary/useDischargeSummaryReadonlyController";
import { noop } from "../../../../../utils/reactPdfSafety";
import SummaryTrackerV2 from "./SummaryTrackerV2";
import styles from "./DischargeSummaryDocumentV2.module.css";

export const PDF_LOADING_LABEL = "Loading PDF...";

export const PdfLoading = ({ label = PDF_LOADING_LABEL }) => (
  <div className={styles.pdfState} data-discharge="pdf-loading">
    <LoadingIndicator label={label} />
  </div>
);

const DischargeSummaryDocumentV2 = forwardRef(function DischargeSummaryDocumentV2(props, ref) {
  const { divRef, divWidth, numPages, printBlob, pdfUrl, isLoading, onDocumentLoadSuccess } =
    useDischargeSummaryReadonlyController(props, ref);

  return (
    <div className={styles.container}>
      <div className={styles.layout}>
        <aside className={styles.tracker} aria-label="Summary progress">
          <SummaryTrackerV2 />
        </aside>
        <section className={styles.document} aria-label="Discharge summary document" aria-busy={isLoading || undefined}>
          {isLoading ? (
            <PdfLoading />
          ) : (
            <div ref={divRef} className={styles.pdfPages}>
              <Document
                loading={<PdfLoading />}
                error={<PdfLoading />}
                noData={<PdfLoading />}
                file={pdfUrl}
                onLoadSuccess={onDocumentLoadSuccess}
                onLoadError={noop}
                onSourceError={noop}
              >
                {Array.apply(null, Array(numPages))
                  .map((x, i) => i + 1)
                  .map((page) => (
                    <Page
                      key={`ds-ro-page-${page}`}
                      className={printBlob ? styles.pdfPageReady : styles.pdfPage}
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
          )}
        </section>
      </div>
    </div>
  );
});

// Memoised like the legacy component (React.memo(DischargeSummaryReadonly)).
export default React.memo(DischargeSummaryDocumentV2);
