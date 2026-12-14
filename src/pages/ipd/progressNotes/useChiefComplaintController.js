/**
 * useChiefComplaintController: behaviour of the Progress Notes "Chief Complaint" section, shared by
 * the legacy view (ChiefComplaint.jsx) and the v2 view
 * (v2/progress/editor/sections/ChiefComplaintSectionV2.jsx).
 * Moved VERBATIM from ChiefComplaint.jsx lines 18-23 and 27-147 (git HEAD 69d3d75dc): redux
 * reads, previous-note autofill, template management, Voice AI. The editor's inline onErase /
 * onChange bodies (lines 200-206 and 213) moved here as handleErase / handleChange, unchanged.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useMemo, useState, useEffect, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { setChiefComplaint } from "../../../redux/ipd/progressNotesSlice";
import {
  convertTemplateDataToRichText,
  isEmptyRichText,
} from "../../../utils/utils";
import { useTemplateManagement } from "../../../hooks/useTemplateManagement";
import { useLocation } from "react-router-dom";
import { useVoiceAiRecordingComplete } from "../../../hooks/useVoiceAiRecordingComplete";

const EMPTY_RICH_TEXT_VALUE = [
  {
    type: "paragraph",
    children: [{ text: "" }],
  },
];

export default function useChiefComplaintController(props) {
  // You can pass props as needed, e.g., isEditable, initialValue, etc.
  const {
    isEditable = true,
    shouldAutofill = false,
    sectionData,
  } = props || {};
  const dispatch = useDispatch();
  const { state } = useLocation();
  const { patientDetails } = state || {};
  const {
    chiefComplaint,
    lastPrescriptionDataForProgress,
    lastPrescriptionDate,
  } = useSelector((state) => state.progressNotes);
  const doctorId = patientDetails?.doctor?.id || null;
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId: patientDetails?.details?.id,
    admissionId: patientDetails?.admissionId,
  });

  const { progressNotes } = useSelector((state) => state.progressNotes);
  const prevProgressNote = useMemo(() => {
    return progressNotes[progressNotes?.length - 1];
  }, [progressNotes]);
  const prevChiefComplaint = useMemo(() => {
    return prevProgressNote?.progressNotes?.chiefComplaint;
  }, [prevProgressNote]);

  const [autoFillTextToAppend, setAutoFillTextToAppend] = useState([]);
  const [editorResetKey, setEditorResetKey] = useState(0);

  // Get current value callback
  const getCurrentValue = useCallback(() => {
    if (isEmptyRichText(chiefComplaint)) {
      return EMPTY_RICH_TEXT_VALUE;
    }
    return Array.isArray(chiefComplaint) && chiefComplaint.length
      ? chiefComplaint
      : EMPTY_RICH_TEXT_VALUE;
  }, [chiefComplaint]);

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
    moduleName: "progressChiefComplaint",
    templateSite: "ipd",
    doctorId,
    isEditable,
    moduleType: "richText",
    getCurrentValue,
    onValueChange: useCallback(
      (data) => {
        dispatch(setChiefComplaint(data));
      },
      [dispatch]
    ),
  });

  const handleAutoFill = (e) => {
    if (e?.[0] === "undo") {
      setAutoFillTextToAppend(e);
      return;
    }
    if (
      !Array.isArray(prevChiefComplaint) ||
      !prevChiefComplaint?.[0]?.children
    ) {
      const convertedData = convertTemplateDataToRichText(
        prevChiefComplaint,
        "symptoms"
      );
      setAutoFillTextToAppend(convertedData);
    } else {
      setAutoFillTextToAppend(prevChiefComplaint);
    }
  };

  const handleAutofill = (e) => {
    if (e?.[0] === "undo") {
      setAutoFillTextToAppend(e);
      return;
    }

    setAutoFillTextToAppend(prevChiefComplaint);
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
        schemaKey: "PROGRESS_NOTES.chiefComplaint",
        previousOutput: chiefComplaint,
        onSuccess: (updatedData) => {
          dispatch(setChiefComplaint(updatedData));
        },
        callback,
      }),
    [chiefComplaint, dispatch, submitVoiceAiRecording]
  );

  const hasChiefComplaintInLastProgressNote = useMemo(() => {
    return (
      (!Array.isArray(prevChiefComplaint) &&
        typeof prevChiefComplaint === "string" &&
        !!prevChiefComplaint) ||
      (Array.isArray(prevChiefComplaint) &&
        !!prevChiefComplaint?.[0]?.children?.[0]?.text)
    );
  }, [chiefComplaint, prevChiefComplaint]);

  const handleErase = () => {
    // Clear Redux state
    dispatch(setChiefComplaint(EMPTY_RICH_TEXT_VALUE));
    // Clear local UI state
    setAutoFillTextToAppend(["clear"]);
    setEditorResetKey((prev) => prev + 1);
  };

  const handleChange = (e) => dispatch(setChiefComplaint(e));

  return {
    isEditable,
    shouldAutofill,
    sectionData,
    dispatch,
    patientDetails,
    chiefComplaint,
    lastPrescriptionDataForProgress,
    lastPrescriptionDate,
    doctorId,
    progressNotes,
    prevProgressNote,
    prevChiefComplaint,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    editorResetKey,
    setEditorResetKey,
    getCurrentValue,
    normalizedTemplates,
    templatesLoading,
    handleTemplateSelected,
    handleAddTemplate,
    handleUpdateTemplate,
    handleDeleteTemplate,
    refreshTemplates,
    handleAutoFill,
    handleAutofill,
    handleAIRecordingComplete,
    hasChiefComplaintInLastProgressNote,
    handleErase,
    handleChange,
  };
}
