import React from "react";
import { defaultIcons as consultantIcons } from "../../../assets/images/consultantNotesIcons";
import { EXTRA_OPTIONS } from "../../../utils/constants";
import {
  capitalize,
  isNumeric,
  medicine_freq_dosage_format,
} from "../../../utils/utils";
import "./MedicationReadonlyTable.scss";

const EMPTY_VALUE = "-";

const isBlankValue = (value) =>
  value === null ||
  value === undefined ||
  (typeof value === "string" &&
    (!value.trim() ||
      value.trim().toLowerCase() === "null" ||
      value.trim().toLowerCase() === "undefined"));

const printable = (value, fallback = EMPTY_VALUE) =>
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

const formatDose = (item = {}) => {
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

const getMedicationFrequencyLines = (item = {}) => {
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

const formatDuration = (item = {}) => {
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

const groupMedicationsForPreview = (medications = []) =>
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

const MedicationReadonlyTable = ({
  medications = [],
  title = "Meds (Rx)",
  showHeader = true,
  variant = "default",
  className = "",
}) => {
  const groupedMedications = groupMedicationsForPreview(medications);
  if (!groupedMedications.length) return null;

  const isConsultantVariant = variant === "consultant";
  const wrapperClassName = [
    "ipd-medication-readonly",
    isConsultantVariant ? "cnp-section ipdcnp-medication-section" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  const contentClassName = isConsultantVariant
    ? "cnp-section-content cnp-no-left-pad"
    : "ipd-medication-readonly__content";

  return (
    <div className={wrapperClassName}>
      {showHeader && (
        <div
          className={
            isConsultantVariant
              ? "cnp-section-header"
              : "ipd-medication-readonly__header"
          }
        >
          <img
            className={
              isConsultantVariant
                ? "cnp-section-icon"
                : "ipd-medication-readonly__icon"
            }
            src={consultantIcons.medicationPc}
            alt="Medication"
          />
          <div
            className={
              isConsultantVariant
                ? "cnp-section-title"
                : "ipd-medication-readonly__title"
            }
          >
            {title}
          </div>
        </div>
      )}
      <div className={contentClassName}>
        <div className="ipd-medication-readonly__table-wrap" role="region" aria-label={title} tabIndex={0}>
          <table className="ipd-medication-readonly__table">
            <thead>
              <tr>
                <th scope="col" className="ipd-medication-readonly__serial">S.NO</th>
                <th scope="col" className="ipd-medication-readonly__medicine">MEDICINE</th>
                <th scope="col">DOSE</th>
                <th scope="col">FREQUENCY</th>
                <th scope="col">DURATION</th>
                <th scope="col">NOTES</th>
              </tr>
            </thead>
            <tbody>
              {groupedMedications.map((group, groupIndex) =>
                group.items.map((item, itemIndex) => (
                  <tr
                    key={`${group.medicine?.tmm_id || groupIndex}-${item.originalIndex}`}
                  >
                    {itemIndex === 0 && (
                      <>
                        <td
                          className="ipd-medication-readonly__serial"
                          rowSpan={group.items.length}
                        >
                          {groupIndex + 1}
                        </td>
                        <td
                          className="ipd-medication-readonly__medicine"
                          rowSpan={group.items.length}
                        >
                          <div className="ipd-medication-readonly__medicine-name">
                            {printable(group.medicine?.tmm_medicine_name)}
                          </div>
                          {!isBlankValue(group.medicine?.tmm_generic) && (
                            <div className="ipd-medication-readonly__generic-name">
                              {printable(group.medicine?.tmm_generic)}
                            </div>
                          )}
                        </td>
                      </>
                    )}
                    <td>{formatDose(item)}</td>
                    <td>
                      {getMedicationFrequencyLines(item).map((line, index) => (
                        <div key={`${line}-${index}`}>{line}</div>
                      ))}
                    </td>
                    <td>{formatDuration(item)}</td>
                    <td>{printable(item?.tmm_remarks)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default MedicationReadonlyTable;
