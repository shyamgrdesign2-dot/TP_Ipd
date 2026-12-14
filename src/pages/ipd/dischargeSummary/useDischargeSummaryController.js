/**
 * useDischargeSummaryController: behaviour of the Discharge Summary editor, shared by the legacy
 * view (DischargeSummary.jsx) and the v2 view (v2/discharge/editor/DischargeSummaryEditorV2.jsx).
 * Moved VERBATIM from DischargeSummary.jsx lines 74-354, 493-625 and 673-675 (git HEAD 69d3d75dc):
 * route state, MRD legal hold, redux reads, custom modules, request data, Voice AI / Snap Rx
 * hand-off, every effect, customisation, save (draft revision and normal) with toasts / GenX
 * order sync / navigation, and the main CTA lock.
 * Two inline JSX handlers of the legacy view were named here so both views share them, bodies
 * verbatim: handleCustomisationDrawerClose (Drawer onClose, lines 765-776) and
 * handleBackConfirm (BackConfirmationModal onConfirm, lines 817-830).
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useCallback, useEffect, useRef, useState } from "react";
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
  getDischargeSummaryData,
  resetActualDischargeSummaryData,
  resetDischargeSummaryData,
  resetDischargeSummaryForm,
  setSurgeriesPerformed,
  setDischargeSummaryDataViaPatch,
  updateDischargeSummaryData,
  updateDraftRevision,
} from "../../../redux/ipd/dischargeSummarySlice.js";
import {
  addDischargeDataToStore,
  pickActiveDischargeDocument,
} from "../../../utils/dischargeDataMapper.js";
import { getPatientInformation, isMaheIpd } from "../../../utils/utils.js";
import ApiDischargeSummary from "../../../api/services/ipd/ApiDischargeSummary";
import { getGenxAccessToken } from "../../../utils/genxToken";
import {
  getLastPrescriptionDate,
  lastPrescriptionData,
} from "../../../redux/ipd/assessmentsFormSlice.js";
import { placeZydusIpdOrderMedicineAndInvestigation } from "../../../redux/ipd/consultantNotesSlice.js";
import {
  getOtNotesData,
  resetOtNotesForm,
} from "../../../redux/ipd/otNotesSlice.js";
import { errorMessage, isGenxIntegratedIpdHospital } from "../../../utils/utils.js";
import useDischargeSummaryRequestData from "../../../hooks/useDischargeSummaryRequestData.js";
import { getGenxMedicationOrderDebugRows } from "../../../utils/genxMedicationUtils";
import { useVoiceAiRecordingComplete } from "../../../hooks/useVoiceAiRecordingComplete";
import useIpdVoiceSidebarDisplay from "../../../hooks/useIpdVoiceSidebarDisplay";
import usePatientContext from "../doctorAgent/stores/patientContext";
import useIpdVoiceFormApply from "../../../hooks/useIpdVoiceFormApply";
import { parseIpdVoiceRxResponse } from "../components/voiceNotes/ipdVoiceNotesUtils";

export default function useDischargeSummaryController() {
  const dispatch = useDispatch();
  const { state } = useLocation();
  const {
    patient_data,
    patientDetails,
    isEditable: isEditableRequested = true,
    fromTab,
    isNew = false,
  } = state || {};
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId: patientDetails?.details?.id,
    admissionId: patientDetails?.admissionId,
    isRichTextRequired: false,
  });
  const [isBackModalOpen, setIsBackModalOpen] = useState(false);
  const navigate = useNavigate();
  const [showAutoFillLocal, setShowAutoFillLocal] = useState(false);
  const [autoFillTitleLocal, setAutoFillTitleLocal] = useState("");
  const [open, setOpen] = useState(true);
  const [showCustomisationDrawer, setShowCustomisationDrawer] = useState(false);
  const [activeAssistantPanel, setActiveAssistantPanel] = useState(null);
  const [isMainCtaSubmitting, setIsMainCtaSubmitting] = useState(false);
  const mainCtaLockRef = useRef(false);
  const [isLegalHold, setIsLegalHold] = useState(false);
  const isEditable = isEditableRequested && !isLegalHold;
  useEffect(() => {
    const admissionId = patientDetails?.admissionId;
    if (!isMaheIpd() || !admissionId || !getGenxAccessToken()) return;
    let cancelled = false;
    ApiDischargeSummary.getMrdLegalHold({ admissionId })
      .then((res) => {
        if (!cancelled && res?.legalHold === true) setIsLegalHold(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [patientDetails?.admissionId]);
  const { customization = {} } = useSelector((state) => state.ipd);
  const assessmentData = useSelector((state) => state.assessment);
  const dischargeSummaryState = useSelector((state) => state.dischargeSummary);
  const prescriptionSlice = useSelector((state) => state.prescription);
  const obstetricSlice = useSelector((state) => state.obstetric);
  const { dischargeSummary = [] } = customization;
  const [modelData, setModelData] = useState(
    dischargeSummary.length > 0
      ? dischargeSummary
      : IPD.DEFAULT_DISCHARGE_SUMMARY_FORM_STRUCTURE
  );

  const [showPhysicalExaminationDrawer, setShowPhysicalExaminationDrawer] =
    useState(false);
  const [showFunctionalAssessmentDrawer, setShowFunctionalAssessmentDrawer] =
    useState(false);
  const otNotesData = useSelector((state) => state.otNotes);
  const [sectionData, setSectionData] = useState(null);
  const customModuleFormType = IPD.CUSTOM_MODULE_FORM_TYPES.dischargeSummary;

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
  const reqData = useDischargeSummaryRequestData({
    dischargeSummaryState,
    otNotesData,
    assessmentData,
    prescriptionSlice,
    obstetricSlice,
    serializeCustomModules,
    customModuleContents,
  });

  const { onCopyToForm, onCopySectionToForm } = useIpdVoiceFormApply({
    formType: customModuleFormType,
    enabled: isEditable,
  });

  const copyTrigger = usePatientContext((s) => s.copyTrigger);
  const { voiceSidebarProps, isVoiceSidebarVisible } = useIpdVoiceSidebarDisplay({
    patientUniqueId: patientDetails?.details?.id,
    modules: modelData,
    formType: customModuleFormType,
    enabled: isEditable,
    onCopyToForm,
    onCopySectionToForm,
    refreshKey: copyTrigger,
  });

  useEffect(() => {
    if (dischargeSummary.length > 0) {
      setModelData(sanitizeModelData(dischargeSummary));
    }
  }, [dischargeSummary]);

  useEffect(() => {
    if (otNotesData?.otNotesData && Array.isArray(otNotesData.otNotesData)) {
      const surgeryDetails = otNotesData.otNotesData.map((otNote) => {
        const surgeryInfo = otNote?.otNotes?.surgeryDetails || {};
        return {
          procedureName: Array.isArray(surgeryInfo.procedureName)
            ? surgeryInfo.procedureName.join(", ")
            : surgeryInfo.procedureName || "",
          surgeryDate: surgeryInfo.surgeryDate || "",
          otNoteId: otNote._id || null,
        };
      });

      if (surgeryDetails.length > 0) {
        dispatch(setSurgeriesPerformed(surgeryDetails));
      }
    }
  }, [otNotesData?.otNotesData]);

  useEffect(() => {
    if (
      patientDetails?.details?.id &&
      (!dischargeSummaryState?.actualDischargeSummaryData ||
        (dischargeSummaryState?.actualDischargeSummaryData &&
          !Object.keys(dischargeSummaryState.actualDischargeSummaryData)
            .length))
    )
      dispatch(
        getDischargeSummaryData({
          patientId: patientDetails?.details?.id,
          admissionId: patientDetails?.admissionId,
        })
      )
        .then((res) => {
          if (res.payload && !res.error) {
            // Edit the latest edition — hydrate the in-progress revision draft when one exists.
            addDischargeDataToStore(
              pickActiveDischargeDocument(res.payload),
              dispatch
            );
          }
        })
        .catch((error) => {
          console.error("Error fetching discharge summary data:", error);
        });
  }, []);

  useEffect(() => {
    if (isEditable)
      dispatch(
        getLastPrescriptionDate({
          patientId: patientDetails?.patient_unique_id,
        })
      ).then((res) => {
        if (res.payload) {
          dispatch(
            lastPrescriptionData({
              patientId: patientDetails?.patient_unique_id,
              caseId: res.payload?.caseId,
            })
          );
        }
      });
  }, []);

  // Auto-fill patient info in discharge summary from admission/patient details (existing behaviour)
  useEffect(() => {
    if (!patientDetails || !dischargeSummaryState?.actualDischargeSummaryData) return;
    const fromAdmission = getPatientInformation(patientDetails);
    const current = dischargeSummaryState?.dischargeSummaryData?.patientInformation || {};
    const merged = { ...current, ...fromAdmission };
    if (JSON.stringify(merged) !== JSON.stringify(current)) {
      dispatch(setDischargeSummaryDataViaPatch({ patientInformation: merged }));
    }
  }, [patientDetails, dischargeSummaryState?.actualDischargeSummaryData, dispatch]);

  useEffect(() => {
    if (patientDetails?.details?.id && patientDetails?.admissionId) {
      dispatch(
        getOtNotesData({
          patientId: patientDetails.details.id,
          admissionId: patientDetails.admissionId,
        })
      );
    }
  }, [patientDetails?.details?.id, patientDetails?.admissionId]);

  useEffect(() => {
    dispatch(getCustomization({ doctorId: patientDetails?.doctor?.id }));
  }, [patientDetails?.doctor?.id]);

  useEffect(() => {
    const savedModules =
      dischargeSummaryState?.dischargeSummaryData?.customModules ||
      dischargeSummaryState?.actualDischargeSummaryData?.customModules ||
      [];

    hydrateFromSavedModules(savedModules);
  }, [
    dischargeSummaryState?.actualDischargeSummaryData?.customModules,
    dischargeSummaryState?.dischargeSummaryData?.customModules,
    hydrateFromSavedModules,
  ]);

  const handleDefaultClick = () => {
    const defaultModules = [
      ...IPD.DEFAULT_DISCHARGE_SUMMARY_FORM_STRUCTURE,
      ...defaultCustomModulesForCustomization,
    ];
    setModelData(defaultModules);
    setShowCustomisationDrawer(false);
    const newData = {
      ...customization,
      dischargeSummary: defaultModules,
    };
    dispatch(updateCustomization({ doctorId: patientDetails?.doctor?.id, customization: newData }));
  };

  const handleAddEditPhysicalExamination = (data) => {
    setSectionData(data);
    setShowPhysicalExaminationDrawer((prev) => !prev);
  };

  const handleAddEditFunctionalAssessment = (data) => {
    setSectionData(data);
    setShowFunctionalAssessmentDrawer((prev) => !prev);
  };

  const handleAddEditOtNotes = () => {
    setTimeout(() => {
      window.scrollTo(0, 0);
    }, 10);
    dispatch(resetOtNotesForm());
    navigate("/ipd/patient-details/ot-notes", {
      state: {
        patient_data,
        patientDetails,
        isEditable: true,
        isNew: true,
        fromDischargeSummary: true,
        fromTab
      },
    });
  };

  const handleDigitizationSuccess = useCallback(
    (digitizedData) => {
      const updatedSummary = digitizedData?.dischargeSummary || digitizedData;
      if (updatedSummary) {
        dispatch(resetDischargeSummaryForm());
        addDischargeDataToStore(updatedSummary, dispatch);
      }
    },
    [dispatch]
  );

  const handleAIRecordingComplete = useCallback(
    (payload, callback) =>
      submitVoiceAiRecording({
        payload,
        schemaKey: "DISCHARGE_SUMMARY",
        previousOutput: reqData,
        parseResponse: (response) =>
          parseIpdVoiceRxResponse(response, customModuleFormType),
        onSuccess: handleDigitizationSuccess,
        callback,
        fallbackToTranscription: false,
      }),
    [handleDigitizationSuccess, reqData, submitVoiceAiRecording]
  );

  const handleSaveCustomization = () => {
    setShowCustomisationDrawer(false);
    const newData = { ...customization, dischargeSummary: [...modelData] };
    dispatch(updateCustomization({ doctorId: patientDetails?.doctor?.id, customization: newData }));
  };

  const onSaveDischargeSummaryClick = async () => {
    /**
     * WS-O (#82/#83) — while a DRAFT REVISION is active, the live summary is Approved + LOCKED
     * and the plain PUT correctly 409s ("locked — revoke to edit"). Draft edits save through
     * `PUT /discharged-summary/draft-revision` instead; the approved document stays untouched.
     * CPOE medication ordering is deliberately NOT fired on a draft save — orders go out when
     * the revision is approved/promoted, not per draft keystroke.
     */
    const activeDraft = dischargeSummaryState?.versionsMeta?.draft;
    if (isMaheIpd() && activeDraft) {
      try {
        await dispatch(
          updateDraftRevision({
            patientId: patientDetails?.details?.id,
            admissionId: patientDetails?.admissionId,
            dischargedSummary: reqData,
          })
        ).unwrap();
        message.success("New version draft saved");
        dispatch(resetActualDischargeSummaryData());
        dispatch(resetDischargeSummaryData());
        navigate("/ipd/patient-details", {
          state: {
            isEditable: false,
            patient_data: patient_data,
            patientDetails,
            fromTab,
            activeTab: "dischargeSummary",
          },
          replace: true,
        });
      } catch (error) {
        message.warning(
          error?.message || "Unable to save the new version draft"
        );
      }
      return;
    }
    const dischargeSummaryId =
      dischargeSummaryState.dischargeSummaryData?._id ||
      dischargeSummaryState.currentDischargeSummaryId ||
      dischargeSummaryState.actualDischargeSummaryData?._id ||
      null;
    const isEditingDischargeSummary = !!dischargeSummaryId;
    console.log(
      "[GenX Medication Save Debug][Discharge Summary]",
      getGenxMedicationOrderDebugRows(reqData?.dischargeNotes?.dischargeMedications)
    );

    const response = await dispatch(
      updateDischargeSummaryData({
        data: reqData,
        patientId: patientDetails?.details?.id,
        admissionId: patientDetails?.admissionId,
        _id: dischargeSummaryId,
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
        const savedMedications =
          response?.payload?.dischargeNotes?.dischargeMedications;
        const medications = Array.isArray(savedMedications)
          ? savedMedications
          : reqData?.dischargeNotes?.dischargeMedications || [];

        if (isGenxIntegratedIpdHospital() && medications.length > 0) {
          dispatch(
            placeZydusIpdOrderMedicineAndInvestigation({
              patientId: patientDetails?.details?.id,
              admissionId: patientDetails?.admissionId,
              type: "DISCHARGE_SUMMARY",
              isCreated: !isEditingDischargeSummary,
              medication: medications,
              labInvestigation: [],
            })
          )
            .unwrap()
            .catch((error) => {
              console.error(
                "Background GenX2 discharge medication order sync failed:",
                error
              );
            });
        }
        dispatch(resetActualDischargeSummaryData());
        dispatch(resetDischargeSummaryData());
        navigate("/ipd/patient-details", {
          state: {
            isEditable: false,
            patient_data: patient_data,
            patientDetails,
            fromTab,
            activeTab: "dischargeSummary",
          },
          replace: true,
        });
      } catch (err) {
        errorMessage(response?.error);
      }
    } else {
      errorMessage(response?.error);
      // message.error("Failed to update discharge summary. Please try again.");
    }
  };

  const handleMainCtaClick = async (...args) => {
    if (mainCtaLockRef.current) return;
    mainCtaLockRef.current = true;
    setIsMainCtaSubmitting(true);
    try {
      const result = onSaveDischargeSummaryClick?.(...args);
      if (result && typeof result.then === "function") {
        await result;
      }
    } finally {
      mainCtaLockRef.current = false;
      setIsMainCtaSubmitting(false);
    }
  };

  const onMenuItemClick = (activeId) => {
    console.log("INTEL ==> activeId", activeId);
  };

  const handleCustomisationDrawerClose = () => {
    dispatch(
      updateCustomization({
        doctorId: patientDetails?.doctor?.id,
        customization: {
          ...customization,
          dischargeSummary: modelData,
        },
      })
    );
    return setShowCustomisationDrawer(false);
  };

  const handleBackConfirm = () => {
    setIsBackModalOpen(false);
    navigate(`/ipd/patient-details`, {
      state: {
        ...state,
        activeTab: "dischargeSummary",
        isEditable: false,
        fromTab,
      },
      replace: true,
    });
    dispatch(resetDischargeSummaryForm());
    setOpen(false);
  };

  return {
    dispatch,
    state,
    patient_data,
    patientDetails,
    isEditableRequested,
    fromTab,
    isNew,
    submitVoiceAiRecording,
    isBackModalOpen,
    setIsBackModalOpen,
    navigate,
    showAutoFillLocal,
    setShowAutoFillLocal,
    autoFillTitleLocal,
    setAutoFillTitleLocal,
    open,
    setOpen,
    showCustomisationDrawer,
    setShowCustomisationDrawer,
    activeAssistantPanel,
    setActiveAssistantPanel,
    isMainCtaSubmitting,
    setIsMainCtaSubmitting,
    mainCtaLockRef,
    isLegalHold,
    setIsLegalHold,
    isEditable,
    customization,
    assessmentData,
    dischargeSummaryState,
    prescriptionSlice,
    obstetricSlice,
    dischargeSummary,
    modelData,
    setModelData,
    showPhysicalExaminationDrawer,
    setShowPhysicalExaminationDrawer,
    showFunctionalAssessmentDrawer,
    setShowFunctionalAssessmentDrawer,
    otNotesData,
    sectionData,
    setSectionData,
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
    onCopyToForm,
    onCopySectionToForm,
    copyTrigger,
    voiceSidebarProps,
    isVoiceSidebarVisible,
    handleDefaultClick,
    handleAddEditPhysicalExamination,
    handleAddEditFunctionalAssessment,
    handleAddEditOtNotes,
    handleDigitizationSuccess,
    handleAIRecordingComplete,
    handleSaveCustomization,
    onSaveDischargeSummaryClick,
    handleMainCtaClick,
    onMenuItemClick,
    handleCustomisationDrawerClose,
    handleBackConfirm,
  };
}
