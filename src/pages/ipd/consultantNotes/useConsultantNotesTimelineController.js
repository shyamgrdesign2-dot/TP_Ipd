/**
 * useConsultantNotesTimelineController: behaviour of the Consultant Notes timeline (workspace
 * preview), shared by the legacy view (ConsultantNotesTimeline.jsx) and the v2 view
 * (v2/consultant/preview/ConsultantNotesPreviewV2.jsx).
 * Moved VERBATIM from ConsultantNotesTimeline.jsx lines 66-488 (git HEAD 69d3d75dc): redux reads,
 * date filter state and handlers, edit / print / download / digitize handlers, the group header
 * renderer, the mapped timeline items and the legacy stepper scroll fix. Pure helpers are in
 * consultantNotesTimelineHelpers.js (lines 49-61).
 * Do not edit behaviour here. Presentation lives in the views.
 */
import React, { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useNavigate, useLocation } from "react-router-dom";
import moment from "moment";
import {
  setCurrentConsultantNote,
  setClinicalAssessmentPlan,
  setVitals,
  setLabInvestigation,
  setAdditionalRemarks,
  getConsultantNotes,
  clearFilteredConsultantNotes,
  setFluidBalance,
  setPhysicalExaminationBasicData,
} from "../../../redux/ipd/consultantNotesSlice";
import { setMedicationData } from "../../../redux/prescriptionSlice";
import ConsultantNotesPreview from "./ConsultantNotesPreview.jsx";
import ConsultantNotesPreviewHeader from "./components/ConsultantNotesPreviewHeader.jsx";
import { versionChoicesFor } from "../tabRx/components/VersionChoiceMenu";
import { downloadModule, printModule } from "../utils/printDownload.js";
import { getTokenData, mapCurrentMedicationToPrescription } from "../../../utils/utils";
import TabRxEntryCard from "../tabRx/components/TabRxEntryCard";
import toast from "../tabRx/components/tabRxToast";
import { useWriteNotesEnabled } from "../tabRx/WriteNotesGate";
import {
  isWrittenConsultantNote,
  unwrapRowToTabRx,
} from "../tabRx/services/writtenEntriesApi";
import {
  mapTabRxTimelineItems,
  sortTimelineItemsDesc,
} from "../tabRx/utils/timeline";
import {
  TAB_RX_EDITOR_ROUTE,
  TAB_RX_REVIEW_ROUTE,
} from "../tabRx/constants";
import useOnlyViewMode from "../../../hooks/useOnlyViewMode";
import {
  isSameDay,
  isWithinEditableWindow,
} from "../progressNotes/utils/helper";
import { formatNoteTime } from "./consultantNotesTimelineHelpers";

