import { richTextToPlainText } from "../../../../components/PDFGenerator/utils/richTextRenderer";

const formatRichText = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) {
    const text = richTextToPlainText(value).trim();
    return text ? text.split(/\n+/).filter(Boolean) : [];
  }
  if (typeof value === "string") {
    return value.trim() ? value.split(/\n+/).filter(Boolean) : [];
  }
  return [];
};

const formatVitals = (vitals = {}) => {
  const lines = [];
  const labelMap = {
    bloodPressure: "Blood Pressure",
    pulse: "Pulse",
    temperature: "Temperature",
    respiratoryRate: "Respiratory Rate",
    spo2: "SpO2",
    weight: "Weight",
    height: "Height",
    bmi: "BMI",
    bloodSugar: "Blood Sugar",
    painScore: "Pain Score",
  };

  Object.entries(vitals).forEach(([key, value]) => {
    if (value === null || value === undefined || value === "") return;
    const label = labelMap[key] || key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase());
    lines.push(`${label}: ${value}`);
  });

  return lines;
};

const EXAMINATION_FIELD_ID_MAP = {
  cyanosis: "cynosis",
  breastChest: "breast_chest",
  neurologicalPsychosocial: "neurological_psychosocial",
};

const EXAMINATION_STATUS_VALUE_MAP = {
  Present: 1,
  Absent: 2,
  Normal: 1,
  Dehydrated: 2,
  WNL: 1,
  Abnormal: 2,
};

const mapExaminationFieldId = (fieldId) =>
  EXAMINATION_FIELD_ID_MAP[fieldId] || fieldId;

const hasNeoSapienExaminationShape = (examination = {}) =>
  Object.values(examination).some(
    (value) =>
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      ("status" in value || "additionalNotes" in value)
  );

export const coerceVoiceTextToRichText = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value === "string" && value.trim()) {
    return [{ type: "paragraph", children: [{ text: value.trim() }] }];
  }
  return value || [];
};

const coerceObjectRichTextFields = (obj = {}, skipKeys = []) => {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return obj || {};
  const skip = new Set(skipKeys);
  const next = { ...obj };
  Object.keys(next).forEach((key) => {
    if (skip.has(key) || typeof next[key] !== "string") return;
    next[key] = coerceVoiceTextToRichText(next[key]);
  });
  return next;
};

export const normalizeAssessmentTreatmentPlan = (treatmentPlan = {}) =>
  coerceObjectRichTextFields(treatmentPlan, ["medications", "investigations"]);

export const normalizeAssessmentAdditionalNotes = (additionalNotes = {}) => {
  const notes = { ...(additionalNotes || {}) };
  if (notes.specialInstruction != null && notes.specialInstructions == null) {
    notes.specialInstructions = notes.specialInstruction;
    delete notes.specialInstruction;
  }
  return coerceObjectRichTextFields(notes);
};

export const normalizeGeneralExaminationForForm = (generalExamination = {}) => {
  if (!generalExamination || typeof generalExamination !== "object") return {};

  return Object.entries(generalExamination).reduce((acc, [fieldId, fieldValue]) => {
    if (!fieldValue || typeof fieldValue !== "object" || Array.isArray(fieldValue)) {
      return acc;
    }

    const mappedFieldId = mapExaminationFieldId(fieldId);
    const status = fieldValue.status ?? fieldValue.title;
    const additionalNotes = fieldValue.additionalNotes ?? fieldValue.description;
    const value =
      fieldValue.value ??
      (status ? EXAMINATION_STATUS_VALUE_MAP[status] : undefined);

    acc[mappedFieldId] = {
      ...(acc[mappedFieldId] || {}),
      ...(value !== undefined ? { value, title: status || fieldValue.title } : {}),
      ...(additionalNotes
        ? { notes: coerceVoiceTextToRichText(additionalNotes) }
        : {}),
    };

    return acc;
  }, {});
};

export const resolveExaminationFromVoiceData = (source = {}) => {
  const generalExamination =
    source.generalExamination ||
    source.physicalExamination?.generalExamination ||
    source.physicalExamination?.examination ||
    source.examination ||
    source.examinations ||
    {};

  if (hasNeoSapienExaminationShape(generalExamination)) {
    return normalizeGeneralExaminationForForm(generalExamination);
  }

  return generalExamination;
};
const formatExamination = (examination = {}) => {
  const lines = [];
  Object.entries(examination).forEach(([key, value]) => {
    if (value === null || value === undefined || value === "") return;
    if (typeof value === "object" && value !== null) {
      const label = key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase());
      const selected =
        value.status ??
        value.title ??
        value.selected ??
        value.value ??
        value.label;
      if (selected) {
        lines.push(`${label}: ${selected}`);
      }
      const notes = value.additionalNotes ?? value.description ?? value.notes;
      if (typeof notes === "string" && notes.trim()) {
        lines.push(`${label} notes: ${notes.trim()}`);
      }
      return;
    }
    lines.push(`${key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase())}: ${value}`);
  });
  return lines;
};

const formatFluidBalance = (fluidBalance = {}) => {
  const lines = [];
  if (fluidBalance.fluidInput) lines.push(`Fluid Input: ${fluidBalance.fluidInput}`);
  if (fluidBalance.fluidOutput) lines.push(`Fluid Output: ${fluidBalance.fluidOutput}`);
  if (fluidBalance.balance) lines.push(`Balance: ${fluidBalance.balance}`);
  return lines;
};

const formatMedications = (medications = []) => {
  if (!Array.isArray(medications)) return [];
  return medications
    .map((med) => {
      const name =
        med.medicine_name ||
        med.name ||
        med.tmm_medicine_name ||
        med.groundedMedicineName;
      const dosage = med.dosage || med.unitPerDose || med.tmm_dosage;
      const frequency = med.frequency || med.schedule;
      const duration = med.duration || med.tmm_days;
      const notes = med.notes || med.tmm_remarks;
      const parts = [name, dosage, frequency, duration, notes].filter(Boolean);
      if (parts.length) return parts.join(" — ");

      if (name && (dosage || frequency)) {
        return `${name} (${[dosage, frequency, duration].filter(Boolean).join(", ")})`;
      }

      return name || "";
    })
    .filter(Boolean);
};

