/**
 * useDischargeAdviceController: behaviour of the Discharge Summary "Discharge Advice" section,
 * shared by the legacy view (DischargeAdvice.jsx) and the v2 view
 * (v2/discharge/editor/sections/DischargeAdviceSectionV2.jsx).
 * Moved VERBATIM from DischargeAdvice.jsx lines 33-480 (git HEAD 69d3d75dc): redux reads, the
 * six template management hooks (Warning Signs, Preventive Measures, Emergency Contact, Other
 * Advice, Diet, Physical Activities), Voice AI handler factory, memoised initial values and the
 * mount-time template fetch. Only change: React.useRef is called as useRef (same hook).
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isEmptyRichText } from "../../../../utils/utils";
import { useDispatch, useSelector } from "react-redux";
import {
  setDischargeSummaryData,
  setDiet,
  setPhysicalActivities,
} from "../../../../redux/ipd/dischargeSummarySlice";
import { useTemplateManagement } from "../../../../hooks/useTemplateManagement";
import { useVoiceAiRecordingComplete } from "../../../../hooks/useVoiceAiRecordingComplete";

export const EMPTY_RICH_TEXT_VALUE = [
  {
    type: "paragraph",
    children: [{ text: "" }],
  },
];

export default function useDischargeAdviceController(props) {
  const {
    isEditable = true,
    sectionData,
    patientId: patientIdProp = null,
    admissionId: admissionIdProp = null,
  } = props || {};
  const { dischargeSummaryData } = useSelector(
    (state) => state.dischargeSummary
  );

  // Get doctorId from dischargeSummaryData
  const doctorId =
    dischargeSummaryData?.patientInformation?.primaryConsultant?.id;
  const resolvedPatientId =
    patientIdProp ||
    dischargeSummaryData?.patientInformation?.patientId ||
    dischargeSummaryData?.patientInformation?.id ||
    null;
  const resolvedAdmissionId =
    admissionIdProp ||
    dischargeSummaryData?.patientInformation?.admissionId ||
    null;
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId: resolvedPatientId,
    admissionId: resolvedAdmissionId,
  });

  const [
    autoFillTextToAppendWarningSigns,
    setAutoFillTextToAppendWarningSigns,
  ] = useState([]);
  const [
    autoFillTextToAppendPreventiveMeasures,
    setAutoFillTextToAppendPreventiveMeasures,
  ] = useState([]);

  const [
    autoFillTextToAppendEmergencyContact,
    setAutoFillTextToAppendEmergencyContact,
  ] = useState([]);
  const dispatch = useDispatch();
  const [autoFillTextToAppendOtherAdvice, setAutoFillTextToAppendOtherAdvice] =
    useState([]);
  const handleOthersChange = (data, key) => {
    dispatch(setDischargeSummaryData({ ...dischargeSummaryData, [key]: data }));
  };
  const templateSite = "ipd";

  // Helper to get module name from data.id
  const getModuleName = useCallback((moduleId) => {
    return moduleId;
  }, []);

  // Helper to get current value for a module
  const getCurrentValue = useCallback(
    (moduleId) => {
      const key = moduleId;
      // Array-based modules (diet, physicalActivities) should return empty array, not EMPTY_RICH_TEXT_VALUE
      const arrayBasedModules = ["diet", "physicalActivities"];
      const isArrayBasedModule = arrayBasedModules.includes(moduleId);

      if (
        Array.isArray(dischargeSummaryData?.[key]) &&
        dischargeSummaryData[key].length
      ) {
        return dischargeSummaryData[key];
      }

      // For array-based modules, return empty array; for rich text modules, return EMPTY_RICH_TEXT_VALUE
      return isArrayBasedModule ? [] : EMPTY_RICH_TEXT_VALUE;
    },
    [dischargeSummaryData]
  );

  const extractEntries = useCallback((template) => {
    if (!template) return EMPTY_RICH_TEXT_VALUE;

    // Template structure from API: { _id: "...", template: { entries: [...], title: "..." } }
    // Priority: Check nested template object first (actual API structure), then root level (fallback)
    const candidates = [
      template.template?.entries, // API structure: template.template.entries
      template.entries, // Also check root level (fallback)
      template.template?.content,
      template.content,
      template.template?.data,
      template.data,
      template.template?.value,
      template.value,
      template.template?.symptoms,
      template.symptoms,
      template.template?.advices,
      template.advices,
      template.template?.items,
      template.items,
    ];
    const found = candidates.find(
      (candidate) => Array.isArray(candidate) && candidate.length
    );
    const result =
      found && Array.isArray(found) && found.length
        ? found
        : EMPTY_RICH_TEXT_VALUE;

    // Ensure result is always a valid array (deep clone to avoid reference issues)
    if (!Array.isArray(result)) {
      return EMPTY_RICH_TEXT_VALUE;
    }

    // Validate that each entry has the expected structure
    const validated = result.map((entry) => {
      if (
        entry &&
        typeof entry === "object" &&
        entry.type &&
        Array.isArray(entry.children)
      ) {
        return entry;
      }
      // If entry is malformed, return a default paragraph
      return {
        type: "paragraph",
        children: [{ text: "" }],
      };
    });

    return validated.length > 0 ? validated : EMPTY_RICH_TEXT_VALUE;
  }, []);

  // Helper to extract array data from template (for diet/physicalActivities)
  const extractArrayData = useCallback((template, moduleId) => {
    if (!template) return [];

    // Template structure from API: { _id: "...", template: { [moduleId]: [...], title: "..." } }
    // Priority: Check nested template object first (actual API structure), then root level (fallback)
    const candidates = [
      template.template?.[moduleId], // e.g., template.template.diet or template.template.physicalActivities (API structure)
      template[moduleId], // Also check root level (fallback)
      template.template?.data,
      template.data,
      template.template?.items,
      template.items,
      template.template?.content,
      template.content,
      template.template?.value,
      template.value,
    ];
    const found = candidates.find(
      (candidate) => Array.isArray(candidate) && candidate.length > 0
    );
    return found && Array.isArray(found) ? found : [];
  }, []);

  const getTemplateTitle = useCallback((template) => {
    if (!template) return "Untitled Template";

    // Check both root level and nested template object
    const templateData = template.template || template;

    return (
      templateData.title ||
      template.title ||
      templateData.templateName ||
      template.templateName ||
      templateData.tst_template_name ||
      template.tst_template_name ||
      templateData.tat_template_name ||
      template.tat_template_name ||
      templateData.name ||
      template.name ||
      templateData.moduleName ||
      template.moduleName ||
      "Untitled Template"
    );
  }, []);

  // Template management for rich text modules
  const warningSignsTemplate = useTemplateManagement({
    moduleName: "warningSigns",
    templateSite,
    doctorId,
    isEditable,
    moduleType: "richText",
    getCurrentValue: useCallback(
      () => getCurrentValue("warningSigns"),
      [getCurrentValue]
    ),
    onValueChange: useCallback(
      (data) => handleOthersChange(data, "warningSigns"),
      [handleOthersChange]
    ),
    autoFetch: false,
  });

  const preventiveMeasuresTemplate = useTemplateManagement({
    moduleName: "preventiveMeasures",
    templateSite,
    doctorId,
    isEditable,
    moduleType: "richText",
    getCurrentValue: useCallback(
      () => getCurrentValue("preventiveMeasures"),
      [getCurrentValue]
    ),
    onValueChange: useCallback(
      (data) => handleOthersChange(data, "preventiveMeasures"),
      [handleOthersChange]
    ),
    autoFetch: false,
  });

  const emergencyContactTemplate = useTemplateManagement({
    moduleName: "emergencyContact",
    templateSite,
    doctorId,
    isEditable,
    moduleType: "richText",
    getCurrentValue: useCallback(
      () => getCurrentValue("emergencyContact"),
      [getCurrentValue]
    ),
    onValueChange: useCallback(
      (data) => handleOthersChange(data, "emergencyContact"),
      [handleOthersChange]
    ),
    autoFetch: false,
  });

  const otherAdviceTemplate = useTemplateManagement({
    moduleName: "otherAdvice",
    templateSite,
    doctorId,
    isEditable,
    moduleType: "richText",
    getCurrentValue: useCallback(
      () => getCurrentValue("otherAdvice"),
      [getCurrentValue]
    ),
    onValueChange: useCallback(
      (data) => handleOthersChange(data, "otherAdvice"),
      [handleOthersChange]
    ),
    autoFetch: false,
  });

  // Template management for array modules
  const dietTemplate = useTemplateManagement({
    moduleName: "diet",
    templateSite,
    doctorId,
    isEditable,
    moduleType: "array",
    getCurrentValue: useCallback(
      () => getCurrentValue("diet"),
      [getCurrentValue]
    ),
    onArrayChange: useCallback((data) => dispatch(setDiet(data)), [dispatch]),
    isDuplicate: useCallback((existing, newItem) => {
      if (existing.id && newItem.id && existing.id === newItem.id) {
        return true;
      }
      return false;
    }, []),
    autoFetch: false,
  });

  const physicalActivitiesTemplate = useTemplateManagement({
    moduleName: "physicalActivities",
    templateSite,
    doctorId,
    isEditable,
    moduleType: "array",
    getCurrentValue: useCallback(
      () => getCurrentValue("physicalActivities"),
      [getCurrentValue]
    ),
    onArrayChange: useCallback(
      (data) => dispatch(setPhysicalActivities(data)),
      [dispatch]
    ),
    isDuplicate: useCallback((existing, newItem) => {
      if (existing.id && newItem.id && existing.id === newItem.id) {
        return true;
      }
      return false;
    }, []),
    autoFetch: false,
  });

  const getVoiceHandler = useCallback(
    (fieldKey, previousOutput, onDataUpdate, setAutoFillFn) =>
      (payload, callback) =>
        submitVoiceAiRecording({
          payload,
          schemaKey: `DISCHARGED_SUMMARY.dischargeAdvice.${fieldKey}`,
          previousOutput,
          onSuccess: (updatedData) => {
            if (!isEmptyRichText(updatedData)) {
              onDataUpdate(updatedData);
              // setAutoFillFn?.(updatedData);
            }
          },
          callback,
        }),
    [submitVoiceAiRecording]
  );

  // Simple memoization for initial values
  const otherAdviceInitialValue = useMemo(() => {
    const currentData = dischargeSummaryData?.otherAdvice;
    if (!isEmptyRichText(currentData)) {
      try {
        return JSON.parse(JSON.stringify(currentData));
      } catch (error) {
        return currentData || EMPTY_RICH_TEXT_VALUE;
      }
    }
    return EMPTY_RICH_TEXT_VALUE;
  }, [dischargeSummaryData?.otherAdvice]);

  const warningSignsInitialValue = useMemo(() => {
    const currentData = dischargeSummaryData?.warningSigns;
    if (!isEmptyRichText(currentData)) {
      try {
        return JSON.parse(JSON.stringify(currentData));
      } catch (error) {
        return currentData || EMPTY_RICH_TEXT_VALUE;
      }
    }
    return EMPTY_RICH_TEXT_VALUE;
  }, [dischargeSummaryData?.warningSigns]);

  const preventiveMeasuresInitialValue = useMemo(() => {
    const currentData = dischargeSummaryData?.preventiveMeasures;
    if (!isEmptyRichText(currentData)) {
      try {
        return JSON.parse(JSON.stringify(currentData));
      } catch (error) {
        return currentData || EMPTY_RICH_TEXT_VALUE;
      }
    }
    return EMPTY_RICH_TEXT_VALUE;
  }, [dischargeSummaryData?.preventiveMeasures]);

  const emergencyContactInitialValue = useMemo(() => {
    const currentData = dischargeSummaryData?.emergencyContact;
    if (!isEmptyRichText(currentData)) {
      try {
        return JSON.parse(JSON.stringify(currentData));
      } catch (error) {
        return currentData || EMPTY_RICH_TEXT_VALUE;
      }
    }
    return EMPTY_RICH_TEXT_VALUE;
  }, [dischargeSummaryData?.emergencyContact]);

  // const normalizeTemplatesForModule = useCallback(
  //   (moduleTemplates) => {

  //     console.log(moduleTemplates,"moduleTemplates")
  //     return (moduleTemplates || []).map((template) => {
  //       const title = getTemplateTitle(template);
  //       const entries = extractEntries(template);
  //       const id = template?._id || template?.id;
  //       // Only include safe, serializable properties to avoid rendering issues
  //       return {
  //         _id: id,
  //         id: id,
  //         title,
  //         templateName: title,
  //         tst_template_name: template?.tst_template_name || title,
  //         tat_template_name: template?.tat_template_name || title,
  //         entries,
  //         // // Include other safe primitive properties if needed
  //         // module: template?.module,
  //         // site: template?.site,
  //         // isMaster: template?.isMaster,
  //       };
  //     });
  //   },
  //   [extractEntries, getTemplateTitle]
  // );

  // const normalizedWarningSignsTemplates = useMemo(
  //   () => normalizeTemplatesForModule(warningSignsTemplates),
  //   [warningSignsTemplates, normalizeTemplatesForModule]
  // );
  // const normalizedPreventiveMeasuresTemplates = useMemo(
  //   () => normalizeTemplatesForModule(preventiveMeasuresTemplates),
  //   [preventiveMeasuresTemplates, normalizeTemplatesForModule]
  // );
  // const normalizedEmergencyContactTemplates = useMemo(
  //   () => normalizeTemplatesForModule(emergencyContactTemplates),
  //   [emergencyContactTemplates, normalizeTemplatesForModule]
  // );
  // const normalizedOtherAdviceTemplates = useMemo(
  //   () => normalizeTemplatesForModule(otherAdviceTemplates),
  //   [otherAdviceTemplates, normalizeTemplatesForModule]
  // );

  // Track if initial template fetch check has been done
  const initialFetchDoneRef = useRef(false);

  // Fetch templates for each module on mount only if they don't already exist in Redux
  useEffect(() => {
    if (initialFetchDoneRef.current || !isEditable) {
      return;
    }

    const shouldFetchTemplates = (existingTemplates) => {
      return !existingTemplates || existingTemplates.length === 0;
    };

    // Fetch templates only if they don't exist in Redux
    if (shouldFetchTemplates(warningSignsTemplate.rawTemplates)) {
      warningSignsTemplate.refreshTemplates();
    }
    if (shouldFetchTemplates(preventiveMeasuresTemplate.rawTemplates)) {
      preventiveMeasuresTemplate.refreshTemplates();
    }
    if (shouldFetchTemplates(emergencyContactTemplate.rawTemplates)) {
      emergencyContactTemplate.refreshTemplates();
    }
    if (shouldFetchTemplates(otherAdviceTemplate.rawTemplates)) {
      otherAdviceTemplate.refreshTemplates();
    }
    if (shouldFetchTemplates(dietTemplate.rawTemplates)) {
      dietTemplate.refreshTemplates();
    }
    if (shouldFetchTemplates(physicalActivitiesTemplate.rawTemplates)) {
      physicalActivitiesTemplate.refreshTemplates();
    }

    initialFetchDoneRef.current = true;
  }, [
    isEditable,
    warningSignsTemplate.rawTemplates,
    preventiveMeasuresTemplate.rawTemplates,
    emergencyContactTemplate.rawTemplates,
    otherAdviceTemplate.rawTemplates,
    dietTemplate.rawTemplates,
    physicalActivitiesTemplate.rawTemplates,
    warningSignsTemplate.refreshTemplates,
    preventiveMeasuresTemplate.refreshTemplates,
    emergencyContactTemplate.refreshTemplates,
    otherAdviceTemplate.refreshTemplates,
    dietTemplate.refreshTemplates,
    physicalActivitiesTemplate.refreshTemplates,
  ]);

  return {
    isEditable,
    sectionData,
    patientIdProp,
    admissionIdProp,
    dischargeSummaryData,
    doctorId,
    resolvedPatientId,
    resolvedAdmissionId,
    submitVoiceAiRecording,
    autoFillTextToAppendWarningSigns,
    setAutoFillTextToAppendWarningSigns,
    autoFillTextToAppendPreventiveMeasures,
    setAutoFillTextToAppendPreventiveMeasures,
    autoFillTextToAppendEmergencyContact,
    setAutoFillTextToAppendEmergencyContact,
    dispatch,
    autoFillTextToAppendOtherAdvice,
    setAutoFillTextToAppendOtherAdvice,
    handleOthersChange,
    templateSite,
    getModuleName,
    getCurrentValue,
    extractEntries,
    extractArrayData,
    getTemplateTitle,
    warningSignsTemplate,
    preventiveMeasuresTemplate,
    emergencyContactTemplate,
    otherAdviceTemplate,
    dietTemplate,
    physicalActivitiesTemplate,
    getVoiceHandler,
    otherAdviceInitialValue,
    warningSignsInitialValue,
    preventiveMeasuresInitialValue,
    emergencyContactInitialValue,
    initialFetchDoneRef,
  };
}
