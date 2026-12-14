/**
 * usePatientInformationController: behaviour of the Discharge Summary "Patient Information"
 * section, shared by the legacy view (PatientInformation.jsx) and the v2 view
 * (v2/discharge/editor/sections/PatientInformationSectionV2.jsx).
 * Moved VERBATIM from PatientInformation.jsx lines 23-27 (git HEAD 69d3d75dc). The Date of
 * Discharge change handler was the inline DatePicker onChange (lines 93-97), body verbatim.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useDispatch, useSelector } from "react-redux";
import { setDischargeDate } from "../../../../redux/ipd/dischargeSummarySlice";
import { dateDisplayFormat } from "../utils/dischargeEditorHelpers";

export default function usePatientInformationController(props) {
  const { isEditable = true, sectionData } = props || {};
  const { dischargeSummaryData = {} } = useSelector(
    (state) => state.dischargeSummary
  );
  const dispatch = useDispatch();

  const handleDischargeDateChange = (date) =>
    dispatch(
      setDischargeDate(date ? date.format(dateDisplayFormat) : null)
    );

  return {
    isEditable,
    sectionData,
    dischargeSummaryData,
    dispatch,
    handleDischargeDateChange,
  };
}