const formatInvestigations = (investigations = []) => {
  if (!Array.isArray(investigations)) return [];
  return investigations
    .map((item) => {
      const name = (
        item.investigation_name ||
        item.name ||
        item.genx_service_name ||
        ""
      ).trim();
      const note = (item.note || item.notes || "").trim();
      const serviceCode = (
        item.service_code ||
        item.genx_service_code ||
        item.genx_service_master_id ||
        ""
      ).toString().trim();
      if (!name && !note && !serviceCode) return "";
      return note ? `${name} (${note})` : name;
    })
    .filter(Boolean);
};

const formatGenericObject = (value) => {
  if (!value || typeof value !== "object") return [];
  if (Array.isArray(value)) return value.map((item) => String(item)).filter(Boolean);
  return Object.entries(value)
    .map(([key, val]) => {
      if (val === null || val === undefined || val === "") return null;
      if (typeof val === "object") return null;
      const label = key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase());
      return `${label}: ${val}`;
    })
    .filter(Boolean);
};

const formatArrayOfRecords = (items = []) => {
  if (!Array.isArray(items) || !items.length) return [];

  return items
    .map((item) => {
      if (!item || typeof item !== "object") {
        return typeof item === "string" ? item.trim() : "";
      }

      if (item.symptom_name || item.name) {
        const name = item.symptom_name || item.name;
        const since = item.since ? ` (${item.since})` : "";
        const notes = item.notes ? ` — ${item.notes}` : "";
        return `${name}${since}${notes}`.trim();
      }
      if (item.title) {
        const notes = item.notes ? ` — ${item.notes}` : "";
        return `${item.title}${notes}`.trim();
      }
      if (item.lineItem) return String(item.lineItem).trim();

      const parts = [
        item.medicine_name || item.name || item.tmm_medicine_name,
        item.dosage || item.unitPerDose || item.tmm_dosage,
        item.frequency,
        item.duration || item.tmm_days,
        item.notes || item.tmm_remarks,
      ].filter(Boolean);

      if (parts.length) return parts.join(" — ");

      return Object.entries(item)
        .filter(([, value]) => value !== null && value !== undefined && value !== "")
        .map(([key, value]) => {
          if (typeof value === "object") return null;
          const label = key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase());
          return `${label}: ${value}`;
        })
        .filter(Boolean)
        .join(", ");
    })
    .filter(Boolean);
};

const FUNCTIONAL_ASSESSMENT_FIELD_KEYS = [
  "bedActivity",
  "sitting",
  "standing",
  "ambulation",
  "stairClimbing",
  "bedSoreOnAdmission",
];

const getBasicInfoChildLines = (childId, basicInfo = {}) => {
  switch (childId) {
    case "topInformant": {
      const value = basicInfo.informant || basicInfo.topInformant;
      return value ? [String(value)] : [];
    }
    case "presentingComplaints":
      return formatArrayOfRecords(basicInfo.presentingComplaints);
    case "pastMedicalHistory":
      return formatArrayOfRecords(basicInfo.pastMedicalHistory);
    case "currentMedications":
      return formatArrayOfRecords(
        basicInfo.currentMedications || basicInfo.currentMedication
      );
    case "investigations":
      return formatArrayOfRecords(basicInfo.investigations || basicInfo.labResults);
    case "obstetricHistory":
      return formatArrayOfRecords(basicInfo.obstetricHistory);
    case "gynecHistory":
      return formatArrayOfRecords(basicInfo.gynecHistory || basicInfo.gyneacHistory);
    default:
      return [];
  }
};

const MODULES_WITH_MENU_CHILDREN = new Set([
  "basicInfo",
  "physicalExamination",
  "functionalAssessment",
  "treatmentPlan",
  "additionalNotes",
  "provisionalDiagnosis",
  "fluidBalance",
  "patientHistory",
  "diagnosisAndSurgery",
  "dischargeNotes",
  "dischargeAdvice",
  "courseInHospital",
]);

const getPhysicalExaminationChildLines = (childId, structuredData = {}) => {
  const pe = structuredData.physicalExamination;
  if (!pe || typeof pe !== "object") return [];

  switch (childId) {
    case "vitals":
      return formatVitals(pe.vitals || structuredData.vitals || {});
    case "examinations": {
      const examination = resolveExaminationFromVoiceData({
        generalExamination: pe.generalExamination,
        physicalExamination: pe,
        examination: pe.examination || pe.examinations,
      });
      const examLines = formatExamination(examination);
      if (examLines.length) return examLines;
      return formatRichText(pe.others || []);
    }
    case "others":
      return formatRichText(pe.others || []);
    default:
      return [];
  }
};

const getFunctionalAssessmentChildLines = (childId, structuredData = {}) => {
  const fa = structuredData.functionalAssessment;
  if (!fa || typeof fa !== "object") return [];

  switch (childId) {
    case "assessment":
      return FUNCTIONAL_ASSESSMENT_FIELD_KEYS.filter(
        (key) => fa[key] !== null && fa[key] !== undefined && fa[key] !== ""
      ).map((key) => {
        const label = key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase());
        return `${label}: ${fa[key]}`;
      });
    case "others":
      return formatRichText(fa.others || []);
    case "referredToPhysiotherapy": {
      const ref = fa.referredToPhysiotherapyForReview || fa.referredToPhysiotherapy;
      if (!ref) return [];
      return typeof ref === "string" ? [ref] : formatGenericObject(ref);
    }
    default:
      return [];
  }
};

