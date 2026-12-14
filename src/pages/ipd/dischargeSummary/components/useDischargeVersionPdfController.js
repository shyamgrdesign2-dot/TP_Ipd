/**
 * useDischargeVersionPdfController: behaviour of the discharge summary version PDF viewer (PDF
 * build of a history version with PDFGenerator, object URL lifecycle), shared by the legacy view
 * (DischargeVersionPdfModal.jsx) and the v2 view
 * (v2/discharge/preview/DischargeVersionPdfModalV2.jsx).
 * Moved VERBATIM from DischargeVersionPdfModal.jsx lines 7-8 (pdf.js worker setup) and 20-61
 * (state and effects) at git HEAD 69d3d75dc: same statement order, hook order and dependency
 * arrays.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import React, { useEffect, useRef, useState } from "react";
import { pdfjs } from "react-pdf";
import { pdf } from "@react-pdf/renderer";
import { PDFGenerator } from "../../../../components/PDFGenerator";

const worker = require("pdfjs-dist/build/pdf.worker.min.js");
pdfjs.GlobalWorkerOptions.workerSrc = worker;

export default function useDischargeVersionPdfController({
  open,
  data,
  settings,
  patientDetails,
  frequencyList,
  timingList,
}) {
  const [pdfUrl, setPdfUrl] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const pdfUrlRef = useRef(null);

  useEffect(() => {
    if (!open || !data || !settings) return undefined;
    let cancelled = false;

    const generatePdf = async () => {
      if (pdfUrlRef.current) {
        URL.revokeObjectURL(pdfUrlRef.current);
        pdfUrlRef.current = null;
      }
      const blob = await pdf(
        <PDFGenerator
          settings={settings}
          data={data?.dischargeSummary || data}
          documentType="dischargeSummary"
          patientData={patientDetails}
          frequencyList={frequencyList}
          timingList={timingList}
        />
      ).toBlob();
      if (cancelled) return;
      const url = URL.createObjectURL(blob);
      pdfUrlRef.current = url;
      setPdfUrl(url);
    };

    generatePdf();

    return () => {
      cancelled = true;
    };
  }, [open, data, settings, patientDetails, frequencyList, timingList]);

  useEffect(
    () => () => {
      if (pdfUrlRef.current) URL.revokeObjectURL(pdfUrlRef.current);
    },
    []
  );

  return { pdfUrl, setPdfUrl, numPages, setNumPages, pdfUrlRef };
}
