/**
 * useConsultantNotesController: behaviour of the Consultant Notes editor, shared by the legacy
 * view (ConsultantNotes.jsx) and the v2 view (v2/consultant/editor/ConsultantNotesEditorV2.jsx).
 * Moved VERBATIM from ConsultantNotes.jsx (git HEAD 69d3d75dc) lines 200-599, 695-697, 728-844
 * and 901-910: route state, redux reads, customisation, custom modules, effects, request data,
 * save (warnings, payload, GenX2 CPOE order, success toast, navigation), main CTA lock, autofill,
 * Agent Alex / Progress Summary state, Voice AI / Snap Rx digitisation and the autofill title.
 * Same statement order, hook order and dependency arrays. The three render functions
 * (renderSections, renderFilledBySection, renderBottomSection) stay in the views.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IPD } from "../../../utils/locale";
import { message } from "antd";
import { useDispatch } from "react-redux";
import { useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import {
  getConsultantNotes,
  updateConsultantNotes,
  placeZydusIpdOrderMedicineAndInvestigation,
  setVitals,
  setLabInvestigation,
  setClinicalAssessmentPlan,
  setFluidBalance,
  setAdditionalRemarks,
  setPhysicalExaminationBasicData,
  resetConsultantNotes,
} from "../../../redux/ipd/consultantNotesSlice";
import { setMedicationData, clearMedicationData } from "../../../redux/prescriptionSlice";
import dayjs from "dayjs";
import { updateCustomization, getCustomization } from "../../../redux/ipd/ipdSlice";
import { MESSAGE_KEY } from "../../../utils/constants";
import {
  isGenxIntegratedIpdHospital,
  mapCurrentMedicationToPrescription,
} from "../../../utils/utils";
import visitEnd from "../../../assets/images/end-visit.svg";
import imgCloseVisit from "../../../assets/images/close-visit.svg";
import { getProgressNotes } from "../../../redux/ipd/progressNotesSlice";
import { useVoiceAiRecordingComplete } from "../../../hooks/useVoiceAiRecordingComplete";
import useIpdVoiceSidebarDisplay from "../../../hooks/useIpdVoiceSidebarDisplay";
import usePatientContext from "../doctorAgent/stores/patientContext";
import useIpdVoiceFormApply from "../../../hooks/useIpdVoiceFormApply";
import { parseIpdVoiceRxResponse } from "../components/voiceNotes/ipdVoiceNotesUtils";
import { isEmptyRichText } from "../../../components/PDFGenerator";
import useIpdCustomModules from "../../../hooks/useIpdCustomModules";
import useConsultantNotesRequestData from "../../../hooks/useConsultantNotesRequestData";
import {
  DATE_FORMAT,
  TIME_FORMAT,
  API_TIME_FORMAT,
  mapMeaningfulConsultantNoteLabInvestigations,
  hasIncompleteRecurringLabInvestigation,
  withGenx2OrderFields,
  consultantNoteHasTypedData,
} from "./consultantNotesEditorHelpers";

export default function useConsultantNotesController(props) {
  const { state } = useLocation();
  const { patient_data, patientDetails, fromTab } = state || {};
  const patientId = patientDetails?.details?.id;
  const { admissionId } = patientDetails;
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId,
    admissionId,
    isRichTextRequired: false,
  });

  const { isEditable = true } = props;
  const dispatch = useDispatch();

  const {
    consultantNotes,
    currentConsultantNote,
    isUpdating,
    clinicalAssessmentPlan,
    vitals,
    additionalRemarks,
    fluidBalance,
    physicalExaminationBasicData,
    labInvestigation,
  } = useSelector((state) => state.consultantNotes);
  const { medicationData } = useSelector((state) => state.prescription);
  const { customization = {} } = useSelector((state) => state.ipd);
  const { profile } = useSelector((state) => state.doctors);
  const { progressNotes, isFetched: isProgressNotesFetched } = useSelector(
    (state) => state.progressNotes
  );

  useEffect(() => {
    dispatch(getCustomization({ doctorId: patientDetails?.doctor?.id }));
  }, [dispatch, patientDetails]);

  const { consultationNotes: consultantNotesCustomization = [] } =
    customization;

  const navigate = useNavigate();
  const [open, setOpen] = useState(true);
  const [showCustomisationDrawer, setShowCustomisationDrawer] = useState(false);
  const [isMainCtaSubmitting, setIsMainCtaSubmitting] = useState(false);
  const mainCtaLockRef = useRef(false);
  const [filledDate, setFilledDate] = useState(dayjs());
  const [filledAtTime, setFilledAtTime] = useState(dayjs());
  const [investigationData, setInvestigationData] = useState([]);
  const [shouldAutofill, setShouldAutofill] = useState(false);
  const [showAgentAlex, setShowAgentAlex] = useState(false);
  const [activeAssistantPanel, setActiveAssistantPanel] = useState(null);
  const [selectedTimePeriod, setSelectedTimePeriod] = useState("Morning");
  const [modelData, setModelData] = useState(
    consultantNotesCustomization.length > 0
      ? consultantNotesCustomization
      : IPD.DEFAULT_CONSULTANT_NOTES_FORM_STRUCTURE
  );

  const customModuleFormType = IPD.CUSTOM_MODULE_FORM_TYPES.consultantNotes;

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
    customizationKey: "consultationNotes",
    modelData,
    setModelData,
    admissionId,
    patientId,
    patientData: patient_data,
    isEditable,
  });

  useEffect(() => {
    if (currentConsultantNote && currentConsultantNote.consultationNotes) {
      if (currentConsultantNote.consultationNotes.date) {
        setFilledDate(dayjs(currentConsultantNote.consultationNotes.date));
      }

      if (currentConsultantNote.consultationNotes.time) {
        setFilledAtTime(
          dayjs(currentConsultantNote.consultationNotes.time, API_TIME_FORMAT)
        );
      }
      if (currentConsultantNote.consultationNotes.labInvestigation) {
        setInvestigationData(
          mapMeaningfulConsultantNoteLabInvestigations(
            currentConsultantNote.consultationNotes.labInvestigation
          ) || []
        );
      }
    }
  }, [currentConsultantNote]);

  useEffect(() => {
    setInvestigationData(
      mapMeaningfulConsultantNoteLabInvestigations(labInvestigation) || []
    );
  }, [labInvestigation]);

  const investigationDataRef = useRef(investigationData);

  useEffect(() => {
    investigationDataRef.current = investigationData;
  }, [investigationData]);

  // InvestigationBox / TabInvestigationBox call this with either a plain array or a
  // functional updater (`prev => [...prev, item]`). Resolve the updater here so the
  // redux payload is always an array — dispatching the raw function used to poison
  // state.labInvestigation, and the redux -> local sync effect above then reset the
  // table to [], silently dropping the item the user had just selected.
  const handleInvestigationDataChange = useCallback(
    (updaterOrValue) => {
      const nextData =
        typeof updaterOrValue === "function"
          ? updaterOrValue(investigationDataRef.current || [])
          : updaterOrValue;

      investigationDataRef.current = nextData;
      setInvestigationData(nextData);
      dispatch(setLabInvestigation(nextData));
    },
    [dispatch]
  );

  useEffect(() => {
    if (consultantNotesCustomization.length > 0) {
      setModelData(sanitizeModelData(consultantNotesCustomization));
    }
  }, [consultantNotesCustomization]);

  useEffect(() => {
    if (patientId && admissionId) {
      if (!currentConsultantNote?._id) dispatch(clearMedicationData());
      dispatch(getConsultantNotes({ patientId, admissionId }));
    }
  }, [patientId, dispatch, admissionId]);

  useEffect(() => {
    hydrateFromSavedModules(
      currentConsultantNote?.consultationNotes?.customModules || []
    );
  }, [
    currentConsultantNote?.consultationNotes?.customModules,
    hydrateFromSavedModules,
  ]);

  useEffect(() => {
    if (!isProgressNotesFetched && patientId && admissionId) {
      dispatch(getProgressNotes({ patientId, admissionId }));
    }
  }, [dispatch, isProgressNotesFetched, patientId, admissionId]);

  const isDataPresent = useMemo(() => {
    return (
      !isEmptyRichText(clinicalAssessmentPlan) ||
      Object.values(vitals)?.some((item) => !!item) ||
      medicationData?.length > 0 ||
      investigationData?.length > 0 ||
      !isEmptyRichText(additionalRemarks) ||
      customModuleContents.some((module) => !isEmptyRichText(module.content))
    );
  }, [
    clinicalAssessmentPlan,
    vitals,
    medicationData,
    investigationData,
    additionalRemarks,
    customModuleContents,
  ]);

  const consultantNotesRequestData = useConsultantNotesRequestData({
    clinicalAssessmentPlan,
    vitals,
    medicationData,
    physicalExaminationBasicData,
    fluidBalance,
    investigationData,
    additionalRemarks,
    filledDate,
    filledAtTime,
    customModuleContents,
    serializeCustomModules,
  });

  const preserveGenxInvestigationFields = (source = [], fallback = []) => {
    if (!Array.isArray(source)) return [];

    return source.map((investigation) => {
      const investigationName = investigation?.name || investigation?.investigation_name;
      const fallbackInvestigation = fallback.find(
        (item) =>
          (item?.name || item?.investigation_name) === investigationName ||
          item?.service_code === investigation?.service_code
      );

      return {
        ...investigation,
        genx_service_master_id:
          investigation?.genx_service_master_id ||
          fallbackInvestigation?.genx_service_master_id,
        genx_service_code:
          investigation?.genx_service_code ||
          fallbackInvestigation?.genx_service_code,
        genx_service_name:
          investigation?.genx_service_name ||
          fallbackInvestigation?.genx_service_name,
        is_genx_investigation:
          investigation?.is_genx_investigation ||
          fallbackInvestigation?.is_genx_investigation,
        isRecurringService:
          investigation?.isRecurringService ??
          fallbackInvestigation?.isRecurringService,
        recurringIntervalValue:
          investigation?.recurringIntervalValue ??
          fallbackInvestigation?.recurringIntervalValue,
        recurringIntervalUnit:
          investigation?.recurringIntervalUnit ??
          fallbackInvestigation?.recurringIntervalUnit,
        recurringIntervalUnitName:
          investigation?.recurringIntervalUnitName ??
          fallbackInvestigation?.recurringIntervalUnitName,
        recurringDuration:
          investigation?.recurringDuration ??
          fallbackInvestigation?.recurringDuration,
      };
    });
  };

  const saveConsultantNotes = async () => {
    if (!isDataPresent) {
      message.warning("Please fill in at least one field before saving!");
      return;
    }

    if (hasIncompleteRecurringLabInvestigation(investigationData)) {
      message.warning(
        "Please fill recurring frequency and recurring till for recurring lab investigations."
      );
      return;
    }

    const isEditingConsultantNote = !!currentConsultantNote?._id;
    const consultantNotesSavePayload = isGenxIntegratedIpdHospital()
      ? withGenx2OrderFields(consultantNotesRequestData)
      : consultantNotesRequestData;

    try {
      const result = await dispatch(
        updateConsultantNotes({
          patientId,
          admissionId,
          _id: currentConsultantNote?._id,
          data: consultantNotesSavePayload,
        })
      );

      if (result.type.endsWith("fulfilled")) {
        const savedConsultationNotes =
          result.payload?.result?.data?.consultationNotes;
        const medication =
          savedConsultationNotes?.medication ||
          consultantNotesSavePayload.medication ||
          [];
        const labInvestigation = preserveGenxInvestigationFields(
          savedConsultationNotes?.labInvestigation ||
            consultantNotesSavePayload.labInvestigation ||
            [],
          consultantNotesSavePayload.labInvestigation || []
        );
        const consultationId = isEditingConsultantNote
          ? currentConsultantNote._id
          : result.payload?.result?.data?._id;

        if (
          isGenxIntegratedIpdHospital() &&
          consultationId &&
          (medication.length > 0 || labInvestigation.length > 0)
        ) {
          dispatch(
            placeZydusIpdOrderMedicineAndInvestigation({
              patientId,
              admissionId,
              consultationId,
              isCreated: !isEditingConsultantNote,
              medication,
              labInvestigation,
            })
          ).unwrap().catch((error) => {
            console.error("Background GenX2 CPOE order sync failed:", error);
          });
        }

        message.open({
          key: MESSAGE_KEY,
          type: "",
          className: "message-appointment",
          content: (
            <div className="d-flex align-items-center">
              <img src={visitEnd} className="me-3" alt="Visit End" />
              <div>
                <div className="title-common text-start fontroboto">
                  Consultant Notes Saved Successfully!
                </div>
              </div>
              <img
                src={imgCloseVisit}
                className="ms-3"
                onClick={() => message.destroy()}
                alt="Close Visit"
              />
            </div>
          ),
          duration: 3,
        });
        await dispatch(resetConsultantNotes());
      } else {
        console.error("Failed to update consultant notes");
      }

      navigate(`/ipd/patient-details`, {
        replace: true,
        state: {
          patient_data,
          patientDetails,
          isEditable: false,
          activeTab: "consultantNotes",
          fromTab,
        },
      });
    } catch (error) {
      console.error("Error saving consultant notes:", error);
    }
  };

  const handleMainCtaClick = async (...args) => {
    if (mainCtaLockRef.current) return;
    mainCtaLockRef.current = true;
    setIsMainCtaSubmitting(true);
    try {
      const result = saveConsultantNotes?.(...args);
      if (result && typeof result.then === "function") {
        await result;
      }
    } finally {
      mainCtaLockRef.current = false;
      setIsMainCtaSubmitting(false);
    }
  };

  const latestNote = (consultantNotes || []).find(consultantNoteHasTypedData);

  const handleAutofillVitals = useCallback(() => {
    if (latestNote?.consultationNotes?.vitals) {
      dispatch(setVitals(latestNote?.consultationNotes?.vitals));
    }
  }, [latestNote, dispatch]);

  const handleAutofillMedication = useCallback(() => {
    const medication =
      [latestNote?.consultationNotes?.medication].find(
        (items) => Array.isArray(items) && items.length > 0
      ) ||
      mapCurrentMedicationToPrescription(
        latestNote?.consultationNotes?.currentMedication ||
          latestNote?.consultationNotes?.currentMedications ||
          []
      );
    if (medication?.length) {
      dispatch(setMedicationData(medication));
    }
  }, [latestNote, dispatch]);

  const handleAutofillLabInvestigation = useCallback(() => {
    if (latestNote?.consultationNotes?.labInvestigation) {
      setInvestigationData(
        mapMeaningfulConsultantNoteLabInvestigations(
          latestNote?.consultationNotes?.labInvestigation
        )
      );
    }
  }, [latestNote, dispatch]);

  const handleAutofillAll = () => {
    setShouldAutofill(true);
    if (latestNote?.consultationNotes) {
      handleAutofillMedication();
      handleAutofillLabInvestigation();
    }
    setTimeout(() => {
      setShouldAutofill(false);
    }, 100);
  };

  const handleTimePeriodChange = (value) => {
    setSelectedTimePeriod(value);
  };

  const handleDefaultClick = () => {
    const defaultModules = [
      ...IPD.DEFAULT_CONSULTANT_NOTES_FORM_STRUCTURE,
      ...defaultCustomModulesForCustomization,
    ];
    setModelData(defaultModules);
    setShowCustomisationDrawer(false);
    const newData = {
      ...customization,
      consultationNotes: defaultModules,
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
    const newData = {
      ...customization,
      consultationNotes: [...modelData],
    };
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

  const handleProgressSummaryClick = () => {
    setShowAgentAlex(true);
  };

  const handleAgentAlexClose = () => {
    setShowAgentAlex(false);
  };

  const showProgressSummary =
    !showAgentAlex && !activeAssistantPanel && progressNotes.length > 0;

  const handleDigitizationSuccess = useCallback(
    (digitizedData) => {
      const updatedNotes =
        digitizedData?.consultationNotes ||
        digitizedData?.consultantNotes ||
        digitizedData;
      if (!updatedNotes) return;
      if (updatedNotes.vitals) dispatch(setVitals(updatedNotes.vitals));
      if (updatedNotes.clinicalAssessmentPlan)
        dispatch(setClinicalAssessmentPlan(updatedNotes.clinicalAssessmentPlan));
      const medication =
        [updatedNotes.medication, updatedNotes.medications].find(
          (items) => Array.isArray(items) && items.length > 0
        ) ||
        mapCurrentMedicationToPrescription(
          updatedNotes.currentMedication || updatedNotes.currentMedications || []
        );
      if (medication?.length) {
        dispatch(setMedicationData(medication));
      }
      if (updatedNotes.labInvestigation) {
        const mappedInvestigations = mapMeaningfulConsultantNoteLabInvestigations(
          updatedNotes.labInvestigation
        );
        setInvestigationData(mappedInvestigations);
        dispatch(setLabInvestigation(mappedInvestigations));
      }
      if (updatedNotes.additionalRemarks)
        dispatch(setAdditionalRemarks(updatedNotes.additionalRemarks));
      if (updatedNotes.examination)
        dispatch(setPhysicalExaminationBasicData(updatedNotes.examination));
      if (updatedNotes.fluidBalance)
        dispatch(setFluidBalance(updatedNotes.fluidBalance));
      if (updatedNotes.date) setFilledDate(dayjs(updatedNotes.date));
      if (updatedNotes.time)
        setFilledAtTime(dayjs(updatedNotes.time, API_TIME_FORMAT));
    },
    [dispatch]
  );

  const handleAIRecordingComplete = useCallback(
    (payload, callback) =>
      submitVoiceAiRecording({
        payload,
        schemaKey: "CONSULTANT_NOTES",
        previousOutput: consultantNotesRequestData,
        parseResponse: (response) =>
          parseIpdVoiceRxResponse(response, customModuleFormType),
        onSuccess: handleDigitizationSuccess,
        callback,
        fallbackToTranscription: false,
      }),
    [
      consultantNotesRequestData,
      handleDigitizationSuccess,
      submitVoiceAiRecording,
    ]
  );

  const copyTrigger = usePatientContext((s) => s.copyTrigger);
  const { voiceSidebarProps, isVoiceSidebarVisible } = useIpdVoiceSidebarDisplay({
    patientUniqueId: patientDetails?.details?.id,
    modules: modelData,
    formType: customModuleFormType,
    onCopyToForm,
    onCopySectionToForm,
    refreshKey: copyTrigger,
  });

  const autoFillTitle = useMemo(() => {
    return latestNote
      ? `Autofill From Prev. Consultant Notes (${dayjs(
          latestNote?.consultationNotes?.date
        ).format(DATE_FORMAT)}, ${dayjs(
          latestNote?.consultationNotes?.time,
          API_TIME_FORMAT
        ).format(TIME_FORMAT)})`
      : "";
  }, [latestNote]);

  return {
    state,
    patient_data,
    patientDetails,
    fromTab,
    patientId,
    admissionId,
    submitVoiceAiRecording,
    isEditable,
    dispatch,
    consultantNotes,
    currentConsultantNote,
    isUpdating,
    clinicalAssessmentPlan,
    vitals,
    additionalRemarks,
    fluidBalance,
    physicalExaminationBasicData,
    labInvestigation,
    medicationData,
    customization,
    profile,
    progressNotes,
    isProgressNotesFetched,
    consultantNotesCustomization,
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
    investigationData,
    setInvestigationData,
    shouldAutofill,
    setShouldAutofill,
    showAgentAlex,
    setShowAgentAlex,
    activeAssistantPanel,
    setActiveAssistantPanel,
    selectedTimePeriod,
    setSelectedTimePeriod,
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
    investigationDataRef,
    handleInvestigationDataChange,
    isDataPresent,
    consultantNotesRequestData,
    preserveGenxInvestigationFields,
    saveConsultantNotes,
    handleMainCtaClick,
    latestNote,
    handleAutofillVitals,
    handleAutofillMedication,
    handleAutofillLabInvestigation,
    handleAutofillAll,
    handleTimePeriodChange,
    handleDefaultClick,
    handleSaveCustomization,
    onCopyToForm,
    onCopySectionToForm,
    handleProgressSummaryClick,
    handleAgentAlexClose,
    showProgressSummary,
    handleDigitizationSuccess,
    handleAIRecordingComplete,
    copyTrigger,
    voiceSidebarProps,
    isVoiceSidebarVisible,
    autoFillTitle,
    DATE_FORMAT,
    TIME_FORMAT,
  };
}