const getTreatmentPlanChildLines = (childId, structuredData = {}) => {
  const tp = structuredData.treatmentPlan;
  if (!tp || typeof tp !== "object") return [];

  switch (childId) {
    case "medications":
    case "currentMedications":
      return formatMedications(tp.medications || tp.currentMedications || []);
    case "investigations":
      return formatInvestigations(tp.investigations || []);
    default: {
      const value = tp[childId];
      if (Array.isArray(value)) {
        const medicationLines = formatMedications(value);
        if (medicationLines.length) return medicationLines;
        const investigationLines = formatInvestigations(value);
        if (investigationLines.length) return investigationLines;
        return formatArrayOfRecords(value);
      }
      if (typeof value === "string" && value.trim()) return [value.trim()];
      return formatRichText(value || []);
    }
  }
};

const EXTRA_TREATMENT_PLAN_CHILDREN = [
  { id: "medications", title: "Medications" },
  { id: "investigations", title: "Investigations" },
];

const getExtraModuleChildSections = (module, structuredData = {}) => {
  if (module.id !== "treatmentPlan") return [];

  return EXTRA_TREATMENT_PLAN_CHILDREN.map((child) => {
    const lines = getTreatmentPlanChildLines(child.id, structuredData);
    if (!lines.length) return null;

    return {
      id: `${module.id}.${child.id}`,
      parentId: module.id,
      childId: child.id,
      title: child.title,
      icon: module.menuIcon || module.icon,
      lines,
      plainText: lines.join("\n"),
    };
  }).filter(Boolean);
};

const getAdditionalNotesChildLines = (childId, structuredData = {}) => {
  const notes = structuredData.additionalNotes;
  if (!notes || typeof notes !== "object") return [];
  return formatRichText(notes[childId] || []);
};

const getProvisionalDiagnosisChildLines = (childId, structuredData = {}) => {
  const pd = structuredData.provisionalDiagnosis;
  if (!pd) return [];
  if (Array.isArray(pd)) return formatArrayOfRecords(pd);
  return formatRichText(pd);
};

const getFluidBalanceChildLines = (childId, structuredData = {}) => {
  const fb = structuredData.fluidBalance;
  if (!fb || typeof fb !== "object") return [];
  const value = fb[childId];
  if (value === null || value === undefined || value === "") return [];
  const label = childId.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase());
  return [`${label}: ${value}`];
};

const getPatientHistoryChildLines = (childId, structuredData = {}) => {
  const history = structuredData.patientHistory;
  if (!history || typeof history !== "object") return [];

  switch (childId) {
    case "presentingComplaints":
      return formatArrayOfRecords(history.presentingComplaints);
    case "pastMedicalHistory":
      return formatArrayOfRecords(history.pastMedicalHistory);
    case "gynecHistory":
    case "gyneacHistory":
      return formatGenericObject(history.gynecHistory || history.gyneacHistory || {});
    case "obstetricHistory":
      return formatArrayOfRecords(history.obstetricHistory);
    default:
      return [];
  }
};

const getDiagnosisAndSurgeryChildLines = (childId, structuredData = {}) => {
  const diagnosis = structuredData.diagnosisAndSurgery;
  if (!diagnosis || typeof diagnosis !== "object") return [];

  switch (childId) {
    case "finalDiagnosis":
      return formatArrayOfRecords(
        (diagnosis.finalDiagnosis || []).map((item) => ({
          ...item,
          title: item.title || item.tds_name || item.name,
        }))
      );
    case "provisionalDiagnosis":
      return formatArrayOfRecords(diagnosis.provisionalDiagnosis);
    case "surgeriesPerformed":
      return formatArrayOfRecords(
        (diagnosis.surgeriesPerformed || []).map((item) => ({
          ...item,
          title: Array.isArray(item.procedureName)
            ? item.procedureName.join(", ")
            : item.procedureName || item.title,
          notes: item.surgeryDate || item.notes,
        }))
      );
    default:
      return [];
  }
};

const getDischargeNotesChildLines = (childId, structuredData = {}) => {
  const notes = structuredData.dischargeNotes;
  if (!notes || typeof notes !== "object") return [];

  switch (childId) {
    case "dischargeVitals":
      return formatVitals(notes.dischargeVitals || {});
    case "patientCondition":
      return formatRichText(notes.patientCondition || []);
    case "dischargeMedications":
      return formatMedications(notes.dischargeMedications || []);
    default:
      return [];
  }
};

const getDischargeAdviceChildLines = (childId, structuredData = {}) => {
  const advice = structuredData.dischargeAdvice;
  if (!advice || typeof advice !== "object") return [];

  const value = advice[childId];
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === "string" ? item.trim() : formatArrayOfRecords([item])[0]))
      .filter(Boolean);
  }
  return formatRichText(value || []);
};

const getCourseInHospitalChildLines = (childId, structuredData = {}) => {
  const course = structuredData.courseInHospital;
  if (!course || typeof course !== "object") return [];

  switch (childId) {
    case "chronologicalSummary":
      return (course.chronologicalSummary || [])
        .map((entry) => {
          if (!entry || typeof entry !== "object") return "";
          const prefix = [entry.day, entry.date].filter(Boolean).join(" — ");
          const text = entry.text || "";
          return prefix ? `${prefix}: ${text}`.trim() : text;
        })
        .filter(Boolean);
    case "treatmentGiven":
      return formatArrayOfRecords(course.treatmentGiven);
    default:
      return [];
  }
};

const MODULE_CHILD_LINE_GETTERS = {
  basicInfo: (childId, structuredData) =>
    getBasicInfoChildLines(childId, structuredData.basicInfo || {}, structuredData),
  physicalExamination: getPhysicalExaminationChildLines,
  functionalAssessment: getFunctionalAssessmentChildLines,
  treatmentPlan: getTreatmentPlanChildLines,
  additionalNotes: getAdditionalNotesChildLines,
  provisionalDiagnosis: getProvisionalDiagnosisChildLines,
  fluidBalance: getFluidBalanceChildLines,
  patientHistory: getPatientHistoryChildLines,
  diagnosisAndSurgery: getDiagnosisAndSurgeryChildLines,
  dischargeNotes: getDischargeNotesChildLines,
  dischargeAdvice: getDischargeAdviceChildLines,
  courseInHospital: getCourseInHospitalChildLines,
};

