/**
 * useCrossReferralController: behaviour of the Cross Referral request form (route state, redux
 * reads, custom modules, request data, effects, customisation, Voice AI / Snap Rx digitisation,
 * save with its toasts and navigation, main CTA lock, filled-by date / time / period, back
 * confirmation), shared by the legacy view (CrossReferral.jsx) and the v2 view
 * (v2/crossref/editor/CrossReferralEditorV2.jsx).
 * Moved VERBATIM from CrossReferral.jsx lines 44-156, 178-303 and 371-373 (git HEAD 69d3d75dc).
 * The BackConfirmationModal onConfirm body (lines 506-519) became handleBackConfirm, same body.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { IPD } from "../../../utils/locale.js";
import { message } from "antd";
import { useDispatch } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import {
  getCustomization,
  updateCustomization,
} from "../../../redux/ipd/ipdSlice.js";
import useIpdCustomModules from "../../../hooks/useIpdCustomModules";
import {
  resetCrossReferralForm,
  updateCrossReferralData,
  setCrossReferralFormDetails,
} from "../../../redux/ipd/crossReferralSlice.js";
import {
  getCrossReferralData,
  setSingleCrossReferralData,
} from "../../../redux/ipd/crossReferralSlice.js";
import dayjs from "dayjs";
import { errorMessage } from "../../../utils/utils.js";
import { useSelector } from "react-redux";
import useCrossReferralRequestData from "../../../hooks/useCrossReferralRequestData.js";
import { useVoiceAiRecordingComplete } from "../../../hooks/useVoiceAiRecordingComplete";
import useIpdVoiceSidebarDisplay from "../../../hooks/useIpdVoiceSidebarDisplay";
import usePatientContext from "../doctorAgent/stores/patientContext";
import useIpdVoiceFormApply from "../../../hooks/useIpdVoiceFormApply";
import { parseIpdVoiceRxResponse } from "../components/voiceNotes/ipdVoiceNotesUtils";

const useCrossReferralController = (props) => {
  const dispatch = useDispatch();
  const { state } = useLocation();
  const {
    patient_data,
    patientDetails,
    isEditable = true,
    fromTab,
  } = state || {};
  const [isBackModalOpen, setIsBackModalOpen] = useState(false);
  const navigate = useNavigate();
  const [open, setOpen] = useState(true);
  const [showCustomisationDrawer, setShowCustomisationDrawer] = useState(false);
  const [isMainCtaSubmitting, setIsMainCtaSubmitting] = useState(false);
  const mainCtaLockRef = useRef(false);
  const [filledDate, setFilledDate] = useState(new Date());
  const [filledAtTime, setFilledAtTime] = useState(new Date());
  const [selectedTimePeriod, setSelectedTimePeriod] = useState("Morning");
  const [activeAssistantPanel, setActiveAssistantPanel] = useState(null);

  const customModuleFormType = IPD.CUSTOM_MODULE_FORM_TYPES.crossReferral;
  const { customization = {} } = useSelector((state) => state.ipd);
  const crossReferralState = useSelector((state) => state.crossReferral);
  const crossReferralData = useSelector((state) => state.crossReferral);
  const { profile } = useSelector((state) => state.doctors);
  const { crossReferral = [] } = customization;
  const [modelData, setModelData] = useState(
    crossReferral.length > 0
      ? crossReferral
      : IPD.DEFAULT_CROSS_REFERRAL_FORM_STRUCTURE
  );

  const {
    customModuleContents,
    hydrateFromSavedModules,
    serializeCustomModules,
    handleCustomModuleRenamed,
    handleCustomModuleDeleted,
    defaultCustomModulesForCustomization,
  } = useIpdCustomModules({
    formType: customModuleFormType,
    customizationKey: customModuleFormType,
    modelData,
    setModelData,
    admissionId: patientDetails?.admissionId,
    patientId: patientDetails?.details?.id,
    patientData: patient_data,
    isEditable,
  });
  const reqData = useCrossReferralRequestData({
    crossReferralFormDetails: crossReferralState.crossReferralFormDetails,
    customModuleContents,
    serializeCustomModules,
  });
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId: patientDetails?.details?.id,
    admissionId: patientDetails?.admissionId,
    isRichTextRequired: false,
  });

  useEffect(() => {
    dispatch(getCustomization({ doctorId: patientDetails?.doctor?.id }));

    // Only fetch Cross Referral data if we have the required patient details
    if (patientDetails?.details?.id && patientDetails?.admissionId) {
      dispatch(
        getCrossReferralData({
          patientId: patientDetails.details.id,
          admissionId: patientDetails.admissionId,
        })
      ).then((res) => {
        if (crossReferralData.currentCrossReferralId) {
          dispatch(
            setSingleCrossReferralData({
              _id: crossReferralData.currentCrossReferralId,
            })
          );
        }
      });
    }
  }, [
    crossReferralData.currentCrossReferralId,
    dispatch,
    patientDetails?.admissionId,
    patientDetails?.details?.id,
  ]);

  useEffect(() => {
    hydrateFromSavedModules(
      crossReferralState?.crossReferralFormDetails?.customModules || []
    );
  }, [
    crossReferralState?.crossReferralFormDetails?.customModules,
    hydrateFromSavedModules,
  ]);

  const handleDefaultClick = () => {
    const defaultModules = [
      ...IPD.DEFAULT_CROSS_REFERRAL_FORM_STRUCTURE,
      ...defaultCustomModulesForCustomization,
    ];
    setModelData(defaultModules);
    setShowCustomisationDrawer(false);
    const newData = {
      ...customization,
      crossReferral: defaultModules,
    };
    dispatch(
      updateCustomization({
        doctorId: patientDetails?.doctor?.id,
        customization: newData,
      })
    );
  };

  const handleSaveCustomization = () => {
    setShowCustomisationDrawer(false);
    const newData = { ...customization, crossReferral: [...modelData] };
    dispatch(
      updateCustomization({
        doctorId: patientDetails?.doctor?.id,
        customization: newData,
      })
    );
  };

  const { onCopyToForm, onCopySectionToForm } = useIpdVoiceFormApply({
    formType: customModuleFormType,
    enabled: isEditable,
  });

  const copyTrigger = usePatientContext((s) => s.copyTrigger);
  const { voiceSidebarProps, isVoiceSidebarVisible } = useIpdVoiceSidebarDisplay({
    patientUniqueId: patientDetails?.details?.id,
    modules: modelData,
    formType: customModuleFormType,
    onCopyToForm,
    onCopySectionToForm,
    refreshKey: copyTrigger,
  });

  const handleDigitizationSuccess = useCallback(
    (digitizedData) => {
      const updatedReferral = digitizedData?.crossReferral || digitizedData;
      if (!updatedReferral) return;
      const normalizedReferral = { ...updatedReferral };
      const referralDate =
        updatedReferral?.referralInformation?.referralDate || null;
      if (referralDate) {
        const parsed = dayjs(referralDate);
        if (parsed.isValid()) {
          normalizedReferral.referralInformation = {
            ...(updatedReferral.referralInformation || {}),
            referralDate: parsed.format("D MMM YYYY"),
          };
        }
      }

      dispatch(setCrossReferralFormDetails(normalizedReferral));
    },
    [dispatch]
  );

  const handleAIRecordingComplete = useCallback(
    (payload, callback) =>
      submitVoiceAiRecording({
        payload,
        schemaKey: "CROSS_REFERRAL",
        previousOutput: reqData,
        parseResponse: (response) =>
          parseIpdVoiceRxResponse(response, customModuleFormType),
        onSuccess: handleDigitizationSuccess,
        callback,
        fallbackToTranscription: false,
      }),
    [handleDigitizationSuccess, reqData, submitVoiceAiRecording]
  );

  const onAddReferralClick = async () => {
    const response = await dispatch(
      updateCrossReferralData({
        data: reqData,
        patientId: patientDetails?.details?.id,
        admissionId: patientDetails?.admissionId,
        _id: crossReferralState?.currentCrossReferralId || null,
      })
    );
    if (response.meta.requestStatus === "fulfilled") {
      try {
        if (response?.payload?.error) {
          if (response.payload.message?.split("must")?.[0]) {
            message.warning(`Please fill all the fields before saving`);
          } else {
            message.warning(`Something went wrong, Please try again.`);
          }
          return;
        }
        dispatch(
          getCrossReferralData({
            patientId: patientDetails?.details?.id,
            admissionId: patientDetails?.admissionId,
            _id: crossReferralState.currentCrossReferralId,
          })
        );
        message.success("Cross Referral Added Successfully");
        navigate("/ipd/patient-details", {
          state: {
            isEditable: false,
            patient_data: patient_data,
            patientDetails,
            activeTab: "crossReferral",
            fromTab,
          },
          replace: true,
        });
      } catch (err) {
        errorMessage(response?.error);
      }
    } else {
      errorMessage(response?.error);
    }
  };

  const handleMainCtaClick = async (...args) => {
    if (mainCtaLockRef.current) return;
    mainCtaLockRef.current = true;
    setIsMainCtaSubmitting(true);
    try {
      const result = onAddReferralClick?.(...args);
      if (result && typeof result.then === "function") {
        await result;
      }
    } finally {
      mainCtaLockRef.current = false;
      setIsMainCtaSubmitting(false);
    }
  };

  const handleTimePeriodChange = (value) => {
    setSelectedTimePeriod(value);
  };

  const onMenuItemClick = (activeId) => {
    console.log("INTEL ==> activeId", activeId);
  };

  /* BackConfirmationModal onConfirm (CrossReferral.jsx 506-519). */
  const handleBackConfirm = () => {
    setIsBackModalOpen(false);
    navigate(`/ipd/patient-details`, {
      state: {
        ...state,
        activeTab: "crossReferral",
        isEditable: false,
        fromTab,
      },
      replace: true,
    });
    dispatch(resetCrossReferralForm());
    setOpen(false);
  };

  return {
    props,
    dispatch,
    state,
    patient_data,
    patientDetails,
    isEditable,
    fromTab,
    isBackModalOpen,
    setIsBackModalOpen,
    navigate,
    open,
    setOpen,
    showCustomisationDrawer,
    setShowCustomisationDrawer,
    isMainCtaSubmitting,
    setIsMainCtaSubmitting,
    mainCtaLockRef,
    filledDate,
    setFilledDate,
    filledAtTime,
    setFilledAtTime,
    selectedTimePeriod,
    setSelectedTimePeriod,
    activeAssistantPanel,
    setActiveAssistantPanel,
    customModuleFormType,
    customization,
    crossReferralState,
    crossReferralData,
    profile,
    crossReferral,
    modelData,
    setModelData,
    customModuleContents,
    hydrateFromSavedModules,
    serializeCustomModules,
    handleCustomModuleRenamed,
    handleCustomModuleDeleted,
    defaultCustomModulesForCustomization,
    reqData,
    submitVoiceAiRecording,
    handleDefaultClick,
    handleSaveCustomization,
    onCopyToForm,
    onCopySectionToForm,
    copyTrigger,
    voiceSidebarProps,
    isVoiceSidebarVisible,
    handleDigitizationSuccess,
    handleAIRecordingComplete,
    onAddReferralClick,
    handleMainCtaClick,
    handleTimePeriodChange,
    onMenuItemClick,
    handleBackConfirm,
  };
};

export default useCrossReferralController;
