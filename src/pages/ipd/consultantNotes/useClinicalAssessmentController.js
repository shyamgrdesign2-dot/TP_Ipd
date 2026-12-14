/**
 * useClinicalAssessmentController: behaviour of the Consultant Notes "Clinical Assessment & Plan"
 * section (templates, autofill from the previous note with undo, Voice AI, erase), shared by the
 * legacy view (ClinicalAssessment.jsx) and the v2 view
 * (v2/consultant/editor/sections/ClinicalAssessmentSectionV2.jsx).
 * Moved VERBATIM from ClinicalAssessment.jsx lines 16-107 (git HEAD 69d3d75dc).
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useState, useEffect, useCallback } from "react";
import { useSelector, useDispatch } from "react-redux";
import { setClinicalAssessmentPlan } from "../../../redux/ipd/consultantNotesSlice";
import { isEmptyRichText } from "../../../components/PDFGenerator";
import { useTemplateManagement } from "../../../hooks/useTemplateManagement";
import { useLocation } from "react-router-dom";
import { useVoiceAiRecordingComplete } from "../../../hooks/useVoiceAiRecordingComplete";

export default function useClinicalAssessmentController(props) {
  const {
    isEditable = true,
    shouldAutofill = false,
    sectionData,
  } = props || {};
  const { clinicalAssessmentPlan } = useSelector(
    (state) => state.consultantNotes
  );
  const { state } = useLocation();
  const { patientDetails } = state || {};
  const doctorId = patientDetails?.doctor?.id || null;
  const [autoFillTextToAppend, setAutoFillTextToAppend] = useState([]);
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId: patientDetails?.details?.id,
    admissionId: patientDetails?.admissionId,
  });

  const dispatch = useDispatch();

  const { consultantNotes } = useSelector((state) => state.consultantNotes);
  const prevConsultantNote = consultantNotes[0];

  const prevClinicalAssessmentPlan =
    prevConsultantNote?.consultationNotes?.clinicalAssessmentPlan;

  const hasClinicalAssessmentPlanInLastConsultantNote = !isEmptyRichText(
    prevClinicalAssessmentPlan
  );

  const getCurrentValue = useCallback(() => {
    if (isEmptyRichText(clinicalAssessmentPlan)) {
      return [
        {
          type: "paragraph",
          children: [{ text: "" }],
        },
      ];
    }
    return clinicalAssessmentPlan;
  }, [clinicalAssessmentPlan]);

  const {
    templates: normalizedTemplates,
    templatesLoading,
    handleTemplateSelected,
    handleAddTemplate,
    handleUpdateTemplate,
    handleDeleteTemplate,
    refreshTemplates,
  } = useTemplateManagement({
    moduleName: "consultantClinicalAssessmentPlan",
    templateSite: "ipd",
    doctorId,
    isEditable,
    moduleType: "richText",
    getCurrentValue,
    onValueChange: useCallback(
      (data) => {
        dispatch(setClinicalAssessmentPlan(data));
      },
      [dispatch]
    ),
  });

  const handleAutofill = (e) => {
    if (e?.[0] === "undo") {
      setAutoFillTextToAppend(e);
      return;
    }

    setAutoFillTextToAppend(prevClinicalAssessmentPlan);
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
        schemaKey: "CONSULTANT_NOTES.clinicalAssessmentPlan",
        previousOutput: clinicalAssessmentPlan,
        onSuccess: (updatedData) => {
          dispatch(setClinicalAssessmentPlan(updatedData));
        },
        callback,
      }),
    [clinicalAssessmentPlan, dispatch, submitVoiceAiRecording]
  );

  return {
    isEditable,
    shouldAutofill,
    sectionData,
    clinicalAssessmentPlan,
    state,
    patientDetails,
    doctorId,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    submitVoiceAiRecording,
    dispatch,
    consultantNotes,
    prevConsultantNote,
    prevClinicalAssessmentPlan,
    hasClinicalAssessmentPlanInLastConsultantNote,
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
