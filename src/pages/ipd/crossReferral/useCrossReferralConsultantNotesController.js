/**
 * useCrossReferralConsultantNotesController: behaviour of the Cross Referral consultant response
 * form (route state incl. fullData, redux reads, selected consultant note, custom modules,
 * request data, effects, per-field Voice AI, field change, customisation, Snap Rx / Voice AI
 * digitisation, save with its toasts and navigation, main CTA lock, follow-up date, back
 * confirmation), shared by the legacy view (CrossReferralConsultantNotes.jsx) and the v2 view
 * (v2/crossref/editor/CrossReferralResponseEditorV2.jsx).
 * Moved VERBATIM from CrossReferralConsultantNotes.jsx lines 59-223, 445-557 and 634-636
 * (git HEAD 69d3d75dc). The follow-up DatePicker onChange (lines 408-416) became
 * handleFollowUpChange(fieldId, date) and the BackConfirmationModal onConfirm (lines 733-746)
 * became handleBackConfirm, same bodies.
 * Do not edit behaviour here. Presentation lives in the views.
 */
/* eslint-disable react-hooks/exhaustive-deps */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IPD } from "../../../utils/locale.js";
import { message } from "antd";
import { useDispatch } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import {
  getCustomization,
  updateCustomization,
} from "../../../redux/ipd/ipdSlice.js";
import { useSelector } from "react-redux";
import {
  resetCrossReferralForm,
  setCurrentCrossReferralId,
  updateCrossReferralData,
} from "../../../redux/ipd/crossReferralSlice.js";
import {
  getCrossReferralData,
  setSingleCrossReferralData,
  setCrossReferralConsultantNoteDetails,
  setCrossReferralFormDetails,
} from "../../../redux/ipd/crossReferralSlice.js";
import { isEmptyRichText } from "../../../utils/utils";
import useCrossReferralRequestData from "../../../hooks/useCrossReferralRequestData.js";
import useIpdCustomModules from "../../../hooks/useIpdCustomModules.js";
import { useVoiceAiRecordingComplete } from "../../../hooks/useVoiceAiRecordingComplete";
import useIpdVoiceSidebarDisplay from "../../../hooks/useIpdVoiceSidebarDisplay";
import usePatientContext from "../doctorAgent/stores/patientContext";
import useIpdVoiceFormApply from "../../../hooks/useIpdVoiceFormApply";
import { parseIpdVoiceRxResponse } from "../components/voiceNotes/ipdVoiceNotesUtils";
import { FOLLOW_UP_DISPLAY_FORMAT } from "./crossReferralFormHelpers";

