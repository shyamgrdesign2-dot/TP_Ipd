/**
 * useSurgeryDetailsController: behaviour of the OT Notes "Surgery Details" section, shared by the
 * legacy view (SurgeryDetails.jsx) and the v2 view
 * (v2/ot/editor/sections/SurgeryDetailsSectionV2.jsx).
 * Moved VERBATIM from SurgeryDetails.jsx (git HEAD 69d3d75dc):
 *   lines 37-77     route state, redux reads, GenX flags, search state, Voice AI hook, option
 *                   fetch effect, createCustomSurgery
 *   lines 384-433   getDiagnosisValue, diagnosis template management, diagnosis Voice AI
 * The JSX inline bodies moved here unchanged as named handlers:
 *   handleProcedureSearch(q)                 lines 139-142 (Select onSearch)
 *   handleProcedureChange(value, option)     lines 148-208 (Select onChange)
 *   handleGenxLookupChange(onSelect, value, option)   lines 248-263
 *   selectSurgeryClassification(entry)       line 275
 *   selectSurgeryGrade(entry)                line 284
 *   handleAnaesthesiaTypeChange(val)         line 303
 *   handleSurgeryDateChange(date)            lines 321-322 (date: dayjs | null)
 *   handleSurgeryStartTimeChange(time)       lines 346-347 (time: dayjs | null)
 *   handleSurgeryEndTimeChange(time)         lines 372-373 (time: dayjs | null)
 *   handleDiagnosisChange(data)              line 464
 *   handleDiagnosisErase()                   lines 479-489
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useEffect, useMemo, useState, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  setSurgeryProcedureName,
  setAnaesthesiaType,
  setSurgeryDate,
  setSurgeryStartTime,
  setSurgeryEndTime,
  setDiagnosis,
  setSurgeryClassification,
  setSurgeryGrade,
  setGenxSurgeryService,
  searchSurgeryProcedures,
  getSurgeryClassificationOptions,
  getSurgeryGradeOptions,
} from "../../../redux/ipd/otNotesSlice";
import { createSurgery } from "../../../redux/surgicalSlice";
import { useTemplateManagement } from "../../../hooks/useTemplateManagement";
import { useVoiceAiRecordingComplete } from "../../../hooks/useVoiceAiRecordingComplete";
import {
  isEmptyRichText,
  isGenxIntegratedIpdHospital,
} from "../../../utils/utils";
import { useLocation } from "react-router-dom";

/** Legacy display / storage formats of the surgery date and times (lines 309, 333, 359). */
export const SURGERY_DATE_FORMAT = "D MMM YYYY";
export const SURGERY_TIME_FORMAT = "h:mm A";

