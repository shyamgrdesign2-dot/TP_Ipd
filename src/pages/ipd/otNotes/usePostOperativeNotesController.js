/**
 * usePostOperativeNotesController: behaviour of the OT Notes "Post Operative Notes" section,
 * shared by the legacy view (PostOperativeNotes.jsx, also rendered read-only by the OT timeline)
 * and the v2 view (v2/ot/editor/sections/PostOperativeNotesSectionV2.jsx).
 * Moved VERBATIM from PostOperativeNotes.jsx lines 23-48 and 87-195 (git HEAD 69d3d75dc): redux
 * reads, ward list, handleChange, additional instructions value / template / erase / autofill /
 * Voice AI. The Post-op Destination Select's inline onChange (lines 79-81) moved here unchanged
 * as handlePostOpDestinationChange(data, val).
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { setPostOperativeNotes } from "../../../redux/ipd/otNotesSlice";
import { isEmptyRichText } from "../../../utils/utils";
import { useTemplateManagement } from "../../../hooks/useTemplateManagement";
import { useLocation } from "react-router-dom";
import { useVoiceAiRecordingComplete } from "../../../hooks/useVoiceAiRecordingComplete";

export default function usePostOperativeNotesController(props) {
  const { isEditable = true, sectionData } = props || {};
  const { state } = useLocation();
  const { patientDetails } = state || {};
  let { postOperativeNotes = {} } = useSelector((state) => state.otNotes);
  postOperativeNotes = props.postOperativeNotes || postOperativeNotes;
  const { profile } = useSelector((state) => state.doctors);
  const [autoFillTextToAppend, setAutoFillTextToAppend] = useState({});
  const dispatch = useDispatch();
  const {
    filters: { ward: wardFilters },
  } = useSelector((state) => state.inPatients);
  const handleChange = useCallback(
    (value, key) => {
      dispatch(setPostOperativeNotes({ key, value }));
    },
    [dispatch]
  );

  const wards = useMemo(() => {
    return (
      wardFilters?.map((ward) => ({
        id: ward.id,
        name: ward.title,
      })) || []
    );
  }, [wardFilters]);

  const handlePostOpDestinationChange = (data, val) =>
    dispatch(setPostOperativeNotes({ key: data?.id, value: val }));

  const doctorId =
    patientDetails?.doctor?.id || profile?.id || profile?.um_id || null;
  const patientId = patientDetails?.details?.id || null;
  const admissionId = patientDetails?.admissionId || null;
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId,
    admissionId,
  });
  const defaultRichText = useMemo(
    () => [
      {
        type: "paragraph",
        children: [{ text: "" }],
      },
    ],
    []
  );

  const getFieldValue = useCallback(
    (key) => {
      const value =
        props.postOperativeNotes?.[key] ?? postOperativeNotes?.[key];
      if (Array.isArray(value) && value.length) {
        return value;
      }
      if (value?.value && Array.isArray(value.value) && value.value.length) {
        return value.value;
      }
      return defaultRichText;
    },
    [postOperativeNotes, props.postOperativeNotes, defaultRichText]
  );

  // Memoize the initial value to prevent infinite loops
  // Depend on actual Redux values, not the function
  const additionalInstructionsValue = useMemo(() => {
    const value =
      props.postOperativeNotes?.["additionalInstructions"] ??
      postOperativeNotes?.["additionalInstructions"];
    if (Array.isArray(value) && value.length) {
      return value;
    }
    if (value?.value && Array.isArray(value.value) && value.value.length) {
      return value.value;
    }
    return defaultRichText;
  }, [postOperativeNotes, props.postOperativeNotes, defaultRichText]);

  // Use ref to store the latest handleChange to prevent callback recreation
  const handleChangeRef = useRef(handleChange);
  useEffect(() => {
    handleChangeRef.current = handleChange;
  }, [handleChange]);

  // Memoize onChange callbacks to prevent infinite loops
  // Use ref to avoid dependency on handleChange
  const handleAdditionalInstructionsOnChange = useCallback(
    (val) => {
      handleChangeRef.current(val, "additionalInstructions");
    },
    [] // Empty deps - use ref to get latest handleChange
  );

  const getAdditionalInstructionsValue = useCallback(
    () => additionalInstructionsValue,
    [additionalInstructionsValue]
  );

  const additionalInstructionsTemplate = useTemplateManagement({
    moduleName: "postOperativeAdditionalInstructions",
    templateSite: "ipd",
    doctorId,
    isEditable,
    moduleType: "richText",
    getCurrentValue: getAdditionalInstructionsValue,
    onValueChange: handleAdditionalInstructionsOnChange,
  });

  const handleAdditionalInstructionsOnErase = useCallback(() => {
    handleChangeRef.current(defaultRichText, "additionalInstructions");
    setAutoFillTextToAppend((prev) => ({
      ...prev,
      ["additionalInstructions"]: ["clear"],
    }));
  }, [defaultRichText]); // Remove handleChange from deps, use ref instead

  const handleSetAutoFillTextToAppend = useCallback((value) => {
    setAutoFillTextToAppend((prev) => ({
      ...prev,
      ["additionalInstructions"]: value,
    }));
  }, []);

  const handleAIRecordingComplete = useCallback(
    (payload, callback) =>
      submitVoiceAiRecording({
        payload,
        schemaKey: "OT_NOTES.postOperativeNotes.additionalInstructions",
        previousOutput: getAdditionalInstructionsValue(),
        selector: (data) => data?.notes || data,
        onSuccess: (updatedNotes) => {
          if (!isEmptyRichText(updatedNotes)) {
            handleChange(updatedNotes, "additionalInstructions");
          }
        },
        callback,
      }),
    [getAdditionalInstructionsValue, handleChange, submitVoiceAiRecording]
  );

  return {
    isEditable,
    sectionData,
    patientDetails,
    postOperativeNotes,
    profile,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    dispatch,
    wardFilters,
    handleChange,
    wards,
    handlePostOpDestinationChange,
    doctorId,
    patientId,
    admissionId,
    submitVoiceAiRecording,
    defaultRichText,
    getFieldValue,
    additionalInstructionsValue,
    handleChangeRef,
    handleAdditionalInstructionsOnChange,
    getAdditionalInstructionsValue,
    additionalInstructionsTemplate,
    handleAdditionalInstructionsOnErase,
    handleSetAutoFillTextToAppend,
    handleAIRecordingComplete,
  };
}