const getModuleChildLines = (moduleId, childId, structuredData = {}) => {
  const getter = MODULE_CHILD_LINE_GETTERS[moduleId];
  if (!getter) return [];
  return getter(childId, structuredData);
};

const expandModuleChildrenSections = (module, structuredData = {}, allowedChildIds = null) => {
  const getter = MODULE_CHILD_LINE_GETTERS[module.id];
  if (!getter || !Array.isArray(module.children) || !module.children.length) {
    return [];
  }

  const allowedChildIdSet =
    allowedChildIds && allowedChildIds.length ? new Set(allowedChildIds) : null;

  return module.children
    .filter((child) => child?.enabled !== false)
    .filter((child) => !allowedChildIdSet || allowedChildIdSet.has(child.id))
    .map((child) => {
      const lines = getter(child.id, structuredData);
      if (!lines.length) return null;

      return {
        id: `${module.id}.${child.id}`,
        parentId: module.id,
        childId: child.id,
        title: child.title || child.id,
        icon: child.icon || module.menuIcon || module.icon,
        lines,
        plainText: lines.join("\n"),
      };
    })
    .filter(Boolean)
    .concat(getExtraModuleChildSections(module, structuredData));
};

const expandBasicInfoSections = (module, structuredData = {}) =>
  expandModuleChildrenSections(module, structuredData);

const moduleHasVoiceSidebarData = (module, structuredData = {}) => {
  if (shouldExpandModuleChildren(module)) {
    const hasChildData = (module.children || []).some(
      (child) =>
        child?.enabled !== false &&
        getModuleChildLines(module.id, child.id, structuredData).length > 0
    );

    return hasChildData || getExtraModuleChildSections(module, structuredData).length > 0;
  }

  return getModuleLines(module, structuredData).length > 0;
};

const shouldExpandModuleChildren = (module) =>
  MODULES_WITH_MENU_CHILDREN.has(module.id) &&
  Array.isArray(module.children) &&
  module.children.length > 0;

const COPY_KEY_TOKEN_GROUPS = [
  ["vitals", "dischargeVitals"],
  ["examination", "examinations", "generalExamination"],
  ["investigation", "investigations", "labInvestigation", "labResults"],
  ["medication", "medications", "currentMedications", "currentMedication"],
  ["chiefComplaint", "chief_complaint", "presentingComplaints", "presentingComplaint"],
  ["pastMedicalHistory", "past_history", "pastHistory"],
  ["additionalRemarks", "additionalNotes", "additional_remarks", "others"],
  ["clinicalAssessmentPlan", "clinicalAssessment", "assessment", "findings"],
  ["provisionalDiagnosis", "diagnosis"],
  ["labInvestigation", "investigations", "investigation"],
  ["topInformant", "informant"],
  ["treatmentPlan", "plan"],
  ["basicInfo"],
  ["physicalExamination"],
  ["functionalAssessment"],
  ["fluidBalance"],
  ["referralInformation"],
];

const normalizeCopyToken = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");

const COPY_TOKEN_GROUP_MAP = COPY_KEY_TOKEN_GROUPS.reduce((map, group) => {
  const tokens = new Set(group.map(normalizeCopyToken));
  group.forEach((token) => map.set(normalizeCopyToken(token), tokens));
  return map;
}, new Map());

const copyKeyMatchesTargetId = (copyKey, targetId) => {
  const copyToken = normalizeCopyToken(copyKey);
  const targetToken = normalizeCopyToken(targetId);
  if (!copyToken || !targetToken) return false;
  if (copyToken === targetToken) return true;

  const copyGroup = COPY_TOKEN_GROUP_MAP.get(copyToken);
  if (copyGroup?.has(targetToken)) return true;

  const targetGroup = COPY_TOKEN_GROUP_MAP.get(targetToken);
  if (targetGroup?.has(copyToken)) return true;

  if (copyToken.endsWith("s") && copyToken.slice(0, -1) === targetToken) return true;
  if (targetToken.endsWith("s") && targetToken.slice(0, -1) === copyToken) return true;

  return false;
};

const expandModuleToVoiceSections = (
  module,
  structuredData = {},
  allowedChildIds = null
) => {
  if (shouldExpandModuleChildren(module)) {
    return expandModuleChildrenSections(module, structuredData, allowedChildIds);
  }

  const lines = getModuleLines(module, structuredData);
  if (!lines.length) return [];

  return [
    {
      id: module.id,
      title: module.title || module.id,
      icon: module.menuIcon || module.icon,
      lines,
      plainText: lines.join("\n"),
    },
  ];
};

const buildSectionsForCopyKey = (modules, structuredData, copyKey) => {
  const topLevelModule = modules.find((module) => copyKeyMatchesTargetId(copyKey, module.id));
  if (topLevelModule && moduleHasVoiceSidebarData(topLevelModule, structuredData)) {
    return expandModuleToVoiceSections(topLevelModule, structuredData);
  }

  const childSections = [];
  modules.forEach((module) => {
    if (!shouldExpandModuleChildren(module)) return;

    (module.children || []).forEach((child) => {
      if (child?.enabled === false || !copyKeyMatchesTargetId(copyKey, child.id)) return;

      const lines = getModuleChildLines(module.id, child.id, structuredData);
      if (!lines.length) return;

      childSections.push({
        id: `${module.id}.${child.id}`,
        parentId: module.id,
        childId: child.id,
        title: child.title || child.id,
        icon: child.icon || module.menuIcon || module.icon,
        lines,
        plainText: lines.join("\n"),
      });
    });
  });

  return childSections;
};

