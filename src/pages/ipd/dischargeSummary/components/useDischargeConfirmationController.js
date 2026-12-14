/**
 * useDischargeConfirmationController: behaviour of the discharge details drawer (send for
 * approval, intimate / initiate discharge, edit discharge details, mark discharged), shared by
 * the legacy view (DischargeConfirmationModal.jsx) and the v2 view
 * (v2/discharge/preview/DischargeConfirmationDrawerV2.jsx).
 * Moved VERBATIM from DischargeConfirmationModal.jsx lines 16-47 (module constants and helpers)
 * and 71-390 (component body: form state, master-config fetch and reconciliation, field change,
 * clearFormData imperative handle, required-field toasts and the submit payload) at git HEAD
 * 69d3d75dc: same statement order, hook order and dependency arrays.
 * Do not edit behaviour here. Presentation lives in the views.
 *
 * @param {object} props  the component props (open, closeClick, submitClick, dateOfDischarge ...)
 * @param {object} ref    the forwarded ref (receives { clearFormData })
 */
import React, { useState, useEffect, useImperativeHandle } from "react";
import { message } from "antd";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import ApiIpdService from "../../../../api/services/ipd/ipdService";
import { isMaheIpd } from "../../../../utils/utils.js";

const dateDisplayFormat = "DD-MM-YYYY";
const timeFormat = "hh:mm A";
const readmissionRiskCategoryCode = "DISCHARGE_READMISSION_RISK";

dayjs.extend(customParseFormat);

const extractPlainTextFromRemarks = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value !== "object") return String(value);
  if (typeof value.text === "string") return value.text;
  if (Array.isArray(value)) {
    return value.map(extractPlainTextFromRemarks).filter(Boolean).join("\n");
  }
  if (Array.isArray(value.children)) {
    return value.children.map(extractPlainTextFromRemarks).join("");
  }
  return "";
};

const initialState = {
  dateOfDischarge: dayjs(),
  timeOfDischarge: dayjs(),
  dischargeType: "Normal",
  dischargeSummaryType: "Normal",
  dischargeReason: "",
  dischargePriority: "Routine",
  dischargeRemarks: "",
  postDischargeServices: "",
  opdFollowupPlan: "",
  readmissionRiskId: null,
};

export {
  dateDisplayFormat,
  timeFormat,
  readmissionRiskCategoryCode,
  extractPlainTextFromRemarks,
  initialState,
};

