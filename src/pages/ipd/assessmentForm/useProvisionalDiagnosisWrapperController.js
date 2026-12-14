/**
 * useProvisionalDiagnosisWrapperController: behaviour of provisinalDiagnosisWrapper.jsx, shared by
 * the legacy view and the v2 Admission Assessment editor
 * (v2/assessment/editor/sections/ProvisionalDiagnosisSectionV2.jsx).
 * Moved VERBATIM from provisinalDiagnosisWrapper.jsx lines 10-14 (git HEAD 69d3d75dc): same
 * statement order and hook order.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useSelector } from "react-redux";

const useProvisionalDiagnosisWrapperController = (props) => {
  const { sectionData, isEditable = true } = props || {};
  const { dischargeSummaryData } = useSelector(
    (state) => state.dischargeSummary
  );
  const { provisionalDiagnosis = [] } =
    dischargeSummaryData?.diagnosisAndSurgery || {};

  return {
    sectionData,
    isEditable,
    dischargeSummaryData,
    provisionalDiagnosis,
  };
};

export default useProvisionalDiagnosisWrapperController;
