/**
 * useReferralInformationController: behaviour of the Referral Information section of the Cross
 * Referral request form (redux reads, lookups, admitting-doctor prefill, Voice AI for the reason,
 * every field change handler), shared by the legacy view (ReferralInformation.jsx) and the v2 view
 * (v2/crossref/editor/ReferralInformationSectionV2.jsx).
 * Moved VERBATIM from ReferralInformation.jsx lines 23-95 (state, selectors, effects, Voice AI)
 * and the inline field handlers at lines 144-180 (informed to), 230-256 (referring to),
 * 275-311 (informed by + doctor search), 333-365 (referring department), 384-394 (informed on
 * time), 499-517 (referral / informed on date), 426-433 (reason change) and 450-452 (reason
 * erase) (git HEAD 69d3d75dc). Each inline handler became a named function with the same body.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { setCrossReferralInformationDetails } from "../../../redux/ipd/crossReferralSlice";
import { fetchFilters } from "../../../redux/ipd/inPatientsSlice";
import { isEmptyRichText } from "../../../utils/utils";
import { doctorDepartmentRoles } from "../../../redux/ipd/ipdSlice";
import { useLocation } from "react-router-dom";
import { useVoiceAiRecordingComplete } from "../../../hooks/useVoiceAiRecordingComplete";
import { INFORMED_TIME_FORMAT, REFERRAL_DATE_DISPLAY_FORMAT } from "./crossReferralFormHelpers";

const useReferralInformationController = (props) => {
  const { isEditable = true, sectionData } = props || {};
  const { crossReferralFormDetails } = useSelector(
    (state) => state.crossReferral
  );
  const { state } = useLocation();
  const { patientDetails } = state || {};
  const { filters } = useSelector((state) => state.inPatients);
  const { doctorDepartmentRoles: departmentRolesData } = useSelector(
    (state) => state.ipd
  );
  const doctorsList = filters?.doctor || [];
  const initialValue = useMemo(
    () =>
      crossReferralFormDetails?.referralInformation || {
        relativesInformed: {},
      },
    [crossReferralFormDetails?.referralInformation]
  );
  const dispatch = useDispatch();
  const [autoFillTextToAppend, setAutoFillTextToAppend] = useState([]);
  const [selectedDepartment, setSelectedDepartment] = useState(null);
  const admittingDoctorId = patientDetails?.doctor?.id;
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId: patientDetails?.details?.id,
    admissionId: patientDetails?.admissionId,
  });

  useEffect(() => {
    dispatch(fetchFilters({ field: "doctor" }));
    dispatch(doctorDepartmentRoles());
  }, [dispatch]);

  useEffect(() => {
    const admittingDoctorId = patientDetails?.doctor?.id;
    const selectedDoctor = initialValue?.relativesInformed?.informedByDoctor;
    if (!admittingDoctorId || selectedDoctor) return;

    const matchedDoctor = (doctorsList || []).find((doctor) => {
      const doctorId =
        doctor?.id ?? doctor?.doctorId ?? doctor?.um_id ?? doctor?._id;
      return doctorId && String(doctorId) === String(admittingDoctorId);
    });

    if (matchedDoctor) {
      dispatch(
        setCrossReferralInformationDetails({
          ...initialValue,
          relativesInformed: {
            ...(initialValue?.relativesInformed || {}),
            informedByDoctor: matchedDoctor,
          },
        })
      );
    }
  }, [dispatch, doctorsList, initialValue, patientDetails?.doctor?.id]);

  const handleAIRecordingComplete = (payload, callback) =>
    submitVoiceAiRecording({
      payload,
      schemaKey: "CROSS_REFERRAL.referralInformation.reasonForReferral",
      previousOutput: initialValue?.reasonForReferral,
      onSuccess: (updatedData) => {
        if (!isEmptyRichText(updatedData)) {
          dispatch(
            setCrossReferralInformationDetails({
              ...initialValue,
              reasonForReferral: updatedData,
            })
          );
        }
      },
      callback,
    });

  /* Informed To (ReferralInformation.jsx 144-180). */
  const handleInformedToChange = (value, option) => {
    if (!value) {
      dispatch(
        setCrossReferralInformationDetails({
          ...initialValue,
          relativesInformed: {
            ...(initialValue?.relativesInformed || {}),
            informedTo: null,
          },
        })
      );
      return;
    }

    try {
      const parsed = option?.key ? JSON.parse(option.key) : null;
      dispatch(
        setCrossReferralInformationDetails({
          ...initialValue,
          relativesInformed: {
            ...(initialValue?.relativesInformed || {}),
            informedTo: parsed?.role || value,
          },
        })
      );
    } catch (e) {
      dispatch(
        setCrossReferralInformationDetails({
          ...initialValue,
          relativesInformed: {
            ...(initialValue?.relativesInformed || {}),
            informedTo: value,
          },
        })
      );
    }
  };

  /* Referring To (ReferralInformation.jsx 230-256). */
  const handleReferringToChange = (value, option) => {
    if (!value) {
      dispatch(
        setCrossReferralInformationDetails({
          ...initialValue,
          referringTo: null,
        })
      );
      return;
    }

    try {
      const parsed = option?.key ? JSON.parse(option.key) : null;
      dispatch(
        setCrossReferralInformationDetails({
          ...initialValue,
          referringTo: parsed,
        })
      );
    } catch (e) {
      dispatch(
        setCrossReferralInformationDetails({
          ...initialValue,
        })
      );
    }
  };

  /* Informed By doctor search (ReferralInformation.jsx 275-277). */
  const handleInformedBySearch = (q) =>
    dispatch(fetchFilters({ field: "doctor", search: q }));

  /* Informed By (ReferralInformation.jsx 279-311). */
  const handleInformedByChange = (value, option) => {
    if (!value) {
      dispatch(
        setCrossReferralInformationDetails({
          ...initialValue,
          relativesInformed: {
            ...(initialValue?.relativesInformed || {}),
            informedByDoctor: null,
          },
        })
      );
      return;
    }

    try {
      const parsed = option?.key ? JSON.parse(option.key) : null;
      dispatch(
        setCrossReferralInformationDetails({
          ...initialValue,
          relativesInformed: {
            ...(initialValue?.relativesInformed || {}),
            informedByDoctor: parsed,
          },
        })
      );
    } catch (e) {
      dispatch(
        setCrossReferralInformationDetails({
          ...initialValue,
        })
      );
    }
  };

  /* Referring Department (ReferralInformation.jsx 333-365). */
  const handleReferringDepartmentChange = (value, option) => {
    if (value === undefined || value === null) {
      setSelectedDepartment(null);
      dispatch(
        setCrossReferralInformationDetails({
          ...initialValue,
          referringDepartment: "",
          referringTo: "", // Clear doctor when department is cleared
        })
      );
      return;
    }
    try {
      const parsed = option?.key ? JSON.parse(option.key) : null;
      setSelectedDepartment(parsed);
      dispatch(
        setCrossReferralInformationDetails({
          ...initialValue,
          referringDepartment: parsed?.department || value,
          referringTo: "", // Clear doctor when department changes
        })
      );
    } catch (e) {
      setSelectedDepartment(null);
      dispatch(
        setCrossReferralInformationDetails({
          ...initialValue,
          referringDepartment: value,
          referringTo: "", // Clear doctor when department changes
        })
      );
    }
  };

  /* Informed On Time (ReferralInformation.jsx 371, 384-394). `time` is a dayjs or null. */
  const handleInformedTimeChange = (time) => {
    const timeFormat = INFORMED_TIME_FORMAT;
    dispatch(
      setCrossReferralInformationDetails({
        ...initialValue,
        relativesInformed: {
          ...initialValue?.relativesInformed,
          informedOnTime: time ? time.format(timeFormat) : "",
        },
      })
    );
  };

  /* Referral Date / Informed On Date (ReferralInformation.jsx 463, 480, 499-517). `date` is a dayjs or null. */
  const handleDateChange = (data, date) => {
    const dateDisplayFormat = REFERRAL_DATE_DISPLAY_FORMAT;
    const isRelative = data?.id === "informedOnDate";
    dispatch(
      setCrossReferralInformationDetails({
        ...initialValue,
        ...(isRelative
          ? {
              relativesInformed: {
                ...initialValue?.relativesInformed,
                informedOnDate: date
                  ? date.format(dateDisplayFormat)
                  : "",
              },
            }
          : {
              [data?.id]: date ? date.format(dateDisplayFormat) : "",
            }),
      })
    );
  };

  /* Reason for Referral change (ReferralInformation.jsx 426-433). */
  const handleReasonChange = (data) =>
    dispatch(
      setCrossReferralInformationDetails({
        ...initialValue,
        reasonForReferral: data,
      })
    );

  /* Reason for Referral erase (ReferralInformation.jsx 450-452). */
  const handleReasonErase = () => {
    setAutoFillTextToAppend(["clear"]);
  };

  return {
    isEditable,
    sectionData,
    crossReferralFormDetails,
    state,
    patientDetails,
    filters,
    departmentRolesData,
    doctorsList,
    initialValue,
    dispatch,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    selectedDepartment,
    setSelectedDepartment,
    admittingDoctorId,
    submitVoiceAiRecording,
    handleAIRecordingComplete,
    handleInformedToChange,
    handleReferringToChange,
    handleInformedBySearch,
    handleInformedByChange,
    handleReferringDepartmentChange,
    handleInformedTimeChange,
    handleDateChange,
    handleReasonChange,
    handleReasonErase,
  };
};

export default useReferralInformationController;
