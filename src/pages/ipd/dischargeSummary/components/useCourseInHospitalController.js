/**
 * useCourseInHospitalController: behaviour of the Discharge Summary "Course in Hospital" section,
 * shared by the legacy view (CourseInHospital.jsx) and the v2 view
 * (v2/discharge/editor/sections/CourseInHospitalSectionV2.jsx).
 * Moved VERBATIM from CourseInHospital.jsx lines 34-258 (git HEAD 69d3d75dc): redux reads, Voice
 * AI hand-off, chronological summary template management, transformChronologicalData; and
 * getInitialValue (lines 275-305, nested in renderChronologicalSummary, body verbatim).
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useCallback, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import dayjs from "dayjs";
import {
  getModuleCode,
  isEmptyRichText,
} from "../../../../utils/utils";
import {
  setCourseInHospital,
  setChronologicalSummary,
} from "../../../../redux/ipd/dischargeSummarySlice";
import { useTemplateManagement } from "../../../../hooks/useTemplateManagement";
import { useVoiceAiRecordingComplete } from "../../../../hooks/useVoiceAiRecordingComplete";

const EMPTY_RICH_TEXT_VALUE = [
  {
    type: "paragraph",
    children: [{ text: "" }],
  },
];

export default function useCourseInHospitalController(props) {
  const {
    isEditable = true,
    sectionData,
    patientId = null,
    admissionId = null,
  } = props || {};

  const {
    dischargeSummaryData = {},
    chronologicalSummary,
    actualDischargeSummaryData,
  } = useSelector((state) => state.dischargeSummary);

  const { courseInHospital = {} } = dischargeSummaryData || {};

  const doctorId =
    dischargeSummaryData?.patientInformation?.primaryConsultant?.id ||
    actualDischargeSummaryData?.patientInformation?.primaryConsultant?.id ||
    null;
  const resolvedPatientId =
    patientId ||
    dischargeSummaryData?.patientInformation?.patientId ||
    dischargeSummaryData?.patientInformation?.id ||
    null;
  const resolvedAdmissionId =
    admissionId ||
    dischargeSummaryData?.patientInformation?.admissionId ||
    null;
  const { submitVoiceAiRecording } = useVoiceAiRecordingComplete({
    patientId: resolvedPatientId,
    admissionId: resolvedAdmissionId,
  });


  const dispatch = useDispatch();
  const [autoFillTextToAppend, setAutoFillTextToAppend] = useState([]);

  const handleOthersChange = (data, key) => {
    dispatch(setCourseInHospital({ ...courseInHospital, [key]: data }));
  };

  const getCurrentChronologicalValue = useCallback(() => {
    if (
      Array.isArray(courseInHospital?.chronologicalSummary) &&
      courseInHospital.chronologicalSummary.length
    ) {
      return courseInHospital.chronologicalSummary;
    }

    if (chronologicalSummary) {
      if (Array.isArray(chronologicalSummary)) {
        const isInitialGeneratedState =
          chronologicalSummary?.[0]?.day || chronologicalSummary?.[0]?.date;
        const transformed = isInitialGeneratedState
          ? transformChronologicalData(chronologicalSummary)
          : chronologicalSummary;
        return transformed && transformed.length
          ? transformed
          : EMPTY_RICH_TEXT_VALUE;
      }
      if (
        typeof chronologicalSummary === "object" &&
        Object.keys(chronologicalSummary).length
      ) {
        const transformed = transformChronologicalData(chronologicalSummary);
        return transformed && transformed.length
          ? transformed
          : EMPTY_RICH_TEXT_VALUE;
      }
    }

    return courseInHospital?.chronologicalSummary ||
      courseInHospital?.chronologicalSummary?.length
      ? courseInHospital?.chronologicalSummary
      : EMPTY_RICH_TEXT_VALUE;
  }, [chronologicalSummary, courseInHospital]);

  const handleAIRecordingComplete = useCallback(
    (payload, callback) =>
      submitVoiceAiRecording({
        payload,
        schemaKey: "DISCHARGED_SUMMARY.courseInHospital.chronologicalSummary",
        previousOutput: getCurrentChronologicalValue(),
        onSuccess: (updatedData) => {
          if (!isEmptyRichText(updatedData)) {
            dispatch(
              setCourseInHospital({
                ...courseInHospital,
                chronologicalSummary: updatedData,
              })
            );
            dispatch(setChronologicalSummary(updatedData));
          }
        },
        callback,
      }),
    [
      courseInHospital,
      dispatch,
      getCurrentChronologicalValue,
      submitVoiceAiRecording,
    ]
  );

  // Use template management hook for chronological summary
  const {
    templates: normalizedChronologicalTemplates,
    templatesLoading,
    handleTemplateSelected: handleChronologicalTemplateSelected,
    handleAddTemplate: handleChronologicalAddTemplate,
    handleUpdateTemplate: handleChronologicalUpdateTemplate,
    handleDeleteTemplate: handleChronologicalDeleteTemplate,
    refreshTemplates: refreshChronologicalTemplates,
  } = useTemplateManagement({
    moduleName: "chronologicalSummary",
    templateSite: "ipd",
    doctorId,
    isEditable,
    moduleType: "richText",
    getCurrentValue: getCurrentChronologicalValue,
    onValueChange: useCallback(
      (newEntries) => {
        // Update both Redux stores
        dispatch(setChronologicalSummary(newEntries));
        dispatch(
          setCourseInHospital({
            ...courseInHospital,
            chronologicalSummary: newEntries,
          })
        );
      },
      [dispatch, courseInHospital]
    ),
  });

  const transformChronologicalData = (apiData) => {
    if (!apiData) return [];

    const transformedData = [];
    const listItems = [];

    // Handle both array and object formats
    const dataToProcess = Array.isArray(apiData)
      ? apiData
      : Object.values(apiData);

    dataToProcess.forEach((dayData) => {
      if (dayData && dayData.date) {
        const formattedDate = dayData.date ? dayjs(dayData.date).format("DD MMM YYYY") : "";
        const dayPrefix = `${dayData.day ? dayData.day : "Date"} (${formattedDate}): `;

        const moduleCode = dayData.module ? getModuleCode(dayData.module) : "";

        let dayContent = "";

        // Handle both array and single entry formats
        const entries = Array.isArray(dayData) ? dayData : [dayData];

        entries.forEach((entryItem) => {
          if (
            entryItem &&
            entryItem.type === "paragraph" &&
            entryItem.children
          ) {
            entryItem.children.forEach((child) => {
              if (child && child.text) {
                dayContent += child.text + " ";
              }
            });
          } else if (entryItem && entryItem.type === "bulleted-list") {
            entryItem.children.forEach((child) => {
              if (child && child.children) {
                child.children.forEach((childChild) => {
                  if (childChild && childChild.text) {
                    dayContent += childChild.text + " ";
                  }
                });
              }
            })
          }
        });

        dayContent = dayContent.trim();

        const childrenOfList = [
          { text: dayPrefix, bold: true, underline: true },
          { text: dayContent },
        ];

        if (moduleCode) {
          const sourceText = [dayData.module, dayData.subModule]
            .filter(Boolean)
            .join(" - ");
          const tooltipText = `Source: ${sourceText} | Date: ${dayData.date || ""}`;
          childrenOfList.push({
            type: "link",
            url: null,
            tooltip: tooltipText,
            children: [{ text: `[${moduleCode}]` }],
          });
        }

        listItems.push({
          type: "list-item",
          children: childrenOfList,
        });
      }
    });

    if (listItems.length > 0) {
      transformedData.push({
        type: "bulleted-list",
        children: listItems,
      });
    }

    return transformedData.length > 0
      ? transformedData
      : [
          {
            type: "paragraph",
            children: [{ text: "" }],
          },
        ];
  };

  const getInitialValue = () => {
    if (
      chronologicalSummary &&
      (Array.isArray(chronologicalSummary) ||
        Object.keys(chronologicalSummary).length > 0)
    ) {
      const isInitialGeneratedState =
        chronologicalSummary?.[0]?.day || chronologicalSummary?.[0]?.date;

      const transformed = isInitialGeneratedState
        ? transformChronologicalData(chronologicalSummary)
        : chronologicalSummary;

      return Array.isArray(transformed) && transformed.length > 0
        ? transformed
        : [{ type: "paragraph", children: [{ text: "" }] }];
    }

    if (courseInHospital?.chronologicalSummary) {
      if (Array.isArray(courseInHospital.chronologicalSummary)) {
        return courseInHospital.chronologicalSummary;
      }
    }

    return [
      {
        type: "paragraph",
        children: [{ text: "" }],
      },
    ];
  };

  return {
    isEditable,
    sectionData,
    patientId,
    admissionId,
    dischargeSummaryData,
    chronologicalSummary,
    actualDischargeSummaryData,
    courseInHospital,
    doctorId,
    resolvedPatientId,
    resolvedAdmissionId,
    submitVoiceAiRecording,
    dispatch,
    autoFillTextToAppend,
    setAutoFillTextToAppend,
    handleOthersChange,
    getCurrentChronologicalValue,
    handleAIRecordingComplete,
    normalizedChronologicalTemplates,
    templatesLoading,
    handleChronologicalTemplateSelected,
    handleChronologicalAddTemplate,
    handleChronologicalUpdateTemplate,
    handleChronologicalDeleteTemplate,
    refreshChronologicalTemplates,
    transformChronologicalData,
    getInitialValue,
  };
}
