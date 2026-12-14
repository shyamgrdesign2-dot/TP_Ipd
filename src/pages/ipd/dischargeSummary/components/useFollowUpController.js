/**
 * useFollowUpController: behaviour of the Discharge Summary "Follow Up" section, shared by the
 * legacy view (FollowUp.jsx) and the v2 view (v2/discharge/editor/sections/FollowUpSectionV2.jsx).
 * Moved VERBATIM from FollowUp.jsx lines 28-241 and 294-309 (git HEAD 69d3d75dc): redux reads,
 * the first-row initialiser, doctor list fetch, follow-up row add / remove / interval / date /
 * quick option / doctor handlers, clear, and the Additional Notes Voice AI hand-off.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useEffect, useState, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import moment from "moment";
import { v4 as uuidv4 } from "uuid";
import {
  setDischargeSummaryData,
  setFollowUps,
  addFollowUp,
  updateFollowUp,
  removeFollowUp,
} from "../../../../redux/ipd/dischargeSummarySlice";
import { fetchFilters } from "../../../../redux/ipd/inPatientsSlice";
import { isEmptyRichText, onlyNumberFormat } from "../../../../utils/utils";
import { useVoiceAiRecordingComplete } from "../../../../hooks/useVoiceAiRecordingComplete";

export const dateDisplayFormat = "D MMM YYYY";

export default function useFollowUpController(props) {
  const {
    isEditable = true,
    sectionData,
    patientId: patientIdProp = null,
    admissionId: admissionIdProp = null,
  } = props || {};
  const { dischargeSummaryData } = useSelector(
    (state) => state.dischargeSummary
  );
  const { filters } = useSelector((state) => state.inPatients);
  const doctorsList = filters?.doctor || [];
  const dispatch = useDispatch();
  const [
    autoFillTextToAppendAdditionalNotes,
    setAutoFillTextToAppendAdditionalNotes,
  ] = useState([]);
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

  // Initialize with at least one follow-up row if none exist
  useEffect(() => {
    if (
      isEditable &&
      (!dischargeSummaryData?.followUps ||
        dischargeSummaryData?.followUps?.length === 0)
    ) {
      dispatch(
        setFollowUps([
          {
            id: uuidv4(),
            followUpInput: "",
            date: null,
            doctor: [],
            dateOptions: [
              { value: "2", unit: "day", label: "2 Days" },
              { value: "2", unit: "week", label: "2 Weeks" },
              { value: "2", unit: "month", label: "2 Months" },
            ],
          },
        ])
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, isEditable]);

  useEffect(() => {
    dispatch(fetchFilters({ field: "doctor" }));
  }, [dispatch]);

  const handleOthersChange = (data, key) => {
    dispatch(setDischargeSummaryData({ ...dischargeSummaryData, [key]: data }));
  };

  const handleAddFollowUp = () => {
    dispatch(
      addFollowUp({
        id: uuidv4(),
        followUpInput: "",
        date: null,
        doctor: [],
        dateOptions: [
          { value: "2", unit: "day", label: "2 Days" },
          { value: "2", unit: "week", label: "2 Weeks" },
          { value: "2", unit: "month", label: "2 Months" },
        ],
      })
    );
  };

  const handleRemoveFollowUp = (id) => {
    dispatch(removeFollowUp(id));
  };

  const disabledDate = (current) => {
    return current && current < moment().startOf("day");
  };

  const onChangeFollowUpInput = (id, e) => {
    const updateQuery = onlyNumberFormat(e.target.value);

    let newDateOptions = [];
    if (updateQuery.length > 0) {
      newDateOptions = [
        {
          value: `${updateQuery}`,
          unit: "day",
          label: `${updateQuery} ${updateQuery <= 1 ? "Day" : "Days"}`,
        },
        {
          value: `${updateQuery}`,
          unit: "week",
          label: `${updateQuery} ${updateQuery <= 1 ? "Week" : "Weeks"}`,
        },
        {
          value: `${updateQuery}`,
          unit: "month",
          label: `${updateQuery} ${updateQuery <= 1 ? "Month" : "Months"}`,
        },
      ];
    } else {
      newDateOptions = [
        { value: "2", unit: "day", label: "2 Days" },
        { value: "2", unit: "week", label: "2 Weeks" },
        { value: "2", unit: "month", label: "2 Months" },
      ];
    }

    dispatch(
      updateFollowUp({
        id,
        updates: {
          followUpInput: updateQuery,
          date: null,
          dateOptions: newDateOptions,
        },
      })
    );
  };

  const onDateChanged = (id, date, dateString) => {
    if (dateString) {
      const dateB = moment(dateString);
      const dateC = moment().startOf("day");

      const days = dateB.diff(dateC, "days");
      const weeks = dateB.diff(dateC, "weeks");
      const months = dateB.diff(dateC, "months");

      let displayText = "";
      if (months > 0) {
        displayText = `${months} ${months <= 1 ? "Month" : "Months"}`;
      } else if (weeks > 0) {
        displayText = `${weeks} ${weeks <= 1 ? "Week" : "Weeks"}`;
      } else {
        displayText = `${days} ${days <= 1 ? "Day" : "Days"}`;
      }

      dispatch(
        updateFollowUp({
          id,
          updates: {
            followUpInput: displayText,
            date: dateB.format(dateDisplayFormat),
            dateOptions: [],
          },
        })
      );
    }
  };

  const onOptionPress = (id, option) => {
    const calculatedDate = moment()
      .startOf("day")
      .add(parseInt(option.value), option.unit);

    dispatch(
      updateFollowUp({
        id,
        updates: {
          followUpInput: option.label,
          date: calculatedDate.format(dateDisplayFormat),
          dateOptions: [],
        },
      })
    );
  };

  const handleAIRecordingComplete = useCallback(
    (payload, callback) =>
      submitVoiceAiRecording({
        payload,
        schemaKey: "DISCHARGED_SUMMARY.followUp.additionalNotes",
        previousOutput: dischargeSummaryData?.additionalNotes,
        onSuccess: (updatedData) => {
          if (!isEmptyRichText(updatedData)) {
            handleOthersChange(updatedData, "additionalNotes");
          }
        },
        callback,
      }),
    [dischargeSummaryData?.additionalNotes, handleOthersChange, submitVoiceAiRecording]
  );

  const handleDoctorChange = (id, values, options) => {
    const selectedDoctors = values.map((value, index) => {
      const option = Array.isArray(options) ? options[index] : options;
      try {
        const parsed = option?.key ? JSON.parse(option.key) : null;
        return parsed || { name: value };
      } catch (e) {
        return { name: value };
      }
    });

    dispatch(
      updateFollowUp({
        id,
        updates: {
          doctor: selectedDoctors,
        },
      })
    );
  };

  const handleClearFollowUpInput = (id) => {
    dispatch(
      updateFollowUp({
        id,
        updates: {
          followUpInput: "",
          date: null,
          dateOptions: [
            { value: "2", unit: "day", label: "2 Days" },
            { value: "2", unit: "week", label: "2 Weeks" },
            { value: "2", unit: "month", label: "2 Months" },
          ],
        },
      })
    );
  };

  return {
    isEditable,
    sectionData,
    patientIdProp,
    admissionIdProp,
    dischargeSummaryData,
    filters,
    doctorsList,
    dispatch,
    autoFillTextToAppendAdditionalNotes,
    setAutoFillTextToAppendAdditionalNotes,
    resolvedPatientId,
    resolvedAdmissionId,
    submitVoiceAiRecording,
    handleOthersChange,
    handleAddFollowUp,
    handleRemoveFollowUp,
    disabledDate,
    onChangeFollowUpInput,
    onDateChanged,
    onOptionPress,
    handleAIRecordingComplete,
    handleDoctorChange,
    handleClearFollowUpInput,
  };
}