export default function useDischargeConfirmationController(
    {
      open,
      closeClick,
      submitClick,
      dateOfDischarge,
      timeOfDischarge,
      dischargeType,
      dischargeSummaryType,
      dischargeReason,
      dischargePriority,
      plannedDischargeAt,
      dischargeRemarks,
      postDischargeServices,
      opdFollowupPlan,
      readmissionRiskId,
      onDischargeDataChange,
      apiToCall,
    },
    ref
) {
    const [formData, setFormData] = useState(initialState);
    const [configOptions, setConfigOptions] = useState({
      dischargeType: [],
      dischargeReason: [],
      dischargePriority: [],
      readmissionRisk: [],
    });

    const dischargeTypeOptions = [
      { value: "Normal", label: <div>Normal</div> },
      { value: "Daycare", label: <div>Daycare</div> },
      { value: "LAMA", label: <div>LAMA</div> },
      { value: "Death", label: <div>Death</div> },
    ];
    const dischargeReasonOptions = [
      { value: "Recovered", label: <div>Recovered</div> },
      { value: "Transferred", label: <div>Transferred</div> },
      { value: "Against Medical Advice", label: <div>Against Medical Advice</div> },
    ];
    const dischargePriorityOptions = [
      { value: "Routine", label: <div>Routine</div> },
      { value: "Urgent", label: <div>Urgent</div> },
    ];
    const readmissionRiskFallbackOptions = [
      { value: 718, label: <div>Low</div> },
      { value: 719, label: <div>Medium</div> },
      { value: 720, label: <div>High</div> },
    ];

    const toSelectOptions = (items) => {
      const list = Array.isArray(items?.values)
        ? items.values
        : Array.isArray(items?.data?.values)
        ? items.data.values
        : Array.isArray(items?.data)
        ? items.data
        : Array.isArray(items?.items)
        ? items.items
        : Array.isArray(items?.content)
        ? items.content
        : Array.isArray(items?.lookups)
        ? items.lookups
        : Array.isArray(items)
        ? items
        : [];
      return list
        .map((item) => {
          const value = item?.value || item?.name || item?.label || item;
          if (!value) return null;
          return { value, label: <div>{item?.label || item?.name || value}</div> };
        })
        .filter(Boolean);
    };

    const isIntimationFlow = apiToCall === "markIntimationDischarge";
    // MAHE v2 (contract v0.6 §3) — the doctor's single fit-for-discharge action. This is the
    // ONLY place the discharge-code fields live now: type/reason/priority are REQUIRED here
    // (stored TP-side, never sent to GenX); planned discharge date/time and remarks stay
    // optional. Send-for-approval carries no discharge fields anymore.
    const isInitiateFlow = apiToCall === "initiateDischarge";
    const isEditDischargeDetailsFlow = apiToCall === "updateDischargeDetails";
    const isDischargeDetailsFlow = isInitiateFlow || isEditDischargeDetailsFlow;
    const showPlanningFields = isMaheIpd() && isDischargeDetailsFlow;
    const usesDischargeSummaryType =
      apiToCall === "sendForDischargeApproval" ||
      apiToCall === "markPatientAsDischarged";
    const dischargeTypeField = usesDischargeSummaryType
      ? "dischargeSummaryType"
      : "dischargeType";
    const dischargeTypeLabel = usesDischargeSummaryType
      ? "Discharge Summary Type"
      : "Type of Discharge";
    const normalizeLookupId = (value) => {
      if (value === null || value === undefined || value === "") return null;
      if (typeof value === "object") {
        return normalizeLookupId(value.id ?? value.value ?? value.lookupId);
      }
      const numericValue = Number(value);
      return Number.isFinite(numericValue) ? numericValue : value;
    };
    const toReadmissionRiskOptions = (items) => {
      const list = Array.isArray(items?.values)
        ? items.values
        : Array.isArray(items?.data?.values)
        ? items.data.values
        : Array.isArray(items?.data)
        ? items.data
        : Array.isArray(items?.items)
        ? items.items
        : Array.isArray(items?.content)
        ? items.content
        : Array.isArray(items?.lookups)
        ? items.lookups
        : Array.isArray(items)
        ? items
        : [];
      return list
        .map((item) => {
          const value = normalizeLookupId(item?.id ?? item?.value ?? item?.lookupId);
          const label = item?.name || item?.label || item?.displayName || value;
          if (value === null || value === undefined) return null;
          return { value, label: <div>{label}</div>, name: label };
        })
        .filter(Boolean);
    };
    const getLowReadmissionRiskId = (options = []) =>
      options.find((option) => String(option.name || "").toLowerCase() === "low")
        ?.value;

    useEffect(() => {
      const selectedDischargeType =
        dischargeSummaryType ||
        dischargeType ||
        (isEditDischargeDetailsFlow ? "" : "Normal");
      const plannedDateTime = plannedDischargeAt
        ? dayjs(plannedDischargeAt)
        : null;
      const hasPlannedDateTime = !!plannedDateTime?.isValid?.();
      const initialDate =
        dateOfDischarge ||
        (hasPlannedDateTime
          ? plannedDateTime
          : isEditDischargeDetailsFlow
          ? null
          : dayjs());
      const initialTime =
        timeOfDischarge ||
        (hasPlannedDateTime
          ? plannedDateTime
          : isEditDischargeDetailsFlow
          ? null
          : dayjs());
      setFormData({
        dateOfDischarge: initialDate,
        timeOfDischarge: initialTime,
        dischargeType: dischargeType || selectedDischargeType,
        dischargeSummaryType: dischargeSummaryType || selectedDischargeType,
        dischargeReason:
          dischargeReason ||
          (isEditDischargeDetailsFlow ? "" : initialState.dischargeReason),
        dischargePriority:
          dischargePriority ||
          (isEditDischargeDetailsFlow ? "" : initialState.dischargePriority),
        dischargeRemarks: extractPlainTextFromRemarks(dischargeRemarks),
        postDischargeServices: postDischargeServices || "",
        opdFollowupPlan: opdFollowupPlan || "",
        readmissionRiskId: normalizeLookupId(readmissionRiskId),
      });
    }, [
      dateOfDischarge,
      timeOfDischarge,
      dischargeType,
      dischargeSummaryType,
      dischargeReason,
      dischargePriority,
      plannedDischargeAt,
      dischargeRemarks,
      postDischargeServices,
      opdFollowupPlan,
      readmissionRiskId,
      isEditDischargeDetailsFlow,
    ]);

    useEffect(() => {
      if (!open || isIntimationFlow) return;
      let cancelled = false;
      Promise.allSettled([
        ApiIpdService.getMastersConfig(
          usesDischargeSummaryType ? "dischargeSummaryType" : "dischargeType"
        ),
        ApiIpdService.getMastersConfig("dischargeReason"),
        ApiIpdService.getMastersConfig("dischargePriority"),
        showPlanningFields
          ? ApiIpdService.getGenxMastersLookup(readmissionRiskCategoryCode)
          : Promise.resolve(null),
      ]).then((results) => {
        if (cancelled) return;
        const readmissionRiskOptions = showPlanningFields
          ? toReadmissionRiskOptions(results[3]?.value)
          : [];
        const nextConfigOptions = {
          dischargeType: toSelectOptions(results[0]?.value),
          dischargeReason: toSelectOptions(results[1]?.value),
          dischargePriority: toSelectOptions(results[2]?.value),
          readmissionRisk: readmissionRiskOptions,
        };
        setConfigOptions(nextConfigOptions);

        // Reconcile the selected values against the loaded options. A hardcoded default (e.g.
        // "Normal"/"Routine") that isn't one of the configured options must not show as selected —
        // fall back to the first option of that dropdown. Empty stays empty until options exist.
        setFormData((prev) => {
          const inOptions = (opts, val) =>
            opts.some((option) => option.value === val);
          const next = { ...prev };

          const typeOptions = nextConfigOptions.dischargeType;
          if (typeOptions.length && !inOptions(typeOptions, next[dischargeTypeField])) {
            if (!isEditDischargeDetailsFlow || !next[dischargeTypeField]) {
              next.dischargeType = typeOptions[0].value;
              next.dischargeSummaryType = typeOptions[0].value;
            }
          }

          const priorityOptions = nextConfigOptions.dischargePriority;
          if (
            priorityOptions.length &&
            !inOptions(priorityOptions, next.dischargePriority)
          ) {
            if (!isEditDischargeDetailsFlow || !next.dischargePriority) {
              next.dischargePriority = priorityOptions[0].value;
            }
          }

          const reasonOptions = nextConfigOptions.dischargeReason;
          if (
            isDischargeDetailsFlow &&
            reasonOptions.length &&
            !inOptions(reasonOptions, next.dischargeReason)
          ) {
            if (!isEditDischargeDetailsFlow || !next.dischargeReason) {
              next.dischargeReason = reasonOptions[0].value;
            }
          }

          if (showPlanningFields) {
            const riskOptions = readmissionRiskOptions.length
              ? readmissionRiskOptions
              : readmissionRiskFallbackOptions;
            const selectedRiskId = normalizeLookupId(next.readmissionRiskId);
            if (!selectedRiskId || !inOptions(riskOptions, selectedRiskId)) {
              next.readmissionRiskId =
                getLowReadmissionRiskId(riskOptions) || riskOptions[0]?.value || null;
            } else {
              next.readmissionRiskId = selectedRiskId;
            }
          }

          if (onDischargeDataChange) {
            onDischargeDataChange(next);
          }
          return next;
        });
      });
      return () => {
        cancelled = true;
      };
    }, [
      open,
      isIntimationFlow,
      isInitiateFlow,
      isDischargeDetailsFlow,
      isEditDischargeDetailsFlow,
      showPlanningFields,
      usesDischargeSummaryType,
      onDischargeDataChange,
    ]);

    const handleFieldChange = (field, value) => {
      const updatedData = {
        ...formData,
        [field]: value,
      };
      if (field === "dischargeType" || field === "dischargeSummaryType") {
        updatedData.dischargeType = value;
        updatedData.dischargeSummaryType = value;
      }
      setFormData(updatedData);

      if (onDischargeDataChange) {
        onDischargeDataChange(updatedData);
      }
    };

    useEffect(() => {
      return () => {
        setFormData(initialState);
      };
    }, []);

    const clearFormData = () => {
      setFormData(initialState);
    };
    useImperativeHandle(ref, () => ({
      clearFormData,
    }));
    const handleDischarge = () => {
      // Contract v0.6 §3 — type/reason/priority are required at Initiate Discharge (they are
      // collected nowhere else in the flow anymore). The direct Discharge action captures them too.
      if (isDischargeDetailsFlow || apiToCall === "markPatientAsDischarged") {
        if (!formData[dischargeTypeField]) {
          message.warning(`${dischargeTypeLabel} is required.`);
          return;
        }
        if (!formData.dischargeReason) {
          message.warning("Reason for Discharge is required.");
          return;
        }
        if (!formData.dischargePriority) {
          message.warning("Discharge Priority is required.");
          return;
        }
      }
      if (submitClick) {
        submitClick({
          ...formData,
          dischargeRemarks: extractPlainTextFromRemarks(formData.dischargeRemarks),
        });
      }
    };

    const parseDateValue = (value, format) => {
      if (!value) return null;
      if (dayjs.isDayjs(value)) return value;
      if (typeof value === "string") {
        const parsedWithFormat = dayjs(value, format, true);
        if (parsedWithFormat.isValid()) return parsedWithFormat;
      }
      return dayjs(value);
    };

    return {
      formData,
      setFormData,
      configOptions,
      dischargeTypeOptions,
      dischargeReasonOptions,
      dischargePriorityOptions,
      readmissionRiskFallbackOptions,
      isIntimationFlow,
      isInitiateFlow,
      isEditDischargeDetailsFlow,
      isDischargeDetailsFlow,
      showPlanningFields,
      usesDischargeSummaryType,
      dischargeTypeField,
      dischargeTypeLabel,
      handleFieldChange,
      clearFormData,
      handleDischarge,
      parseDateValue,
    };
}
