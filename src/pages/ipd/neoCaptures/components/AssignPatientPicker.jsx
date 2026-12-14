import React, { useMemo, useEffect } from "react";
import { Dropdown, Avatar } from "@dhspl-tatvacare/tesseract-ui";
import { usePatientPicker } from "../hooks/usePatientPicker";
import {
  formatPatientPickerMeta,
  getPatientDisplayName,
  mergePickerPatients,
  resolveAiMatchPatient,
  sortPickerPatientsWithSelectedFirst,
} from "../utils/patientPickerUtils";
import { StatSparklesIcon } from "./TpIcons";
import styles from "./AssignPatientPicker.module.scss";

function AssignPatientPicker({
  suggestedName = "",
  dbMatchCandidates = [],
  onConfirm,
  confirming = false,
  mode = "opd",
  open,
  onOpenChange,
  currentPatientId,
  currentPatientName,
}) {
  const { patients, loading } = usePatientPicker({ enabled: true, mode });

  const mergedPatients = useMemo(
    () => mergePickerPatients(patients, dbMatchCandidates),
    [patients, dbMatchCandidates]
  );

  const aiMatch = useMemo(
    () => resolveAiMatchPatient(mergedPatients, dbMatchCandidates, suggestedName),
    [mergedPatients, dbMatchCandidates, suggestedName]
  );

  const matchId = aiMatch ? String(aiMatch.patient_unique_id) : null;

  const options = useMemo(() => {
    // AI suggested patient first, then current assignment if missing from list
    const ordered = sortPickerPatientsWithSelectedFirst(
      mergedPatients,
      matchId || currentPatientId
    );

    const opts = ordered.map((patient) => ({
      value: String(patient.patient_unique_id),
      label: getPatientDisplayName(patient),
      subtitle: formatPatientPickerMeta(patient),
      isMatch: matchId && String(patient.patient_unique_id) === matchId,
    }));

    if (currentPatientId && !opts.some((o) => o.value === String(currentPatientId))) {
      opts.unshift({
        value: String(currentPatientId),
        label: currentPatientName || `Patient #${currentPatientId}`,
        subtitle: "",
        isMatch: matchId === String(currentPatientId),
      });
    }

    return opts;
  }, [mergedPatients, currentPatientId, currentPatientName, matchId]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      const menu = document.querySelector('[id^="dd-"] input[placeholder*="Search"]');
      if (menu) menu.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, [open]);

  const handleChange = (selectedValue) => {
    const patient =
      mergedPatients.find((p) => String(p.patient_unique_id) === String(selectedValue))
      || (aiMatch && String(aiMatch.patient_unique_id) === String(selectedValue) ? aiMatch : null);
    if (patient) onConfirm(patient);
  };

  return (
    <div className={styles.pickerWrap}>
      <Dropdown
        mode="single"
        searchable
        searchPlaceholder="Search patients by name, MRN, bed..."
        twoLine
        options={options}
        value={currentPatientId ? String(currentPatientId) : undefined}
        onChange={handleChange}
        open={open}
        onOpenChange={onOpenChange}
        placeholder="Select patient"
        label=""
        loading={loading}
        emptyLabel="No patients found"
        disabled={confirming}
        leadingIcon="user"
        width="trigger"
        renderOption={(option) => (
          <div className={styles.optionRow}>
            {option.isMatch ? (
              <span className={styles.matchAvatar}>
                <StatSparklesIcon size={16} color="#5856de" />
              </span>
            ) : (
              <Avatar size={32} name={option.label || "?"} color="slate" />
            )}
            <div className={styles.optionMeta}>
              <span className={option.isMatch ? styles.optionNameMatch : styles.optionName}>
                {option.label}
                {option.isMatch && (
                  <span className={styles.matchTag}>AI suggested</span>
                )}
              </span>
              {option.subtitle && (
                <span className={styles.optionSub}>{option.subtitle}</span>
              )}
            </div>
          </div>
        )}
      />
    </div>
  );
}

export default AssignPatientPicker;
