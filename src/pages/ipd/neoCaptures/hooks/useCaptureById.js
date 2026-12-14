import { useCallback, useEffect, useMemo, useState } from "react";
import { getVoiceConsultationById } from "../../../../api/services/ApiNeoSapienVoice";
import {
  findCaptureById,
  flattenConsultations,
} from "../utils/neoConsultationUtils";

/** Capture route ids are `${consultationId}__${encounterIndex}`. */
export function parseCaptureRouteId(captureId) {
  if (!captureId) return { consultationId: null, encounterIndex: 0 };

  const sep = String(captureId).lastIndexOf("__");
  if (sep === -1) {
    return { consultationId: String(captureId), encounterIndex: 0 };
  }

  const consultationId = String(captureId).slice(0, sep);
  const encounterIndex = Number(String(captureId).slice(sep + 2));

  return {
    consultationId,
    encounterIndex: Number.isFinite(encounterIndex) ? encounterIndex : 0,
  };
}

/**
 * Load a single Neo capture by route id (does not depend on the paginated list API).
 */
export function useCaptureById(captureId) {
  const { consultationId } = useMemo(
    () => parseCaptureRouteId(captureId),
    [captureId]
  );

  const [consultation, setConsultation] = useState(null);
  const [loading, setLoading] = useState(Boolean(captureId));
  const [error, setError] = useState(null);

  const fetchConsultation = useCallback(async () => {
    if (!consultationId) {
      setConsultation(null);
      setLoading(false);
      setError(null);
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      const data = await getVoiceConsultationById(consultationId);
      const resolved = data?.data ?? data;
      setConsultation(resolved);
      return resolved;
    } catch (err) {
      setError(err?.message || "Failed to load capture");
      setConsultation(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [consultationId]);

  useEffect(() => {
    fetchConsultation();
  }, [fetchConsultation]);

  const captures = useMemo(
    () => (consultation ? flattenConsultations([consultation]) : []),
    [consultation]
  );

  const capture = useMemo(
    () => findCaptureById(captures, captureId),
    [captures, captureId]
  );

  return {
    capture,
    captures,
    consultation,
    loading,
    error,
    refetch: fetchConsultation,
  };
}
