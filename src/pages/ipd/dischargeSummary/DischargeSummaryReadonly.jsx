import { Button, Col, Row, Spin } from "antd";
import { isMobile } from "react-device-detect";
import React, { forwardRef } from "react";
import { Document, Page } from "react-pdf";
import "./styles.scss";

import DischargeSummaryTracker from "./components/CollapsibleSummaryTracker/DischargeSummaryTracker";
import DischargeSummaryLoading from "./components/DischargeSummaryLoading/DischargeSummaryLoading";
import { noop } from "../../../utils/reactPdfSafety";
import useDischargeSummaryReadonlyController from "./useDischargeSummaryReadonlyController";

const DischargeSummaryReadonly = forwardRef((props, ref) => {
  // Behaviour (PDF build, print, download, imperative handle) lives in the shared controller.
  const {
    divRef,
    divWidth,
    numPages,
    printBlob,
    pdfUrl,
    isLoading,
    onDocumentLoadSuccess,
  } = useDischargeSummaryReadonlyController(props, ref);

  return (
    <div className="discharge-summary-readonly-shell">
      <div
        className={`${isMobile ? "p-0" : ""} rounded-4 d-flex discharge-summary-readonly-layout`}
      >
        <DischargeSummaryTracker />
        <div className="discharge-summary-print-preview">
          <div
            className={`discharge-summary-print-preview-inner rounded-20px bg-white ${isLoading ? "ds-loading-wrapper" : ""}`}
          >
            {isLoading ? (
              // <DischargeSummaryLoading />
              <Spin
                style={{
                  position: "absolute",
                  zIndex: 0,
                  left: "50%",
                  top: "50%",
                }}
                tip="Loading PDF..."
              />
            ) : (
              <div ref={divRef} className="printheight">
                <div className="position-relative h-100">
                  <Document
                    loading={
                      <Spin
                        style={{
                          position: "absolute",
                          zIndex: 0,
                          left: "50%",
                          top: "50%",
                        }}
                        tip="Loading PDF..."
                      />
                    }
                    error={
                      <Spin
                        style={{
                          position: "absolute",
                          zIndex: 0,
                          left: "50%",
                          top: "50%",
                        }}
                        tip="Loading PDF..."
                      />
                    }
                    noData={
                      <Spin
                        style={{
                          position: "absolute",
                          zIndex: 0,
                          left: "50%",
                          top: "50%",
                        }}
                        tip="Loading PDF..."
                      />
                    }
                    file={pdfUrl}
                    onLoadSuccess={onDocumentLoadSuccess}
                    onLoadError={noop}
                    onSourceError={noop}
                  >
                    {Array.apply(null, Array(numPages))
                      .map((x, i) => i + 1)
                      .map((page) => {
                        return (
                          <Page
                            key={`ds-ro-page-${page}`}
                            className={
                              printBlob ? "react-pdf__Page_afterload" : null
                            }
                            loading={null}
                            width={divWidth}
                            pageNumber={page}
                            renderTextLayer={false}
                            renderAnnotationLayer={false}
                            onRenderError={noop}
                          />
                        );
                      })}
                  </Document>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

export default React.memo(DischargeSummaryReadonly);
