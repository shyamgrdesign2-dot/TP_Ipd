/**
 * useDischargeNotesController: behaviour of the Discharge Summary "Discharge Notes" section,
 * shared by the legacy view (DischargeNotes.jsx) and the v2 view
 * (v2/discharge/editor/sections/DischargeNotesSectionV2.jsx).
 * Moved VERBATIM from DischargeNotes.jsx lines 18-107 (git HEAD 69d3d75dc): redux reads, Patient
 * Condition template management, Voice AI hand-off and change handler.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useCallback, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { isEmptyRichText } from "../../../../utils/utils";
import { setPatientCondition } from "../../../../redux/ipd/dischargeSummarySlice";
import { useTemplateManagement } from "../../../../hooks/useTemplateManagement";
import { useVoiceAiRecordingComplete } from "../../../../hooks/useVoiceAiRecordingComplete";

export default function useDischargeNotesController(props) {
  const {
    isEditable = true,
    sectionData,
    patientId: patientIdProp = null,
    admissionId: admissionIdProp = null,
  } = props || {};
  const { dischargeSummaryData } = useSelector(
    (state) => state.dischargeSummary
  );
  const dispatch = useDispatch();
  const [autoFillTextToAppend, setAutoFillTextToAppend] = useState([]);

  const EMPTY_RICH_TEXT_VALUE = [
    {
      type: "paragraph",
      children: [{ text: "" }],
    },
  ];

  // Template management for patientCondition using the hook
  const doctorId =
    dischargeSummaryData?.patientInformation?.primaryConsultant?.id;
  const resolvedPatientId =
    patientIdProp ||
    dischargeSummaryData?.patientInformation?.patientId ||
    dischargeSummaryData?.patientInformation?.id ||
    null;
  const resolvedAdmissionId =
    admissionIdProp ||
    dischargeSummaryData?.patientInformation?.admissionId ||
    null;
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId: resolvedPatientId,
    admissionId: resolvedAdmissionId,
  });

  // Helper to get current value
  const getCurrentPatientConditionValue = useCallback(() => {
    const patientCondition = dischargeSummaryData?.patientCondition;
    if (isEmptyRichText(patientCondition)) {
      return EMPTY_RICH_TEXT_VALUE;
    }
    return Array.isArray(patientCondition) && patientCondition.length
      ? patientCondition
      : EMPTY_RICH_TEXT_VALUE;
  }, [dischargeSummaryData?.patientCondition]);

  // Use template management hook
  const {
    templates: normalizedPatientConditionTemplates,
    templatesLoading,
    handleTemplateSelected: handlePatientConditionTemplateSelected,
    handleAddTemplate: handlePatientConditionAddTemplate,
    handleUpdateTemplate: handlePatientConditionUpdateTemplate,
    handleDeleteTemplate: handlePatientConditionDeleteTemplate,
    refreshTemplates: refreshPatientConditionTemplates,
  } = useTemplateManagement({
    moduleName: "patientConditionDuringDischarge",
    templateSite: "ipd",
    doctorId,
    isEditable,
    moduleType: "richText",
    getCurrentValue: getCurrentPatientConditionValue,
    onValueChange: useCallback(
      (data) => {
        dispatch(setPatientCondition(data));
      },
      [dispatch]
    ),
  });

  const handleAIRecordingComplete = useCallback(
    (payload, callback) =>
      submitVoiceAiRecording({
        payload,
        schemaKey: "DISCHARGED_SUMMARY.dischargeNotes.patientCondition",
        previousOutput: dischargeSummaryData?.patientCondition,
        onSuccess: (updatedData) => {
          if (!isEmptyRichText(updatedData)) {
            dispatch(setPatientCondition(updatedData));
          }
        },
        callback,
      }),
    [dischargeSummaryData?.patientCondition, dispatch, submitVoiceAiRecording]
  );

  const handlePatientConditionChange = (data) => {
    dispatch(setPatientCondition(data));
  };

  return {
    isEditable,
    sectionData,
    patientIdProp,
    admissionIdProp,
    dischargeSummaryData,
    dispatch,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    EMPTY_RICH_TEXT_VALUE,
    doctorId,
    resolvedPatientId,
    resolvedAdmissionId,
    submitVoiceAiRecording,
    getCurrentPatientConditionValue,
    normalizedPatientConditionTemplates,
    templatesLoading,
    handlePatientConditionTemplateSelected,
    handlePatientConditionAddTemplate,
    handlePatientConditionUpdateTemplate,
    handlePatientConditionDeleteTemplate,
    refreshPatientConditionTemplates,
    handleAIRecordingComplete,
    handlePatientConditionChange,
  };
}