const formatBasicInfo = (basicInfo = {}) => {
  const lines = [];

  if (basicInfo.informant || basicInfo.topInformant) {
    lines.push(String(basicInfo.informant || basicInfo.topInformant));
  }

  const presentingComplaints = formatArrayOfRecords(basicInfo.presentingComplaints);
  if (presentingComplaints.length) {
    lines.push("Presenting Complaints:");
    lines.push(...presentingComplaints.map((line) => `  • ${line}`));
  }

  const pastMedicalHistory = formatArrayOfRecords(basicInfo.pastMedicalHistory);
  if (pastMedicalHistory.length) {
    lines.push("Past Medical History:");
    lines.push(...pastMedicalHistory.map((line) => `  • ${line}`));
  }

  const currentMedications = formatArrayOfRecords(
    basicInfo.currentMedications || basicInfo.currentMedication
  );
  if (currentMedications.length) {
    lines.push("Current Medications:");
    lines.push(...currentMedications.map((line) => `  • ${line}`));
  }

  const nestedLines = formatNestedSection(basicInfo).filter(
    (line) =>
      !line.startsWith("Presenting Complaints:") &&
      !line.startsWith("Past Medical History:") &&
      !line.startsWith("Current Medications:") &&
      !line.startsWith("Informant:")
  );

  return [...lines, ...nestedLines];
};

const getConsultationRoot = (response) => response?.data ?? response ?? {};

export const NEO_SAPIEN_COMPOSITE_SCHEMA_KEY =
  "NEO_SAPIEN_IPD_COMPOSITE_DIGITIZATION_FIELDS";

export const NEO_SAPIEN_OUTPUT_KEYS = {
  assessments: "ASSESSMENTS",
  progressNotes: "PROGRESS_NOTES",
  consultantNotes: "CONSULTANT_NOTES",
  otNotes: "OT_NOTES",
  crossReferral: "CROSS_REFERRAL",
  dischargeSummary: "DISCHARGE_SUMMARY",
};

const VITAL_FIELD_KEYS = new Set([
  "pulse",
  "bloodPressure",
  "temperature",
  "spo2",
  "respiratoryRate",
  "weight",
  "height",
  "bmi",
  "bloodSugar",
  "painScore",
  "systolic",
  "diastolic",
  "generalRBS",
]);

const isVitalsObject = (value) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.keys(value).some((key) => VITAL_FIELD_KEYS.has(key));
};

const getLatestArrayEntry = (value) => {
  if (Array.isArray(value)) {
    return value.length ? value[value.length - 1] : {};
  }
  if (value && typeof value === "object") return value;
  return {};
};

const normalizeAdditionalNotesOutput = (additionalNotes = {}) => ({
  ...additionalNotes,
  specialInstructions:
    additionalNotes.specialInstructions ||
    additionalNotes.specialInstruction ||
    additionalNotes.special_instructions,
  dischargeCriteria:
    additionalNotes.dischargeCriteria || additionalNotes.discharge_criteria,
  advice: additionalNotes.advice,
  followUp: additionalNotes.followUp,
});

export const normalizeAssessmentsOutput = (assessments = {}) => {
  const physicalExamination = assessments.physicalExamination || {};

  return {
    basicInfo: assessments.basicInfo || {},
    physicalExamination: {
      ...physicalExamination,
      vitals: physicalExamination.vitals || assessments.vitals || {},
      examination: resolveExaminationFromVoiceData({
        generalExamination: physicalExamination.generalExamination,
        physicalExamination,
      }),
    },
    functionalAssessment: assessments.functionalAssessment || {},
    treatmentPlan: assessments.treatmentPlan || {},
    additionalNotes: normalizeAdditionalNotesOutput(assessments.additionalNotes || {}),
    provisionalDiagnosis: assessments.provisionalDiagnosis || [],
  };
};

export const normalizeProgressNotesOutput = (progressNotes) => {
  const note = getLatestArrayEntry(progressNotes);
  const physicalExamination = note.physicalExamination || {};
  const vitals = note.vitals || physicalExamination.vitals || {};

  return {
    chiefComplaint: note.chiefComplaint || [],
    findings: coerceVoiceTextToRichText(note.findings || note.progressSummary || ""),
    vitals,
    physicalExamination: {
      ...physicalExamination,
      vitals,
      examination: resolveExaminationFromVoiceData({
        generalExamination:
          note.generalExamination || physicalExamination.generalExamination,
        physicalExamination,
      }),
    },
    examination: resolveExaminationFromVoiceData({
      generalExamination:
        note.generalExamination || physicalExamination.generalExamination,
      physicalExamination,
    }),
    examinations: resolveExaminationFromVoiceData({
      generalExamination:
        note.generalExamination || physicalExamination.generalExamination,
      physicalExamination,
    }),
    additionalRemarks: coerceVoiceTextToRichText(
      note.additionalRemarks || note.additionalNotes || note.others || ""
    ),
    currentMedications: note.currentMedications || [],
    courseInHospital: note.courseInHospital || {},
    plan: note.plan || "",
  };
};

