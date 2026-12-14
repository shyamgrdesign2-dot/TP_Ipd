/**
 * medicationRows: display rules of the read-only "Meds (Rx)" table in a consultant note.
 *
 * PORTED VERBATIM from src/pages/ipd/components/MedicationReadonlyTable.jsx lines 11-157
 * (git HEAD 69d3d75dc). That file is not owned by the consultant-preview area and does not export
 * these functions, so they are copied here unchanged. Keep both in step; the parity test
 * (__tests__/legacyParity.test.jsx) renders the legacy table and this one from the same
 * fixtures and fails on any drift. Promote to a shared medicationReadonlyHelpers.js next to the
 * legacy file when its owner can export them (reported to the integrator).
 * Do not edit behaviour here.
 */
import { EXTRA_OPTIONS } from "../../../../../utils/constants";
import {
  capitalize,
  isNumeric,
  medicine_freq_dosage_format,
} from "../../../../../utils/utils";

export const EMPTY_VALUE = "-";

export const isBlankValue = (value) =>
  value === null ||
  value === undefined ||
  (typeof value === "string" &&
    (!value.trim() ||
      value.trim().toLowerCase() === "null" ||
      value.trim().toLowerCase() === "undefined"));

export const printable = (value, fallback = EMPTY_VALUE) =>
  isBlankValue(value) ? fallback : String(value).trim();

const convertMedicineUnitsToRaw = (data = []) => {
  if (!Array.isArray(data) || data.length === 0) return [];

  const isAlreadyRaw = data.every(
    (item) => item?.tmu_id !== undefined && item?.tmu_title !== undefined
  );
  if (isAlreadyRaw) return data;

  return data.map((item) => {
    if (item?.key) {
      try {
        return JSON.parse(item.key);
      } catch {
        return { tmu_id: item?.value, tmu_title: item?.label };
      }
    }
    return { tmu_id: item?.value, tmu_title: item?.label };
  });
};

const getMedicationUnitTitle = (item = {}) => {
  const unitId = item?.tmu_id ?? item?.tmm_unit ?? item?.default_tmm_unit;
  if (isBlankValue(unitId)) return printable(item?.tmm_unit_name, "");

  const matchedUnit = convertMedicineUnitsToRaw(item?.medicineUnit).find(
    (unit) => String(unit?.tmu_id ?? unit?.value) === String(unitId)
  );

  return printable(
    matchedUnit?.tmu_title || matchedUnit?.label || item?.tmm_unit_name,
    ""
  );
};

export const formatDose = (item = {}) => {
  if (!isBlankValue(item?.tmm_dosage_unit_name)) {
    return printable(item.tmm_dosage_unit_name);
  }

  const dosage = item?.tmm_dosage;
  const unit = getMedicationUnitTitle(item);
  const formattedDose = !isBlankValue(dosage)
    ? medicine_freq_dosage_format(dosage, item?.is_dosage_decimal)
    : "";

  if (formattedDose && unit) return `${formattedDose} ${unit}`;
  if (formattedDose) return formattedDose;
  if (unit) return `1 ${unit}`;
  return EMPTY_VALUE;
};

const hasCustomFrequency = (item = {}) =>
  [
    item?.tcm_tmm_freq_morning,
    item?.tcm_tmm_freq_afternoon,
    item?.tcm_tmm_freq_evening,
    item?.tcm_tmm_freq_night,
  ].some((value) => !isBlankValue(value) && Number(value) !== 0);

const formatCustomFrequency = (item = {}) => {
  const values = [
    item?.tcm_tmm_freq_morning,
    item?.tcm_tmm_freq_afternoon,
    item?.tcm_tmm_freq_evening,
    item?.tcm_tmm_freq_night,
  ];

  const shouldShowEvening =
    !isBlankValue(item?.tcm_tmm_freq_evening) &&
    Number(item?.tcm_tmm_freq_evening) !== 0;

  return values
    .filter((_, index) => index !== 2 || shouldShowEvening)
    .map((value) =>
      !isBlankValue(value)
        ? medicine_freq_dosage_format(value, item?.is_dosage_decimal)
        : "0"
    )
    .join(" - ");
};

export const getMedicationFrequencyLines = (item = {}) => {
  const frequency =
    item?.tmf_block === 0 || item?.tmf_block === "" || hasCustomFrequency(item)
      ? hasCustomFrequency(item)
        ? formatCustomFrequency(item)
        : item?.tmm_freq_type_name
      : item?.tmm_freq_type_name;

  const timing =
    printable(item?.tmm_time_name, "") &&
    printable(item?.tmm_time_name, "").toLowerCase() !== "none"
      ? printable(item?.tmm_time_name, "")
      : "";

  return [printable(frequency), timing].filter(Boolean);
};

export const formatDuration = (item = {}) => {
  if (!isBlankValue(item?.tmm_days_duration_type)) {
    return printable(item.tmm_days_duration_type);
  }

  if (EXTRA_OPTIONS.some((option) => option.value === item?.tmm_duration_type)) {
    return capitalize(item.tmm_duration_type, true);
  }

  if (isNumeric(item?.tmm_days) && Number(item.tmm_days) !== 0) {
    return `${item.tmm_days} ${printable(item.tmm_duration_type, "")}`.trim();
  }

  return EMPTY_VALUE;
};

export const groupMedicationsForPreview = (medications = []) =>
  medications
    .map((item, index) => ({ ...item, originalIndex: index }))
    .reduce((groups, item) => {
      const previousGroup = groups[groups.length - 1];
      const previousItem = previousGroup?.items?.[0];
      const hasMedicineId = !isBlankValue(item?.tmm_id);

      if (
        previousGroup &&
        hasMedicineId &&
        String(previousItem?.tmm_id) === String(item?.tmm_id)
      ) {
        previousGroup.items.push(item);
        return groups;
      }

      return [...groups, { medicine: item, items: [item] }];
    }, []);

