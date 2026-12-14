/**
 * useBasicInfoController: behaviour of BasicInfo, shared by the legacy view (BasicInfo.jsx) and the v2 Admission Assessment
 * editor (v2/assessment/editor). Moved VERBATIM from BasicInfo.jsx lines 23-41 (git HEAD 69d3d75dc): same
 * statement order, hook order and dependency arrays.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useSelector, useDispatch } from "react-redux";

const useBasicInfoController = (props) => {
  const { isEditable = true, sectionData, patientDetails = {} } = props;
  const {
    chiefComplaint,
    lastPrescriptionDate,
    historyOfPresentIllness,
    labResults,
    gynecHistoryData,
    obstetricHistory,
  } = useSelector((state) => state.assessment);
  const dispatch = useDispatch();
  const {medicationData} = useSelector((state) => state.prescription);
  const { obstetricDetails: allObstetricDetails } = useSelector(
    (state) => state.obstetric
  );
  const obstetricDetails = allObstetricDetails?.currentPregnancy || {};
  const { pregnancyHistory = [] } = allObstetricDetails;
  let { medicalHistoryData } = useSelector((state) => state.prescription);
  const { topInformant } = useSelector((state) => state.assessment);
  const { lastRxDate } = lastPrescriptionDate || {};

  return {
    isEditable,
    sectionData,
    patientDetails,
    chiefComplaint,
    lastPrescriptionDate,
    historyOfPresentIllness,
    labResults,
    gynecHistoryData,
    obstetricHistory,
    dispatch,
    medicationData,
    allObstetricDetails,
    obstetricDetails,
    pregnancyHistory,
    medicalHistoryData,
    topInformant,
    lastRxDate,
  };
};

export default useBasicInfoController;