export const normalizeConsultantNotesOutput = (consultantNotes) => {
  const note = getLatestArrayEntry(consultantNotes);
  const physicalExamination = note.physicalExamination || {};
  const medication =
    [note.medications, note.currentMedications, note.currentMedication].find(
      (items) => Array.isArray(items) && items.length > 0
    ) || [];
  const labInvestigationSource = note.investigations || note.labInvestigation || [];
  const labInvestigation = (Array.isArray(labInvestigationSource)
    ? labInvestigationSource
    : []
  ).filter(
    (item) =>
      item &&
      typeof item === "object" &&
      [
        item.investigation_name,
        item.name,
        item.genx_service_name,
        item.service_code,
        item.genx_service_code,
        item.genx_service_master_id,
        item.serviceId,
        item.note,
        item.notes,
      ].some((value) => String(value || "").trim())
  );
  const vitals = note.vitals || physicalExamination.vitals || {};

  return {
    clinicalAssessmentPlan:
      coerceVoiceTextToRichText(
        note.clinicalAssessmentAndPlan ||
          note.clinicalAssessmentPlan ||
          note.recommendations ||
          note.findings ||
          ""
      ),
    vitals,
    physicalExamination: {
      ...physicalExamination,
      vitals,
      examination: resolveExaminationFromVoiceData({
        generalExamination:
          note.generalExamination || physicalExamination.generalExamination,
        physicalExamination,
      }),
    },
    examination: resolveExaminationFromVoiceData({
      generalExamination:
        note.generalExamination || physicalExamination.generalExamination,
      physicalExamination,
    }),
    examinations: resolveExaminationFromVoiceData({
      generalExamination:
        note.generalExamination || physicalExamination.generalExamination,
      physicalExamination,
    }),
    medication,
    medications: medication,
    labInvestigation,
    additionalRemarks: coerceVoiceTextToRichText(
      note.additionalRemarks || note.additionalNotes || note.others || ""
    ),
    fluidBalance: note.fluidBalance || {},
  };
};

export const normalizeOtNotesOutput = (otNotes = {}) => {
  const surgeryDetails = otNotes.surgeryDetails || {};

  return {
    surgeryDetails: {
      ...surgeryDetails,
      procedureName:
        surgeryDetails.surgeryProcedureName ||
        surgeryDetails.procedureName ||
        otNotes.procedureName,
      diagnosis:
        surgeryDetails.preOperativeDiagnosis ||
        surgeryDetails.diagnosis ||
        otNotes.preOperativeDiagnosis,
      surgeryDate:
        surgeryDetails.surgeryDate ||
        otNotes.dateOfSurgery ||
        otNotes.surgeryDate,
      anaesthesiaType: surgeryDetails.anaesthesiaType || surgeryDetails.anesthesiaType,
    },
    surgeryTeam: otNotes.surgeryTeam || otNotes.surgeon || {},
    operativeNotes:
      otNotes.operativeNotes ||
      otNotes.procedureDetails || {
        operativeFindings: otNotes.operativeFindings,
        procedures: otNotes.procedures,
      },
    intraOperativeNotes: otNotes.intraOperativeNotes || otNotes.intraOperative || {},
    postOperativeNotes: otNotes.postOperativeNotes || otNotes.postOperative || {},
  };
};

export const normalizeCrossReferralOutput = (crossReferral = {}) => ({
  referralInformation:
    crossReferral.referralInformation || crossReferral,
  relativesInformed: crossReferral.relativesInformed || {},
  clinicalAssessmentPlan: crossReferral.clinicalSummary
    ? coerceVoiceTextToRichText(crossReferral.clinicalSummary)
    : [],
  vitals: crossReferral.physicalExamination?.vitals || crossReferral.vitals || {},
  examination: resolveExaminationFromVoiceData({
    generalExamination: crossReferral.generalExamination,
    physicalExamination: crossReferral.physicalExamination,
  }),
  examinations: resolveExaminationFromVoiceData({
    generalExamination: crossReferral.generalExamination,
    physicalExamination: crossReferral.physicalExamination,
  }),
  medication: crossReferral.medications || [],
  medications: crossReferral.medications || [],
  labInvestigation:
    crossReferral.labInvestigation || crossReferral.relevantInvestigations || [],
  additionalRemarks: coerceVoiceTextToRichText(
    crossReferral.additionalRemarks ||
      crossReferral.additionalNotes ||
      crossReferral.others ||
      ""
  ),
  fluidBalance: crossReferral.fluidBalance || {},
});

export const normalizeDischargeSummaryOutput = (dischargeSummary = {}) => ({
  patientInformation: dischargeSummary.patientInformation || {},
  diagnosisAndSurgery: dischargeSummary.diagnosisAndSurgery || {},
  patientHistory: dischargeSummary.patientHistory || {},
  physicalExamination: dischargeSummary.physicalExamination || {},
  functionalAssessment: dischargeSummary.functionalAssessment || {},
  courseInHospital: dischargeSummary.courseInHospital || {},
  otNotes: dischargeSummary.otNotes || {},
  dischargeNotes: dischargeSummary.dischargeNotes || {},
  dischargeAdvice: dischargeSummary.dischargeAdvice || {},
  followUp: dischargeSummary.followUp || [],
  provisionalDiagnosis:
    dischargeSummary.diagnosisAndSurgery?.provisionalDiagnosis || [],
});

const NEO_SAPIEN_MODULE_KEY_SET = new Set(Object.values(NEO_SAPIEN_OUTPUT_KEYS));

const hasNeoSapienModuleKeys = (data = {}) =>
  data &&
  typeof data === "object" &&
  Object.keys(data).some((key) => NEO_SAPIEN_MODULE_KEY_SET.has(key));

export const resolveNeoSapienDigitizedOutput = (digitizeData = {}) => {
  if (!digitizeData || typeof digitizeData !== "object") return null;

  const compositePayload =
    digitizeData[NEO_SAPIEN_COMPOSITE_SCHEMA_KEY] || digitizeData.fields;

  if (
    compositePayload?.digitizedOutput &&
    typeof compositePayload.digitizedOutput === "object"
  ) {
    return compositePayload.digitizedOutput;
  }

  if (
    digitizeData.digitizedOutput &&
    typeof digitizeData.digitizedOutput === "object"
  ) {
    return digitizeData.digitizedOutput;
  }

  return hasNeoSapienModuleKeys(digitizeData) ? digitizeData : null;
};

