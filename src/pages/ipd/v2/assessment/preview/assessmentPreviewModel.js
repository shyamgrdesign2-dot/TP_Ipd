/**
 * Pure display builders for the v2 Admission Assessment preview. Each block names the legacy
 * file it mirrors. The medication and obstetric blocks are COPIED VERBATIM (their legacy files
 * keep these functions private and are owned by other areas); keep them in sync with the source
 * or, better, have the owners export them and import from there (reported to the integrator).
 * Nothing here feeds a save, print or export payload.
 */
import {
  capitalize,
  formatDateToShortMonthYear,
  isEmptyRichText,
  isNumeric,
  isZydus,
  medicine_freq_dosage_format,
} from "../../../../../utils/utils";
import { EXTRA_OPTIONS } from "../../../../../utils/constants";

/* ------------------------------------------------------------------------------------------
 * Medications. VERBATIM from src/pages/ipd/components/MedicationReadonlyTable.jsx lines
 * 13-157 (git HEAD 69d3d75dc). The table title there is "Meds (Rx)".
 * ---------------------------------------------------------------------------------------- */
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

/** Table rows: one per medication line, with the legacy grouping (same tmm_id in a row). */
export const medicationTableRows = (medications = []) =>
  groupMedicationsForPreview(Array.isArray(medications) ? medications : []).flatMap(
    (group, groupIndex) =>
      group.items.map((item, itemIndex) => ({
        key: `${group.medicine?.tmm_id || groupIndex}-${item.originalIndex}`,
        serial: groupIndex + 1,
        first: itemIndex === 0,
        span: group.items.length,
        name: printable(group.medicine?.tmm_medicine_name),
        generic: !isBlankValue(group.medicine?.tmm_generic)
          ? printable(group.medicine?.tmm_generic)
          : "",
        dose: formatDose(item),
        frequency: getMedicationFrequencyLines(item),
        duration: formatDuration(item),
        notes: printable(item?.tmm_remarks),
      }))
  );

/* ------------------------------------------------------------------------------------------
 * Obstetric history. VERBATIM from src/pages/obstetric/components/ObstetricSummary.js lines
 * 9-177 (git HEAD 69d3d75dc), wrapped in a function.
 * ---------------------------------------------------------------------------------------- */
