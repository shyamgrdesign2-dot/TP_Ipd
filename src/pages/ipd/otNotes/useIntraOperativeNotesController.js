/**
 * useIntraOperativeNotesController: behaviour of the OT Notes "Intra Operative Notes" section,
 * shared by the legacy view (IntraOperativeNotes.jsx, also rendered read-only by the OT
 * timeline) and the v2 view (v2/ot/editor/sections/IntraOperativeNotesSectionV2.jsx).
 * Moved VERBATIM from IntraOperativeNotes.jsx lines 49-359 (git HEAD 69d3d75dc): redux reads,
 * handleChange (also used by the metrics inputs with a parentId), value getters, template
 * management (three rich text fields), Voice AI handlers, change / erase / autofill maps.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { setIntraOperativeNotes } from "../../../redux/ipd/otNotesSlice";
import { isEmptyRichText } from "../../../utils/utils";
import { useTemplateManagement } from "../../../hooks/useTemplateManagement";
import { useVoiceAiRecordingComplete } from "../../../hooks/useVoiceAiRecordingComplete";

export default function useIntraOperativeNotesController(props) {
  const { isEditable = true, sectionData, patientDetails = {} } = props || {};
  let { intraOperativeNotes = {} } = useSelector((state) => state.otNotes);
  intraOperativeNotes = props?.intraOperativeNotes || intraOperativeNotes;
  const { profile } = useSelector((state) => state.doctors);
  const [autoFillTextToAppend, setAutoFillTextToAppend] = useState({});
  const dispatch = useDispatch();
  const doctorId =
    patientDetails?.doctor?.id || profile?.id || profile?.um_id || null;
  const patientId = patientDetails?.details?.id || null;
  const admissionId = patientDetails?.admissionId || null;
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId,
    admissionId,
  });
  const handleChange = useCallback(
    (value, key, parentId = null) => {
      if (!isEditable) return;
      dispatch(setIntraOperativeNotes({ key, value, parentId }));
    },
    [dispatch, isEditable]
  );
  const defaultRichText = useMemo(
    () => [
      {
        type: "paragraph",
        children: [{ text: "" }],
      },
    ],
    []
  );

  // Map section data IDs to Redux keys
  // Section IDs: complicationsSeverity, specimensSent, implantsUsed
  // Redux Keys: complicationsSeverity, specimensSent, implantsUsed
  // Note: Section IDs and Redux keys are the same for all fields
  const getReduxKey = useCallback((sectionId) => {
    const mapping = {
      complicationsSeverity: "complicationsSeverity", // Section ID = Redux key
      specimensSent: "specimensSent", // Section ID = Redux key
      implantsUsed: "implantsUsed", // Section ID = Redux key
    };
    return mapping[sectionId] || sectionId;
  }, []);

  // Helper to get field value by section ID (converts to Redux key)
  const getFieldValueByKey = useCallback(
    (sectionId) => {
      const reduxKey = getReduxKey(sectionId);
      // Redux stores as: intraOperativeNotes[reduxKey] = { value: [...] }
      const reduxEntry =
        props.intraOperativeNotes?.[reduxKey] ??
        intraOperativeNotes?.[reduxKey];

      // Check if it's stored as a direct array (legacy format)
      if (Array.isArray(reduxEntry) && reduxEntry.length) {
        return reduxEntry;
      }

      // Check if it's stored as { value: [...] }
      if (
        reduxEntry?.value &&
        Array.isArray(reduxEntry.value) &&
        reduxEntry.value.length
      ) {
        return reduxEntry.value;
      }

      return defaultRichText;
    },
    [
      intraOperativeNotes,
      props.intraOperativeNotes,
      defaultRichText,
      getReduxKey,
    ]
  );

  // Memoize field values to prevent infinite loops - use section IDs
  const complicationSeverityValue = useMemo(
    () => getFieldValueByKey("complicationsSeverity"), // Section ID
    [getFieldValueByKey]
  );
  const specimensSentValue = useMemo(
    () => getFieldValueByKey("specimensSent"), // Section ID
    [getFieldValueByKey]
  );
  const implantsProstheticsUsedValue = useMemo(
    () => getFieldValueByKey("implantsUsed"), // Section ID
    [getFieldValueByKey]
  );

  // Use ref to store the latest handleChange to prevent callback recreation
  const handleChangeRef = useRef(handleChange);
  useEffect(() => {
    handleChangeRef.current = handleChange;
  }, [handleChange]);

  // Stable callbacks for template management - use Redux keys for dispatch
  const handleComplicationSeverityChange = useCallback(
    (data) => {
      handleChange(data, "complicationsSeverity"); // Redux key
    },
    [handleChange]
  );

  const handleSpecimensSentChange = useCallback(
    (data) => {
      handleChange(data, "specimensSent"); // Redux key
    },
    [handleChange]
  );

  const handleImplantsProstheticsUsedChange = useCallback(
    (data) => {
      handleChange(data, "implantsUsed"); // Redux key
    },
    [handleChange]
  );

  const getComplicationSeverityValue = useCallback(
    () => complicationSeverityValue,
    [complicationSeverityValue]
  );

  const getSpecimensSentValue = useCallback(
    () => specimensSentValue,
    [specimensSentValue]
  );

  const getImplantsProstheticsUsedValue = useCallback(
    () => implantsProstheticsUsedValue,
    [implantsProstheticsUsedValue]
  );

  const useIntraTemplate = (
    moduleName,
    key,
    getCurrentValueFn,
    onValueChangeFn
  ) =>
    useTemplateManagement({
      moduleName,
      templateSite: "ipd",
      doctorId,
      isEditable,
      moduleType: "richText",
      getCurrentValue: getCurrentValueFn,
      onValueChange: onValueChangeFn,
    });

  const complicationTemplate = useIntraTemplate(
    "complicationsSeverity",
    "complicationsSeverity",
    getComplicationSeverityValue,
    handleComplicationSeverityChange
  );
  const specimensTemplate = useIntraTemplate(
    "specimensSent",
    "specimensSent",
    getSpecimensSentValue,
    handleSpecimensSentChange
  );
  const implantsTemplate = useIntraTemplate(
    "implantsUsed",
    "implantsUsed",
    getImplantsProstheticsUsedValue,
    handleImplantsProstheticsUsedChange
  );

  // Map using section IDs (what data?.id will be)
  const templateMap = useMemo(
    () => ({
      complicationsSeverity: complicationTemplate, // Section ID
      specimensSent: specimensTemplate, // Section ID
      implantsUsed: implantsTemplate, // Section ID
    }),
    [complicationTemplate, specimensTemplate, implantsTemplate]
  );

  const getVoiceHandler = useCallback(
    (sectionId) => (payload, callback) => {
      const reduxKey = getReduxKey(sectionId);
      submitVoiceAiRecording({
        payload,
        schemaKey: `OT_NOTES.intraOperativeNotes.${reduxKey}`,
        previousOutput: getFieldValueByKey(sectionId),
        onSuccess: (updatedData) => {
          if (!isEmptyRichText(updatedData)) {
            handleChange(updatedData, reduxKey);
          }
        },
        callback,
      });
    },
    [getFieldValueByKey, getReduxKey, handleChange, submitVoiceAiRecording]
  );

  // Memoize onChange callbacks for each field - map section IDs to Redux keys
  // Use ref to avoid dependency on handleChange
  const handleComplicationSeverityOnChange = useCallback(
    (val) => handleChangeRef.current(val, "complicationsSeverity"), // Redux key
    [] // Empty deps - use ref to get latest handleChange
  );
  const handleSpecimensSentOnChange = useCallback(
    (val) => handleChangeRef.current(val, "specimensSent"), // Redux key
    []
  );
  const handleImplantsProstheticsUsedOnChange = useCallback(
    (val) => handleChangeRef.current(val, "implantsUsed"), // Redux key
    []
  );

  // Memoize onErase callbacks - use Redux keys for dispatch, section IDs for state keys
  const handleComplicationSeverityOnErase = useCallback(() => {
    handleChangeRef.current(defaultRichText, "complicationsSeverity"); // Redux key
    setAutoFillTextToAppend((prev) => ({
      ...prev,
      ["complicationsSeverity"]: ["clear"], // Section ID for state key
    }));
  }, [defaultRichText]);

  const handleSpecimensSentOnErase = useCallback(() => {
    handleChangeRef.current(defaultRichText, "specimensSent"); // Redux key
    setAutoFillTextToAppend((prev) => ({
      ...prev,
      ["specimensSent"]: ["clear"], // Section ID for state key
    }));
  }, [defaultRichText]);

  const handleImplantsProstheticsUsedOnErase = useCallback(() => {
    handleChangeRef.current(defaultRichText, "implantsUsed"); // Redux key - corrected
    setAutoFillTextToAppend((prev) => ({
      ...prev,
      ["implantsUsed"]: ["clear"], // Section ID for state key
    }));
  }, [defaultRichText]);

  // Memoize setAutoFillTextToAppend callbacks - use section IDs for state keys
  const handleSetComplicationSeverityAutoFill = useCallback((value) => {
    setAutoFillTextToAppend((prev) => ({
      ...prev,
      ["complicationsSeverity"]: value, // Section ID
    }));
  }, []);

  const handleSetSpecimensSentAutoFill = useCallback((value) => {
    setAutoFillTextToAppend((prev) => ({
      ...prev,
      ["specimensSent"]: value, // Section ID
    }));
  }, []);

  const handleSetImplantsProstheticsUsedAutoFill = useCallback((value) => {
    setAutoFillTextToAppend((prev) => ({
      ...prev,
      ["implantsUsed"]: value, // Section ID
    }));
  }, []);

  // Create maps using section IDs (what data?.id will be)
  const onChangeMap = useMemo(
    () => ({
      complicationsSeverity: handleComplicationSeverityOnChange, // Section ID
      specimensSent: handleSpecimensSentOnChange, // Section ID
      implantsUsed: handleImplantsProstheticsUsedOnChange, // Section ID
    }),
    [
      handleComplicationSeverityOnChange,
      handleSpecimensSentOnChange,
      handleImplantsProstheticsUsedOnChange,
    ]
  );

  const onEraseMap = useMemo(
    () => ({
      complicationsSeverity: handleComplicationSeverityOnErase, // Section ID
      specimensSent: handleSpecimensSentOnErase, // Section ID
      implantsUsed: handleImplantsProstheticsUsedOnErase, // Section ID
    }),
    [
      handleComplicationSeverityOnErase,
      handleSpecimensSentOnErase,
      handleImplantsProstheticsUsedOnErase,
    ]
  );

  const setAutoFillMap = useMemo(
    () => ({
      complicationsSeverity: handleSetComplicationSeverityAutoFill,
      specimensSent: handleSetSpecimensSentAutoFill,
      implantsUsed: handleSetImplantsProstheticsUsedAutoFill,
    }),
    [
      handleSetComplicationSeverityAutoFill,
      handleSetSpecimensSentAutoFill,
      handleSetImplantsProstheticsUsedAutoFill,
    ]
  );

  const initialValueMap = useMemo(
    () => ({
      complicationsSeverity: complicationSeverityValue,
      specimensSent: specimensSentValue,
      implantsUsed: implantsProstheticsUsedValue,
    }),
    [
      complicationSeverityValue,
      specimensSentValue,
      implantsProstheticsUsedValue,
    ]
  );

  return {
    isEditable,
    sectionData,
    patientDetails,
    intraOperativeNotes,
    profile,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    dispatch,
    doctorId,
    patientId,
    admissionId,
    submitVoiceAiRecording,
    handleChange,
    defaultRichText,
    getReduxKey,
    getFieldValueByKey,
    complicationSeverityValue,
    specimensSentValue,
    implantsProstheticsUsedValue,
    templateMap,
    getVoiceHandler,
    onChangeMap,
    onEraseMap,
    setAutoFillMap,
    initialValueMap,
  };
}