export const normalizeNeoSapienOutputForForm = (digitizedOutput = {}, formType) => {
  const outputKey = NEO_SAPIEN_OUTPUT_KEYS[formType];
  if (!outputKey) {
    return flattenNeoSapienDigitizedOutput(digitizedOutput);
  }

  const rawSection = digitizedOutput?.[outputKey];
  if (rawSection == null) return {};

  switch (outputKey) {
    case "ASSESSMENTS":
      return normalizeAssessmentsOutput(rawSection);
    case "PROGRESS_NOTES":
      return normalizeProgressNotesOutput(rawSection);
    case "CONSULTANT_NOTES":
      return normalizeConsultantNotesOutput(rawSection);
    case "OT_NOTES":
      return normalizeOtNotesOutput(rawSection);
    case "CROSS_REFERRAL":
      return normalizeCrossReferralOutput(rawSection);
    case "DISCHARGE_SUMMARY":
      return normalizeDischargeSummaryOutput(rawSection);
    default:
      return rawSection;
  }
};

export const flattenNeoSapienDigitizedOutput = (digitizedOutput = {}) => {
  if (!digitizedOutput || typeof digitizedOutput !== "object") return {};

  if (digitizedOutput.ASSESSMENTS) {
    return normalizeAssessmentsOutput(digitizedOutput.ASSESSMENTS);
  }

  const merged = Object.values(digitizedOutput).reduce((acc, section) => {
    if (section && typeof section === "object" && !Array.isArray(section)) {
      return { ...acc, ...section };
    }
    return acc;
  }, {});

  if (merged.basicInfo && typeof merged.basicInfo === "object") {
    return {
      ...merged,
      physicalExamination: merged.physicalExamination || {},
      functionalAssessment: merged.functionalAssessment || {},
      treatmentPlan: merged.treatmentPlan || {},
      additionalNotes: merged.additionalNotes || {},
      provisionalDiagnosis: merged.provisionalDiagnosis || [],
    };
  }

  return merged;
};

const getHistoryEntry = (response) => {
  if (!response) return null;
  return (
    response?.payload?.data?.rxDigitizationHistory?.[0] ||
    response?.data?.rxDigitizationHistory?.[0] ||
    response?.rxDigitizationHistory?.[0] ||
    null
  );
};

export const extractVoiceTranscript = (response) => {
  const root = getConsultationRoot(response);
  const conversation = root.conversation || root.digitizeData?.conversation;

  if (Array.isArray(conversation) && conversation.length > 0) {
    return conversation;
  }

  const historyEntry = getHistoryEntry(response);
  return (
    historyEntry?.payload?.transcription ||
    historyEntry?.transcription ||
    root.transcription ||
    root.digitizeData?.transcription ||
    root.transcript ||
    response?.transcript ||
    response?.transcription ||
    ""
  );
};

export const extractVoiceTranscriptDurationMs = (response) => {
  const root = getConsultationRoot(response);
  const seconds =
    root.sourceDurationInSeconds ??
    root.digitizeData?.sourceDurationInSeconds ??
    0;
  return Math.round(Number(seconds) * 1000) || 0;
};

export const extractVoiceStructuredData = (response, formType) => {
  const root = getConsultationRoot(response);
  const historyEntry = getHistoryEntry(response);
  const digitizedOutput =
    resolveNeoSapienDigitizedOutput(root.digitizeData) ||
    resolveNeoSapienDigitizedOutput(root) ||
    resolveNeoSapienDigitizedOutput(historyEntry?.response);

  if (digitizedOutput) {
    if (formType) {
      return normalizeNeoSapienOutputForForm(digitizedOutput, formType);
    }
    return flattenNeoSapienDigitizedOutput(digitizedOutput);
  }

  const raw =
    historyEntry?.response ||
    root.structured_data ||
    root.structuredData ||
    root.response ||
    root.emr ||
    {};
  if (!formType) return raw;
  return raw?.[NEO_SAPIEN_OUTPUT_KEYS[formType]] || raw;
};

export const parseIpdVoiceRxResponse = (response, formType) => {
  if (response?.meta?.requestStatus !== "fulfilled") {
    return { data: null, success: false };
  }

  const payload = response?.payload?.data || response?.payload || {};
  const structuredData = extractVoiceStructuredData(payload, formType);

  if (!structuredData || Object.keys(structuredData).length === 0) {
    return { data: null, success: true };
  }

  return { data: structuredData, success: true };
};

export const extractConsultationId = (latestResponse) => {
  const root = getConsultationRoot(latestResponse);
  return root.id ?? root._id ?? latestResponse?.id ?? latestResponse?._id ?? null;
};

export const extractConsultationCopy = (consultation) => {
  const root = getConsultationRoot(consultation);
  const copy = root.digitizeData?.copy ?? root.copy ?? consultation?.copy;
  return Array.isArray(copy) ? [...new Set(copy.filter(Boolean))] : [];
};

const getModuleSectionData = (module, data = {}) => {
  if (data?.[module.id] !== undefined && data[module.id] !== null) {
    return data[module.id];
  }
  return data;
};

const formatNestedSection = (sectionData = {}) => {
  if (Array.isArray(sectionData)) {
    return formatRichText(sectionData);
  }
  if (typeof sectionData === "string") {
    return sectionData.trim() ? [sectionData.trim()] : [];
  }
  if (!sectionData || typeof sectionData !== "object") return [];

  const lines = [];
  Object.entries(sectionData).forEach(([key, value]) => {
    if (value === null || value === undefined || value === "") return;
    if (Array.isArray(value)) {
      const recordLines = formatArrayOfRecords(value);
      if (recordLines.length) {
        const label = key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase());
        lines.push(`${label}:`);
        lines.push(...recordLines.map((line) => `  • ${line}`));
        return;
      }

      const text = richTextToPlainText(value).trim();
      if (text) lines.push(`${key}: ${text}`);
      return;
    }
    if (typeof value === "object") {
      const nested = formatGenericObject(value);
      if (nested.length) {
        lines.push(`${key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase())}:`);
        lines.push(...nested.map((line) => `  ${line}`));
      }
      return;
    }
    lines.push(`${key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase())}: ${value}`);
  });
  return lines;
};

