/**
 * LabReportPreviewDrawerV2: the full-width PDF preview of one GenX lab report, v2 chrome.
 * Legacy (GenxLabResults.jsx at HEAD): antd Drawer, right, 100% wide, no close icon, dark body,
 * closes on the overlay / Escape, mounted only while a preview is open. Here: the DS Drawer with
 * the same behaviour (width "full", no DS header because DocumentPreview draws its own dark
 * header with back, download and Close). DocumentPreview is a legacy bridge (PDF viewer, zoom,
 * rotate, page navigation); it gets EXACTLY the legacy props. It is deliberately NOT wrapped in a
 * ScopeRoot: the bridge keeps its legacy fonts and colours on the dark body, as in production.
 *
 * Props
 *   preview   { result, base64 } | null   from useGenxLabResultsController
 *   onClose   fn                          setPreview(null)
 */
import React from "react";
import { Drawer, DrawerContent, DrawerTitle } from "@dhspl-tatvacare/tesseract-ui";
import { saveAs } from "file-saver";
import DocumentPreview from "../../../medicalRecords/components/documentPreview/DocumentPreview";
import { base64ToPdfBlob } from "../../labResults/labReportPdf";
import { fileNameFor, pdfPreviewUrl, toIsoDate } from "../../labResults/genxLabResultsHelpers";
import styles from "./LabReportPreviewDrawerV2.module.css";

export default function LabReportPreviewDrawerV2({ preview, onClose }) {
  if (!preview) return null;
  return (
    <Drawer
      open={!!preview}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent
        side="right"
        width="full"
        showClose={false}
        bodyPadding={0}
        className={styles.content}
        bodyClassName={styles.body}
        data-ipd-v2-drawer="lab-report-preview"
      >
        <div className={styles.scope} data-v2-bridge-host="lab-report-preview">
          <DrawerTitle className={styles.srOnly}>Lab report preview</DrawerTitle>
          <div className={styles.viewer} data-bridge="DocumentPreview">
            <DocumentPreview
              onClose={() => onClose()}
              cardData={{
                url: pdfPreviewUrl(preview.base64, fileNameFor(preview.result)),
                investigation_date: toIsoDate(preview.result.certifiedDate),
              }}
              handleEdit={() => {}}
              toggleDeletePopup={() => {}}
              handleInAppDownload={() => saveAs(base64ToPdfBlob(preview.base64), fileNameFor(preview.result))}
              handleDownload={() => saveAs(base64ToPdfBlob(preview.base64), fileNameFor(preview.result))}
              isEditable={false}
            />
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
