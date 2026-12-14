/**
 * useFindingsController: behaviour of the Progress Notes "Findings (Systemic Examination)" section,
 * shared by the legacy view (Findings.jsx) and the v2 view
 * (v2/progress/editor/sections/FindingsSectionV2.jsx).
 * Moved VERBATIM from Findings.jsx lines 14-19 and 22-122 (git HEAD 69d3d75dc): redux reads,
 * previous-note autofill, template management, Voice AI. The editor's inline onChange / onErase
 * bodies (lines 162-164 and 168-173) moved here as handleChange / handleErase, unchanged.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useState, useMemo, useEffect, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { setFindings } from "../../../redux/ipd/progressNotesSlice";
import { isEmptyRichText } from "../../../utils/utils";
import { useTemplateManagement } from "../../../hooks/useTemplateManagement";
import { useLocation } from "react-router-dom";
import { useVoiceAiRecordingComplete } from "../../../hooks/useVoiceAiRecordingComplete";

const EMPTY_RICH_TEXT_VALUE = [
  {
    type: "paragraph",
    children: [{ text: "" }],
  },
];

export default function useFindingsController(props) {
  const {
    isEditable = true,
    shouldAutofill = false,
    sectionData,
  } = props || {};
  const { state } = useLocation();
  const { patientDetails } = state || {};
  const { findings, progressNotes } = useSelector(
    (state) => state.progressNotes
  );
  const doctorId = patientDetails?.doctor?.id || null;
  const dispatch = useDispatch();
  const [autoFillTextToAppend, setAutoFillTextToAppend] = useState([]);
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId: patientDetails?.details?.id || patientDetails?.details?.id,
    admissionId: patientDetails?.admissionId || patientDetails?.admissionId,
  });

  const prevProgressNote = useMemo(() => {
    return progressNotes[progressNotes?.length - 1];
  }, [progressNotes]);
  const prevFindings = useMemo(() => {
    return prevProgressNote?.progressNotes?.findings;
  }, [prevProgressNote]);
  const hasfindingsInLastProgressNote = useMemo(() => {
    return (
      (!Array.isArray(prevFindings) &&
        typeof prevFindings === "string" &&
        !!prevFindings) ||
      (Array.isArray(prevFindings) && !!prevFindings?.[0]?.children?.[0]?.text)
      // (Array.isArray(prevFindings) &&
      // prevFindings.some((item) =>
      //     item?.children?.some((child) =>
      //       child?.children?.some((grandChild) => !!grandChild?.text)
      //     )
      //   ))
    );
  }, [findings, prevFindings]);

  // Get current value callback
  const getCurrentValue = useCallback(() => {
    if (isEmptyRichText(findings)) {
      return EMPTY_RICH_TEXT_VALUE;
    }
    return Array.isArray(findings) && findings.length
      ? findings
      : EMPTY_RICH_TEXT_VALUE;
  }, [findings]);

  // Use template management hook
  const {
    templates: normalizedTemplates,
    templatesLoading,
    handleTemplateSelected,
    handleAddTemplate,
    handleUpdateTemplate,
    handleDeleteTemplate,
    refreshTemplates,
  } = useTemplateManagement({
    moduleName: "progressFindings",
    templateSite: "ipd",
    doctorId,
    isEditable,
    moduleType: "richText",
    getCurrentValue,
    onValueChange: useCallback(
      (data) => {
        dispatch(setFindings(data));
      },
      [dispatch]
    ),
  });

  const handleAutofill = (e) => {
    if (e?.[0] === "undo") {
      setAutoFillTextToAppend(e);
      return;
    }

    setAutoFillTextToAppend(prevFindings);
  };

  useEffect(() => {
    if (shouldAutofill) {
      handleAutofill();
    }
  }, [shouldAutofill]);

  const handleAIRecordingComplete = useCallback(
    (payload, callback) =>
      submitVoiceAiRecording({
        payload,
        schemaKey: "PROGRESS_NOTES.findings",
        previousOutput: findings,
        onSuccess: (updatedData) => {
          dispatch(setFindings(updatedData));
        },
        callback,
      }),
    [dispatch, findings, submitVoiceAiRecording]
  );

  const handleChange = (newValue) => {
    dispatch(setFindings(newValue));
  };

  const handleErase = () => {
    // Clear Redux state
    dispatch(setFindings(EMPTY_RICH_TEXT_VALUE));
    // Clear local UI state
    setAutoFillTextToAppend(["clear"]);
  };

  return {
    isEditable,
    shouldAutofill,
    sectionData,
    patientDetails,
    findings,
    progressNotes,
    doctorId,
    dispatch,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    prevProgressNote,
    prevFindings,
    hasfindingsInLastProgressNote,
    getCurrentValue,
    normalizedTemplates,
    templatesLoading,
    handleTemplateSelected,
    handleAddTemplate,
    handleUpdateTemplate,
    handleDeleteTemplate,
    refreshTemplates,
    handleAutofill,
    handleAIRecordingComplete,
    handleChange,
    handleErase,
  };
}
