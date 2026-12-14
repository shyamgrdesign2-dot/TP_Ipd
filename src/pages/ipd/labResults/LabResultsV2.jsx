import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Spin } from "antd";
import { Document, Page, pdfjs } from "react-pdf";
import ApiLabResults from "../../../api/services/ipd/ApiLabResults";
import EmptyState from "./EmptyState";
import ToolbarActions from "../components/ToolbarActions/ToolbarActions";
import "./styles.scss";

const worker = require("pdfjs-dist/build/pdf.worker.min.js");
pdfjs.GlobalWorkerOptions.workerSrc = worker;

const EMPTY_LABEL = "No Pathology Results available";
const MAX_PAGE_WIDTH = 900;
const SCROLL_PADDING = 32;
const VIEWPORT_BOTTOM_GAP = 12;

// V2 — renders the GenX/HMIS lab report PDF for the patient's UHID (MRN)
// as plain pages, with our own Print / Download actions.
// The previous tabbed Pathology/Scan view stays in LabResults.jsx.
const LabResultsV2 = () => {
  const { state } = useLocation();
  const uhid = state?.patientDetails?.mrno;
  const resizeObserverRef = useRef(null);
  const [pdfBlob, setPdfBlob] = useState(null);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [isLoading, setIsLoading] = useState(!!uhid);
  const [hasRenderError, setHasRenderError] = useState(false);
  const [numPages, setNumPages] = useState(0);
  const [pageWidth, setPageWidth] = useState(MAX_PAGE_WIDTH);
  const [containerHeight, setContainerHeight] = useState(null);
  const containerNodeRef = useRef(null);

  // Stretch the card from where it starts down to the bottom of the viewport.
  const measureContainer = useCallback(() => {
    const node = containerNodeRef.current;
    if (!node) return;
    const { top } = node.getBoundingClientRect();
    setContainerHeight(Math.max(320, window.innerHeight - top - VIEWPORT_BOTTOM_GAP));
  }, []);

  const containerRef = useCallback(
    (node) => {
      containerNodeRef.current = node;
      measureContainer();
    },
    [measureContainer]
  );

  // Re-measure once content settles (headers above can shift while loading).
  useEffect(() => {
    measureContainer();
  }, [isLoading, pdfUrl, measureContainer]);

  useEffect(() => {
    window.addEventListener("resize", measureContainer);
    return () => window.removeEventListener("resize", measureContainer);
  }, [measureContainer]);

  useEffect(() => {
    if (!uhid) {
      setIsLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    let objectUrl = null;
    setIsLoading(true);
    setHasRenderError(false);
    setPdfBlob(null);
    setPdfUrl(null);

    ApiLabResults.getGenxLabReportPdf({ uhid, signal: controller.signal })
      .then((response) => {
        const blob = response?.data;
        const isPdf = blob?.size > 0 && /pdf/i.test(blob?.type || "");
        if (!isPdf) return;
        objectUrl = URL.createObjectURL(blob);
        setPdfBlob(blob);
        setPdfUrl(objectUrl);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Error fetching lab report PDF:", error);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [uhid]);

  // Fit pages to the available width (capped) so the whole page stays visible.
  const scrollRef = useCallback((node) => {
    resizeObserverRef.current?.disconnect();
    if (!node) return;
    const updateWidth = () =>
      setPageWidth(
        Math.max(0, Math.min(node.clientWidth - SCROLL_PADDING * 2, MAX_PAGE_WIDTH))
      );
    updateWidth();
    resizeObserverRef.current = new ResizeObserver(updateWidth);
    resizeObserverRef.current.observe(node);
  }, []);

  useEffect(() => () => resizeObserverRef.current?.disconnect(), []);

  const handleDownload = useCallback(() => {
    if (!pdfBlob) return;
    const url = URL.createObjectURL(pdfBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `lab-report-${uhid}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [pdfBlob, uhid]);

  const handlePrint = useCallback(() => {
    if (!pdfUrl) return;
    const frame = document.createElement("iframe");
    frame.style.position = "fixed";
    frame.style.width = "0";
    frame.style.height = "0";
    frame.style.border = "0";
    frame.src = pdfUrl;
    frame.onload = () => {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
      setTimeout(() => frame.remove(), 60000);
    };
    document.body.appendChild(frame);
  }, [pdfUrl]);

  const showPdf = !!pdfUrl && !hasRenderError;

  return (
    <div
      className="lab-results-container lab-results-v2"
      ref={containerRef}
      style={containerHeight ? { height: containerHeight } : undefined}
    >
      {isLoading ? (
        <div className="lab-results-v2-loader">
          <Spin size="large" />
        </div>
      ) : showPdf ? (
        <>
          <div className="lab-results-v2-scroll" ref={scrollRef}>
            <Document
              file={pdfUrl}
              onLoadSuccess={({ numPages: total }) => setNumPages(total)}
              onLoadError={(error) => {
                console.error("Error rendering lab report PDF:", error);
                setHasRenderError(true);
              }}
              loading={<Spin size="large" />}
              className="lab-results-v2-document"
            >
              {Array.from({ length: numPages }, (_, index) => (
                <Page
                  key={index + 1}
                  pageNumber={index + 1}
                  width={pageWidth}
                  renderTextLayer={false}
                  renderAnnotationLayer={false}
                  className="lab-results-v2-page"
                />
              ))}
            </Document>
          </div>
          <div className="lab-results-v2-actions">
            <ToolbarActions
              showEditForm={false}
              showPreview={false}
              showSettings={false}
              onPrint={handlePrint}
              onDownload={handleDownload}
            />
          </div>
        </>
      ) : (
        <EmptyState label={EMPTY_LABEL} />
      )}
    </div>
  );
};

export default LabResultsV2;