const useCrossReferralConsultantNotesController = (props) => {
  const dispatch = useDispatch();
  const { state } = useLocation();
  const {
    patient_data,
    patientDetails,
    isEditable = true,
    fullData: { referralInformationData, id } = {},
    fromTab,
  } = state || {};
  const [isBackModalOpen, setIsBackModalOpen] = useState(false);
  const navigate = useNavigate();
  const [open, setOpen] = useState(true);
  const [showCustomisationDrawer, setShowCustomisationDrawer] = useState(false);
  const [activeAssistantPanel, setActiveAssistantPanel] = useState(null);
  const [isMainCtaSubmitting, setIsMainCtaSubmitting] = useState(false);
  const mainCtaLockRef = useRef(false);
  const { customization = {} } = useSelector((state) => state.ipd);
  const crossReferralState = useSelector((state) => state.crossReferral);
  const { crossReferralFormDetails, selectedConsultantNoteId } = useSelector(
    (state) => state.crossReferral
  );
  const initialValue = useMemo(
    () =>
      crossReferralFormDetails?.consultantNotesData?.[
        selectedConsultantNoteId
      ] || {},
    [crossReferralFormDetails?.consultantNotesData, selectedConsultantNoteId]
  );
  const crossReferralData = useSelector((state) => state.crossReferral);
  const { crossReferral = [] } = customization;
  const [modelData, setModelData] = useState(
    crossReferral.length > 0
      ? crossReferral
      : IPD.DEFAULT_CROSS_REFERRAL_FORM_STRUCTURE
  );
  const customModuleFormType = IPD.CUSTOM_MODULE_FORM_TYPES.crossReferral;
  const {
    customModuleContents,
    isCustomModuleSection,
    renderCustomModuleSection: renderCustomModuleComponent,
    renderCustomModulesFooter,
    hydrateFromSavedModules,
    serializeCustomModules,
    handleCustomModuleRenamed,
    handleCustomModuleDeleted,
    defaultCustomModulesForCustomization,
    sanitizeModelData,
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
    crossReferralFormDetails,
    customModuleContents,
    serializeCustomModules,
  });
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId: patientDetails?.details?.id,
    admissionId: patientDetails?.admissionId,
    isRichTextRequired: false,
  });

  useEffect(() => {
    if (
      id &&
      (!crossReferralFormDetails?.referralInformation?.referringTo ||
        !crossReferralFormDetails?.referralInformation?.referringDepartment)
    ) {
      dispatch(setCurrentCrossReferralId(id));
      dispatch(setSingleCrossReferralData({ _id: id }));
    }
  }, [
    id,
    crossReferralFormDetails?.referralInformation?.referringTo,
    crossReferralFormDetails?.referralInformation?.referringDepartment,
    crossReferralData,
  ]);

  useEffect(() => {
    if (crossReferral.length > 0) {
      setModelData(sanitizeModelData(crossReferral));
    }
  }, [crossReferral]);

  useEffect(() => {
    dispatch(getCustomization({ doctorId: patientDetails?.doctor?.id }));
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
  }, [patientDetails?.details?.id, patientDetails?.admissionId]);

  useEffect(() => {
    hydrateFromSavedModules(
      crossReferralState?.crossReferralFormDetails?.customModules || []
    );
  }, [
    crossReferralState?.crossReferralFormDetails?.customModules,
    hydrateFromSavedModules,
  ]);

  const handleAIRecordingComplete = useCallback(
    (fieldId, payload, callback) => {
      if (!fieldId) {
        callback?.();
        return;
      }
      submitVoiceAiRecording({
        payload,
        schemaKey: `CROSS_REFERRAL.consultantNotes.${fieldId}`,
        previousOutput: initialValue?.[fieldId],
        onSuccess: (updatedData) => {
          if (!isEmptyRichText(updatedData)) {
            dispatch(
              setCrossReferralConsultantNoteDetails({ [fieldId]: updatedData })
            );
          }
        },
        callback,
      });
    },
    [dispatch, initialValue, submitVoiceAiRecording]
  );

  const handleChange = (value, key) => {
    if (!isEditable) return;
    dispatch(setCrossReferralConsultantNoteDetails({ [key]: value }));
  };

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

  /* Follow up DatePicker onChange (CrossReferralConsultantNotes.jsx 366, 408-416). `date` is a dayjs or null. */
  const handleFollowUpChange = (fieldId, date) => {
    const dateDisplayFormat = FOLLOW_UP_DISPLAY_FORMAT;
    dispatch(
      setCrossReferralConsultantNoteDetails({
        [fieldId]: date
          ? date.format(dateDisplayFormat)
          : "",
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
      dispatch(setCrossReferralFormDetails(updatedReferral));
      const consultantNotesArr = updatedReferral.consultantNotes || [];
      if (
        Array.isArray(consultantNotesArr) &&
        consultantNotesArr[selectedConsultantNoteId]
      ) {
        dispatch(
          setCrossReferralConsultantNoteDetails(
            consultantNotesArr[selectedConsultantNoteId]
          )
        );
      }
    },
    [dispatch, selectedConsultantNoteId]
  );

  const onAddReferralClick = () => {
    dispatch(
      updateCrossReferralData({
        data: reqData,
        patientId: patientDetails?.details?.id,
        admissionId: patientDetails?.admissionId,
        _id: crossReferralState?.currentCrossReferralId || null,
      })
    ).then((res) => {
      if (res?.payload?.error) {
        message.warning(
          `${res.payload.error} - ${
            res.payload.message?.split("must")?.[0]
          } missing`
        );
        return;
      }
      dispatch(
        getCrossReferralData({
          patientId: patientDetails?.details?.id,
          admissionId: patientDetails?.admissionId,
          _id: crossReferralState.currentCrossReferralId,
        })
      );
      message.success("Cross Referral Consultant Notes Added Successfully");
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
    });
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

  const handleAIRecordingCompleteAgent = useCallback(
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

  const onMenuItemClick = (activeId) => {
    console.log("INTEL ==> activeId", activeId);
  };

  /* BackConfirmationModal onConfirm (CrossReferralConsultantNotes.jsx 733-746). */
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
    referralInformationData,
    id,
    fromTab,
    isBackModalOpen,
    setIsBackModalOpen,
    navigate,
    open,
    setOpen,
    showCustomisationDrawer,
    setShowCustomisationDrawer,
    activeAssistantPanel,
    setActiveAssistantPanel,
    isMainCtaSubmitting,
    setIsMainCtaSubmitting,
    mainCtaLockRef,
    customization,
    crossReferralState,
    crossReferralFormDetails,
    selectedConsultantNoteId,
    initialValue,
    crossReferralData,
    crossReferral,
    modelData,
    setModelData,
    customModuleFormType,
    customModuleContents,
    isCustomModuleSection,
    renderCustomModuleComponent,
    renderCustomModulesFooter,
    hydrateFromSavedModules,
    serializeCustomModules,
    handleCustomModuleRenamed,
    handleCustomModuleDeleted,
    defaultCustomModulesForCustomization,
    sanitizeModelData,
    reqData,
    submitVoiceAiRecording,
    handleAIRecordingComplete,
    handleChange,
    handleDefaultClick,
    handleFollowUpChange,
    handleSaveCustomization,
    onCopyToForm,
    onCopySectionToForm,
    copyTrigger,
    voiceSidebarProps,
    isVoiceSidebarVisible,
    handleDigitizationSuccess,
    onAddReferralClick,
    handleMainCtaClick,
    handleAIRecordingCompleteAgent,
    onMenuItemClick,
    handleBackConfirm,
  };
};

export default useCrossReferralConsultantNotesController;
