import { useCallback, useEffect, useState } from "react";
import ApiResearchDashboard from "../../../../api/services/ipd/ApiResearchDashboard";

export function useResearchDashboardList({
  page,
  limit,
  researchName,
  startDate,
  endDate,
}) {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({
    page,
    limit,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await ApiResearchDashboard.getResearchList({
        page,
        limit,
        researchName,
        startDate,
        endDate,
      });
      setRows(data?.data || []);
      setPagination(
        data?.pagination || { page, limit, total: 0, totalPages: 0 }
      );
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to load research dashboard");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [page, limit, researchName, startDate, endDate]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  return { rows, pagination, loading, error, refetch: fetchList };
}
