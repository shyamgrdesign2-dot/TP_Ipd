import { useMemo, useState, useEffect, useRef } from "react";
import {
  getLatestVoiceConsultation,
  getVoiceConsultationById,
} from "../api/services/ApiNeoSapienVoice";
import {
  applyConsultationCopyToForm,
  buildIpdVoiceSidebarSections,
  extractConsultationCopy,
  extractConsultationId,
  extractVoiceStructuredData,
  extractVoiceTranscript,
  extractVoiceTranscriptDurationMs,
  shouldShowVoiceSidebar,
} from "../pages/ipd/components/voiceNotes/ipdVoiceNotesUtils";

const getConsultationCreatedAt = (consultation) => {
  const root = consultation?.data ?? consultation ?? {};
  return root.createdAt ?? root.digitizeData?.createdAt ?? null;
};

const hasTranscriptContent = (transcript) =>
  Array.isArray(transcript)
    ? transcript.length > 0
    : Boolean(String(transcript || "").trim());

const buildTranscriptSidebarState = (consultation, transcript) => {
  const durationMs = extractVoiceTranscriptDurationMs(consultation);
  const createdAt = getConsultationCreatedAt(consultation);

  if (!hasTranscriptContent(transcript)) {
    return { transcript: "", transcriptSegments: undefined, hasTranscript: false };
  }

  return {
    transcript: Array.isArray(transcript) ? "" : transcript,
    transcriptSegments: [
      {
        key: "neo-sapien",
        body: transcript,
        durationMs,
        createdAt,
        mode: Array.isArray(transcript) ? "ambient_consultation" : "dictation",
      },
    ],
    hasTranscript: true,
  };
};

export const useIpdVoiceSidebarDisplay = ({
  patientUniqueId,
  modules = [],
  formType,
  enabled = true,
  onCopyToForm,
  onCopySectionToForm,
  refreshKey,
}) => {
  const [sidebarState, setSidebarState] = useState({
    isVisible: false,
    noteSections: [],
    structuredData: null,
    transcript: "",
    transcriptSegments: undefined,
  });
  const autoFilledConsultationRef = useRef(null);
  const lastAppliedRefreshKeyRef = useRef(refreshKey);

  const modulesKey = useMemo(
    () => (modules || []).map((module) => module?.id).filter(Boolean).join(","),
    [modules]
  );

  useEffect(() => {
    if (!enabled || !patientUniqueId) {
      setSidebarState({
        isVisible: false,
        noteSections: [],
        structuredData: null,
        transcript: "",
        transcriptSegments: undefined,
      });
      return undefined;
    }

    let cancelled = false;
    const refreshChanged =
      refreshKey != null && refreshKey !== lastAppliedRefreshKeyRef.current;

    const loadVoiceSidebar = async () => {
      try {
        const latestResponse = await getLatestVoiceConsultation(patientUniqueId);
        const consultationId = extractConsultationId(latestResponse);

        if (!consultationId) {
          if (!cancelled) {
            setSidebarState({
              isVisible: false,
              noteSections: [],
              structuredData: null,
              transcript: "",
              transcriptSegments: undefined,
            });
          }
          return;
        }

        const consultation = await getVoiceConsultationById(consultationId);
        const copy = extractConsultationCopy(consultation);
        const structuredData = extractVoiceStructuredData(consultation, formType);
        const transcript = extractVoiceTranscript(consultation);
        const transcriptState = buildTranscriptSidebarState(consultation, transcript);
        const noteSections = buildIpdVoiceSidebarSections(
          modules,
          structuredData,
          copy
        );
        const isVisible = shouldShowVoiceSidebar({
          structuredData,
          modules,
          noteSections,
          hasTranscript: transcriptState.hasTranscript,
        });

        const hasStructuredData =
          structuredData &&
          typeof structuredData === "object" &&
          Object.keys(structuredData).length > 0;

        // Pendant bumpCopyTrigger must re-apply even for the same consultation.
        // Initial load still auto-fills once when the old sidebar would have been visible.
        const shouldApply =
          copy.length > 0 &&
          hasStructuredData &&
          (refreshChanged ||
            (isVisible && autoFilledConsultationRef.current !== consultationId));

        if (shouldApply) {
          autoFilledConsultationRef.current = consultationId;
          lastAppliedRefreshKeyRef.current = refreshKey;
          applyConsultationCopyToForm({
            copy,
            modules,
            structuredData,
            onCopyToForm,
            onCopySectionToForm,
          });
        } else if (!isVisible && !refreshChanged) {
          autoFilledConsultationRef.current = null;
        }

        if (!cancelled) {
          setSidebarState({
            isVisible,
            noteSections,
            structuredData,
            transcript: transcriptState.transcript,
            transcriptSegments: transcriptState.transcriptSegments,
          });
        }
      } catch (error) {
        console.error("[useIpdVoiceSidebarDisplay]", error);
        if (!cancelled) {
          setSidebarState({
            isVisible: false,
            noteSections: [],
            structuredData: null,
            transcript: "",
            transcriptSegments: undefined,
          });
        }
      }
    };

    loadVoiceSidebar();

    return () => {
      cancelled = true;
    };
  }, [enabled, formType, onCopySectionToForm, onCopyToForm, patientUniqueId, modules, modulesKey, refreshKey]);

  const voiceSidebarProps = useMemo(
    () => ({
      noteSections: sidebarState.noteSections,
      structuredData: sidebarState.structuredData,
      transcript: sidebarState.transcript,
      transcriptSegments: sidebarState.transcriptSegments,
      onCopyToForm,
      onCopySectionToForm,
    }),
    [
      onCopySectionToForm,
      onCopyToForm,
      sidebarState.noteSections,
      sidebarState.structuredData,
      sidebarState.transcript,
      sidebarState.transcriptSegments,
    ]
  );

  return {
    isVoiceSidebarVisible: sidebarState.isVisible,
    voiceSidebarProps,
  };
};

export default useIpdVoiceSidebarDisplay;
