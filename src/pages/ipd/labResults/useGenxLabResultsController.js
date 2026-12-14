/**
 * useGenxLabResultsController: behaviour of the GenX lab report list (Lab Results workspace tab),
 * shared by the legacy view (GenxLabResults.jsx) and the v2 view (v2/aux/LabResultsV2.jsx).
 * Moved VERBATIM from GenxLabResults.jsx lines 56-109 (git HEAD 69d3d75dc): uhid from router
 * state, paged ApiLabResults.getGenx2LabResults reads, PDF build for preview and download, and
 * the "Could not generate the lab report" toast.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { message } from "antd";
import { saveAs } from "file-saver";
import ApiLabResults from "../../../api/services/ipd/ApiLabResults";
import { base64ToPdfBlob, buildLabReportBase64 } from "./labReportPdf";
import { fileNameFor } from "./genxLabResultsHelpers";

export default function useGenxLabResultsController() {
  const { state } = useLocation();
  const uhid = state?.patientDetails?.mrno;
  const [results, setResults] = useState([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [preview, setPreview] = useState(null);

  const loadPage = useCallback(
    async (pageNo) => {
      setIsLoading(true);
      setHasError(false);
      try {
        const res = await ApiLabResults.getGenx2LabResults({ uhid, page: pageNo });
        setResults((prev) => (pageNo === 0 ? res?.data || [] : [...prev, ...(res?.data || [])]));
        setPage(res?.page ?? pageNo);
        setTotalPages(res?.totalPages ?? 0);
      } catch (err) {
        setHasError(true);
      } finally {
        setIsLoading(false);
      }
    },
    [uhid]
  );

  useEffect(() => {
    if (!uhid) return;
    setResults([]);
    loadPage(0);
  }, [uhid, loadPage]);

  const openPreview = async (result) => {
    try {
      const base64 = await buildLabReportBase64(result);
      setPreview({ result, base64 });
    } catch (err) {
      console.error("Lab report PDF generation failed", err);
      message.error("Could not generate the lab report");
    }
  };

  const downloadReport = async (result) => {
    try {
      const base64 = await buildLabReportBase64(result);
      saveAs(base64ToPdfBlob(base64), fileNameFor(result));
    } catch (err) {
      console.error("Lab report PDF generation failed", err);
      message.error("Could not generate the lab report");
    }
  };

  const hasMore = page + 1 < totalPages;

  return {
    uhid,
    results,
    setResults,
    page,
    setPage,
    totalPages,
    setTotalPages,
    isLoading,
    setIsLoading,
    hasError,
    setHasError,
    preview,
    setPreview,
    loadPage,
    openPreview,
    downloadReport,
    hasMore,
  };
}