const useConsultantNotesTimelineController = ({ EntryCard = TabRxEntryCard } = {}) => {
  const { consultantNotes, filteredConsultantNotes } = useSelector(
    (state) => state.consultantNotes
  );
  const { state } = useLocation();
  const { patient_data, patientDetails, fromTab } = state || {};
  const patientId = patientDetails?.details?.id;
  const { admissionId } = patientDetails;
  const [dateRange, setDateRange] = useState(null);
  const [dateStatus, setDateStatus] = useState(null);
  const [pickerModal, setPickerModal] = useState(false);
  const { printSettings } = useSelector((state) => state.printSettings);
  const { frequencyList, timingList } = useSelector((state) => state.doctors);
  const timelineRef = useRef(null);

  const dispatch = useDispatch();
  const navigate = useNavigate();
  const isOnlyViewMode = useOnlyViewMode();
  const writeNotesEnabled = useWriteNotesEnabled();
  const currentUserId = useMemo(() => {
    try {
      const t = getTokenData() || {};
      return String(t.user_id || t.userId || t.um_id || "");
    } catch {
      return "";
    }
  }, []);

  useEffect(() => {
    if (dateRange)
      dispatch(
        getConsultantNotes({
          patientId: patientId,
          admissionId: admissionId,
          filterStartDate: dateRange?.startDate,
          filterEndDate: dateRange?.endDate,
        })
      );
  }, [dateRange, dispatch, patientId, admissionId]);

  const onDateRangeChange = useCallback((dates, dateStrings) => {
    if (dates) {
      // Determine date status based on selected dates
      const today = moment().format("YYYY-MM-DD");
      const startDate = moment(dateStrings[0], "DD-MM-YYYY").format(
        "YYYY-MM-DD"
      );
      const endDate = moment(dateStrings[1], "DD-MM-YYYY").format("YYYY-MM-DD");

      if (startDate === today && endDate === today) {
        setDateStatus(1);
      } else if (
        startDate === moment().add(-1, "d").format("YYYY-MM-DD") &&
        endDate === today
      ) {
        setDateStatus(2);
      } else if (
        startDate === moment().add(-7, "d").format("YYYY-MM-DD") &&
        endDate === today
      ) {
        setDateStatus(3);
      } else if (
        startDate === moment().add(-1, "M").format("YYYY-MM-DD") &&
        endDate === today
      ) {
        setDateStatus(4);
      } else {
        setDateStatus(null);
      }

      setDateRange({
        startDate: startDate,
        endDate: endDate,
      });
    } else {
      setDateStatus(null);
      setDateRange(null);
    }
  }, []);

  const onDatePickerToggle = useCallback(() => {
    setPickerModal(!pickerModal);
  }, [pickerModal]);

  const onDateCancel = useCallback(() => {
    setDateStatus(null);
    setDateRange(null);
    setPickerModal(false);
    dispatch(clearFilteredConsultantNotes());
  }, [dispatch]);

  const disabledDate = (current) => {
    return current && current >= moment().add(1, "days").startOf("day");
  };

  // Handle edit button click
  const handleEditNote = (note) => {
    // Set the current consultant note
    dispatch(setCurrentConsultantNote(note));

    // Populate all Redux states with the note's data
    const consultationData = note.consultationNotes || {};

    // Set clinical assessment plan
    if (consultationData.clinicalAssessmentPlan) {
      dispatch(
        setClinicalAssessmentPlan(consultationData.clinicalAssessmentPlan)
      );
    }

    // Set vitals
    if (consultationData.vitals) {
      dispatch(setVitals(consultationData.vitals));
    }

    // Set fluid balance
    if (consultationData.fluidBalance) {
      dispatch(setFluidBalance(consultationData.fluidBalance));
    }

    // Set examination
    if (consultationData.examination) {
      dispatch(setPhysicalExaminationBasicData(consultationData.examination));
    }

    // Set medication
    const medication =
      [consultationData.medication, consultationData.medications].find(
        (items) => Array.isArray(items) && items.length > 0
      ) ||
      mapCurrentMedicationToPrescription(
        consultationData.currentMedication ||
          consultationData.currentMedications ||
          []
      );
    if (medication?.length) {
      dispatch(setMedicationData(medication));
    }

    // Set lab investigation
    if (consultationData.labInvestigation) {
      dispatch(setLabInvestigation(consultationData.labInvestigation));
    }

    // Set additional remarks
    if (consultationData.additionalRemarks) {
      dispatch(setAdditionalRemarks(consultationData.additionalRemarks));
    }

    // Navigate to the consultant notes page
    navigate("/ipd/patient-details/consultant-notes", {
      state: {
        patient_data,
        patientDetails,
        isEditable: true,
        fromTab
      },
    });
  };

  const modeOptions = (choice) =>
    choice === "written" || choice === "digital" ? { mode: choice } : {};

  const handlePrint = async (groupData, choice) => {
    try {
      await printModule(
        "consultationNotes",
        printSettings,
        patientDetails,
        groupData?.[0]?.originalEntry,
        frequencyList,
        timingList,
        modeOptions(choice)
      );
    } catch (error) {
      toast.error(error?.message || "Could not print consultant notes.");
    }
  };

  const handleDownload = async (groupData, choice) => {
    try {
      await downloadModule(
        "consultationNotes",
        printSettings,
        patientDetails,
        groupData?.[0]?.originalEntry,
        frequencyList,
        timingList,
        modeOptions(choice)
      );
    } catch (error) {
      toast.error(error?.message || "Could not download consultant notes.");
    }
  };

  // Custom render functions for ReusableStepper
  const renderCustomGroupHeader = (groupKey, groupData, emit) => {
    const rawNote = groupData?.[0]?.raw;
    const date = new Date(
      groupData?.[0]?.originalEntry?.consultationNotes?.date
    );
    const formattedDate = `${date.getDate()} ${date.toLocaleString("default", {
      month: "short",
    })}, ${date.getFullYear()}`;
    const time = groupData?.[0]?.originalEntry?.consultationNotes?.time;
    const formattedTime = formatNoteTime(time);

    return (
      <ConsultantNotesPreviewHeader
        dateText={formattedDate}
        timeText={formattedTime}
        choices={
          writeNotesEnabled
            ? versionChoicesFor(groupData, "consultantNotes")
            : null
        }
        onDownload={(choice) => handleDownload(groupData, choice)}
        onPrint={(choice) => handlePrint(groupData, choice)}
        onEdit={() => {
          handleEditNote(rawNote);
        }}
        showEdit={
          !rawNote?.isGeneratedConsultantNoteId &&
          !isWrittenConsultantNote(rawNote)
        }
      />
    );
  };

  const handleDigitizeEntry = useCallback(
    (entry) => {
      const fileNames = entry?.smartIpdFiles || [];
      if (!fileNames.length) {
        toast.error("No written pages to digitize");
        return;
      }
      navigate(TAB_RX_REVIEW_ROUTE, {
        state: {
          patient_data,
          patientDetails,
          fromTab,
          formKey: "consultantNotes",
          entryId: entry.id || entry._id,
          redigitize: true,
          smartIpdFiles: fileNames,
          smartIpdUuid: entry.smartIpdUuid,
          pageMetadata: entry.pageMetadata,
          prescoTemplateId: entry.prescoTemplateId,
          timePeriod: entry.timePeriod,
          entryDate: entry.entryDate,
          createdBy: entry.createdBy,
        },
      });
    },
    [patient_data, patientDetails, fromTab, navigate]
  );

  const handleEditWritten = useCallback(
    (entry) => {
      navigate(TAB_RX_EDITOR_ROUTE, {
        state: {
          patient_data,
          patientDetails,
          fromTab,
          formKey: "consultantNotes",
          entryId: entry?.id || entry?._id,
        },
      });
    },
    [navigate, patient_data, patientDetails, fromTab]
  );

  const handleEditDigital = useCallback(
    (entry) => {
      navigate(TAB_RX_REVIEW_ROUTE, {
        state: {
          patient_data,
          patientDetails,
          fromTab,
          formKey: "consultantNotes",
          entryId: entry?.id || entry?._id,
          ocrData: entry?.ocrData,
          reviewedData: entry?.reviewedData,
          smartIpdFiles: entry?.smartIpdFiles,
          smartIpdUuid: entry?.smartIpdUuid,
          prescoTemplateId: entry?.prescoTemplateId,
          timePeriod: entry?.timePeriod,
        },
      });
    },
    [navigate, patient_data, patientDetails, fromTab]
  );

  const mappedData = useMemo(() => {
    // Use filteredConsultantNotes when date range is active, otherwise use consultantNotes
    const notesToUse = dateRange ? filteredConsultantNotes : consultantNotes;
    if (!Array.isArray(notesToUse)) return [];

    const typed = notesToUse
      .filter((entry) => !isWrittenConsultantNote(entry))
      .map((entry) => {
        const pn = entry?.consultationNotes || {};
        const dateIso = pn?.date ? new Date(pn.date) : null;
        const timeIso = pn?.time ? new Date(pn.time) : null;
        const formattedDate = dateIso
          ? `${dateIso.getFullYear()}-${String(dateIso.getMonth() + 1).padStart(
              2,
              "0"
            )}-${String(dateIso.getDate()).padStart(2, "0")}`
          : undefined;
        const sortTime = (timeIso || dateIso)?.getTime?.() || 0;
        return {
          _id: entry?._id,
          raw: entry,
          date: formattedDate,
          period: pn?.period,
          time: timeIso ? timeIso.toLocaleTimeString() : undefined,
          timestamp: pn?.time,
          sortTime,
          clinicalAssessmentPlan: pn?.clinicalAssessmentPlan,
          vitals: pn?.vitals,
          fluidBalance: pn?.fluidBalance,
          examination: pn?.examination,
          currentMedication: pn?.currentMedication,
          labInvestigation: pn?.labInvestigation,
          additionalRemarks: pn?.additionalRemarks,
          filledBy: entry?.createdByName ? `${entry.createdByName}` : undefined,
          role: entry?.createdByRole ? `${entry.createdByRole}` : undefined,
          originalEntry: entry,
          renderStepItem: () => <ConsultantNotesPreview entry={entry} />,
        };
      });

    const written = writeNotesEnabled
      ? mapTabRxTimelineItems(
      notesToUse
        .filter(isWrittenConsultantNote)
        .map((row) => unwrapRowToTabRx(row, "consultantNotes"))
        .filter(Boolean),
      dateRange
    ).map((item) => {
      const createdAt =
        item.tabRxEntry?.createdAt || item.timestamp || item.sortTime;
      // Match Progress 24h/same-day, plus typed CN gate (!isGenerated…).
      const withinWindow =
        isWithinEditableWindow(createdAt, 24) || isSameDay(createdAt);
      const typedAllowsEdit = !item.raw?.isGeneratedConsultantNoteId;
      const baseCanEdit = !isOnlyViewMode && typedAllowsEdit;
      const canEdit = baseCanEdit && withinWindow;

      return {
        ...item,
        originalEntry: item.raw,
        renderStepItem: () => (
          <EntryCard
            entry={item.tabRxEntry}
            patientDetails={patientDetails}
            canEdit={canEdit}
            canDelete={false}
            currentUserId={currentUserId}
            onEdit={handleEditWritten}
            onEditDigital={canEdit ? handleEditDigital : null}
            onDigitize={baseCanEdit ? handleDigitizeEntry : null}
            lockReason={
              baseCanEdit && !withinWindow
                ? "Consultant notes can be edited within 24 hours"
                : null
            }
            showTitle={false}
            periodHeader={{
              period: item.tabRxEntry?.timePeriod,
              at: item.tabRxEntry?.entryDate,
            }}
            actionsInFooter
            fillViewport
          />
        ),
      };
    })
      : [];

    return sortTimelineItemsDesc(typed.concat(written));
  }, [
    consultantNotes,
    filteredConsultantNotes,
    dateRange,
    patientDetails,
    isOnlyViewMode,
    currentUserId,
    handleEditWritten,
    handleEditDigital,
    handleDigitizeEntry,
    writeNotesEnabled,
  ]);

  useEffect(() => {
    const root = timelineRef.current;
    if (!root) return undefined;

    const removeStepperScroll = () => {
      root
        .querySelectorAll(
          ".medical-progress, .medical-progress__step-content, .medical-progress__cards-container"
        )
        .forEach((element) => {
          element.style.setProperty("height", "auto", "important");
          element.style.setProperty("max-height", "none", "important");
          element.style.setProperty("overflow", "visible", "important");
          element.style.setProperty("overflow-y", "visible", "important");
        });
    };

    removeStepperScroll();
    const frameId = requestAnimationFrame(removeStepperScroll);
    const timeoutId = setTimeout(removeStepperScroll, 500);
    const observer = new MutationObserver(removeStepperScroll);
    observer.observe(root, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(timeoutId);
      observer.disconnect();
    };
  }, [mappedData.length]);

  return {
    consultantNotes,
    filteredConsultantNotes,
    state,
    patient_data,
    patientDetails,
    fromTab,
    patientId,
    admissionId,
    dateRange,
    setDateRange,
    dateStatus,
    setDateStatus,
    pickerModal,
    setPickerModal,
    printSettings,
    frequencyList,
    timingList,
    timelineRef,
    dispatch,
    navigate,
    isOnlyViewMode,
    writeNotesEnabled,
    currentUserId,
    onDateRangeChange,
    onDatePickerToggle,
    onDateCancel,
    disabledDate,
    handleEditNote,
    modeOptions,
    handlePrint,
    handleDownload,
    renderCustomGroupHeader,
    handleDigitizeEntry,
    handleEditWritten,
    handleEditDigital,
    mappedData,
  };
};

export default useConsultantNotesTimelineController;
