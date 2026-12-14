import React, { Suspense, lazy } from "react";
import { Modal, Spin } from "antd";
import { Document, Page } from "react-pdf";
import { useIpdUiV2 } from "../../v2/kit";
import useDischargeVersionPdfController from "./useDischargeVersionPdfController";

// Plain lazy + an empty fallback: the closed viewer must not flash a skeleton in the workspace.
const DischargeVersionPdfModalV2 = lazy(() =>
  import("../../v2/discharge/preview/DischargeVersionPdfModalV2")
);

const DischargeVersionPdfModalLegacy = ({
  open,
  onClose,
  data,
  settings,
  patientDetails,
  frequencyList,
  timingList,
  loading = false,
}) => {
  // Behaviour (version PDF build, object URL lifecycle) lives in the shared controller.
  const { pdfUrl, numPages, setNumPages } = useDischargeVersionPdfController({
    open,
    data,
    settings,
    patientDetails,
    frequencyList,
    timingList,
  });

  return (
    <Modal open={open} onCancel={onClose} footer={null} width={900} title="Discharge Summary Version">
      {loading || !pdfUrl ? (
        <div style={{ minHeight: 320, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Spin />
        </div>
      ) : (
        <Document file={pdfUrl} onLoadSuccess={({ numPages: pages }) => setNumPages(pages)}>
          {Array.from(new Array(numPages), (_, index) => (
            <Page key={`page_${index + 1}`} pageNumber={index + 1} width={820} />
          ))}
        </Document>
      )}
    </Modal>
  );
};

/** Legacy modal by default; the v2 viewer when the IPD UI v2 flag is on. Same props. */
const DischargeVersionPdfModal = (props) => {
  const isIpdUiV2 = useIpdUiV2();
  if (isIpdUiV2) {
    return (
      <Suspense fallback={null}>
        <DischargeVersionPdfModalV2 {...props} />
      </Suspense>
    );
  }
  return <DischargeVersionPdfModalLegacy {...props} />;
};

export default DischargeVersionPdfModal;
