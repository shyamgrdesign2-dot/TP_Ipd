import { useEffect, useMemo, useRef, useState } from "react";
import {
  getLatestVoiceConsultation,
  getVoiceConsultationById,
} from "../api/services/ApiNeoSapienVoice";
import {
  extractConsultationId,
  resolveNeoSapienDigitizedOutput,
} from "../pages/ipd/components/voiceNotes/ipdVoiceNotesUtils";

/** Menu id in PATIENT_DETAILS_MENU ↔ Neo digitizeData.digitizedOutput key */
const NEO_MODULE_TO_MENU_ID = {
  ASSESSMENTS: "assessment",
  PROGRESS_NOTES: "progress",
  CONSULTANT_NOTES: "consultantNotes",
  OT_NOTES: "otNotes",
  CROSS_REFERRAL: "crossReferral",
  DISCHARGE_SUMMARY: "dischargeSummary",
};

/** Menu order on patient-details sidebar (1-based for CSS nth-child). */
const PATIENT_DETAILS_MENU_ORDER = [
  "assessment",
  "progress",
  "consultantNotes",
  "otNotes",
  "crossReferral",
  "labResults",
  "records",
  "activityLogs",
  "billing",
  "dischargeSummary",
];

const META_ONLY_KEYS = new Set([
  "patient_unique_id",
  "admissionId",
  "mrno",
  "patientName",
  "wardTitle",
  "roomNumber",
  "patientLabel",
  "patientId",
  "type",
  "source",
]);

const valueHasContent = (value) => {
  if (value == null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "number" || typeof value === "boolean") return true;
  if (Array.isArray(value)) return value.some((item) => valueHasContent(item));
  if (typeof value === "object") {
    return Object.entries(value).some(([key, nested]) => {
      if (META_ONLY_KEYS.has(key)) return false;
      return valueHasContent(nested);
    });
  }
  return false;
};

/** Resolve which patient-details menu sections have Neo Sapien digitized data. */
const resolveNeoMenuIdsFromConsultation = (consultation) => {
  const root = consultation?.data ?? consultation ?? {};
  const digitizeData = root.digitizeData ?? root;
  const digitizedOutput = resolveNeoSapienDigitizedOutput(digitizeData) || {};

  const menuIds = [];
  Object.entries(NEO_MODULE_TO_MENU_ID).forEach(([moduleKey, menuId]) => {
    if (valueHasContent(digitizedOutput[moduleKey])) {
      menuIds.push(menuId);
    }
  });

  const ordered = PATIENT_DETAILS_MENU_ORDER.filter((id) =>
    menuIds.includes(id)
  );

  return {
    menuIds: ordered,
    menuIdSet: new Set(ordered),
    defaultMenuId: ordered[0] || null,
  };
};

export default function useNeoPatientMenuDots(patientUniqueId) {
  const [menuIds, setMenuIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const requestIdRef = useRef(0);

  useEffect(() => {
    if (!patientUniqueId) {
      setMenuIds([]);
      setLoading(false);
      return undefined;
    }

    const requestId = ++requestIdRef.current;
    let cancelled = false;
    setLoading(true);

    const load = async () => {
      try {
        const latestResponse = await getLatestVoiceConsultation(patientUniqueId);
        const consultationId = extractConsultationId(latestResponse);
        if (!consultationId) {
          if (!cancelled && requestId === requestIdRef.current) {
            setMenuIds([]);
          }
          return;
        }

        const consultation = await getVoiceConsultationById(consultationId);
        const resolved = resolveNeoMenuIdsFromConsultation(consultation);
        if (!cancelled && requestId === requestIdRef.current) {
          setMenuIds(resolved.menuIds);
        }
      } catch {
        if (!cancelled && requestId === requestIdRef.current) {
          setMenuIds([]);
        }
      } finally {
        if (!cancelled && requestId === requestIdRef.current) {
          setLoading(false);
        }
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [patientUniqueId]);

  const menuIdSet = useMemo(() => new Set(menuIds), [menuIds]);
  const defaultMenuId = menuIds[0] || null;

  return { menuIdSet, defaultMenuId };
}
