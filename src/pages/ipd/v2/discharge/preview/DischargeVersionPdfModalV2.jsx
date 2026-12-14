/**
 * DischargeVersionPdfModalV2: v2 view of dischargeSummary/components/DischargeVersionPdfModal.jsx
 * (a discharge summary history version, opened from the version menu of the workspace header).
 *
 * Behaviour is the legacy modal's, through useDischargeVersionPdfController (moved verbatim): the
 * version PDF built with PDFGenerator from `data?.dischargeSummary || data`, object URL
 * lifecycle. Same props as legacy: open, onClose, data, settings, patientDetails,
 * frequencyList, timingList, loading.
 *
 * Container: the legacy 900px centred modal becomes a right DrawerShell (size lg, 960px) with
 * the legacy title "Discharge Summary Version"; the close cross calls onClose exactly like the
 * modal's cancel. The pages render with react-pdf at the legacy width (820) and scale down to the
 * drawer on narrow screens. Loading (loading or no PDF yet) shows the DS LoadingIndicator.
 */
import React from "react";
import { Document, Page } from "react-pdf";
import { LoadingIndicator } from "@dhspl-tatvacare/tesseract-ui";
import { DrawerShell } from "../../kit";
import useDischargeVersionPdfController from "../../../dischargeSummary/components/useDischargeVersionPdfController";
import styles from "./DischargeVersionPdfModalV2.module.css";

export const VERSION_TITLE = "Discharge Summary Version";

export default function DischargeVersionPdfModalV2({
  open,
  onClose,
  data,
  settings,
  patientDetails,
  frequencyList,
  timingList,
  loading = false,
}) {
  const { pdfUrl, numPages, setNumPages } = useDischargeVersionPdfController({
    open,
    data,
    settings,
    patientDetails,
    frequencyList,
    timingList,
  });

  return (
    <DrawerShell
      open={!!open}
      onOpenChange={(next) => {
        if (!next) onClose?.();
      }}
      title={VERSION_TITLE}
      size="lg"
      surface="discharge-version"
      bodyFlush
    >
      <div className={styles.body}>
        {loading || !pdfUrl ? (
          <div className={styles.state}>
            <LoadingIndicator label="Loading PDF..." />
          </div>
        ) : (
          <div className={styles.frame}>
            <Document file={pdfUrl} onLoadSuccess={({ numPages: pages }) => setNumPages(pages)}>
              {Array.from(new Array(numPages), (_, index) => (
                <Page
                  key={`page_${index + 1}`}
                  className={styles.page}
                  pageNumber={index + 1}
                  width={820}
                />
              ))}
            </Document>
          </div>
        )}
      </div>
    </DrawerShell>
  );
}
