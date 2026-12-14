import { useCallback, useEffect, useState } from "react";
import ApiResearchDashboard from "../../../../api/services/ipd/ApiResearchDashboard";

export function useResearchDetail(id) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [error, setError] = useState(null);

  const fetchDetail = useCallback(async () => {
    if (!id) {
      setDetail(null);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await ApiResearchDashboard.getResearchDetailById(id);
      setDetail(data);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to load research record");
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  return { detail, loading, error, refetch: fetchDetail };
}
