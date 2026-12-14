/**
 * useOtNotesController: behaviour of the OT Notes editor page, shared by the legacy view
 * (OtNotes.jsx) and the v2 view (v2/ot/editor/OtNotesEditorV2.jsx).
 * Moved VERBATIM from OtNotes.jsx lines 79-632 (git HEAD 69d3d75dc): route state, redux reads,
 * customisation, custom modules, request data, effects, required-field check, GenX OT request,
 * save with its toasts and navigation, main CTA lock, Voice AI / Snap Rx digitisation, voice form
 * apply. The JSX inline bodies moved here unchanged as named handlers:
 *   handleAutoFill      LayoutWithMenu onAutoFill (lines 763-771)
 *   handleBackConfirm   BackConfirmationModal onConfirm (lines 841-854)
 *   onMenuItemClick     lines 704-706
 * otNoteHasTypedData moved to otNotesHelpers.js.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IPD } from "../../../utils/locale.js";
import { message } from "antd";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import {
  getCustomization,
  updateCustomization,
} from "../../../redux/ipd/ipdSlice.js";
import useIpdCustomModules from "../../../hooks/useIpdCustomModules";
import {
  getOtNotesData,
  resetOtNotesForm,
  setCurrentOtNoteId,
  setSingleOtNotesData,
  updateOtNotesData,
  setSurgeryProcedureName,
  setAnaesthesiaType,
  setSurgeryDate,
  setSurgeryStartTime,
  setSurgeryEndTime,
  setDiagnosis,
  setSurgeryTeam,
  setOperativeNotes,
  setIntraOperativeNotes,
  setPostOperativeNotes,
} from "../../../redux/ipd/otNotesSlice.js";
import dayjs from "dayjs";
import {
  errorMessage,
  isGenxIntegratedIpdHospital,
  getGenxAccessTokenData,
} from "../../../utils/utils.js";
import ApiIpdService, {
  normalizeRemarksToPlainText,
} from "../../../api/services/ipd/ipdService.js";
import useOtNotesRequestData from "../../../hooks/useOtNotesRequestData.js";
import { useVoiceAiRecordingComplete } from "../../../hooks/useVoiceAiRecordingComplete";
import useIpdVoiceSidebarDisplay from "../../../hooks/useIpdVoiceSidebarDisplay";
import usePatientContext from "../doctorAgent/stores/patientContext";
import useIpdVoiceFormApply from "../../../hooks/useIpdVoiceFormApply";
import { parseIpdVoiceRxResponse } from "../components/voiceNotes/ipdVoiceNotesUtils";
import { fetchFilters } from "../../../redux/ipd/inPatientsSlice.js";
import { otNoteHasTypedData } from "./otNotesHelpers";

export default function useOtNotesController(props) {
  const { hideLayoutWithMenu = false, isEditable: isEditableProp = true } =
    props;
  const dispatch = useDispatch();
  const { state } = useLocation();
  const {
    patient_data = {},
    patientDetails = {},
    isEditable: isEditableState = true,
    isNew = false,
    fromDischargeSummary = false,
    activeOtNoteId,
    fromTab,
  } = state || {};
  const isEditable = isEditableProp && isEditableState;
  const [isBackModalOpen, setIsBackModalOpen] = useState(false);
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [open, setOpen] = useState(true);
  const [showCustomisationDrawer, setShowCustomisationDrawer] = useState(false);
  const [activeAssistantPanel, setActiveAssistantPanel] = useState(null);
  const [isMainCtaSubmitting, setIsMainCtaSubmitting] = useState(false);
  const mainCtaLockRef = useRef(false);
  const requiredSurgeryDetailsFields = [
    { key: "procedureName", label: "Surgery/Procedure Name" },
    { key: "surgeryDate", label: "Surgery Date" },
    { key: "surgeryStartTime", label: "Surgery Start Time" },
    { key: "surgeryEndTime", label: "Surgery End Time" },
  ];
  const { customization = {} } = useSelector((state) => state.ipd);
  const otNotesState = useSelector((state) => state.otNotes);
  const otNotesData = useSelector((state) => state.otNotes);
  const { otNotes = [] } = customization;
  const [modelData, setModelData] = useState(
    otNotes.length > 0 ? otNotes : IPD.DEFAULT_OT_NOTES_FORM_STRUCTURE
  );
  const { profile } = useSelector((state) => state.doctors);
  const [filledDate, setFilledDate] = useState(new Date());
  const [filledAtTime, setFilledAtTime] = useState(new Date());
  const [selectedTimePeriod, setSelectedTimePeriod] = useState("Morning");
  const customModuleFormType = IPD.CUSTOM_MODULE_FORM_TYPES.otNotes;
  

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
    sanitizeModelData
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

  const reqData = useOtNotesRequestData({
    filledDate,
    filledAtTime,
    otNotesState,
    serializeCustomModules,
    customModuleContents,
  });
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId: patientDetails?.details?.id,
    admissionId: patientDetails?.admissionId,
    isRichTextRequired: false,
  });

  const handleTimePeriodChange = (value) => {
    setSelectedTimePeriod(value);
  };

  useEffect(() => {
    dispatch(fetchFilters({ field: "ward" }));
  }, []);

  useEffect(() => {
    if (
      !patient_data ||
      !patientDetails?.details?.id ||
      !patientDetails?.admissionId
    ) {
      navigate(-1);
      return;
    }
  }, [patient_data, patientDetails?.details?.id, patientDetails?.admissionId]);

  useEffect(() => {
    if (otNotes.length > 0) {
      setModelData(sanitizeModelData(otNotes));
    }
  }, [otNotes]);

  // useEffect(() => {
  //   const { date, time } = otNotesState?.otNotesData || {};
  //   if (date && time) {
  //     setFilledDate(new Date(date));
  //     setFilledAtTime(new Date(time));
  //   }
  // }, [otNotesState?.otNotesData]);

  useEffect(() => {
    if (isNew) {
      dispatch(setCurrentOtNoteId(null));
    }
  }, [isNew]);

  useEffect(() => {
    dispatch(getCustomization({ doctorId: patientDetails?.doctor?.id }));

    // Only fetch OT Notes data if we have the required patient details
    if (patientDetails?.details?.id && patientDetails?.admissionId) {
      dispatch(
        getOtNotesData({
          patientId: patientDetails.details.id,
          admissionId: patientDetails.admissionId,
        })
      ).then((res) => {
        const activeId = activeOtNoteId || otNotesData.currentOtNoteId;
        if (activeId) {
          dispatch(setCurrentOtNoteId(activeId));
          dispatch(setSingleOtNotesData({ _id: activeId }));
        }
      });
    }
  }, [patientDetails?.details?.id, patientDetails?.admissionId]);

  useEffect(() => {
    const otNotesArray = Array.isArray(otNotesState?.otNotesData)
      ? otNotesState.otNotesData
      : [];

    const currentNote = otNotesArray.find(
      (note) => note._id === otNotesState.currentOtNoteId
    );

    hydrateFromSavedModules(currentNote?.otNotes?.customModules || []);
  }, [
    hydrateFromSavedModules,
    otNotesState?.currentOtNoteId,
    otNotesState?.otNotesData,
  ]);

  const autofillOtSource = useMemo(() => {
    const list = Array.isArray(otNotesState?.otNotesData) ? otNotesState.otNotesData : [];
    return list.reduce(
      (found, row) => (otNoteHasTypedData(row) ? row : found),
      null
    );
  }, [otNotesState?.otNotesData]);

  const handleDefaultClick = () => {
    const defaultModules = [
      ...IPD.DEFAULT_OT_NOTES_FORM_STRUCTURE,
      ...defaultCustomModulesForCustomization,
    ];
    setModelData(defaultModules);
    setShowCustomisationDrawer(false);
    const newData = {
      ...customization,
      otNotes: defaultModules,
    };
    dispatch(updateCustomization({ doctorId: patientDetails?.doctor?.id, customization: newData }));
  };

  const handleSaveCustomization = () => {
    setShowCustomisationDrawer(false);
    const newData = { ...customization, otNotes: [...modelData] };
    dispatch(updateCustomization({ doctorId: patientDetails?.doctor?.id, customization: newData }));
  };

  const getMissingRequiredFields = () => {
    const { surgeryDetails = {} } = otNotesState || {};
    const isValueMissing = (value) => {
      if (Array.isArray(value)) {
        if (value.length === 0) return true;
        return value.every((item) => {
          if (typeof item === "string") return !item.trim();
          if (item && typeof item === "object") return Object.keys(item).length === 0;
          return !item;
        });
      }
      if (typeof value === "string") return !value.trim();
      return value === undefined || value === null || value === "";
    };

    const missing = requiredSurgeryDetailsFields
      .filter(({ key }) => {
        const value = surgeryDetails?.[key];
        return isValueMissing(value);
      })
      .map(({ label }) => label);

    // Primary Surgeon (Surgery Team) is required too.
    const primarySurgeon = otNotesState?.surgeryTeam?.primarySurgeon;
    if (isValueMissing(primarySurgeon)) {
      missing.push("Primary Surgeon");
    }

    return missing;
  };

  /**
   * GenX (Zydus/MAHE) — after the OT note saves, raise an OT request on the GenX side carrying
   * the selected Surgery Classification/Grade lookUpIds. Non-blocking: a failure here must not
   * undo or block the already-saved OT note.
   */
  const submitGenxOtRequest = async (savePayload) => {
    if (!isGenxIntegratedIpdHospital()) return;
    const surgeryDetails = otNotesState?.surgeryDetails || {};
    const surgeryClassificationId =
      surgeryDetails.surgeryClassification?.lookUpId;
    const surgeryGradeId = surgeryDetails.surgeryGrade?.lookUpId;
    if (!surgeryClassificationId || !surgeryGradeId) return;

    // Resolve the saved note id — for an existing note it's the current id; for a newly
    // created one, pull it from the save response (single note or refreshed list).
    const payloadList = Array.isArray(savePayload)
      ? savePayload
      : Array.isArray(savePayload?.data)
      ? savePayload.data
      : [];
    const newestNote = payloadList.reduce(
      (latest, note) =>
        !latest ||
        new Date(note?.createdAt || 0) > new Date(latest?.createdAt || 0)
          ? note
          : latest,
      null
    );
    const otNotesId =
      otNotesState?.currentOtNoteId ||
      savePayload?._id ||
      savePayload?.data?._id ||
      newestNote?._id ||
      null;

    // serviceId — the first selected surgery's id, looked up by name. For Zydus the options
    // come from the GenX service master, so serviceMasterId is the id the OT request needs.
    const selectedNames = Array.isArray(surgeryDetails.procedureName)
      ? surgeryDetails.procedureName
      : [surgeryDetails.procedureName].filter(Boolean);
    const matchedSurgery = (otNotesState?.surgeryProcedureOptions || []).find(
      (item) => selectedNames.includes(item?.name)
    );
    const serviceId =
      surgeryDetails.genxService?.serviceMasterId ??
      matchedSurgery?.serviceMasterId ??
      matchedSurgery?.id ??
      matchedSurgery?.masterId ??
      undefined;

    // Primary surgeon — the GenX employee picked in Surgery Team; the OT request's
    // primarySurgeonEmpNo carries the empNo (e.g. "EMPOO87"). Falls back to the logged-in
    // GenX user when no surgeon is selected.
    const primarySurgeonSelection = Array.isArray(
      otNotesState?.surgeryTeam?.primarySurgeon
    )
      ? otNotesState.surgeryTeam.primarySurgeon[0]
      : null;
    const genxClaims = getGenxAccessTokenData();
    const primarySurgeonEmpNo = primarySurgeonSelection?.empNo
      ? String(primarySurgeonSelection.empNo)
      : genxClaims?.username || genxClaims?.sub;
    const preferredDate = surgeryDetails.surgeryDate
      ? dayjs(surgeryDetails.surgeryDate, "D MMM YYYY").format("YYYY-MM-DD")
      : undefined;
    const preferredTime = surgeryDetails.surgeryStartTime
      ? dayjs(surgeryDetails.surgeryStartTime, "h:mm A").format("HH:mm")
      : undefined;

    try {
      await ApiIpdService.createGenxOtRequest({
        otNotesId,
        admissionId: String(patientDetails?.admissionId ?? ""),
        serviceId: serviceId !== undefined ? String(serviceId) : undefined,
        primarySurgeonEmpNo,
        preferredDate,
        preferredTime,
        surgeryClassificationId: String(surgeryClassificationId),
        surgeryGradeId: String(surgeryGradeId),
        // Whatever the Diagnosis rich-text holds, flattened to plain text.
        remarks: normalizeRemarksToPlainText(surgeryDetails.diagnosis),
      });
    } catch (error) {
      console.error("GenX OT request failed:", error);
      message.warning(
        "OT Notes saved, but the OT request could not be raised. Please try again."
      );
    }
  };

  const onSaveOtNotesClick = async () => {
    const missingFields = getMissingRequiredFields();
    if (missingFields.length) {
      message.warning(
        `Please fill the required fields: ${missingFields.join(", ")}`
      );
      return;
    }

    const response = await dispatch(
      updateOtNotesData({
        data: reqData,
        patientId: patientDetails?.details?.id,
        admissionId: patientDetails?.admissionId,
        _id: otNotesState?.currentOtNoteId || null,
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
        await submitGenxOtRequest(response?.payload);
        dispatch(
          getOtNotesData({
            patientId: patientDetails?.details?.id,
            admissionId: patientDetails?.admissionId,
            _id: otNotesState.currentOtNoteId,
          })
        );
        if (fromDischargeSummary) {
          navigate(-1, {
            state: {
              patient_data,
              patientDetails,
              isEditable: true,
              activeTab: "dischargeSummary",
            },
            replace: true,
          });
          return;
        }
        navigate("/ipd/patient-details", {
          state: {
            isEditable: false,
            patient_data: patient_data,
            patientDetails,
            fromTab,
            activeTab: "otNotes",
          },
          replace: true,
        });
      } catch (error) {
        console.error("OT Notes update api failed:", error);
        setIsLoading(false);
      }
    } else {
      errorMessage(response?.error);
      // message.error("Failed to save OT Notes. Please try again.");
      setIsLoading(false);
    }
  };

  const handleMainCtaClick = async (...args) => {
    if (mainCtaLockRef.current) return;
    mainCtaLockRef.current = true;
    setIsMainCtaSubmitting(true);
    try {
      const result = onSaveOtNotesClick?.(...args);
      if (result && typeof result.then === "function") {
        await result;
      }
    } finally {
      mainCtaLockRef.current = false;
      setIsMainCtaSubmitting(false);
    }
  };

  const handleDigitizationSuccess = useCallback(
    (digitizedData) => {
      const updatedNotes = digitizedData?.otNotes || digitizedData;
      if (!updatedNotes) return;
      if (updatedNotes?.surgeryDetails) {
        const sd = updatedNotes.surgeryDetails;
        if (sd.procedureName !== undefined)
          dispatch(setSurgeryProcedureName(sd.procedureName));
        if (sd.anaesthesiaType !== undefined)
          dispatch(setAnaesthesiaType(sd.anaesthesiaType));
        if (sd.surgeryDate !== undefined)
          dispatch(setSurgeryDate(sd.surgeryDate));
        if (sd.surgeryStartTime !== undefined)
          dispatch(setSurgeryStartTime(sd.surgeryStartTime));
        if (sd.surgeryEndTime !== undefined)
          dispatch(setSurgeryEndTime(sd.surgeryEndTime));
        if (sd.diagnosis !== undefined)
          dispatch(setDiagnosis(sd.diagnosis));
      }

      if (updatedNotes?.surgeryTeam) {
        const st = updatedNotes.surgeryTeam;
        Object.entries(st).forEach(([roleId, value]) => {
          let updatedValue = value;
          if (
            roleId === "anaesthesiologist" &&
            Array.isArray(value) &&
            value.length > 0 &&
            typeof value[0] === "object" &&
            value[0].name
          ) {
            updatedValue = value[0].name;
          }
          dispatch(setSurgeryTeam({ roleId, value: updatedValue }));
        });
      }

      if (updatedNotes?.operativeNotes) {
        Object.entries(updatedNotes.operativeNotes).forEach(([key, value]) => {
          dispatch(setOperativeNotes({ key, value }));
        });
      }

      if (updatedNotes?.intraOperativeNotes) {
        const io = updatedNotes.intraOperativeNotes;
        ["complicationsSeverity", "specimensSent", "implantsUsed"].forEach(
          (key) => {
            if (io[key] !== undefined) {
              dispatch(setIntraOperativeNotes({ key, value: io[key] }));
            }
          }
        );
        if (io.additionalUnits) {
          Object.entries(io.additionalUnits).forEach(([key, value]) => {
            dispatch(
              setIntraOperativeNotes({
                parentId: "additionalUnits",
                key,
                value,
              })
            );
          });
        }
        ["estimatedBloodLoss", "swabCount", "fluidCount", "sutureType"].forEach(
          (key) => {
            if (io[key] !== undefined) {
              dispatch(setIntraOperativeNotes({ key, value: io[key] }));
            }
          }
        );
      }

      if (updatedNotes?.postOperativeNotes) {
        const po = updatedNotes.postOperativeNotes;
        Object.entries(po).forEach(([key, value]) => {
          dispatch(setPostOperativeNotes({ key, value }));
        });
      }

      if (updatedNotes?.date) setFilledDate(new Date(updatedNotes.date));
      if (updatedNotes?.time) setFilledAtTime(new Date(updatedNotes.time));
    },
    [dispatch]
  );

  const handleAIRecordingComplete = useCallback(
    (payload, callback) =>
      submitVoiceAiRecording({
        payload,
        schemaKey: "OT_NOTES",
        previousOutput: reqData,
        parseResponse: (response) =>
          parseIpdVoiceRxResponse(response, customModuleFormType),
        onSuccess: handleDigitizationSuccess,
        callback,
        fallbackToTranscription: false,
      }),
    [handleDigitizationSuccess, reqData, submitVoiceAiRecording]
  );

  const { onCopyToForm, onCopySectionToForm } = useIpdVoiceFormApply({
    formType: customModuleFormType,
    enabled: isEditableProp,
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

  const handleAutoFill = () => {
    const prevOtNotesId = autofillOtSource?._id;
    if (!prevOtNotesId) return;
    setIsLoading(true);
    dispatch(setSingleOtNotesData({ _id: prevOtNotesId }));
    setTimeout(() => {
      setIsLoading(false);
    }, 100);
  };

  const handleBackConfirm = () => {
    setIsBackModalOpen(false);
    navigate(`/ipd/patient-details`, {
      state: {
        ...state,
        activeTab: "otNotes",
        isEditable: false,
        fromTab,
      },
      replace: true,
    });
    dispatch(resetOtNotesForm());
    setOpen(false);
  };

  const onMenuItemClick = (activeId) => {
    console.log("INTEL ==> activeId", activeId);
  };

  return {
    hideLayoutWithMenu,
    isEditableProp,
    dispatch,
    state,
    patient_data,
    patientDetails,
    isEditableState,
    isNew,
    fromDischargeSummary,
    activeOtNoteId,
    fromTab,
    isEditable,
    isBackModalOpen,
    setIsBackModalOpen,
    navigate,
    isLoading,
    setIsLoading,
    open,
    setOpen,
    showCustomisationDrawer,
    setShowCustomisationDrawer,
    activeAssistantPanel,
    setActiveAssistantPanel,
    isMainCtaSubmitting,
    setIsMainCtaSubmitting,
    mainCtaLockRef,
    requiredSurgeryDetailsFields,
    customization,
    otNotesState,
    otNotesData,
    otNotes,
    modelData,
    setModelData,
    profile,
    filledDate,
    setFilledDate,
    filledAtTime,
    setFilledAtTime,
    selectedTimePeriod,
    setSelectedTimePeriod,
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
    handleTimePeriodChange,
    autofillOtSource,
    handleDefaultClick,
    handleSaveCustomization,
    getMissingRequiredFields,
    submitGenxOtRequest,
    onSaveOtNotesClick,
    handleMainCtaClick,
    handleDigitizationSuccess,
    handleAIRecordingComplete,
    onCopyToForm,
    onCopySectionToForm,
    copyTrigger,
    voiceSidebarProps,
    isVoiceSidebarVisible,
    handleAutoFill,
    handleBackConfirm,
    onMenuItemClick,
  };
}
