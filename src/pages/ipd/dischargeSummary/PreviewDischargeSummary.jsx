import { Alert, Button, Col, Row, Spin } from "antd";
import { isMobile } from "react-device-detect";
import React from "react";
import { Document, Page } from "react-pdf";
import { noop } from "../../../utils/reactPdfSafety";

import { Container, Navbar } from "react-bootstrap";
import { IpdUiSwitch, lazyV2 } from "../v2/kit";
import usePreviewDischargeSummaryController from "./usePreviewDischargeSummaryController";

const PreviewDischargeSummaryV2 = lazyV2(() =>
  import("../v2/discharge/preview/PreviewDischargeSummaryV2")
, { layout: "document", label: "Loading discharge summary preview" });

const PreviewDischargeSummaryLegacy = () => {
  // Behaviour (fetch, PDF build, print gate, print, download, navigation) lives in the shared
  // controller; the markup below is git HEAD.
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
      <div className="d-flex align-items-center justify-content-center vh-100">
        <Spin tip="Loading admission details..." />
      </div>
    );
  }

  if (patientDetailsError || summaryError) {
    return (
      <div className="p-4">
        <Alert
          type="error"
          showIcon
          message="Unable to load discharge summary preview"
          description={patientDetailsError || summaryError}
        />
      </div>
    );
  }

  if (isSharedPreviewRoute) {
    return (
      <div className="w-100 vh-100 bg-body">
        {pdfUrl ? (
          <iframe
            title="Discharge Summary PDF"
            src={pdfUrl}
            style={{
              width: "100%",
              height: "100%",
              border: 0,
              display: "block",
            }}
          />
        ) : (
          <div className="d-flex align-items-center justify-content-center h-100">
            <Spin tip="Generating PDF..." />
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <Navbar className="headerprescription p-0">
        <Container fluid className="h-100 gx-0 w-100">
          <Row className="h-100 align-items-center w-100 justify-content-between">
            <Col sm="auto" md="auto" lg="auto" className="h-100 w-auto">
              <div className="align-items-center d-flex h-100 gap-2">
                {!isSharedPreviewRoute && (
                  <div className="border-end h-100 text-center">
                    <div
                      onClick={handleBackToSummary}
                      className="btn-headerback align-items-center d-flex h-100 justify-content-around cursor-pointer"
                    >
                      <i className="icon-right" />
                    </div>
                  </div>
                )}
                <span className="title-digitise-card">
                  {isVersionPreview
                    ? `Discharge Summary${
                        versionPreview?.version
                          ? ` — v${versionPreview.version}`
                          : ""
                      }`
                    : "Print Preview (Discharge Summary)"}
                </span>
              </div>
            </Col>
          </Row>
        </Container>
      </Navbar>

      <div
        className={`${
          isMobile ? "p-0" : ""
        } w-100 bg-body wrapper2 over-flow-y-hidden prescription-wrapper`}
      >
        <Row gutter={{ xl: 40, lg: 0 }} justify="center">
          {(!isVersionPreview || versionAllowPrint) && (
          <Col md={7} sm={7} xl={5}>
            {!isMobile && !isSharedPreviewRoute && !isVersionPreview && (
              <div
                className="d-flex align-items-center justify-content-center h-38"
                onClick={handleDrawerConfigureSettings}
              >
                <i className="icon-setting me-2"></i>
                <span className="text-decoration-underline fw-medium cursor-pointer">
                  Configure Print Setting
                </span>
              </div>
            )}
            <div
              className={`${
                !isMobile
                  ? "rounded-20px mt-20"
                  : "border-top-0 border-start-0 border-bottom-0"
              } border p-20 bg-white d-flex justify-content-between flex-column`}
              style={{
                height: !isMobile
                  ? "calc(100vh - 160px)"
                  : "calc(100vh - 60px)",
              }}
            >
              <div>
                {isMobile && !isSharedPreviewRoute && !isVersionPreview && (
                  <div
                    className="d-flex align-items-center mb-14 h-38"
                    onClick={handleDrawerConfigureSettings}
                  >
                    <i className="icon-setting me-2"></i>
                    <span className="text-decoration-underline fw-medium cursor-pointer">
                      Configure Print Setting
                    </span>
                  </div>
                )}
                {/* v0.6 §5 — Print/Download blocked until the summary is Approved (#30). */}
                {!isVersionPreview && !dsPrintAllowed && (
                  <div className="mb-3 text-muted fw-medium">
                    Printing is available after the summary is approved.
                  </div>
                )}
                <Button
                  type="text"
                  className="btn btnicon20 align-items-center d-flex mb-3 btn-41 w-100 btn-input"
                  icon={<i className="icon-Print" />}
                  onClick={handlePrintClick}
                  disabled={!printBlob || !effectivePrintAllowed}
                >
                  <span className="fw-semibold">Print</span>
                  <i className="icon-right iconrotate180 ms-auto"></i>
                </Button>
                <Button
                  type="text"
                  className="btn btnicon20 align-items-center d-flex mb-3 btn-41 w-100 btn-input"
                  icon={<i className="icon-download" />}
                  onClick={handleDownloadClick}
                  disabled={!pdfUrl || !effectivePrintAllowed}
                >
                  <span className="fw-semibold">Download</span>
                  <i className="icon-right iconrotate180 ms-auto"></i>
                </Button>
              </div>
            </div>
          </Col>
          )}
          <Col
            md={isVersionPreview && !versionAllowPrint ? 24 : 17}
            sm={isVersionPreview && !versionAllowPrint ? 24 : 17}
            xl={isVersionPreview && !versionAllowPrint ? 20 : 12}
            className="overflow-scroll-with-height"
          >
            <div className={isMobile ? "p-20" : ""}>
              <div className="d-flex align-items-center justify-content-between">
                <div className="titleprint">Preview</div>
              </div>
              <div className="rounded-20px bg-white mt-20 overflow-hidden">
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
                      file={pdfFile}
                      onLoadSuccess={onDocumentLoadSuccess}
                      onLoadError={noop}
                      onSourceError={noop}
                    >
                      {Array.from({ length: numPages || 0 }, (_, i) => i + 1)
                        .map((page) => {
                          return (
                            <Page
                              key={page}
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
              </div>
            </div>
          </Col>
        </Row>
      </div>
    </div>
  );
};

/** Legacy markup by default; the v2 page when the IPD UI v2 flag is on. */
const PreviewDischargeSummary = () => (
  <IpdUiSwitch
    legacy={<PreviewDischargeSummaryLegacy />}
    v2={<PreviewDischargeSummaryV2 />}
  />
);

export default React.memo(PreviewDischargeSummary);
