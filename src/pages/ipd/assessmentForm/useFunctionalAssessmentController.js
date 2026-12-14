/**
 * useFunctionalAssessmentController: behaviour of FunctionalAssessment, shared by the legacy view (FunctionalAssessment.jsx) and the v2 Admission Assessment
 * editor (v2/assessment/editor). Moved VERBATIM from FunctionalAssessment.jsx lines 33-138 (git HEAD 69d3d75dc): same
 * statement order, hook order and dependency arrays.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useState, useEffect, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { setFunctionalAssessmentData } from "../../../redux/ipd/assessmentsFormSlice";
import { isEmptyRichText } from "../../../utils/utils";
import { fetchFilters } from "../../../redux/ipd/inPatientsSlice";
import { useTemplateManagement } from "../../../hooks/useTemplateManagement";
import { useLocation } from "react-router-dom";
import { useVoiceAiRecordingComplete } from "../../../hooks/useVoiceAiRecordingComplete";

const useFunctionalAssessmentController = (props) => {
  const { referredDocForReview, functionalAssessmentData = [] } = useSelector(
    (state) => state.assessment
  );
  const { filters } = useSelector((state) => state.inPatients);
  const doctorsList = filters?.doctor || [];
  const [autoFillTextToAppend, setAutoFillTextToAppend] = useState([]);
  const dispatch = useDispatch();
  const { state } = useLocation();
  const { patientDetails } = state || {};
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId: patientDetails?.details?.id,
    admissionId: patientDetails?.admissionId,
  });

  const handleOthersChange = (data) => {
    dispatch(
      setFunctionalAssessmentData({ ...functionalAssessmentData, others: data })
    );
  };
  const {
    isEditable = true,
    sectionData,
    showCollapsibleWrapper = true,
    hideBorder = false,
    isCollapsible = false,
    showAddEditButton = false,
  } = props || {};

  const doctorId = patientDetails?.doctor?.id || null;
  const handleAIRecordingComplete = useCallback(
    (payload, callback) =>
      submitVoiceAiRecording({
        payload,
        schemaKey: "ASSESSMENTS.functionalAssessment.others",
        previousOutput: functionalAssessmentData?.others,
        onSuccess: (updatedData) => {
          if (!isEmptyRichText(updatedData)) {
            // setAutoFillTextToAppend(updatedData);
            dispatch(
              setFunctionalAssessmentData({
                ...functionalAssessmentData,
                others: updatedData,
              })
            );
          }
        },
        callback,
      }),
    [functionalAssessmentData?.others, submitVoiceAiRecording]
  );

  const handleAssessmentChange = (key, e, item) => {
    const selectedOption = item.options.find(
      (option) => option.value === e.target.value
    );
    dispatch(
      setFunctionalAssessmentData({
        ...functionalAssessmentData,
        [key]: selectedOption.label,
      })
    );
  };

  useEffect(() => {
    dispatch(fetchFilters({ field: "doctor" }));
  }, []);

  const getFunctionalOthersValue = useCallback(() => {
    if (isEmptyRichText(functionalAssessmentData?.others)) {
      return [
        {
          type: "paragraph",
          children: [{ text: "" }],
        },
      ];
    }
    return functionalAssessmentData?.others;
  }, [functionalAssessmentData?.others]);

  const {
    templates: functionalAssessmentTemplates,
    templatesLoading: functionalAssessmentTemplatesLoading,
    handleTemplateSelected: handleFunctionalAssessmentTemplateSelected,
    handleAddTemplate: handleFunctionalAssessmentAddTemplate,
    handleUpdateTemplate: handleFunctionalAssessmentUpdateTemplate,
    handleDeleteTemplate: handleFunctionalAssessmentDeleteTemplate,
    refreshTemplates: refreshFunctionalAssessmentTemplates,
  } = useTemplateManagement({
    moduleName: "functionalAssessmentOthers",
    templateSite: "ipd",
    doctorId,
    isEditable,
    moduleType: "richText",
    getCurrentValue: getFunctionalOthersValue,
    onValueChange: useCallback(
      (data) => {
        dispatch(
          setFunctionalAssessmentData({
            ...functionalAssessmentData,
            others: data,
          })
        );
      },
      [dispatch, functionalAssessmentData]
    ),
  });

  return {
    referredDocForReview,
    functionalAssessmentData,
    filters,
    doctorsList,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    dispatch,
    state,
    patientDetails,
    submitVoiceAiRecording,
    handleOthersChange,
    isEditable,
    sectionData,
    showCollapsibleWrapper,
    hideBorder,
    isCollapsible,
    showAddEditButton,
    doctorId,
    handleAIRecordingComplete,
    handleAssessmentChange,
    getFunctionalOthersValue,
    functionalAssessmentTemplates,
    functionalAssessmentTemplatesLoading,
    handleFunctionalAssessmentTemplateSelected,
    handleFunctionalAssessmentAddTemplate,
    handleFunctionalAssessmentUpdateTemplate,
    handleFunctionalAssessmentDeleteTemplate,
    refreshFunctionalAssessmentTemplates,
  };
};

export default useFunctionalAssessmentController;
