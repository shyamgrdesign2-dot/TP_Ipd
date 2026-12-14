/**
 * usePhysicalExaminationController: behaviour of PhysicalExamination, shared by the legacy view (PhysicalExamination.jsx) and the v2 Admission Assessment
 * editor (v2/assessment/editor). Moved VERBATIM from PhysicalExamination.jsx lines 20-99 (git HEAD 69d3d75dc): same
 * statement order, hook order and dependency arrays.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useCallback, useState } from "react";
import { setPhysicalExaminationOthersData } from "../../../redux/ipd/assessmentsFormSlice";
import { useDispatch, useSelector } from "react-redux";
import { isEmptyRichText } from "../../../utils/utils";
import useCheckExaminationData from "../../../hooks/useCheckExaminationData";
import { useTemplateManagement } from "../../../hooks/useTemplateManagement";
import { useVoiceAiRecordingComplete } from "../../../hooks/useVoiceAiRecordingComplete";

const usePhysicalExaminationController = (props) => {
  const assessmentData = useSelector((state) => state.assessment);
  const {
    physicalExaminationOthersData = [],
    referredDocForReview = "",
    physicalExaminationProvisionalDiagnosisData = [],
    physicalExaminationBasicData = {},
    vitalsData,
  } = assessmentData;
  const checkExaminationDataPresent = useCheckExaminationData(physicalExaminationBasicData);

  const {
    isEditable = true,
    sectionData,
    showCollapsibleWrapper = true,
    children,
    isCollapsible,
    patientDetails = {},
  } = props || {};
  const dispatch = useDispatch();
  const [autoFillTextToAppend, setAutoFillTextToAppend] = useState([]);
  const doctorId = patientDetails?.doctor?.id || null;

  const handleOthersChange = (data) => {
    dispatch(setPhysicalExaminationOthersData(data));
  };

  const getCurrentOthersValue = useCallback(() => {
    if (isEmptyRichText(physicalExaminationOthersData)) {
      return [
        {
          type: "paragraph",
          children: [{ text: "" }],
        },
      ];
    }
    return physicalExaminationOthersData;
  }, [physicalExaminationOthersData]);

  const {
    templates: physicalExamTemplates,
    templatesLoading: physicalExamTemplatesLoading,
    handleTemplateSelected: handlePhysicalExamTemplateSelected,
    handleAddTemplate: handlePhysicalExamAddTemplate,
    handleUpdateTemplate: handlePhysicalExamUpdateTemplate,
    handleDeleteTemplate: handlePhysicalExamDeleteTemplate,
    refreshTemplates: refreshPhysicalExamTemplates,
  } = useTemplateManagement({
    moduleName: "physicalExaminationOthers",
    templateSite: "ipd",
    doctorId,
    isEditable,
    moduleType: "richText",
    getCurrentValue: getCurrentOthersValue,
    onValueChange: useCallback(
      (data) => {
        dispatch(setPhysicalExaminationOthersData(data));
      },
      [dispatch]
    ),
  });
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId: patientDetails?.details?.id,
    admissionId: patientDetails?.admissionId,
  });

  const handleAIRecordingComplete = useCallback(
    (payload, callback) =>
      submitVoiceAiRecording({
        payload,
        schemaKey: "ASSESSMENTS.physicalExamination.others",
        previousOutput: physicalExaminationOthersData,
        onSuccess: (updatedData) => {
          if (!isEmptyRichText(updatedData)) {
            dispatch(setPhysicalExaminationOthersData(updatedData));
          }
        },
        callback,
      }),
    [dispatch, physicalExaminationOthersData, submitVoiceAiRecording]
  );

  return {
    assessmentData,
    physicalExaminationOthersData,
    referredDocForReview,
    physicalExaminationProvisionalDiagnosisData,
    physicalExaminationBasicData,
    vitalsData,
    checkExaminationDataPresent,
    isEditable,
    sectionData,
    showCollapsibleWrapper,
    children,
    isCollapsible,
    patientDetails,
    dispatch,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    doctorId,
    handleOthersChange,
    getCurrentOthersValue,
    physicalExamTemplates,
    physicalExamTemplatesLoading,
    handlePhysicalExamTemplateSelected,
    handlePhysicalExamAddTemplate,
    handlePhysicalExamUpdateTemplate,
    handlePhysicalExamDeleteTemplate,
    refreshPhysicalExamTemplates,
    submitVoiceAiRecording,
    handleAIRecordingComplete,
  };
};

export default usePhysicalExaminationController;