export const obstetricSections = (data, pastPregnancyData) => {
  const patientInfoSection = {
    columns: [
      "LMP",
      "E.D.D",
      "C.E.E.D",
      "Gestation",
      "Blood",
      "Husband's blood",
      "Consang",
      "Marital status",
    ],
    values: [
      [
        formatDateToShortMonthYear(data?.lmp)|| "-",
        formatDateToShortMonthYear(data?.edd)|| "-",
        formatDateToShortMonthYear(data?.ceed) || "-",
        data?.gestationWeeks || data?.gestationDays
          ? `${data?.gestationWeeks ? `${data?.gestationWeeks}W` : ""}${
              data?.gestationWeeks && data?.gestationDays ? ", " : ""
            }${data?.gestationDays ? `${data?.gestationDays}D` : ""}`
          : "-",
        data?.blood || "-",
        data?.husbandsBlood || "-",
        data?.consang === undefined ? "-" : data?.consang ? "Yes" : "No",
        data?.maritialStatus || "-",
      ],
    ],
  };

  const gplaeSection = {
    columns: ["Gravida", "Para", "Living", "Abortion", "Ectopic"],
    values: [
      [
        data?.gravidity || "0",
        data?.parity || "0",
        data?.livingChildren || "0",
        data?.abortion || "0",
        data?.ectopicPregnancies || "0",
      ],
    ],
  };

  const pregnancyHistorySection = {
    columns: [
      "Gravida no",
      "Outcome",
      "Term length",
      "Mode of delivery",
      "Delivery date",
      "Gender",
      "Baby weight",
      "Remarks", // Added remarks as a column
    ],
    values:
      pastPregnancyData?.map((pregnancy, index) => [
        (index + 1).toString(),
        pregnancy.outcome || "-",
        pregnancy.termLength || "-",
        pregnancy.deliveryMode || "-",
        formatDateToShortMonthYear(pregnancy.dateOfDelivery),
        pregnancy.gender || "-",
        pregnancy.babysWeight ? `${pregnancy.babysWeight}kgs` : "-",
        pregnancy.remarks || "-", // Added remarks in the last column
      ]) || [],
  };

  const examinationSection = {
    columns: [
      "Date",
      "Pallor",
      "Oedema",
      "BMI",
      "BP",
      "Fundus",
      "Presentation",
      "Fluid",
      "FHR",
    ],
    values:
      data?.examinationHistory?.map((exam) => [
        formatDateToShortMonthYear(exam.date),
        exam.pallor ? "Yes" : "No",
        exam.oedema ? "Yes" : "No",
        exam.mothersBMI ? `${exam.mothersBMI} Kg/m2` : "-",
        exam.systolic && exam.diastolic
          ? `${exam.systolic}/${exam.diastolic}mg`
          : "-",
        exam.heightOfFundus
          ? `${exam.heightOfFundus} ${exam.heightOfFundusUnit}`
          : "-",
        exam.presentation || "-",
        exam.liquor || "-",
        exam?.foetalHeartRate ? `${exam?.foetalHeartRate}bpm` : "-",
      ]) || [],
    remarks:
      data?.examinationHistory?.[0]?.notes || "No examination notes available",
  };

  const ancSchedulerSection = {
    columns: ["Test Name", "Due Date", "Status", "Remark"],
    values:
      data?.ancHistory
        ?.filter((test) => test.dueDate || test.status !== "Due")
        ?.map((test) => [
          test.master.name,
          formatDateToShortMonthYear(test.dueDate),
          test.status,
          test.notes || "-",
        ]) || [],
  };

  const immunisationSection = {
    columns: ["Vaccine Name", "Status", "Remark"],
    values:
      data?.immunisationHistory?.map((vaccine) => [
        vaccine.master.name,
        vaccine.givenDate
          ? `Given on ${formatDateToShortMonthYear(vaccine.givenDate)}`
          : vaccine.status,
        vaccine.notes || "-",
      ]) || [],
  };

  // Helper function to check if a section has valid data
  const hasValidData = (section) => {
    if (!section || !section.values) return false;

    // If values is empty array, no data
    if (section.values.length === 0) return false;

    // For sections with single row, check if all values are either '-' or '0'
    if (section.values.length === 1) {
      const hasNonEmptyValue = section.values[0].some(
        (value) => value !== "-" && value !== "0" && value !== ""
      );
      return hasNonEmptyValue;
    }

    return true;
  };

  // Filter out sections with no data
  const sectionsToShow = [
    hasValidData(patientInfoSection) && {
      ...patientInfoSection,
      title: "Patient Information",
    },
    (hasValidData(gplaeSection) || data?.diagnosisNotes) && {
      ...gplaeSection,
      diagnosisNotes: data?.diagnosisNotes || "",
      title: "GPLAE",
    },
    hasValidData(pregnancyHistorySection) && {
      ...pregnancyHistorySection,
      title: "Pregnancy history",
    },
    hasValidData(examinationSection) && {
      ...examinationSection,
      title: "Examination",
    },
    hasValidData(ancSchedulerSection) && {
      ...ancSchedulerSection,
      title: "ANC Scheduler",
    },
    hasValidData(immunisationSection) && {
      ...immunisationSection,
      title: "Immunisation Vaccine",
    },
  ].filter(Boolean);

  return sectionsToShow;
};

/* ------------------------------------------------------------------------------------------
 * Lab results. Mirrors src/components/IPDViewLabParams.js (read-only IPD mode, no search):
 * one column per report entry (date), rows grouped by report name then test name, a cell is
 * "value unit" (Remarks: value only), "-" when the test has no value on that date, and the
 * up / down flag from arrowDirection.
 * ---------------------------------------------------------------------------------------- */
export const labResultsGrid = (labParamsData = []) => {
  const reports = Array.isArray(labParamsData) ? labParamsData : [];
  const grouped = {};
  reports.forEach((report) => {
    (report?.inputs || []).forEach((input) => {
      const reportKey = input.reportName;
      const testKey = input.testName;
      if (!grouped[reportKey]) grouped[reportKey] = {};
      if (!grouped[reportKey][testKey]) grouped[reportKey][testKey] = [];
      grouped[reportKey][testKey].push({
        date: report.date,
        value: input.value,
        unit: input.units,
        arrowDirection: input.arrowDirection,
      });
    });
  });
  const columns = reports.map((report, index) => ({ key: `${report?.date}-${index}`, date: report?.date }));
  const groups = Object.keys(grouped).map((reportName) => ({
    reportName,
    tests: Object.keys(grouped[reportName]).map((testName) => ({
      testName,
      cells: columns.map((column) => {
        const hit = grouped[reportName][testName].find((t) => t.date === column.date);
        if (!hit) return { key: column.key, text: EMPTY_VALUE, flag: null };
        const text = testName === "Remarks" ? `${hit.value}` : `${hit.value} ${hit.unit || ""}`.trim();
        const flag = hit.arrowDirection === "up" || hit.arrowDirection === "down" ? hit.arrowDirection : null;
        return { key: column.key, text, flag };
      }),
    })),
  }));
  return { columns, groups };
};