const getModuleLines = (module, data) => {
  if (!data) return [];
  const sectionData = getModuleSectionData(module, data);

  switch (module.id) {
    case "vitals": {
      const vitals =
        data.vitals ||
        data.physicalExamination?.vitals ||
        (isVitalsObject(data) ? data : {});
      return formatVitals(vitals);
    }
    case "examinations":
      return formatExamination(
        resolveExaminationFromVoiceData({
          generalExamination:
            data.generalExamination || data.physicalExamination?.generalExamination,
          physicalExamination: data.physicalExamination,
          examination: data.examination || data.examinations,
        })
      );
    case "fluidBalance":
      return formatFluidBalance(data.fluidBalance || data);
    case "medication":
    case "medications":
      return formatMedications(data.medication || data.medications || data);
    case "labInvestigation":
    case "investigations":
      return formatInvestigations(data.labInvestigation || data.investigations || data);
    case "clinicalAssessmentPlan":
    case "findings":
    case "additionalRemarks":
    case "progressSummary":
    case "diagnosis":
    case "historyOfPresentIllness":
    case "pastHistory":
    case "familyHistory":
    case "personalHistory":
    case "generalExamination":
    case "systemicExamination":
    case "provisionalDiagnosis": {
      const value = data[module.id] ?? data;
      if (typeof value === "string") {
        return value.trim() ? [value.trim()] : [];
      }
      return formatRichText(value);
    }
    case "courseInHospital":
    case "dischargeAdvice":
      return formatNestedSection(data[module.id] || data);
    case "followUpPlan":
    case "followUp":
      return formatArrayOfRecords(
        Array.isArray(data.followUp) ? data.followUp : data[module.id] || []
      );
    case "chiefComplaint": {
      const complaints = data.chiefComplaint || data[module.id];
      if (
        Array.isArray(complaints) &&
        complaints.length &&
        complaints.every(
          (item) =>
            item &&
            typeof item === "object" &&
            typeof (item.symptom_name || item.name || item.lineItem) === "string"
        )
      ) {
        return formatArrayOfRecords(complaints);
      }
      return formatRichText(complaints || data);
    }
    case "surgeryDetails":
      return formatGenericObject(data.surgeryDetails || data);
    case "surgeryTeam":
      return formatGenericObject(data.surgeryTeam || data);
    case "operativeNotes":
    case "intraOperativeNotes":
    case "postOperativeNotes":
      return formatGenericObject(data[module.id] || data);
    case "referralInformation":
      return formatGenericObject(sectionData.referralInformation || sectionData);
    case "basicInfo":
      return formatBasicInfo(sectionData);
    case "physicalExamination":
    case "functionalAssessment":
    case "treatmentPlan":
    case "additionalNotes":
      return formatNestedSection(sectionData);
    default:
      if (module.isCustomModule) {
        return formatRichText(data[module.id] || data);
      }
      if (typeof data[module.id] !== "undefined") {
        const value = data[module.id];
        if (Array.isArray(value)) return formatRichText(value);
        if (typeof value === "string") return value.trim() ? [value.trim()] : [];
        if (typeof value === "object") return formatGenericObject(value);
      }
      return [];
  }
};

export const buildIpdVoiceSidebarSections = (modules = [], structuredData = {}, copy = []) => {
  const copyKeys = Array.isArray(copy) ? [...new Set(copy.filter(Boolean))] : [];
  const candidateModules = (modules || []).filter((module) => module?.enabled !== false);

  const buildAllModuleSections = () =>
    candidateModules
      .filter((module) => moduleHasVoiceSidebarData(module, structuredData))
      .flatMap((module) => expandModuleToVoiceSections(module, structuredData));

  if (!copyKeys.length) {
    return buildAllModuleSections();
  }

  const includesAll = copyKeys.some((key) => normalizeCopyToken(key) === "all");
  if (includesAll) {
    return buildAllModuleSections();
  }

  const seenSectionIds = new Set();
  const sections = [];

  copyKeys.forEach((copyKey) => {
    buildSectionsForCopyKey(candidateModules, structuredData, copyKey).forEach((section) => {
      if (seenSectionIds.has(section.id)) return;
      seenSectionIds.add(section.id);
      sections.push(section);
    });
  });

  return sections;
};

export const hasVoiceSidebarModuleData = (modules = [], structuredData = {}) => {
  const candidateModules = (modules || []).filter((module) => module?.enabled !== false);
  return candidateModules.some((module) => moduleHasVoiceSidebarData(module, structuredData));
};

export const shouldShowVoiceSidebar = ({
  structuredData,
  modules = [],
  noteSections = [],
  hasTranscript = false,
} = {}) =>
  hasTranscript ||
  noteSections.length > 0 ||
  hasVoiceSidebarModuleData(modules, structuredData);

export const applyConsultationCopyToForm = ({
  copy = [],
  modules = [],
  structuredData,
  onCopyToForm,
  onCopySectionToForm,
}) => {
  if (!structuredData || !copy.length) return;

  const copyKeys = [...new Set(copy.filter(Boolean))];
  const includesAll = copyKeys.some((key) => {
    const token = normalizeCopyToken(key);
    return (
      token === "all" ||
      // Module-level Neo Sapien keys mean “fill the whole open form”
      token === "assessments" ||
      token === "consultantnotes" ||
      token === "progressnotes" ||
      token === "otnotes" ||
      token === "crossreferral" ||
      token === "dischargesummary"
    );
  });

  if (includesAll) {
    onCopyToForm?.(structuredData);
    return;
  }

  const sections = buildIpdVoiceSidebarSections(modules, structuredData, copyKeys);
  sections.forEach((section) => onCopySectionToForm?.(section, structuredData));
};

export const sectionsToPlainText = (sections = []) =>
  sections
    .map((section) => `${section.title}\n${section.plainText}`)
    .filter(Boolean)
    .join("\n\n");
