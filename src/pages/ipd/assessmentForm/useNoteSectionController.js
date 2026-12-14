/**
 * useNoteSectionController: behaviour of NoteSection, shared by the legacy view (NoteSection.jsx) and the v2 Admission Assessment
 * editor (v2/assessment/editor). Moved VERBATIM from NoteSection.jsx lines 16-115 (git HEAD 69d3d75dc): same
 * statement order, hook order and dependency arrays.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useState, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { setAdditionalNotesData } from "../../../redux/ipd/assessmentsFormSlice";
import { isEmptyRichText } from "../../../utils/utils";
import { useTemplateManagement } from "../../../hooks/useTemplateManagement";
import { useLocation } from "react-router-dom";
import { useVoiceAiRecordingComplete } from "../../../hooks/useVoiceAiRecordingComplete";

const useNoteSectionController = (props) => {
  const { isEditable = true, sectionData } = props || {};
  const [autoFillTextToAppend, setAutoFillTextToAppend] = useState([]);
  const [
    autoFillTextToAppendDischargeCriteria,
    setAutoFillTextToAppendDischargeCriteria,
  ] = useState([]);
  const { additionalNotesData = {} } = useSelector((state) => state.assessment);

  const dispatch = useDispatch();
  const { state } = useLocation();
  const { patientDetails } = state || {};
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId: patientDetails?.details?.id,
    admissionId: patientDetails?.admissionId,
  });

  const handleOthersChange = (data, key) => {
    dispatch(setAdditionalNotesData({ ...additionalNotesData, [key]: data }));
  };

  const doctorId = patientDetails?.doctor?.id || null;

  const getFieldValue = useCallback(
    (key) => {
      const value = additionalNotesData?.[key];
      if (isEmptyRichText(value)) {
        return [
          {
            type: "paragraph",
            children: [{ text: "" }],
          },
        ];
      }
      return value;
    },
    [additionalNotesData]
  );

  const useNoteTemplate = (moduleName, key) =>
    useTemplateManagement({
      moduleName,
      templateSite: "ipd",
      doctorId,
      isEditable,
      moduleType: "richText",
      getCurrentValue: useCallback(
        () => getFieldValue(key),
        [getFieldValue, key]
      ),
      onValueChange: useCallback(
        (data) => {
          dispatch(
            setAdditionalNotesData({ ...additionalNotesData, [key]: data })
          );
        },
        [dispatch, additionalNotesData, key]
      ),
    });

  const specialInstructionsTemplate = useNoteTemplate(
    "specialInstructions",
    "specialInstructions"
  );
  const dischargeCriteriaTemplate = useNoteTemplate(
    "dischargeCriteria",
    "dischargeCriteria"
  );

  const handleAIRecordingCompleteSpecialInstructions = useCallback(
    (payload, callback) =>
      submitVoiceAiRecording({
        payload,
        schemaKey: "ASSESSMENTS.additionalNotes.specialInstructions",
        previousOutput: additionalNotesData?.specialInstructions,
        onSuccess: (updatedData) => {
          if (!isEmptyRichText(updatedData)) {
            handleOthersChange(updatedData, "specialInstructions");
          }
        },
        callback,
      }),
    [additionalNotesData, submitVoiceAiRecording]
  );

  const handleAIRecordingCompleteDischargeCriteria = useCallback(
    (payload, callback) =>
      submitVoiceAiRecording({
        payload,
        schemaKey: "ASSESSMENTS.additionalNotes.dischargeCriteria",
        previousOutput: additionalNotesData?.dischargeCriteria,
        onSuccess: (updatedData) => {
          if (!isEmptyRichText(updatedData)) {
            // setAutoFillTextToAppendDischargeCriteria(updatedData);
            handleOthersChange(updatedData, "dischargeCriteria");
          }
        },
        callback,
      }),
    [additionalNotesData, submitVoiceAiRecording]
  );

  return {
    isEditable,
    sectionData,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    autoFillTextToAppendDischargeCriteria,
    setAutoFillTextToAppendDischargeCriteria,
    additionalNotesData,
    dispatch,
    state,
    patientDetails,
    submitVoiceAiRecording,
    handleOthersChange,
    doctorId,
    getFieldValue,
    specialInstructionsTemplate,
    dischargeCriteriaTemplate,
    handleAIRecordingCompleteSpecialInstructions,
    handleAIRecordingCompleteDischargeCriteria,
  };
};

export default useNoteSectionController;