/* ------------------------------------------------------------------------------------------
 * Past medical history. Mirrors the accordion items built in src/components/IPDMedicalHistoryList.js
 * (same inclusion rules, same part order and labels).
 * ---------------------------------------------------------------------------------------- */
export const medicalHistoryGroups = (medicalHistoryData = []) => {
  const list = Array.isArray(medicalHistoryData) ? medicalHistoryData : [];
  const groups = [];
  list.forEach((e, i) => {
    if (!(e?.no_know_history || e?.tags?.length > 0)) return;
    const enabled = (e?.tags || []).filter((x) => x.enable == "Y" || x.enable === ""); // eslint-disable-line eqeqeq
    const disabled = (e?.tags || []).filter((x) => x.enable == "N"); // eslint-disable-line eqeqeq
    groups.push({
      key: `${i + 1}`,
      title: e?.title || "",
      noKnownHistory: !!e?.no_know_history,
      items: e?.no_know_history
        ? []
        : enabled.map((e1, i1) => {
            const parts = [];
            if (e1?.since) parts.push({ label: "Since", value: e1.since });
            if (e1?.date && e?.tmmhs_id == 5) parts.push({ label: "Date of Surgery", value: e1.date }); // eslint-disable-line eqeqeq
            if (e?.tmmhs_id != 3) { // eslint-disable-line eqeqeq
              if (e1?.status) parts.push({ label: "Status", value: e1.status });
              if (e1?.medication) parts.push({ label: "Medication", value: e1.medication });
            }
            if (e?.tmmhs_id == 3 && e1?.relationship) parts.push({ label: "Relationship", value: e1.relationship }); // eslint-disable-line eqeqeq
            if (e1?.note) parts.push({ label: "Note", value: e1.note });
            return {
              key: `${i}-${i1}`,
              title: e1?.title || "",
              parts,
              remarks: e1?.medical_history_remarks || "",
            };
          }),
      absent: e?.no_know_history ? [] : disabled.map((e1) => `No ${e1?.title}`),
    });
  });
  if (list?.[0]?.medical_history_remarks) {
    groups.push({
      key: "additional-history",
      title: "Additional History",
      noKnownHistory: false,
      items: [],
      absent: [],
      text: list[0].medical_history_remarks,
    });
  }
  return groups;
};

/* ------------------------------------------------------------------------------------------
 * Gynaec (menstrual) history. Mirrors src/components/IPDGynecHistoryList.js: same fields, same
 * inclusion conditions and labels; each bracketed detail becomes its own labelled fact.
 * `formatDay` formats the LMP date (legacy printed DD/MM/YYYY).
 * ---------------------------------------------------------------------------------------- */
export const hasGynecHistory = (gynecHistory) =>
  !!gynecHistory &&
  Object.keys(gynecHistory).filter((key) => key !== "reproductiveLifeStages").length > 0;

