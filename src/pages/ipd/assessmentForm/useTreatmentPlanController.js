/**
 * useTreatmentPlanController: behaviour of TreatmentPlan, shared by the legacy view (TreatmentPlan.jsx) and the v2 Admission Assessment
 * editor (v2/assessment/editor). Moved VERBATIM from TreatmentPlan.jsx lines 16-138 (git HEAD 69d3d75dc): same
 * statement order, hook order and dependency arrays.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useState, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { setTreatmentPlanData } from "../../../redux/ipd/assessmentsFormSlice";
import { isEmptyRichText } from "../../../utils/utils";
import { useTemplateManagement } from "../../../hooks/useTemplateManagement";
import { useLocation } from "react-router-dom";
import { useVoiceAiRecordingComplete } from "../../../hooks/useVoiceAiRecordingComplete";

const useTreatmentPlanController = (props) => {
  const { isEditable = true, sectionData } = props || {};
  const { treatmentPlanData = {} } = useSelector((state) => state.assessment);

  const dispatch = useDispatch();
  const { state } = useLocation();
  const { patientDetails } = state || {};

  const [autoFillTextToAppend, setAutoFillTextToAppend] = useState([]);
  const [
    autoFillTextToAppendPreventiveActions,
    setAutoFillTextToAppendPreventiveActions,
  ] = useState([]);
  const [
    autoFillTextToAppendDesiredOutcome,
    setAutoFillTextToAppendDesiredOutcome,
  ] = useState([]);
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId: patientDetails?.details?.id,
    admissionId: patientDetails?.admissionId,
  });

  const handleOthersChange = (data, key) => {
    dispatch(setTreatmentPlanData({ ...treatmentPlanData, [key]: data }));
  };

  const doctorId = patientDetails?.doctor?.id || null;

  const getFieldValue = useCallback(
    (key) => {
      const value = treatmentPlanData?.[key];
      if (isEmptyRichText(value)) {
        return [
          {
            type: "paragraph",
            children: [{ text: "" }],
          },
        ];
      }
      return value;
    },
    [treatmentPlanData]
  );

  const usePlanTemplate = (moduleName, key) =>
    useTemplateManagement({
      moduleName,
      templateSite: "ipd",
      doctorId,
      isEditable,
      moduleType: "richText",
      getCurrentValue: useCallback(
        () => getFieldValue(key),
        [getFieldValue, key]
      ),
      onValueChange: useCallback(
        (data) => {
          dispatch(setTreatmentPlanData({ ...treatmentPlanData, [key]: data }));
        },
        [dispatch, treatmentPlanData, key]
      ),
    });

  const immediateManagementTemplate = usePlanTemplate(
    "immediateManagement",
    "immediateManagement"
  );
  const desiredOutcomeTemplate = usePlanTemplate(
    "monitoringPlan",
    "desiredOutcome"
  );
  const preventiveActionsTemplate = usePlanTemplate(
    "preventiveActions",
    "preventiveActions"
  );
  const handleAIRecordingCompleteImmediateManagement = useCallback(
    (payload, callback) =>
      submitVoiceAiRecording({
        payload,
        schemaKey: "ASSESSMENTS.treatmentPlan.immediateManagement",
        previousOutput: treatmentPlanData?.immediateManagement,
        onSuccess: (updatedData) => {
          if (!isEmptyRichText(updatedData)) {
            handleOthersChange(updatedData, "immediateManagement")
          }
        },
        callback,
      }),
    [submitVoiceAiRecording, treatmentPlanData]
  );

  const handleAIRecordingCompletePreventiveActions = useCallback(
    (payload, callback) =>
      submitVoiceAiRecording({
        payload,
        schemaKey: "ASSESSMENTS.treatmentPlan.preventiveActions",
        previousOutput: treatmentPlanData?.preventiveActions,
        onSuccess: (updatedData) => {
          if (!isEmptyRichText(updatedData)) {
            handleOthersChange(updatedData, "preventiveActions")

          }
        },
        callback,
      }),
    [submitVoiceAiRecording, treatmentPlanData]
  );

  const handleAIRecordingCompleteDesiredOutcome = useCallback(
    (payload, callback) =>
      submitVoiceAiRecording({
        payload,
        schemaKey: "ASSESSMENTS.treatmentPlan.desiredOutcome",
        previousOutput: treatmentPlanData?.desiredOutcome,
        onSuccess: (updatedData) => {
          if (!isEmptyRichText(updatedData)) {
            handleOthersChange(updatedData, "desiredOutcome")

          }
        },
        callback,
      }),
    [submitVoiceAiRecording, treatmentPlanData]
  );

  return {
    isEditable,
    sectionData,
    treatmentPlanData,
    dispatch,
    state,
    patientDetails,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    autoFillTextToAppendPreventiveActions,
    setAutoFillTextToAppendPreventiveActions,
    autoFillTextToAppendDesiredOutcome,
    setAutoFillTextToAppendDesiredOutcome,
    submitVoiceAiRecording,
    handleOthersChange,
    doctorId,
    getFieldValue,
    immediateManagementTemplate,
    desiredOutcomeTemplate,
    preventiveActionsTemplate,
    handleAIRecordingCompleteImmediateManagement,
    handleAIRecordingCompletePreventiveActions,
    handleAIRecordingCompleteDesiredOutcome,
  };
};

export default useTreatmentPlanController;
