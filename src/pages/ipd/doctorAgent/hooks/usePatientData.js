import { useState, useCallback, useRef } from "react";
import { isGenxIntegratedIpdHospital } from "../../../../utils/utils";
import {
  fetchNursingVitalsLatest,
  fetchBloodTransfusion,
  fetchSummaryAssessment,
  fetchNursingDailyProgress,
  fetchMOProgressNotes,
  fetchNursingProgressNotes,
  fetchNormalizedLabResults,
  fetchFluidBalanceNormalized,
  fetchVitalTrends,
} from "../services/nursingApi";

const FETCHERS = {
  vitals: (_p, aid) => fetchNursingVitalsLatest(aid),
  flaggedLabs: (_p, _aid, ano) => fetchNormalizedLabResults(ano),
  nursingNotes: (_p, aid) => fetchNursingDailyProgress(aid),
  summaryAssessment: (_p, aid) => fetchSummaryAssessment(aid),
  fluid: (pid, aid) => fetchFluidBalanceNormalized(aid, pid),
  progressNotes: (_p, aid) => fetchNursingProgressNotes(aid),
  moNotes: (pid, aid) => fetchMOProgressNotes(pid, aid),
  bloodTransfusion: (_p, _aid, ano) => fetchBloodTransfusion(ano),
  vitalTrends: (pid, aid, _ano, opts) => fetchVitalTrends(aid, pid, opts),
};

export default function usePatientData(
  patientId,
  admissionId,
  gender,
  admissionNo
) {
  const [sections, setSections] = useState({});
  const fetchedRef = useRef(new Set());

  const fetchSection = useCallback(
    (key, opts = {}) => {
      // Section data comes from nursing/GenX clinical APIs — Zydus/MAHE only.
      if (!isGenxIntegratedIpdHospital()) return;
      // force refetches even an already-loaded section (Vital-trends chip re-click).
      if (!opts.force && fetchedRef.current.has(key)) return;
      fetchedRef.current.add(key);

      const fetcher = FETCHERS[key];

      setSections((prev) => ({
        ...prev,
        [key]: { data: null, loading: true, error: null },
      }));

      if (!fetcher) {
        setSections((prev) => ({
          ...prev,
          [key]: { data: null, loading: false, error: null },
        }));
        return;
      }

      fetcher(patientId, admissionId, admissionNo, opts)
        .then((data) => {
          const hasData =
            data != null &&
            (Array.isArray(data) ? data.length > 0 : Object.keys(data).length > 0);
          setSections((prev) => ({
            ...prev,
            [key]: { data: hasData ? data : null, loading: false, error: null },
          }));
        })
        .catch(() => {
          setSections((prev) => ({
            ...prev,
            [key]: { data: null, loading: false, error: "unavailable" },
          }));
        });
    },
    [patientId, admissionId, gender, admissionNo]
  );

  const prefetchAll = useCallback(() => {
    Object.keys(FETCHERS).forEach((key) => fetchSection(key));
  }, [fetchSection]);

  return { sections, fetchSection, prefetchAll };
}