export const gynecHistoryFacts = (g, formatDay = (v) => v) => {
  if (!hasGynecHistory(g)) return [];
  const facts = [];
  const add = (label, value) => facts.push({ label, value: `${value}` });
  if (g.lmp) add("LMP", formatDay(g.lmp));
  if (g.ageAtMenarche) {
    add("Menarche at", `${g.ageAtMenarche} years`);
    if (g.menarcheNotes) add("Menarche notes", g.menarcheNotes);
  }
  if (g.cycle || g.intervalOfCycle || g.cycleNotes) {
    if (g.cycle) add("Cycle", g.cycle);
    if (g.intervalOfCycle) add("Cycle Interval", `${g.intervalOfCycle} days`);
    if (g.cycleNotes) add("Cycle Note", g.cycleNotes);
  }
  if (g.flow || g.durationOfMenstrualFlow || g.clots || g.numberOfPadsPerDay || g.flowNotes) {
    if (g.flow) add("Flow", g.flow);
    if (g.durationOfMenstrualFlow || g.clots || g.numberOfPadsPerDay || g.flowNotes) {
      if (g.durationOfMenstrualFlow) add("Duration", `${g.durationOfMenstrualFlow} days`);
      if (g.clots !== undefined && g.clots !== "") add("Clots", g.clots ? "Yes" : "No");
      if (g.numberOfPadsPerDay) add("Pads per day", g.numberOfPadsPerDay);
      if (g.flowNotes) add("Flow notes", g.flowNotes);
    }
  }
  if (g.pain || g.occurrenceOfPain || g.painNotes) {
    if (g.pain) add("Pain", g.pain);
    if (g.occurrenceOfPain) add("Occurrence", g.occurrenceOfPain);
    if (g.painNotes) add("Pain note", g.painNotes);
  }
  if ((g.ageAtMenopause || g.typeOfMenopause || g.reproductiveNotes) && g?.reproductiveLifeStages) {
    if (g.ageAtMenopause) add(`${g.reproductiveLifeStages} at`, `${g.ageAtMenopause} years`);
    if (g.typeOfMenopause) add(`${g.reproductiveLifeStages} type`, g.typeOfMenopause);
    if (g.reproductiveNotes) add(`${g.reproductiveLifeStages} note`, g.reproductiveNotes);
  }
  if (g.notes) add("Menstruation notes", g.notes);
  return facts;
};

/* ------------------------------------------------------------------------------------------
 * Vitals. Mirrors src/pages/ipd/assessmentForm/Vitals.jsx renderReadOnlyVitals: enabled
 * configs with a value, label = label || title || id, unit = suffix || unit.
 * ---------------------------------------------------------------------------------------- */
export const hasAnyVitalValue = (vitalsData) =>
  !!vitalsData &&
  Object.values(vitalsData).some((value) => value !== null && value !== undefined && value !== "");

export const vitalFacts = (sectionData, vitalsData) =>
  (sectionData?.children || [])
    .filter((config) => vitalsData?.[config.id] && config.enabled)
    .map((config) => ({
      id: config.id,
      label: config?.label || config?.title || config?.id,
      value: `${vitalsData[config.id]}`,
      unit: config?.suffix || config?.unit || "",
    }));

/* ------------------------------------------------------------------------------------------
 * General examination. Mirrors ExaminationSection.jsx renderReadOnlyExamination: enabled items,
 * skipped when there is no title, no value (null, undefined, 0) and no notes.
 * ---------------------------------------------------------------------------------------- */
export const examinationItems = (sectionData, basicData = {}) =>
  (sectionData?.children || [])
    .filter((item) => item.enabled)
    .map((item) => {
      const data = basicData?.[item.id];
      if (
        !data?.title &&
        (data?.value === undefined || data?.value == null || data?.value === 0) &&
        isEmptyRichText(data?.notes)
      )
        return null;
      return {
        id: item.id,
        label: item.title,
        value: data?.title || "",
        notes: !isEmptyRichText(data?.notes) ? data.notes : null,
      };
    })
    .filter(Boolean);

/* ------------------------------------------------------------------------------------------
 * Functional assessment. Mirrors FunctionalAssessment.jsx renderAssessment (read-only).
 * ---------------------------------------------------------------------------------------- */
export const FUNCTIONAL_LABELS = {
  bedActivity: "Bed Activity",
  sitting: "Sitting",
  standing: "Standing",
  ambulation: "Ambulation",
  stairClimbing: "Stair Climbing",
  bedSoreOnAdmission: "Bed Sore on Admission",
};

export const functionalValuesPresent = (functionalAssessmentData = {}) => {
  const { others, ...rest } = functionalAssessmentData || {};
  return Object.values(rest).some((item) => !!item && item !== "");
};

export const functionalFacts = (functionalAssessmentData = {}) => {
  const data = functionalAssessmentData || {};
  if (
    !Object.keys(data)?.length ||
    (Object.keys(data)?.length === 1 && !!data.others)
  )
    return [];
  if (!functionalValuesPresent(data)) return [];
  return Object.entries(data)
    .filter(([, value]) => value !== null && value !== undefined && typeof value === "string")
    .filter(([, value]) => !!value)
    .map(([key, value]) => ({ id: key, label: FUNCTIONAL_LABELS[key] || key, value }));
};

