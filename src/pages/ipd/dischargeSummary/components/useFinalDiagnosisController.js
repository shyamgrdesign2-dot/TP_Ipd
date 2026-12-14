/**
 * useFinalDiagnosisController: behaviour of the Discharge Summary "Final Diagnosis" part, shared
 * by the legacy view (FinalDiagnosis.jsx) and the v2 view
 * (v2/discharge/editor/sections/DiagnosisSurgerySectionV2.jsx).
 * Moved VERBATIM from FinalDiagnosis.jsx lines 13-51 (git HEAD 69d3d75dc): redux reads, autofill
 * state and the template management hook (array module).
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useCallback, useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { setFinalDiagnosis } from "../../../../redux/ipd/dischargeSummarySlice";
import { useTemplateManagement } from "../../../../hooks/useTemplateManagement";

export default function useFinalDiagnosisController(props) {
  const { isEditable = true, sectionData } = props || {};
  const dispatch = useDispatch();
  const { dischargeSummaryData } = useSelector(
    (state) => state.dischargeSummary
  );
  const finalDiagnosis = dischargeSummaryData?.diagnosisAndSurgery?.finalDiagnosis || [];
  const doctorId = dischargeSummaryData?.patientInformation?.primaryConsultant?.id;
  const [autoFillTextToAppend, setAutoFillTextToAppend] = useState([]);

  // Get current value callback
  const getCurrentValue = useCallback(() => {
    return Array.isArray(finalDiagnosis) && finalDiagnosis.length
      ? finalDiagnosis
      : [];
  }, [finalDiagnosis]);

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
    moduleName: "finalDiagnosis",
    templateSite: "ipd",
    doctorId,
    isEditable,
    moduleType: "array",
    getCurrentValue,
    onArrayChange: useCallback(
      (data) => {
        dispatch(setFinalDiagnosis(data));
      },
      [dispatch]
    ),
  });

  return {
    isEditable,
    sectionData,
    dispatch,
    dischargeSummaryData,
    finalDiagnosis,
    doctorId,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    getCurrentValue,
    normalizedTemplates,
    templatesLoading,
    handleTemplateSelected,
    handleAddTemplate,
    handleUpdateTemplate,
    handleDeleteTemplate,
    refreshTemplates,
  };
}
