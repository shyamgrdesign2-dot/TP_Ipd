import { browserName, isMobile, isTablet } from "react-device-detect";
import { saveAs } from "file-saver";
import { uploadDocsToAzure } from "../../../medicalRecords/service";
import { isIPad, sendMessageToParent } from "../../../../utils/utils";
import { EVENTS } from "../../../../utils/events";
import { printBlobInNewTab } from "../../../opdBilling/utils/helper";

// The tablet app is a React Native WebView. browserName is not always
// "Chrome WebView" / "WebKit", so the shell object is the reliable check.
const isInAppWebView = () =>
  browserName === "Chrome WebView" ||
  browserName === "WebKit" ||
  (typeof window !== "undefined" && !!window.ReactNativeWebView);

const uploadPdfForApp = async (printBlob, fileName) => {
  const file = new File([printBlob], fileName, { type: "application/pdf" });
  const formData = new FormData();
  formData.append(file.name, file);
  const res = await uploadDocsToAzure(formData);
  return res?.[0]?.url;
};

/**
 * Desktop print: one dialog from a hidden iframe.
 * Tablets use printBlobInNewTab, the same path as typed prescription print.
 */
const printBlobInHiddenIframe = (printBlob) => {
  const url = URL.createObjectURL(printBlob);
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText =
    "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;pointer-events:none;";
  iframe.src = url;

  iframe.onload = () => {
    const iw = iframe.contentWindow;
    if (!iw) return;

    const cleanup = () => {
      try {
        if (iframe.parentNode) document.body.removeChild(iframe);
      } catch (_) {
        /* ignore */
      }
      try {
        URL.revokeObjectURL(url);
      } catch (_) {
        /* ignore */
      }
    };

    try {
      iw.focus();

      const handleAfterPrint = () => {
        iw.removeEventListener("afterprint", handleAfterPrint);
        cleanup();
      };
      iw.addEventListener("afterprint", handleAfterPrint);

      if (typeof iw.matchMedia === "function") {
        const mql = iw.matchMedia("print");
        const onChange = (e) => {
          if (!e.matches) {
            mql.removeEventListener("change", onChange);
            cleanup();
          }
        };
        try {
          mql.addEventListener("change", onChange);
        } catch (_) {
          /* Older browsers: ignore */
        }
      }

      iw.print();
      setTimeout(cleanup, 20000);
    } catch (e) {
      try {
        iw.print();
      } catch (_) {
        /* ignore */
      }
      setTimeout(cleanup, 20000);
    }
  };

  document.body.appendChild(iframe);
};

/**
 * Print document (generic function for all document types)
 * @param {Blob} printBlob - PDF blob to print
 * @param {string} patientId - Patient ID
 * @param {string} documentType - Type of document (dischargeSummary, assessment, progressNotes, etc.)
 */
export const printDocument = async (printBlob) => {
  if (!printBlob) {
    console.error("No print blob available");
    return;
  }

  if (isInAppWebView()) {
    // Same hand-off as typed prescription print: Azure URL, then the app prints it.
    const printUrl = await uploadPdfForApp(
      printBlob,
      `${new Date().toISOString().split("T")[0]}.pdf`
    );
    if (printUrl) sendMessageToParent(EVENTS.PRINT, { url: printUrl });
    return;
  }

  // Android tablets and iPad, same as typed prescription print.
  if (isMobile || isTablet || isIPad()) {
    printBlobInNewTab(printBlob);
    return;
  }

  printBlobInHiddenIframe(printBlob);
};

/**
 * Print discharge summary (backward compatibility)
 * @param {Blob} printBlob - PDF blob to print
 * @param {string} patientId - Patient ID
 */
export const printDischargeSummary = (printBlob, patientId) => {
  return printDocument(printBlob, patientId, "dischargeSummary");
};

/**
 * Download document (generic function for all document types)
 * @param {string} pdfUrl - PDF URL
 * @param {Blob} printBlob - PDF blob
 * @param {Object} patientData - Patient data
 * @param {string} documentType - Type of document (dischargeSummary, assessment, progressNotes, etc.)
 */
export const downloadDocument = async (
  pdfUrl,
  printBlob,
  patientData,
  documentType = "dischargeSummary"
) => {
  if (!pdfUrl && !printBlob) {
    console.error("No PDF available for download");
    return;
  }

  const patientName = patientData?.details?.name || "patient";
  const fileName = `${getDocumentTypeTitle(documentType)}-${patientName.replace(
    /\s+/g,
    "-"
  )}.pdf`;

  if (isInAppWebView()) {
    // Typed prescription and billing download: give the app an https URL.
    // A blob link never reaches the native downloader.
    const url = printBlob ? await uploadPdfForApp(printBlob, fileName) : pdfUrl;
    if (url) sendMessageToParent(EVENTS.DOWNLOAD, { url });
    return;
  }

  saveAs(printBlob || pdfUrl, fileName);
};

/**
 * Download discharge summary (backward compatibility)
 * @param {string} pdfUrl - PDF URL
 * @param {Blob} printBlob - PDF blob
 * @param {Object} patientData - Patient data
 */
export const handleDownloadDischargeSummary = (
  pdfUrl,
  printBlob,
  patientData
) => {
  return downloadDocument(pdfUrl, printBlob, patientData, "dischargeSummary");
};

/**
 * Get document type title for file naming
 * @param {string} documentType - Type of document
 * @returns {string} Formatted document title
 */
const getDocumentTypeTitle = (documentType) => {
  const titleMapping = {
    dischargeSummary: "Discharge-Summary",
    assessments: "Assessment-Form",
    progressNotes: "Progress-Notes",
    consultantNotes: "Consultant-Notes",
    otNotes: "Operation-Notes",
    crossReferral: "Cross-Referral",
  };

  return titleMapping[documentType] || "Document";
};