/* ------------------------------------------------------------------------------------------
 * Provisional diagnosis. Mirrors DiagnosisSummaryList in
 * src/pages/ipd/components/DiagnosisPickerTable/DiagnosisPickerTable.jsx.
 * ---------------------------------------------------------------------------------------- */
export const diagnosisRows = (provisionalDiagnosis = []) =>
  (Array.isArray(provisionalDiagnosis) ? provisionalDiagnosis : []).map((diagnosis, index) => ({
    key: diagnosis.key || diagnosis.objectID || diagnosis.tds_name || index,
    name: diagnosis.tds_name || "",
    icd: diagnosis.icd_code?.trim() ? diagnosis.icd_code : "",
    notes: diagnosis.notes?.trim() ? diagnosis.notes : "",
  }));


/* ------------------------------------------------------------------------------------------
 * Obstetric display split: the one-row summaries (Patient Information, GPLAE) read as facts;
 * the list sections (Pregnancy history, Examination, ANC Scheduler, Immunisation Vaccine) stay
 * tables. Same sections, columns, values, remarks and diagnosis notes as obstetricSections().
 * ---------------------------------------------------------------------------------------- */
const OBSTETRIC_FACT_SECTIONS = new Set(["Patient Information", "GPLAE"]);

export const isObstetricFactSection = (section) =>
  OBSTETRIC_FACT_SECTIONS.has(section?.title) && (section?.values || []).length === 1;

/* ------------------------------------------------------------------------------------------
 * Filled-by facts. Mirrors AssessmentsForm.jsx renderAllSections (git HEAD 69d3d75dc, lines
 * 486-534: the read-only FilledByCard with "Created At:" and the FilledByCards list with only
 * the LAST update) and otNotes/components/FilledByCards.jsx (Zydus nursing rule, "-" fallbacks,
 * the update time only when updatedBy is set).
 * ---------------------------------------------------------------------------------------- */
export const filledByModel = (assessmentData = {}) => {
  const filledBy = assessmentData?.assessmentsFilledByData || {};
  const { createdByName, createdByRole, createdAt, updates } = filledBy;
  const normalizedUpdates = Array.isArray(updates) ? updates : [];
  const latestUpdatedAt = assessmentData?.assessmentsData?.date || new Date();
  const latestUpdatedAtTime = assessmentData?.assessmentsData?.time || new Date();
  const lastUpdate = normalizedUpdates.length
    ? normalizedUpdates[normalizedUpdates.length - 1]
    : null;
  const isCreatedByNursing =
    isZydus() && String(createdByRole || "").trim().toLowerCase() === "nursing";
  const showFooter = !(
    !lastUpdate &&
    !createdByName &&
    !createdByRole &&
    !createdAt
  );
  return {
    header: {
      filledBy: filledBy?.createdByName || "",
      role: filledBy?.createdByRole || "",
      date: latestUpdatedAt,
      time: latestUpdatedAtTime,
    },
    lastUpdate: lastUpdate
      ? {
          name: lastUpdate?.updatedByName || lastUpdate?.updatedBy || "",
          at: lastUpdate?.updatedBy ? lastUpdate.updatedAt : null,
        }
      : null,
    created: {
      name: isCreatedByNursing ? "Nurse" : createdByName || "",
      at: createdAt,
    },
    role: createdByRole && !isCreatedByNursing ? createdByRole : "",
    showFooter,
  };
};

/* ------------------------------------------------------------------------------------------
 * Custom module (renderCustomModuleSection in hooks/useIpdCustomModules.js). The controller's
 * renderer returns null or an <IpdCustomModule module value /> element; v2 reads the same
 * module and value from it (never renders it) and applies IpdCustomModule's read-only rules:
 * the title fallback chain and "hidden when the value is empty".
 * ---------------------------------------------------------------------------------------- */
export const customModuleView = (element) => {
  if (!element || !element.props) return null;
  const { module, value } = element.props;
  if (isEmptyRichText(value)) return null;
  return {
    id: module?.module_id || module?.id,
    title:
      module?.moduleName ||
      module?.title ||
      module?.module_name ||
      module?.name ||
      "Custom Module",
    value,
  };
};

/* ------------------------------------------------------------------------------------------
 * Digitized assessment lines: long or multi-part text takes the full row of the fact grid.
 * ---------------------------------------------------------------------------------------- */
export const isLongDigitalText = (text) =>
  typeof text === "string" && (text.length > 48 || text.includes(" | ") || text.includes("\n"));
