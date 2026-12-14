/**
 * useAssessmentsFormController: behaviour of the Admission Assessment editor, shared by the legacy
 * view (AssessmentsForm.jsx) and the v2 view (v2/assessment/editor/AssessmentEditorV2.jsx).
 * Moved VERBATIM from AssessmentsForm.jsx (git HEAD 69d3d75dc) lines 61-239, 301-458 and 545-576
 * (same statement order, hook order and dependency arrays). handleCustomisationDrawerClose is the
 * body of the legacy customisation Drawer onClose arrow (lines 655-667), moved as is.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { IPD } from "../../../utils/locale";
import { message } from "antd";
import { useLocation, useNavigate } from "react-router-dom";
import saveIcon from "../../../assets/images/save.svg";
import {
  getAssessmentsData,
  getLastPrescriptionDate,
  lastPrescriptionData,
  updateAssessmentsData,
} from "../../../redux/ipd/assessmentsFormSlice";
import { placeZydusIpdOrderMedicineAndInvestigation } from "../../../redux/ipd/consultantNotesSlice";
import {
  getCustomization,
  updateCustomization,
} from "../../../redux/ipd/ipdSlice";
import {
  getAllDoses,
  getMedicationTemplates,
} from "../../../redux/medicationSlice";
import { getExaminationTemplates } from "../../../redux/examinationSlice";
import { getDiagnosisTemplates } from "../../../redux/diagnosisSlice";
import { getSymptomsTemplates } from "../../../redux/symptomsSlice";
import { getInvestigationTemplates } from "../../../redux/investigationSlice";
import { getAdviceTemplates } from "../../../redux/adviceSlice";
import { errorMessage, isGenxIntegratedIpdHospital } from "../../../utils/utils";
import { useSelector, useDispatch } from "react-redux";
import useIpdCustomModules from "../../../hooks/useIpdCustomModules";
import { useAssessmentSectionVisibility } from "../../../hooks/useAssessmentSectionVisibility";
import { useAssessmentDataStore } from "../../../hooks/useAssessmentDataStore";
import useAssessmentRequestData from "../../../hooks/useAssessmentRequestData";
import { getGenxMedicationOrderDebugRows } from "../../../utils/genxMedicationUtils";
import { useVoiceAiRecordingComplete } from "../../../hooks/useVoiceAiRecordingComplete";
import useIpdVoiceSidebarDisplay from "../../../hooks/useIpdVoiceSidebarDisplay";
import usePatientContext from "../doctorAgent/stores/patientContext";
import useIpdVoiceFormApply from "../../../hooks/useIpdVoiceFormApply";
import { parseIpdVoiceRxResponse } from "../components/voiceNotes/ipdVoiceNotesUtils";
import { listSectionwithTag } from "../../../redux/medicalhistorySlice";

const useAssessmentsFormController = () => {
  const dispatch = useDispatch();
  const { hasAnyData } = useAssessmentSectionVisibility();
  const { addDataToStore } = useAssessmentDataStore();
  const { state } = useLocation();
  const {
    patient_data,
    patientDetails,
    isEditable = true,
    fromTab,
  } = state || {};
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId: patientDetails?.details?.id,
    admissionId: patientDetails?.admissionId,
    isRichTextRequired: false,
  });

  const navigate = useNavigate();
  const [open, setOpen] = useState(true);
  const [showCustomisationDrawer, setShowCustomisationDrawer] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isMainCtaSubmitting, setIsMainCtaSubmitting] = useState(false);
  const mainCtaLockRef = useRef(false);
  const { obstetricDetails: allObstetricDetails } = useSelector(
    (state) => state.obstetric
  );
  const { dischargeSummaryData } = useSelector(
    (state) => state.dischargeSummary
  );
  const { provisionalDiagnosis = [] } =
    dischargeSummaryData?.diagnosisAndSurgery || {};
  const { customization = {} } = useSelector((state) => state.ipd);
  const assessmentData = useSelector((state) => state.assessment);
  const prescriptionData = useSelector((state) => state.prescription);
  const { assessments = [] } = customization;
  const { profile } = useSelector((state) => state.doctors);
  const [filledDate, setFilledDate] = useState(new Date());
  const [filledAtTime, setFilledAtTime] = useState(new Date());
  const [selectedTimePeriod, setSelectedTimePeriod] = useState("Morning");
  const [activeAssistantPanel, setActiveAssistantPanel] = useState(null);

  const customModuleFormType = IPD.CUSTOM_MODULE_FORM_TYPES.assessments;

  const handleTimePeriodChange = (value) => {
    setSelectedTimePeriod(value);
  };
  const [modelData, setModelData] = useState(
    assessments.length > 0
      ? assessments
      : IPD.DEFAULT_ASSESSMENTS_FORM_STRUCTURE
  );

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

  const [isBackModalOpen, setIsBackModalOpen] = useState(false);
  const reqData = useAssessmentRequestData({
    filledDate,
    filledAtTime,
    assessmentData,
    prescriptionData,
    allObstetricDetails,
    provisionalDiagnosis,
    customModuleContents,
    serializeCustomModules,
  });
  useEffect(() => {
    if (assessments.length > 0) {
      setModelData(sanitizeModelData(assessments));
    }
  }, [assessments]);

  useEffect(() => {
    dispatch(listSectionwithTag());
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
    if (
      isEditable &&
      patientDetails?.details?.id &&
      Object.keys(assessmentData?.assessmentsData || {}).length === 0
    ) {
      dispatch(
        getAssessmentsData({
          patientId: patientDetails?.details?.id,
          admissionId: patientDetails?.admissionId,
        })
      ).then((res) => {
        addDataToStore(res.payload.assessment);
      });
    }
    dispatch(getCustomization({ doctorId: patientDetails?.doctor?.id }));
    if (isEditable) {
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
    }
  }, [addDataToStore, dispatch, isEditable, patientDetails]);

  useEffect(() => {
    hydrateFromSavedModules(
      assessmentData?.assessmentsData?.customModules || []
    );
  }, [assessmentData?.assessmentsData?.customModules, hydrateFromSavedModules]);

  useEffect(() => {
    const { assessmentsData: { date, time } = {} } = assessmentData;
    if (date) setFilledDate(new Date(date));
    if (time) setFilledAtTime(new Date(time));
  }, [assessmentData]);

  useEffect(() => {
    dispatch(getMedicationTemplates());
    dispatch(getAllDoses());
    dispatch(getExaminationTemplates());
    dispatch(getDiagnosisTemplates());
    dispatch(getSymptomsTemplates());
    dispatch(getInvestigationTemplates());
    dispatch(getAdviceTemplates());
  }, [dispatch]);

  const handleDefaultClick = () => {
    const defaultModules = [
      ...IPD.DEFAULT_ASSESSMENTS_FORM_STRUCTURE,
      ...defaultCustomModulesForCustomization,
    ];
    setModelData(defaultModules);
    setShowCustomisationDrawer(false);
    const newData = {
      ...customization,
      assessments: defaultModules,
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
    const newData = { ...customization, assessments: [...modelData] };
    dispatch(
      updateCustomization({
        doctorId: patientDetails?.doctor?.id,
        customization: newData,
      })
    );
  };

  const onSaveAssessmentClick = async () => {
    if (isLoading) return;
    setIsLoading(true);
    const isEditingAssessment = !!assessmentData?.assessmentId;
    console.log(
      "[GenX Medication Save Debug][Admission Assessment]",
      getGenxMedicationOrderDebugRows(reqData?.basicInfo?.medications)
    );

    const response = await dispatch(
      updateAssessmentsData({
        data: reqData,
        patientId: patientDetails?.details?.id,
        admissionId: patientDetails?.admissionId,
        _id: assessmentData?.assessmentId,
      })
    );
    if (response.meta.requestStatus === "fulfilled") {
      try {
        if (response?.payload?.error) {
          if (response.payload.message?.split("must")?.[0]) {
            message.warning(`Please fill the fields before saving`);
            setIsLoading(false);
          } else {
            message.warning(`Something went wrong, Please try again.`);
          }
          return;
        }
        setIsLoading(false);
        addDataToStore(reqData);
        const savedMedications = response?.payload?.basicInfo?.medications;
        const medications = Array.isArray(savedMedications)
          ? savedMedications
          : reqData?.basicInfo?.medications || [];
        if (isGenxIntegratedIpdHospital() && medications.length > 0) {
          dispatch(
            placeZydusIpdOrderMedicineAndInvestigation({
              patientId: patientDetails?.details?.id,
              admissionId: patientDetails?.admissionId,
              type: "ASSESSMENT",
              isCreated: !isEditingAssessment,
              medication: medications,
              labInvestigation: [],
            })
          )
            .unwrap()
            .catch((error) => {
              console.error(
                "Background GenX2 assessment medication order sync failed:",
                error
              );
            });
        }
        dispatch(
          getAssessmentsData({
            patientId: patientDetails?.details?.id,
            admissionId: patientDetails?.admissionId,
          })
        );
        navigate("/ipd/patient-details", {
          state: {
            isEditable: false,
            patient_data: patient_data,
            patientDetails,
            fromTab,
          },
          replace: true,
        });
        setIsLoading(false);
        message.success({
          content: (
            <div className="ipd-success-msg-bar-container">
              <span>Admission Assessment Form Saved Successfully</span>
            </div>
          ),
          duration: 3,
          type: "success",
          icon: <img src={saveIcon} alt="x" />,
          className: "ipd-custom-message",
        });
        setIsLoading(false);
      } catch (error) {
        console.error("Assessment form save failed:", error);
        setIsLoading(false);
      }
    } else {
      errorMessage(response?.error);
      // message.error("Failed to save assessment form. Please try again.");
      setIsLoading(false);
    }
  };

  const handleMainCtaClick = async (...args) => {
    if (mainCtaLockRef.current) return;
    mainCtaLockRef.current = true;
    setIsMainCtaSubmitting(true);
    try {
      const result = onSaveAssessmentClick?.(...args);
      if (result && typeof result.then === "function") {
        await result;
      }
    } finally {
      mainCtaLockRef.current = false;
      setIsMainCtaSubmitting(false);
    }
  };

  const handleBackConfirmation = () => {
    if (!patientDetails?.details?.id && !patientDetails?.admissionId) {
      setIsBackModalOpen(false);
      navigate(`/ipd/patient-details`, {
        state: {
          ...state,
          activeTab: "assessment",
          isEditable: false,
          fromTab,
        },
        replace: true,
      });
      setOpen(false);
    }
    try {
      dispatch(
        getAssessmentsData({
          patientId: patientDetails?.details?.id,
          admissionId: patientDetails?.admissionId,
        })
      ).then((res) => {
        addDataToStore(res?.payload?.assessment);
        navigate(`/ipd/patient-details`, {
          state: {
            ...state,
            activeTab: "assessment",
            isEditable: false,
            fromTab,
          },
          replace: true,
        });
        setIsBackModalOpen(false);
        setOpen(false);
      });
    } catch (err) {
      console.error("get assessment form api failed", err);
      setIsBackModalOpen(false);
      setOpen(false);
    }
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

  const handleAIRecordingComplete = useCallback(
    (payload, callback) =>
      submitVoiceAiRecording({
        payload,
        schemaKey: "ASSESSMENTS",
        previousOutput: reqData,
        parseResponse: (response) =>
          parseIpdVoiceRxResponse(response, customModuleFormType),
        onSuccess: (updatedData) => {
          addDataToStore(updatedData, true);
        },
        callback,
        fallbackToTranscription: false,
      }),
    [addDataToStore, reqData, submitVoiceAiRecording]
  );

  const handleCustomisationDrawerClose = () => {
    dispatch(
      updateCustomization({
        doctorId: patientDetails?.doctor?.id,
        customization: {
          ...customization,
          assessments: modelData,
        },
        assessments: modelData,
      })
    );
    return setShowCustomisationDrawer(false);
  };

  return {
    dispatch,
    hasAnyData,
    addDataToStore,
    state,
    patient_data,
    patientDetails,
    isEditable,
    fromTab,
    submitVoiceAiRecording,
    navigate,
    open,
    setOpen,
    showCustomisationDrawer,
    setShowCustomisationDrawer,
    isLoading,
    setIsLoading,
    isMainCtaSubmitting,
    setIsMainCtaSubmitting,
    mainCtaLockRef,
    allObstetricDetails,
    dischargeSummaryData,
    provisionalDiagnosis,
    customization,
    assessmentData,
    prescriptionData,
    assessments,
    profile,
    filledDate,
    setFilledDate,
    filledAtTime,
    setFilledAtTime,
    selectedTimePeriod,
    setSelectedTimePeriod,
    activeAssistantPanel,
    setActiveAssistantPanel,
    customModuleFormType,
    handleTimePeriodChange,
    modelData,
    setModelData,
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
    isBackModalOpen,
    setIsBackModalOpen,
    reqData,
    handleDefaultClick,
    handleSaveCustomization,
    onSaveAssessmentClick,
    handleMainCtaClick,
    handleBackConfirmation,
    onCopyToForm,
    onCopySectionToForm,
    copyTrigger,
    voiceSidebarProps,
    isVoiceSidebarVisible,
    handleAIRecordingComplete,
    handleCustomisationDrawerClose,
  };
};

export default useAssessmentsFormController;