export default function useSurgeryDetailsController(props) {
  const { isEditable = true, sectionData } = props || {};
  const { state } = useLocation();
  const { patientDetails } = state || {};
  const {
    surgeryDetails,
    surgeryProcedureOptions,
    surgeryClassificationOptions,
    surgeryGradeOptions,
  } = useSelector((state) => state.otNotes);
  // Surgery Classification / Grade are GenX-only fields (Zydus + MAHE) feeding the OT request.
  const showGenxSurgeryLookups = isGenxIntegratedIpdHospital();
  // Zydus/MAHE — procedure options come from the GenX service master and only ONE can be
  // picked (the OT request carries a single serviceId); no custom entries against the GenX
  // master.
  const isZydusSingleProcedureSelect = isGenxIntegratedIpdHospital();
  const { profile } = useSelector((state) => state.doctors);
  const initialValue = useMemo(() => surgeryDetails || {}, [surgeryDetails]);
  const dispatch = useDispatch();
  const [autoFillTextToAppend, setAutoFillTextToAppend] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const doctorId =
    patientDetails?.doctor?.id || profile?.id || profile?.um_id || null;
  const patientId = patientDetails?.details?.id || null;
  const admissionId = patientDetails?.admissionId || null;
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId,
    admissionId,
  });

  useEffect(() => {
    dispatch(searchSurgeryProcedures(""));
    if (showGenxSurgeryLookups) {
      dispatch(getSurgeryClassificationOptions());
      dispatch(getSurgeryGradeOptions());
    }
  }, []);

  const createCustomSurgery = async (name) => {
    const masterId = await createSurgery({ name: name });
    return masterId;
  };

  const handleProcedureSearch = (q) => {
    setSearchQuery(q);
    dispatch(searchSurgeryProcedures(q));
  };

  const handleProcedureChange = async (value, option) => {
    if (
      value === undefined ||
      value === null ||
      (Array.isArray(value) && value.length === 0)
    ) {
      dispatch(setSurgeryProcedureName(""));
      if (isZydusSingleProcedureSelect) {
        dispatch(setGenxSurgeryService(null));
      }
      setSearchQuery(""); // Clear search query
      return;
    }

    if (isZydusSingleProcedureSelect) {
      // Single select — remember the picked GenX service so the OT request can send
      // its serviceMasterId even after the options list changes with a new search.
      try {
        const parsed = option?.key ? JSON.parse(option.key) : null;
        dispatch(
          setGenxSurgeryService(
            parsed?.serviceMasterId
              ? {
                  serviceMasterId: String(parsed.serviceMasterId),
                  name: parsed.name,
                }
              : null
          )
        );
      } catch (e) {
        dispatch(setGenxSurgeryService(null));
      }
      dispatch(setSurgeryProcedureName(value));
      return;
    }

    try {
      // Handle multiple selections - check if the last selected option is custom
      const options = Array.isArray(option) ? option : [option];
      const lastOption = options[options.length - 1];
      const parsed = lastOption?.key
        ? JSON.parse(lastOption.key)
        : null;

      if (parsed?.isCustom) {
        // Create custom surgery and update the options list
        await createCustomSurgery(parsed.name);

        // Refresh the surgery procedures list to include the new custom item
        dispatch(searchSurgeryProcedures(""));

        setSearchQuery(""); // Clear search query after adding custom
      }

      // For multiple selection, store the entire array of selected values
      dispatch(setSurgeryProcedureName(value));
    } catch (e) {
      console.error("Error handling surgery selection:", e);
      dispatch(setSurgeryProcedureName(value));
    }
  };

  const handleGenxLookupChange = (onSelect, value, option) => {
    if (value === undefined || value === null) {
      onSelect(null);
      return;
    }
    const entry = option?.entry;
    onSelect(
      entry
        ? {
            lookUpId: String(entry.lookUpId),
            lookupName: entry.lookupName,
            lookupCode: entry.lookupCode,
          }
        : null
    );
  };

  const selectSurgeryClassification = (entry) =>
    dispatch(setSurgeryClassification(entry));

  const selectSurgeryGrade = (entry) => dispatch(setSurgeryGrade(entry));

  const handleAnaesthesiaTypeChange = (val) => dispatch(setAnaesthesiaType(val));

  const handleSurgeryDateChange = (date) =>
    dispatch(setSurgeryDate(date ? date.format(SURGERY_DATE_FORMAT) : ""));

  const handleSurgeryStartTimeChange = (time) =>
    dispatch(setSurgeryStartTime(time ? time.format(SURGERY_TIME_FORMAT) : ""));

  const handleSurgeryEndTimeChange = (time) =>
    dispatch(setSurgeryEndTime(time ? time.format(SURGERY_TIME_FORMAT) : ""));

  const getDiagnosisValue = useCallback(() => {
    if (initialValue?.diagnosis && initialValue?.diagnosis.length) {
      return initialValue.diagnosis;
    }
    return [
      {
        type: "paragraph",
        children: [{ text: "" }],
      },
    ];
  }, [initialValue?.diagnosis]);

  const {
    templates: diagnosisTemplates,
    templatesLoading: diagnosisTemplatesLoading,
    handleTemplateSelected: handleDiagnosisTemplateSelected,
    handleAddTemplate: handleDiagnosisAddTemplate,
    handleUpdateTemplate: handleDiagnosisUpdateTemplate,
    handleDeleteTemplate: handleDiagnosisDeleteTemplate,
    refreshTemplates: refreshDiagnosisTemplates,
  } = useTemplateManagement({
    moduleName: "otDiagnosis",
    templateSite: "ipd",
    doctorId,
    isEditable,
    moduleType: "richText",
    getCurrentValue: getDiagnosisValue,
    onValueChange: useCallback(
      (data) => {
        dispatch(setDiagnosis(data));
      },
      [dispatch]
    ),
  });

  const handleAIRecordingComplete = useCallback(
    (payload, callback) =>
      submitVoiceAiRecording({
        payload,
        schemaKey: "OT_NOTES.surgeryDetails.diagnosis",
        previousOutput: initialValue?.diagnosis,
        onSuccess: (updatedData) => {
          if (!isEmptyRichText(updatedData)) {
            dispatch(setDiagnosis(updatedData));
          }
        },
        callback,
      }),
    [dispatch, initialValue?.diagnosis, submitVoiceAiRecording]
  );

  const handleDiagnosisChange = (data) => dispatch(setDiagnosis(data));

  const handleDiagnosisErase = () => {
    dispatch(
      setDiagnosis([
        {
          type: "paragraph",
          children: [{ text: "" }],
        },
      ])
    );
    setAutoFillTextToAppend(["clear"]);
  };

  return {
    isEditable,
    sectionData,
    patientDetails,
    surgeryDetails,
    surgeryProcedureOptions,
    surgeryClassificationOptions,
    surgeryGradeOptions,
    showGenxSurgeryLookups,
    isZydusSingleProcedureSelect,
    profile,
    initialValue,
    dispatch,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    searchQuery,
    setSearchQuery,
    doctorId,
    patientId,
    admissionId,
    submitVoiceAiRecording,
    createCustomSurgery,
    handleProcedureSearch,
    handleProcedureChange,
    handleGenxLookupChange,
    selectSurgeryClassification,
    selectSurgeryGrade,
    handleAnaesthesiaTypeChange,
    handleSurgeryDateChange,
    handleSurgeryStartTimeChange,
    handleSurgeryEndTimeChange,
    getDiagnosisValue,
    diagnosisTemplates,
    diagnosisTemplatesLoading,
    handleDiagnosisTemplateSelected,
    handleDiagnosisAddTemplate,
    handleDiagnosisUpdateTemplate,
    handleDiagnosisDeleteTemplate,
    refreshDiagnosisTemplates,
    handleAIRecordingComplete,
    handleDiagnosisChange,
    handleDiagnosisErase,
  };
}
