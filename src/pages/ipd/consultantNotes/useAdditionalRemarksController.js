/**
 * useAdditionalRemarksController: behaviour of the Consultant Notes "Additional Remarks" section
 * (templates, autofill from the previous note with undo, Voice AI, erase), shared by the legacy
 * view (AdditionalRemarks.jsx) and the v2 view
 * (v2/consultant/editor/sections/AdditionalRemarksSectionV2.jsx).
 * Moved VERBATIM from AdditionalRemarks.jsx lines 16-104 (git HEAD 69d3d75dc).
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useState, useEffect, useCallback } from "react";
import { useSelector, useDispatch } from "react-redux";
import { setAdditionalRemarks } from "../../../redux/ipd/consultantNotesSlice";
import { isEmptyRichText } from "../../../components/PDFGenerator";
import { useTemplateManagement } from "../../../hooks/useTemplateManagement";
import { useLocation } from "react-router-dom";
import { useVoiceAiRecordingComplete } from "../../../hooks/useVoiceAiRecordingComplete";

export default function useAdditionalRemarksController(props) {
  const {
    isEditable = true,
    shouldAutofill = false,
    sectionData,
  } = props || {};
  const { additionalRemarks } = useSelector((state) => state.consultantNotes);
  const { state } = useLocation();
  const { patientDetails } = state || {};
  const doctorId = patientDetails?.doctor?.id || null;
  const dispatch = useDispatch();
  const [autoFillTextToAppend, setAutoFillTextToAppend] = useState([]);
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId: patientDetails?.details?.id,
    admissionId: patientDetails?.admissionId,
  });

  const { consultantNotes } = useSelector((state) => state.consultantNotes);
  const prevConsultantNote = consultantNotes[0];
  const prevAdditionalRemarks =
    prevConsultantNote?.consultationNotes?.additionalRemarks;
  const hasAdditionalRemarksInLastConsultantNote = !isEmptyRichText(
    prevAdditionalRemarks
  );

  const getCurrentValue = useCallback(() => {
    if (isEmptyRichText(additionalRemarks)) {
      return [
        {
          type: "paragraph",
          children: [{ text: "" }],
        },
      ];
    }
    return additionalRemarks;
  }, [additionalRemarks]);

  const {
    templates: normalizedTemplates,
    templatesLoading,
    handleTemplateSelected,
    handleAddTemplate,
    handleUpdateTemplate,
    handleDeleteTemplate,
    refreshTemplates,
  } = useTemplateManagement({
    moduleName: "consultantAdditionalRemarks",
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
        schemaKey: "CONSULTANT_NOTES.additionalRemarks",
        previousOutput: additionalRemarks,
        onSuccess: (updatedData) => {
          if (!isEmptyRichText(updatedData)) {
            dispatch(setAdditionalRemarks(updatedData));
          }
        },
        callback,
      }),
    [additionalRemarks, dispatch, submitVoiceAiRecording]
  );

  return {
    isEditable,
    shouldAutofill,
    sectionData,
    additionalRemarks,
    state,
    patientDetails,
    doctorId,
    dispatch,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    submitVoiceAiRecording,
    consultantNotes,
    prevConsultantNote,
    prevAdditionalRemarks,
    hasAdditionalRemarksInLastConsultantNote,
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
  };
}
