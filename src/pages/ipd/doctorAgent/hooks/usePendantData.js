import { useEffect, useMemo, useRef, useState } from "react";
import {
  getLatestVoiceConsultation,
  getVoiceConsultationById,
} from "../../../../api/services/ApiNeoSapienVoice";
import { extractConsultationId } from "../../components/voiceNotes/ipdVoiceNotesUtils";
import {
  resolveDigitizedOutput,
  resolveConsultationConversation,
} from "../../neoCaptures/utils/neoConsultationUtils";
import { useTodayCaptures } from "../../neoCaptures/hooks/useTodayCaptures";

function buildPendantState(consultation) {
  const root = consultation?.data ?? consultation ?? {};
  const digitizeData = root.digitizeData ?? root;
  const encounters = digitizeData?.patientEncounters?.length
    ? digitizeData.patientEncounters
    : [digitizeData];
  const encounter = encounters[0] || {};

  return {
    hasCaptures: true,
    consultation: root,
    digitizedOutput: resolveDigitizedOutput(encounter, root),
    conversation: resolveConsultationConversation(root, encounter),
    isLoading: false,
  };
}

const EMPTY_STATE = {
  hasCaptures: false,
  consultation: null,
  digitizedOutput: null,
  conversation: [],
  isLoading: false,
};

export default function usePendantData(patientId) {
  const [state, setState] = useState(EMPTY_STATE);
  const requestRef = useRef(0);
  const { captures: allCaptures, refetch: refetchCaptures } = useTodayCaptures();

  // Capture already linked to this patient (matched or assigned), including review:false
  const linkedCapture = useMemo(() => {
    if (!patientId || !allCaptures?.length) return null;
    const pid = Number(patientId);
    return allCaptures.find((c) => Number(c.patientUniqueId) === pid) || null;
  }, [patientId, allCaptures]);

  // Needs assign UX: only candidate match, not yet linked by patient_unique_id
  const unmatchedCapture = useMemo(() => {
    if (!patientId || !allCaptures?.length || linkedCapture) return null;
    const pid = Number(patientId);
    return allCaptures.find((c) => {
      if (!c.review) return false;
      return (c.dbMatchCandidates || []).some(
        (m) => Number(m.patient_unique_id) === pid
      );
    }) || null;
  }, [patientId, allCaptures, linkedCapture]);

  useEffect(() => {
    if (!patientId) {
      setState(EMPTY_STATE);
      return;
    }

    const reqId = ++requestRef.current;
    setState((s) => ({ ...s, isLoading: true }));

    (async () => {
      try {
        let consultationId = null;

        const latestRes = await getLatestVoiceConsultation(patientId);
        consultationId = extractConsultationId(latestRes);

        // latest may miss matched-but-unreviewed; fall back to today's linked capture
        if (!consultationId && linkedCapture?.consultationId) {
          consultationId = linkedCapture.consultationId;
        }

        if (!consultationId || reqId !== requestRef.current) {
          if (reqId === requestRef.current) setState(EMPTY_STATE);
          return;
        }

        const consultation = await getVoiceConsultationById(consultationId);
        if (reqId !== requestRef.current) return;

        // No review gate: if consultation resolves for this patient, show pendant notes
        setState(buildPendantState(consultation));
      } catch {
        if (reqId === requestRef.current) setState(EMPTY_STATE);
      }
    })();
  }, [patientId, linkedCapture?.consultationId]);

  return { ...state, unmatchedCapture, refetchCaptures };
}
