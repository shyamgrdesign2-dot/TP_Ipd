/**
 * PreviewAdmissionAssessmentV2: the v2 chrome of the Admission Assessment print preview page
 * (route /ipd/admission-assessment/preview; owner: assessment-preview). Rendered by
 * assessmentForm/PreviewAdmissionAssessment.jsx through IpdUiSwitch when the v2 flag is on.
 *
 * Behaviour is the legacy page's, through the shared usePreviewAdmissionAssessmentController
 * (moved verbatim): PDF build (PDFGenerator body unchanged), print, download, "Configure Print
 * Setting" navigation and back to the workspace. The PDF pages render with react-pdf exactly as
 * legacy (bridge: PDF document preview). Only the chrome changes:
 *   page header: back (tonal icon) + title 18/26
 *   actions panel: Configure Print Setting (link), Print, Download (disabled until the PDF is
 *   ready, as legacy)
 *   preview panel: "Preview" heading + the PDF pages in one framed, scrolling column
 * Container based: the two panels sit side by side when there is room, stacked otherwise.
 */
import React from "react";
import { Document, Page } from "react-pdf";
import { Button, LoadingIndicator, TPLibraryIcon } from "@dhspl-tatvacare/tesseract-ui";
import { ActionIcon, ScopeRoot, V2_ICONS } from "../../../kit";
import usePreviewAdmissionAssessmentController from "../../../../assessmentForm/usePreviewAdmissionAssessmentController";
import { ASSESSMENT_ICONS } from "../assessmentIcons";
import styles from "./PreviewAdmissionAssessmentV2.module.css";

export const PRINT_PREVIEW_TITLE = "Print Preview (Admission Assessment)";

const PdfLoading = () => (
  <div className={styles.pdfState}>
    <LoadingIndicator label="Loading PDF..." />
  </div>
);

export default function PreviewAdmissionAssessmentV2() {
  const {
    divRef,
    divWidth,
    numPages,
    printBlob,
    pdfUrl,
    handleDrawerConfigureSettings,
    onDocumentLoadSuccess,
    handlePrintClick,
    handleDownloadClick,
    handleBackToSummary,
  } = usePreviewAdmissionAssessmentController();

  return (
    <ScopeRoot surface="assessment-print-preview" fill className={styles.page}>
      <header className={styles.header}>
        <ActionIcon
          icon={ASSESSMENT_ICONS.back}
          label="Back"
          theme="neutral"
          onClick={handleBackToSummary}
        />
        <h1 className={styles.title}>{PRINT_PREVIEW_TITLE}</h1>
      </header>

      <div className={styles.body}>
        <div className={styles.layout}>
          <aside className={styles.actions} aria-label="Print actions">
            <Button
              variant="link"
              theme="primary"
              leftIcon={<TPLibraryIcon name={V2_ICONS.settings} variant="linear" size={18} />}
              onClick={handleDrawerConfigureSettings}
            >
              Configure Print Setting
            </Button>
            <Button
              variant="outline"
              theme="neutral"
              fullWidth
              leftIcon={<TPLibraryIcon name={V2_ICONS.print} variant="linear" size={18} />}
              onClick={handlePrintClick}
              disabled={!printBlob}
            >
              Print
            </Button>
            <Button
              variant="outline"
              theme="neutral"
              fullWidth
              leftIcon={<TPLibraryIcon name={V2_ICONS.download} variant="linear" size={18} />}
              onClick={handleDownloadClick}
              disabled={!pdfUrl}
            >
              Download
            </Button>
          </aside>

          <section className={styles.preview} aria-labelledby="assessment-print-preview-title">
            <h2 className={styles.previewTitle} id="assessment-print-preview-title">
              Preview
            </h2>
            <div className={styles.pdfFrame}>
              <div ref={divRef} className={styles.pdfPages}>
                <Document
                  loading={<PdfLoading />}
                  error={<PdfLoading />}
                  noData={<PdfLoading />}
                  file={pdfUrl}
                  onLoadSuccess={onDocumentLoadSuccess}
                >
                  {Array.apply(null, Array(numPages))
                    .map((x, i) => i + 1)
                    .map((page) => (
                      <Page
                        key={page}
                        className={styles.pdfPage}
                        loading={null}
                        width={divWidth}
                        pageNumber={page}
                        renderTextLayer={false}
                        renderAnnotationLayer={false}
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
