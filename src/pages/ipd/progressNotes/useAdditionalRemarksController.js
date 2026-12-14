/**
 * useAdditionalRemarksController: behaviour of the Progress Notes "Additional Remarks" section,
 * shared by the legacy view (AdditionalRemarks.jsx) and the v2 view
 * (v2/progress/editor/sections/AdditionalRemarksSectionV2.jsx).
 * Moved VERBATIM from AdditionalRemarks.jsx lines 17-22 and 25-127 (git HEAD 69d3d75dc): redux
 * reads, previous-note autofill, template management, Voice AI. The editor's inline onChange /
 * onErase bodies (lines 170-172 and 176-181) moved here as handleChange / handleErase, unchanged.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useState, useMemo, useEffect, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { setAdditionalRemarks } from "../../../redux/ipd/progressNotesSlice";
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

export default function useAdditionalRemarksController(props) {
  const {
    isEditable = true,
    shouldAutofill = false,
    sectionData,
  } = props || {};
  const { state } = useLocation();
  const { patientDetails } = state || {};
  const { additionalRemarks, progressNotes } = useSelector(
    (state) => state.progressNotes
  );
  const doctorId = patientDetails?.doctor?.id || null;
  const dispatch = useDispatch();
  const [autoFillTextToAppend, setAutoFillTextToAppend] = useState([]);

  const prevProgressNote = useMemo(() => {
    return progressNotes[progressNotes?.length - 1];
  }, [progressNotes]);
  const prevAdditionalRemarks = useMemo(() => {
    return prevProgressNote?.progressNotes?.additionalRemarks;
  }, [prevProgressNote]);
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId: patientDetails?.details?.id,
    admissionId: patientDetails?.admissionId,
  });

  const hasAdditionalRemarksInLastProgressNote = useMemo(() => {
    return (
      (!Array.isArray(prevAdditionalRemarks) &&
        typeof prevAdditionalRemarks === "string" &&
        !!prevAdditionalRemarks) ||
      (Array.isArray(prevAdditionalRemarks) &&
        !!prevAdditionalRemarks?.[0]?.children?.[0]?.text)
      // (Array.isArray(prevAdditionalRemarks) &&
      //   prevAdditionalRemarks.some((item) =>
      //     item?.children?.some((child) =>
      //       child?.children?.some((grandChild) => !!grandChild?.text)
      //     )
      //   ))
    );
  }, [additionalRemarks, prevAdditionalRemarks]);

  // Get current value callback
  const getCurrentValue = useCallback(() => {
    if (isEmptyRichText(additionalRemarks)) {
      return EMPTY_RICH_TEXT_VALUE;
    }
    return Array.isArray(additionalRemarks) && additionalRemarks.length
      ? additionalRemarks
      : EMPTY_RICH_TEXT_VALUE;
  }, [additionalRemarks]);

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
    moduleName: "progressAdditionalRemarks",
    templateSite: "ipd",
    doctorId,
    isEditable,
    moduleType: "richText",
    getCurrentValue,
    onValueChange: useCallback(
      (data) => {
        dispatch(setAdditionalRemarks(data));
      },
      [dispatch]
    ),
  });

  const handleAutofill = (e) => {
    if (e?.[0] === "undo") {
      setAutoFillTextToAppend(e);
      return;
    }

    setAutoFillTextToAppend(prevAdditionalRemarks);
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
        schemaKey: "PROGRESS_NOTES.additionalRemarks",
        previousOutput: additionalRemarks,
        onSuccess: (updatedData) => {
          dispatch(setAdditionalRemarks(updatedData));
        },
        callback,
      }),
    [additionalRemarks, dispatch, submitVoiceAiRecording]
  );

  const handleChange = (newValue) => {
    dispatch(setAdditionalRemarks(newValue));
  };

  const handleErase = () => {
    // Clear Redux state
    dispatch(setAdditionalRemarks(EMPTY_RICH_TEXT_VALUE));
    // Clear local UI state
    setAutoFillTextToAppend(["clear"]);
  };

  return {
    isEditable,
    shouldAutofill,
    sectionData,
    patientDetails,
    additionalRemarks,
    progressNotes,
    doctorId,
    dispatch,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    prevProgressNote,
    prevAdditionalRemarks,
    hasAdditionalRemarksInLastProgressNote,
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
