/**
 * useProvisionalDiagnosisController: behaviour of the Discharge Summary "Provisional Diagnosis"
 * part, shared by the legacy view (ProvisionalDiagnosis.jsx, also bridged by the v2 Admission
 * Assessment editor) and the v2 view (v2/discharge/editor/sections/DiagnosisSurgerySectionV2.jsx).
 * Moved VERBATIM from ProvisionalDiagnosis.jsx lines 15-56 (git HEAD 69d3d75dc): redux reads,
 * picker ref, autofill state and the template management hook (array module).
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useState, useRef, useCallback } from "react";
import { useSelector, useDispatch } from "react-redux";
import { setProvisionalDiagnosis } from "../../../../redux/ipd/dischargeSummarySlice";
import { useDischargeSummaryData } from "../utils/useDischargeSummaryData";
import { useTemplateManagement } from "../../../../hooks/useTemplateManagement";

export default function useProvisionalDiagnosisController(props) {
  const { isEditable = true, sectionData } = props || {};
  const dispatch = useDispatch();
  const { showLastUpdatedAt } = useDischargeSummaryData();
  const { dischargeSummaryData } = useSelector(
    (state) => state.dischargeSummary
  );
  const { provisionalDiagnosis = [] } =
    dischargeSummaryData?.diagnosisAndSurgery || {};
  const diagnosisPickerTableRef = useRef(null);
  const doctorId = dischargeSummaryData?.patientInformation?.primaryConsultant?.id;
  const [autoFillTextToAppend, setAutoFillTextToAppend] = useState([]);

  // Get current value callback
  const getCurrentValue = useCallback(() => {
    return Array.isArray(provisionalDiagnosis) && provisionalDiagnosis.length
      ? provisionalDiagnosis
      : [];
  }, [provisionalDiagnosis]);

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
    moduleName: "provisionalDiagnosis",
    templateSite: "ipd",
    doctorId,
    isEditable,
    moduleType: "array",
    getCurrentValue,
    onArrayChange: useCallback(
      (data) => {
        dispatch(setProvisionalDiagnosis(data));
      },
      [dispatch]
    ),
  });

  return {
    isEditable,
    sectionData,
    dispatch,
    showLastUpdatedAt,
    dischargeSummaryData,
    provisionalDiagnosis,
    diagnosisPickerTableRef,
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
