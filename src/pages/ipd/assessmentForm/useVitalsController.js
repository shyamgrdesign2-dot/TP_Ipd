/**
 * useVitalsController: behaviour of Vitals, shared by the legacy view (Vitals.jsx) and the v2 Admission Assessment
 * editor (v2/assessment/editor). Moved VERBATIM from Vitals.jsx lines 12-32 (git HEAD 69d3d75dc): same
 * statement order, hook order and dependency arrays.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { setVitalsData } from "../../../redux/ipd/assessmentsFormSlice";
import { setVitalsData as setDischargeVitalData } from "../../../redux/ipd/dischargeSummarySlice";
import { useSelector, useDispatch } from "react-redux";

const useVitalsController = (props) => {
  const {
    isEditable = true,
    sectionData,
    formName = "assessment",
  } = props || {};
  const assessmentStateData = useSelector((state) => state.assessment);
  const dischargeSummaryStateData = useSelector((state) => state.dischargeSummary);
  const vitalsData = formName === 'assessment' ? assessmentStateData?.vitalsData : dischargeSummaryStateData?.dischargeSummaryData?.vitalsData;
  const dispatch = useDispatch();

  // Check if at least one vital value exists
  const hasAnyVitalValue = !!vitalsData && Object.values(vitalsData).some(
    (value) => value !== null && value !== undefined && value !== ""
  );
  const handleVitalsValue = (e, key) => {
    if (formName === "assessment") {
      dispatch(setVitalsData({ ...vitalsData, [key]: e }));
    } else if (formName === "dischargeSummary") {
      dispatch(setDischargeVitalData({ ...vitalsData, [key]: e }));
    }
  };

  return {
    isEditable,
    sectionData,
    formName,
    assessmentStateData,
    dischargeSummaryStateData,
    vitalsData,
    dispatch,
    hasAnyVitalValue,
    handleVitalsValue,
  };
};

export default useVitalsController;
