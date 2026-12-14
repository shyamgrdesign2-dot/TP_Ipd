/**
 * useProgressNotesController: behaviour of the Progress Notes editor
 * (/ipd/patient-details/progress-notes), shared by the legacy view (progressNotes.jsx) and the
 * v2 view (v2/progress/editor/ProgressNotesEditorV2.jsx).
 * Moved VERBATIM from progressNotes.jsx (git HEAD 69d3d75dc):
 *   lines 81-542  route state, form state, redux reads, custom modules, effects, request data,
 *                 Voice AI / Snap Rx digitisation, save (validation toast, success toast,
 *                 navigation), main CTA lock, autofill handlers
 *   lines 634-637 time period state (FilledBy card)
 *   lines 684-734 customisation drawer (Default Settings / Save) and back confirmation
 * Same statement order, hook order and dependency arrays. The save toasts keep their JSX here
 * because they are part of the save behaviour.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IPD } from "../../../utils/locale";
import { message } from "antd";
import { useDispatch } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import {
  getProgressNotes,
  resetProgressNotes,
  setFindings,
  setVitals,
  updateProgressNotes,
  setChiefComplaint,
  setAdditionalRemarks,
  setCurrentProgressNote,
  setPhysicalExaminationBasicData,
} from "../../../redux/ipd/progressNotesSlice.js";
import {
  getCustomization,
  updateCustomization,
} from "../../../redux/ipd/ipdSlice";
import dayjs from "dayjs";
import { useSelector } from "react-redux";
import useIpdCustomModules from "../../../hooks/useIpdCustomModules";
import { MESSAGE_KEY } from "../../../utils/constants";
import visitEnd from "../../../assets/images/end-visit.svg";
import imgCloseVisit from "../../../assets/images/close-visit.svg";
import alertIcon from "../../../assets/images/alertIcon.svg";
import { isEmptyRichText } from "../../../components/PDFGenerator/index.js";
import useProgressNotesRequestData from "../../../hooks/useProgressNotesRequestData";
import { useVoiceAiRecordingComplete } from "../../../hooks/useVoiceAiRecordingComplete";
import useIpdVoiceSidebarDisplay from "../../../hooks/useIpdVoiceSidebarDisplay";
import usePatientContext from "../doctorAgent/stores/patientContext";
import useIpdVoiceFormApply from "../../../hooks/useIpdVoiceFormApply";
import { parseIpdVoiceRxResponse } from "../components/voiceNotes/ipdVoiceNotesUtils";
import { progressNoteHasTypedData } from "./progressNotesHelpers";

export default function useProgressNotesController() {
  const dispatch = useDispatch();
  const { state } = useLocation();
  const {
    progressNotesData,
    patient_data,
    patientDetails,
    isEditable = true,
    fromTab,
  } = state || {};
  const patientId = patientDetails?.details?.id;
  const { admissionId } = patientDetails || {};
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId,
    admissionId,
    isRichTextRequired: false,
  });

  // const { isEditable = true } = props; // Default patientId for testing

  const navigate = useNavigate();
  const [isBackModalOpen, setIsBackModalOpen] = useState(false);
  const [open, setOpen] = useState(true);
  const [showCustomisationDrawer, setShowCustomisationDrawer] = useState(false);
  const [isMainCtaSubmitting, setIsMainCtaSubmitting] = useState(false);
  const mainCtaLockRef = useRef(false);
  const [filledDate, setFilledDate] = useState(new Date());
  const [filledAtTime, setFilledAtTime] = useState(new Date());
  const [shouldAutofill, setShouldAutofill] = useState(false);
  const [activeAssistantPanel, setActiveAssistantPanel] = useState(null);

  const customModuleFormType = IPD.CUSTOM_MODULE_FORM_TYPES.progressNotes;

  const mergeDateAndTime = useCallback((dateValue, timeValue) => {
    const dateMoment = dayjs(dateValue ?? new Date());
    const validDate = dateMoment.isValid() ? dateMoment : dayjs();

    const timeSource = timeValue ?? dateValue ?? new Date();
    const timeMoment = dayjs(timeSource);
    const validTime = timeMoment.isValid() ? timeMoment : dayjs();

    return validDate
      .set("hour", validTime.hour())
      .set("minute", validTime.minute())
      .set("second", validTime.second())
      .set("millisecond", validTime.millisecond())
      .toDate();
  }, []);

  const handleFilledDateChange = useCallback(
    (value) => {
      const merged = mergeDateAndTime(value, filledAtTime);
      setFilledDate(merged);
      setFilledAtTime(merged);
    },
    [mergeDateAndTime, filledAtTime]
  );

  const handleFilledTimeChange = useCallback(
    (value) => {
      const merged = mergeDateAndTime(filledDate, value);
      setFilledDate(merged);
      setFilledAtTime(merged);
    },
    [mergeDateAndTime, filledDate]
  );

  const {
    progressNotes,
    currentProgressNote,
    isUpdating,
    chiefComplaint,
    findings,
    vitals,
    additionalRemarks,
    physicalExaminationBasicData,
  } = useSelector((state) => state.progressNotes);
  // The list is {} until notes load, and a failed fetch resets it to {}.
  // Treating that object as an array makes `.some` throw on the typed form.
  const progressNoteList = Array.isArray(progressNotes) ? progressNotes : [];
  const lastTypedProgress = progressNoteList.reduce(
    (found, row) => (progressNoteHasTypedData(row) ? row : found),
    null
  );

  const { customization = {} } = useSelector((state) => state.ipd);
  const { profile } = useSelector((state) => state.doctors);

  const { progressNotes: progressNotesCustomization = [] } = customization;
  const [modelData, setModelData] = useState(
    progressNotesCustomization.length > 0
      ? progressNotesCustomization
      : IPD.DEFAULT_PROGRESS_NOTES_FORM_STRUCTURE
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
    sanitizeModelData
  } = useIpdCustomModules({
    formType: customModuleFormType,
    customizationKey: customModuleFormType,
    modelData,
    setModelData,
    admissionId,
    patientId,
    patientData: patient_data,
    isEditable,
  });

  useEffect(() => {
    if (progressNotesCustomization.length > 0) {
      setModelData(sanitizeModelData(progressNotesCustomization));
    }
  }, [progressNotesCustomization]);

  // Preload from navigation state when user clicked Edit from the timeline
  useEffect(() => {
    if (progressNotesData && progressNotesData.raw) {
      const raw = progressNotesData.raw;
      const pn = raw.progressNotes || {};
      dispatch(setCurrentProgressNote(raw));
      if (Array.isArray(pn.chiefComplaint))
        dispatch(setChiefComplaint(pn.chiefComplaint));
      if (Array.isArray(pn.findings)) dispatch(setFindings(pn.findings));
      if (pn.vitals && typeof pn.vitals === "object")
        dispatch(setVitals(pn.vitals));
      if (pn.examination && typeof pn.examination === "object")
        dispatch(setPhysicalExaminationBasicData(pn.examination));
      if (Array.isArray(pn.additionalRemarks))
        dispatch(setAdditionalRemarks(pn.additionalRemarks));
      if (pn.date) setFilledDate(new Date(pn.date));
      // prefer explicit time field, fallback to timestamp
      if (pn.time) setFilledAtTime(new Date(pn.time));
    }
  }, [progressNotesData, dispatch]);

  // If navigated directly (no state), ensure customization and fetch list for autofill/use
  useEffect(() => {
    dispatch(getCustomization({doctorId: patientDetails?.doctor?.id}));
    if (patientId && admissionId) {
      dispatch(getProgressNotes({ patientId, admissionId }));
    }
  }, [dispatch, patientId, admissionId]);

  useEffect(() => {
    hydrateFromSavedModules(
      currentProgressNote?.progressNotes?.customModules || []
    );
  }, [
    currentProgressNote?.progressNotes?.customModules,
    hydrateFromSavedModules,
  ]);

  // Load filledDate and filledAtTime from current note if it changes (kept, with minor fix)
  useEffect(() => {
    if (currentProgressNote && currentProgressNote.progressNotes) {
      if (currentProgressNote.progressNotes.date) {
        setFilledDate(new Date(currentProgressNote.progressNotes.date));
      }
      if (currentProgressNote.progressNotes.time) {
        setFilledAtTime(new Date(currentProgressNote.progressNotes.time));
      }
    }
  }, [currentProgressNote]);

  const isDataPresent = useMemo(() => {
    return (
      Object.values(vitals).some((item) => !!item) ||
      !isEmptyRichText(chiefComplaint) ||
      !isEmptyRichText(findings) ||
      !isEmptyRichText(additionalRemarks)
    );
  }, [vitals, chiefComplaint, findings, additionalRemarks]);

  const progressNotesRequestData = useProgressNotesRequestData({
    vitals,
    chiefComplaint,
    findings,
    physicalExaminationBasicData,
    additionalRemarks,
    filledDate,
    filledAtTime,
    customModuleContents,
    serializeCustomModules,
  });

  const handleDigitizationSuccess = useCallback(
    (digitizedData) => {
      const updatedNotes = digitizedData?.progressNotes || digitizedData;
      if (!updatedNotes) return;
      if (updatedNotes.vitals) dispatch(setVitals(updatedNotes.vitals));
      if (updatedNotes.chiefComplaint)
        dispatch(setChiefComplaint(updatedNotes.chiefComplaint));
      if (updatedNotes.findings) dispatch(setFindings(updatedNotes.findings));
      if (updatedNotes.additionalRemarks)
        dispatch(setAdditionalRemarks(updatedNotes.additionalRemarks));
      if (updatedNotes.examination)
        dispatch(setPhysicalExaminationBasicData(updatedNotes.examination));
      if (updatedNotes.date) setFilledDate(new Date(updatedNotes.date));
      if (updatedNotes.time) setFilledAtTime(new Date(updatedNotes.time));
    },
    [dispatch]
  );

  const handleAIRecordingComplete = useCallback(
    (payload, callback) =>
      submitVoiceAiRecording({
        payload,
        schemaKey: "PROGRESS_NOTES",
        previousOutput: progressNotesRequestData,
        parseResponse: (response) =>
          parseIpdVoiceRxResponse(response, customModuleFormType),
        onSuccess: handleDigitizationSuccess,
        callback,
        fallbackToTranscription: false,
      }),
    [handleDigitizationSuccess, progressNotesRequestData, submitVoiceAiRecording]
  );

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

  const saveProgressNotes = async () => {
    try {
      // Validate that there's actual data to save
      const hasVitalsData =
        vitals &&
        Object.values(vitals).some(
          (value) => value !== null && value !== undefined && value !== ""
        );

      // Helper function to check if rich text editor data has meaningful content
      // Handles multiple structures:
      // 1. paragraph → text (existing structure)
      // 2. list-item → text (direct text children)
      // 3. list-item → paragraph → text (nested structure)
      // 4. numbered-list/bulleted-list → list-item → text/paragraph → text
      const hasRichTextContent = (data) => {
        if (!Array.isArray(data) || data.length === 0) return false;

        // Recursive function to check if a node has non-empty text content
        const hasTextInNode = (node) => {
          if (!node || typeof node !== "object") return false;

          // Check if node is a text node with non-empty text
          if (node.text !== undefined) {
            return typeof node.text === "string" && node.text.trim() !== "";
          }

          // If node has children, recursively check them
          if (node.children && Array.isArray(node.children)) {
            return node.children.some((child) => hasTextInNode(child));
          }

          return false;
        };

        // Check each top-level item
        return data.some((item) => {
          // Check if item has children
          if (item && item.children && Array.isArray(item.children)) {
            // Check if any child has text content (handles both direct text and nested structures)
            return item.children.some((child) => hasTextInNode(child));
          }
          
          // Also check if the item itself is a text node
          if (item && item.text !== undefined) {
            return typeof item.text === "string" && item.text.trim() !== "";
          }
          
          return false;
        });
      };

      const hasChiefComplaint =
        chiefComplaint &&
        chiefComplaint.length > 0 &&
        hasRichTextContent(chiefComplaint);
      const hasFindings =
        findings && findings.length > 0 && hasRichTextContent(findings);
      const hasAdditionalRemarks =
        additionalRemarks &&
        additionalRemarks.length > 0 &&
        hasRichTextContent(additionalRemarks);

      // Check if any field has meaningful data
      const hasAnyData =
        hasVitalsData ||
        hasChiefComplaint ||
        hasFindings ||
        hasAdditionalRemarks ||
        customModuleContents.length > 0;

      if (!hasAnyData) {
        message.open({
          key: MESSAGE_KEY,
          // type: "error",
          className: "message-appointment",
          content: (
            <div className="d-flex align-items-center">
              <img src={alertIcon} className="me-3" alt="Alert" />
              <div>
                <div className="title-common text-start fontroboto">
                  Please fill in at least one field before saving!
                </div>
              </div>
              <img
                src={imgCloseVisit}
                className="ms-3"
                onClick={() => message.destroy()}
                alt="Close"
              />
            </div>
          ),
          duration: 3,
        });
        return; // Exit early if no data
      }

      // Update existing note (requires _id). If none, try to use currentProgressNote or skip _id.
      const result = await dispatch(
        updateProgressNotes({
          patientId,
          admissionId,
          _id: currentProgressNote?._id || progressNotesData?._id,
          data: progressNotesRequestData,
        })
      );

      if (result.type.endsWith("fulfilled")) {
        message.open({
          key: MESSAGE_KEY,
          type: "",
          className: "message-appointment",
          content: (
            <div className="d-flex align-items-center">
              <img src={visitEnd} className="me-3" alt="Success" />
              <div>
                <div className="title-common text-start fontroboto">
                  Progress Notes Saved Successfully!
                </div>
              </div>
              <img
                src={imgCloseVisit}
                className="ms-3"
                onClick={() => message.destroy()}
                alt="Close"
              />
            </div>
          ),
          duration: 3,
        });
        dispatch(resetProgressNotes());
      } else {
        console.error("Failed to update progress notes");
      }

      // Refresh the notes after saving
      await dispatch(getProgressNotes({ patientId, admissionId }));
      navigate(`/ipd/patient-details`, {
        replace: true,
        state: {
          patient_data,
          patientDetails,
          isEditable: false,
          fromTab,
          activeTab: "progress", // This will help identify which tab to show
        },
      });
    } catch (error) {
      console.error("Error saving progress notes:", error);
    }
  };

  const handleMainCtaClick = async (...args) => {
    if (mainCtaLockRef.current) return;
    mainCtaLockRef.current = true;
    setIsMainCtaSubmitting(true);
    try {
      const result = saveProgressNotes?.(...args);
      if (result && typeof result.then === "function") {
        await result;
      }
    } finally {
      mainCtaLockRef.current = false;
      setIsMainCtaSubmitting(false);
    }
  };

  const handleAutofillVitals = () => {
    if (lastTypedProgress?.progressNotes?.vitals) {
      dispatch(setVitals(lastTypedProgress.progressNotes.vitals));
    }
  };

  const handleAutofillFindings = () => {
    if (lastTypedProgress?.progressNotes?.findings) {
      dispatch(setFindings(lastTypedProgress.progressNotes.findings));
    }
  };

  const handleAutofillChiefComplaint = () => {
    if (lastTypedProgress?.progressNotes?.chiefComplaint) {
      dispatch(setChiefComplaint(lastTypedProgress.progressNotes.chiefComplaint));
    }
  };

  const handleAutofillAdditionalRemarks = () => {
    if (lastTypedProgress?.progressNotes?.additionalRemarks) {
      dispatch(
        setAdditionalRemarks(lastTypedProgress.progressNotes.additionalRemarks)
      );
    }
  };

  // Main autofill function that calls all individual autofill functions
  const handleAutofillAll = () => {
    console.log("handleAutofillAll called with progressNotes:", progressNotes);
    setShouldAutofill(true);
    if (lastTypedProgress?.progressNotes) {
      console.log(
        "Dispatching Redux actions with data:",
        lastTypedProgress.progressNotes
      );

      // Call all individual autofill functions
      handleAutofillChiefComplaint();
      handleAutofillFindings();
      handleAutofillVitals();
      handleAutofillAdditionalRemarks();

      console.log(
        "Autofilled all sections from latest progress note:",
        lastTypedProgress.progressNotes
      );
    } else {
      console.log("No previous progress notes found for autofill");
    }
    setTimeout(() => {
      setShouldAutofill(false);
    }, 100);
  };

  const [selectedTimePeriod, setSelectedTimePeriod] = useState("Morning");
  const handleTimePeriodChange = useCallback((value) => {
    setSelectedTimePeriod(value);
  }, []);

  const handleDefaultClick = () => {
    const defaultModules = [
      ...IPD.DEFAULT_PROGRESS_NOTES_FORM_STRUCTURE,
      ...defaultCustomModulesForCustomization,
    ];
    setModelData(defaultModules);
    setShowCustomisationDrawer(false);
    const newData = {
      ...customization,
      progressNotes: defaultModules,
    };
    dispatch(updateCustomization({ doctorId: patientDetails?.doctor?.id, customization: newData }));
  };

  const handleSaveCustomization = () => {
    setShowCustomisationDrawer(false);
    const newData = { ...customization, progressNotes: [...modelData] };
    dispatch(updateCustomization({ doctorId: patientDetails?.doctor?.id, customization: newData }));
  };

  const handleBackConfirmation = () => {
    if (!patientDetails?.details?.id && !patientDetails?.admissionId) {
      setIsBackModalOpen(false);
      navigate(`/ipd/patient-details`, {
        state: { ...state, activeTab: "progress", isEditable: false, fromTab },
        replace: true,
      });
      setOpen(false);
    }
    try {
      // dispatch(
      //   getProgressNotes({
      //     patientId: patientDetails?.details?.id,
      //     admissionId: patientDetails?.admissionId,
      //   })
      // ).then((res) => {
      // addDataToStore(res.payload.assessment);
      dispatch(resetProgressNotes());
      navigate(`/ipd/patient-details`, {
        state: { ...state, activeTab: "progress", isEditable: false, fromTab },
        replace: true,
      });
      setIsBackModalOpen(false);
      setOpen(false);
      // });
    } catch (err) {
      console.error(err, "error");
      setIsBackModalOpen(false);
      setOpen(false);
    }
  };

  return {
    dispatch,
    state,
    progressNotesData,
    patient_data,
    patientDetails,
    isEditable,
    fromTab,
    patientId,
    admissionId,
    navigate,
    isBackModalOpen,
    setIsBackModalOpen,
    open,
    setOpen,
    showCustomisationDrawer,
    setShowCustomisationDrawer,
    isMainCtaSubmitting,
    filledDate,
    filledAtTime,
    shouldAutofill,
    activeAssistantPanel,
    setActiveAssistantPanel,
    customModuleFormType,
    handleFilledDateChange,
    handleFilledTimeChange,
    progressNotes,
    currentProgressNote,
    isUpdating,
    chiefComplaint,
    findings,
    vitals,
    additionalRemarks,
    physicalExaminationBasicData,
    progressNoteList,
    lastTypedProgress,
    customization,
    profile,
    modelData,
    setModelData,
    customModuleContents,
    isCustomModuleSection,
    renderCustomModuleComponent,
    renderCustomModulesFooter,
    handleCustomModuleRenamed,
    handleCustomModuleDeleted,
    isDataPresent,
    progressNotesRequestData,
    handleDigitizationSuccess,
    handleAIRecordingComplete,
    voiceSidebarProps,
    isVoiceSidebarVisible,
    saveProgressNotes,
    handleMainCtaClick,
    handleAutofillAll,
    selectedTimePeriod,
    setSelectedTimePeriod,
    handleTimePeriodChange,
    handleDefaultClick,
    handleSaveCustomization,
    handleBackConfirmation,
  };
}
