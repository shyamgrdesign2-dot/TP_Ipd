/**
 * useReferralInformationViewController: behaviour of one Referral Information block (props
 * defaults, router state, the "edit referral request" handler), shared by the legacy view
 * (ReferralInformationView.jsx) and the v2 Cross Referral preview
 * (v2/crossref/preview/ReferralRecordV2.jsx, ReferralRecordV2 + ReferralInformationV2).
 * Moved VERBATIM from ReferralInformationView.jsx lines 18-52 (git HEAD 69d3d75dc).
 * Do not edit behaviour here. Presentation lives in the views.
 */
import {
  setCurrentCrossReferralId,
  setSingleCrossReferralData,
} from "../../../redux/ipd/crossReferralSlice";
import { useLocation, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";

const useReferralInformationViewController = (props) => {
  const {
    data,
    uniqueId: _id,
    isCollapsible = true,
    isEditable = false,
    isCurrentDoctorReferee,
    isCancelled = false,
    handleCancelIconClick = () => {},
  } = props || {};
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { state } = useLocation();
  const { patient_data, patientDetails, fromTab } = state || {};
  const {
    relativesInformed = {},
    referringTo,
    referringDepartment,
    reasonForReferral,
  } = data || {};

  const { informedByDoctor, informedTo, informedOnDate, informedOnTime } =
    relativesInformed;
  const handleEditCrossReferral = (id) => {
    dispatch(setCurrentCrossReferralId(id));
    dispatch(setSingleCrossReferralData({ _id: id }));
    navigate("/ipd/patient-details/cross-referral", {
      state: {
        patient_data,
        patientDetails,
        isEditable: true,
        fromTab,
        activeCrossReferralId: id,
      },
    });
  };

  return {
    data,
    _id,
    isCollapsible,
    isEditable,
    isCurrentDoctorReferee,
    isCancelled,
    handleCancelIconClick,
    navigate,
    dispatch,
    patient_data,
    patientDetails,
    fromTab,
    relativesInformed,
    referringTo,
    referringDepartment,
    reasonForReferral,
    informedByDoctor,
    informedTo,
    informedOnDate,
    informedOnTime,
    handleEditCrossReferral,
  };
};

export default useReferralInformationViewController;
