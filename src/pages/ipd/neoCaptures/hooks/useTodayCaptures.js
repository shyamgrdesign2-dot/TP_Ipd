import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import moment from "moment";
import { getTodayConsultations } from "../../../../api/services/ApiNeoSapienVoice";
import {
  buildConsultationSummary,
  flattenConsultations,
} from "../utils/neoConsultationUtils";

const DEFAULT_PAGE_SIZE = 20;
const todayKey = () => moment().format("YYYY-MM-DD");

/**
 * @param {{ startDate?: string, endDate?: string, date?: string, pageSize?: number, enabled?: boolean }} [options]
 */
export function useTodayCaptures(options = {}) {
  const {
    startDate: startDateProp,
    endDate: endDateProp,
    date: dateProp,
    pageSize = DEFAULT_PAGE_SIZE,
    enabled = true,
  } = typeof options === "string" || options instanceof Date
    ? { date: options }
    : options || {};

  const startDate = startDateProp || dateProp || todayKey();
  const endDate = endDateProp || startDateProp || dateProp || todayKey();

  const [consultations, setConsultations] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const lastDateRef = useRef(null);

  const fetchIdRef = useRef(0);
  const rangeKey = `${startDate}_${endDate}_${pageSize}`;

  const applyResponse = useCallback(
    (data, { append }) => {
      const pageItems = Array.isArray(data?.consultations)
        ? data.consultations
        : [];
      setConsultations((prev) => (append ? [...prev, ...pageItems] : pageItems));
      setMeta({
        count: data?.count ?? pageItems.length,
        reviewedCount: data?.reviewedCount ?? 0,
        notReviewedCount: data?.notReviewedCount ?? 0,
        startDate: data?.startDate ?? startDate,
        endDate: data?.endDate ?? endDate,
        date: data?.date,
        page: data?.page ?? 1,
        limit: data?.limit ?? pageSize,
        totalPages:
          data?.totalPages ?? (pageItems.length ? 1 : 0),
        doctorId: data?.doctorId,
      });
    },
    [startDate, endDate, pageSize]
  );

  const fetchPage = useCallback(
    async (pageToLoad, { append }) => {
      if (!enabled) return;

      const fetchId = ++fetchIdRef.current;
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError(null);
      }

      try {
        const data = await getTodayConsultations({
          startDate,
          endDate,
          page: pageToLoad,
          limit: pageSize,
        });
        if (fetchId !== fetchIdRef.current) return;
        applyResponse(data, { append });
        setPage(pageToLoad);
      } catch (err) {
        if (fetchId !== fetchIdRef.current) return;
        setError(err?.message || "Failed to load consultations");
        if (!append) {
          setConsultations([]);
          setMeta(null);
        }
      } finally {
        if (fetchId === fetchIdRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [enabled, startDate, endDate, pageSize, applyResponse]
  );

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return undefined;
    }
    setConsultations([]);
    setMeta(null);
    setPage(1);
    fetchPage(1, { append: false });
    return () => {
      fetchIdRef.current += 1;
    };
    // Re-fetch when the resolved date range or page size changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, rangeKey]);

  const totalPages = meta?.totalPages ?? 0;
  const hasMore = Boolean(meta) && page < totalPages;

  const loadMore = useCallback(() => {
    if (loading || loadingMore || !hasMore) return;
    fetchPage(page + 1, { append: true });
  }, [loading, loadingMore, hasMore, page, fetchPage]);

  const refetch = useCallback(() => {
    setConsultations([]);
    setMeta(null);
    setPage(1);
    return fetchPage(1, { append: false });
  }, [fetchPage]);

  const captures = useMemo(
    () => flattenConsultations(consultations),
    [consultations]
  );

  const summary = useMemo(
    () =>
      buildConsultationSummary(
        meta
          ? {
              ...meta,
              consultations,
            }
          : null,
        captures
      ),
    [meta, consultations, captures]
  );

  return {
    captures,
    summary,
    meta,
    page,
    totalPages,
    hasMore,
    loading,
    loadingMore,
    error,
    loadMore,
    refetch,
    startDate,
    endDate,
  };
}
