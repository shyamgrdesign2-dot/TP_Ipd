import {
  setAdditionalNotesData,
  setChiefComplaint,
  setFunctionalAssessmentData,
  setGynecHistoryData,
  setHistoryOfPresentIllness,
  setLabResults,
  setPhysicalExaminationBasicData,
  setPhysicalExaminationOthersData,
  setReferredDocForReview,
  setTopInformant,
  setTreatmentPlanData,
  setVitalsData,
} from "../../../../redux/ipd/assessmentsFormSlice";
import {
  setMedicalHistoryData,
  setMedicationData,
} from "../../../../redux/prescriptionSlice";
import { addObstetricDetails } from "../../../../redux/obstetricSlice";
import {
  setProvisionalDiagnosis,
  setFinalDiagnosis,
  setPatientCondition,
  setVitalsData as setDischargeVitalsData,
  setChronologicalSummary,
  setTreatmentNotes,
  setDiet,
  setDischargeSummaryDataViaPatch,
  setFollowUps,
} from "../../../../redux/ipd/dischargeSummarySlice";
import { addDischargeDataToStore } from "../../../../utils/dischargeDataMapper";
import {
  setAdditionalRemarks,
  setClinicalAssessmentPlan,
  setExamination,
  setFluidBalance,
  setLabInvestigation,
  setMedication,
  setPhysicalExaminationBasicData as setConsultantExaminationBasicData,
  setVitals as setConsultantVitals,
} from "../../../../redux/ipd/consultantNotesSlice";
import {
  setAdditionalRemarks as setProgressAdditionalRemarks,
  setChiefComplaint as setProgressChiefComplaint,
  setFindings,
  setPhysicalExaminationBasicData as setProgressExaminationBasicData,
  setVitals as setProgressVitals,
} from "../../../../redux/ipd/progressNotesSlice";
import {
  convertTemplateDataToRichText,
  mapCurrentMedicationToPrescription,
} from "../../../../utils/utils";
import { sanitizeProvisionalDiagnosis } from "../../../../utils/diagnosisUtils";
import { IPD } from "../../../../utils/locale";
import {
  coerceVoiceTextToRichText,
  normalizeAssessmentAdditionalNotes,
  normalizeAssessmentTreatmentPlan,
  resolveExaminationFromVoiceData,
} from "./ipdVoiceNotesUtils";

const { CUSTOM_MODULE_FORM_TYPES: FORM_TYPES } = IPD;

const isEmptyObstetricHistory = (obstetricHistory) => {
  if (!obstetricHistory || typeof obstetricHistory !== "object") return true;
  const { currentPregnancy, pregnancyHistory } = obstetricHistory;
  const isEmptyValue = (val) => {
    if (val === null || val === undefined) return true;
    if (Array.isArray(val)) return val.length === 0;
    if (typeof val === "string") return val.trim() === "";
    if (typeof val === "number") return val === 0;
    if (typeof val === "boolean") return val === false;
    if (typeof val === "object") return Object.keys(val).length === 0;
    return false;
  };
  return (
    (!currentPregnancy ||
      Object.values(currentPregnancy).every(isEmptyValue)) &&
    (!Array.isArray(pregnancyHistory) || pregnancyHistory.length === 0)
  );
};

const normalizeTitle = (value) => (value || "").toString().trim().toLowerCase();

const isPresentingComplaintsSymptomFormat = (complaints = []) =>
  Array.isArray(complaints) &&
  complaints.length > 0 &&
  complaints.every(
    (item) =>
      item &&
      typeof item === "object" &&
      typeof (item.symptom_name || item.name) === "string"
  );

export const normalizePresentingComplaintsForForm = (complaints = []) => {
  if (!Array.isArray(complaints) || !complaints.length) return [];

  if (isPresentingComplaintsSymptomFormat(complaints)) {
    return convertTemplateDataToRichText(
      complaints.map((item) => ({
        ...item,
        symptom_name: item.symptom_name || item.name,
        note: item.note || item.notes,
      })),
      "symptoms"
    );
  }

  return complaints;
};

export const normalizePastMedicalHistoryForForm = (
  pastMedicalHistory = [],
  defaultList = []
) => {
  if (!Array.isArray(pastMedicalHistory) || !pastMedicalHistory.length) {
    return [];
  }

  const hasTags = (item) => Array.isArray(item?.tags) && item.tags.length > 0;
  if (pastMedicalHistory.every(hasTags)) {
    return pastMedicalHistory;
  }

  const defaultMedicalConditionSection =
    defaultList.find((section) =>
      normalizeTitle(section?.title).includes("medical condition")
    ) || defaultList.find((section) => section?.tmmhs_id === 2);

  const groupedSections = new Map();

  const upsertSection = (sectionKey, sectionData) => {
    const existing = groupedSections.get(sectionKey);
    groupedSections.set(sectionKey, {
      ...(existing || {}),
      ...sectionData,
      tags: [...(existing?.tags || []), ...(sectionData.tags || [])],
    });
  };

  pastMedicalHistory.forEach((item) => {
    if (!item || typeof item !== "object") return;

    if (hasTags(item)) {
      upsertSection(normalizeTitle(item.title), item);
      return;
    }

    const matchingSection = defaultList.find(
      (section) => normalizeTitle(section?.title) === normalizeTitle(item.title)
    );

    if (matchingSection) {
      upsertSection(normalizeTitle(matchingSection.title), {
        title: matchingSection.title,
        tmmhs_id: matchingSection.tmmhs_id,
        tags: Array.isArray(item.tags) ? item.tags : [],
      });
      return;
    }

    const sectionTitle =
      defaultMedicalConditionSection?.title || "Medical Condition ";
    const tagTitle = item.title || item.name || "";
    if (!tagTitle) return;

    upsertSection(normalizeTitle(sectionTitle), {
      title: sectionTitle,
      tmmhs_id: defaultMedicalConditionSection?.tmmhs_id,
      tags: [
        {
          title: tagTitle,
          note: item.notes || item.note || "",
          notes: item.notes || item.note || "",
          since: item.since || "",
          enable: "Y",
          pms_default: 0,
        },
      ],
    });
  });

  return Array.from(groupedSections.values());
};

const mapMedicationsForAssessment = (medications = []) =>
  mapCurrentMedicationToPrescription(medications, { requireGrounding: true });

const isMeaningfulLabInvestigation = (investigation = {}) =>
  [
    investigation?.investigation_name,
    investigation?.name,
    investigation?.genx_service_name,
    investigation?.service_code,
    investigation?.genx_service_code,
    investigation?.genx_service_master_id,
    investigation?.serviceId,
    investigation?.note,
    investigation?.notes,
  ].some((value) => String(value || "").trim());

const filterMeaningfulLabInvestigations = (investigations = []) =>
  Array.isArray(investigations)
    ? investigations.filter(isMeaningfulLabInvestigation)
    : [];

export const normalizeAssessmentVoiceData = (flatData = {}, defaultList = []) => {
  const basicInfo = flatData.basicInfo || {};
  return {
    basicInfo: {
      topInformant: basicInfo.informant || basicInfo.topInformant || null,
      presentingComplaints: normalizePresentingComplaintsForForm(
        basicInfo.presentingComplaints || []
      ),
      historyOfPresentIllness: basicInfo.historyOfPresentIllness || [],
      currentMedications:
        basicInfo.currentMedications || basicInfo.currentMedication || [],
      labResults: basicInfo.labResults || basicInfo.investigations || [],
      pastMedicalHistory: normalizePastMedicalHistoryForForm(
        basicInfo.pastMedicalHistory || [],
        defaultList
      ),
      gyneacHistory: basicInfo.gynecHistory || basicInfo.gyneacHistory,
      obstetricHistory: basicInfo.obstetricHistory,
    },
    physicalExamination: {
      vitals: flatData.vitals || flatData.physicalExamination?.vitals || {},
      examination: resolveExaminationFromVoiceData({
        generalExamination:
          flatData.generalExamination ||
          flatData.physicalExamination?.generalExamination,
        physicalExamination: flatData.physicalExamination,
        examination:
          flatData.physicalExamination?.examination ||
          flatData.examination ||
          flatData.examinations,
      }),
      others: flatData.physicalExamination?.others || [],
    },
    provisionalDiagnosis: flatData.provisionalDiagnosis || [],
    functionalAssessment: {
      ...(flatData.functionalAssessment || {}),
      others: coerceVoiceTextToRichText(flatData.functionalAssessment?.others),
    },
    treatmentPlan: normalizeAssessmentTreatmentPlan(flatData.treatmentPlan),
    additionalNotes: normalizeAssessmentAdditionalNotes(
      flatData.additionalNotes
    ),
  };
};

const normalizeDischargeSummaryVoicePayload = (flatData = {}) => ({
  patientInformation: flatData.patientInformation || {},
  diagnosisAndSurgery: flatData.diagnosisAndSurgery || {},
  patientHistory: flatData.patientHistory || {},
  physicalExamination: flatData.physicalExamination || {},
  functionalAssessmentTimeOfAdmission: flatData.functionalAssessment || {},
  courseInHospital: flatData.courseInHospital || {},
  otNotes: flatData.otNotes || {},
  dischargeNotes: flatData.dischargeNotes || {},
  dischargeAdvice: flatData.dischargeAdvice || {},
  followUp: flatData.followUp || [],
});

export const applyDischargeSummaryVoiceSection = (
  section,
  flatData = {},
  dispatch,
  { mapIdsFromDefaultList, defaultList = [], prescriptionState = {} } = {}
) => {
  const moduleId = section.parentId || section.id;
  const childId = section.childId;
  const { lineIndex } = section;
  const history = flatData.patientHistory || {};
  const diagnosis = flatData.diagnosisAndSurgery || {};
  const dischargeNotes = flatData.dischargeNotes || {};
  const dischargeAdvice = flatData.dischargeAdvice || {};
  const course = flatData.courseInHospital || {};

  if (moduleId === "patientHistory" && childId) {
    switch (childId) {
      case "presentingComplaints":
        dispatch(
          setChiefComplaint(
            normalizePresentingComplaintsForForm(
              pickItemsAtLineIndex(history.presentingComplaints || [], lineIndex)
            )
          )
        );
        return;
      case "pastMedicalHistory": {
        const normalizedHistory = normalizePastMedicalHistoryForForm(
          pickItemsAtLineIndex(history.pastMedicalHistory || [], lineIndex),
          defaultList
        );
        dispatch(
          setMedicalHistoryData(
            mapIdsFromDefaultList
              ? mapIdsFromDefaultList(normalizedHistory)
              : normalizedHistory
          )
        );
        return;
      }
      case "gynecHistory":
      case "gyneacHistory":
        dispatch(setGynecHistoryData(history.gynecHistory || history.gyneacHistory || {}));
        return;
      case "obstetricHistory": {
        const obstetricHistory = history.obstetricHistory;
        if (!isEmptyObstetricHistory(obstetricHistory)) {
          dispatch(addObstetricDetails(obstetricHistory));
        }
        return;
      }
      default:
        return;
    }
  }

  if (moduleId === "diagnosisAndSurgery" && childId) {
    switch (childId) {
      case "finalDiagnosis":
        dispatch(
          setFinalDiagnosis(
            pickItemsAtLineIndex(diagnosis.finalDiagnosis || [], lineIndex)
          )
        );
        return;
      case "provisionalDiagnosis":
        dispatch(
          setProvisionalDiagnosis(
            pickItemsAtLineIndex(diagnosis.provisionalDiagnosis || [], lineIndex)
          )
        );
        return;
      case "surgeriesPerformed":
        dispatch(
          setDischargeSummaryDataViaPatch({
            surgeriesPerformed: pickItemsAtLineIndex(
              diagnosis.surgeriesPerformed || [],
              lineIndex
            ),
          })
        );
        return;
      default:
        return;
    }
  }

  if (moduleId === "dischargeNotes" && childId) {
    switch (childId) {
      case "dischargeVitals":
        dispatch(setDischargeVitalsData(dischargeNotes.dischargeVitals || {}));
        return;
      case "patientCondition":
        dispatch(setPatientCondition(dischargeNotes.patientCondition || []));
        return;
      case "dischargeMedications": {
        const meds = pickItemsAtLineIndex(
          dischargeNotes.dischargeMedications || [],
          lineIndex
        );
        if (lineIndex != null) {
          dispatch(
            setMedicationData([...(prescriptionState.medicationData || []), ...meds])
          );
        } else {
          dispatch(setMedicationData(meds));
        }
        return;
      }
      default:
        return;
    }
  }

  if (moduleId === "dischargeAdvice" && childId) {
    const patch = {};
    if (childId === "diet") patch.diet = dischargeAdvice.diet || [];
    if (childId === "physicalActivities") {
      patch.physicalActivities = dischargeAdvice.physicalActivities || [];
    }
    if (childId === "otherAdvice") patch.otherAdvice = dischargeAdvice.otherAdvice || [];
    if (childId === "warningSigns") patch.warningSigns = dischargeAdvice.warningSigns || [];
    if (Object.keys(patch).length) {
      if (patch.diet) {
        dispatch(setDiet(patch.diet));
      } else {
        dispatch(setDischargeSummaryDataViaPatch(patch));
      }
    }
    return;
  }

  if (moduleId === "courseInHospital" && childId) {
    switch (childId) {
      case "chronologicalSummary":
        dispatch(
          setChronologicalSummary(
            pickItemsAtLineIndex(course.chronologicalSummary || [], lineIndex)
          )
        );
        return;
      case "treatmentGiven":
        dispatch(
          setTreatmentNotes(pickItemsAtLineIndex(course.treatmentGiven || [], lineIndex))
        );
        return;
      default:
        return;
    }
  }

  if (moduleId === "physicalExamination" && childId) {
    const pe = flatData.physicalExamination || {};
    switch (childId) {
      case "vitals":
      case "examinations":
        addDischargeDataToStore({ physicalExamination: pe }, dispatch);
        return;
      default:
        return;
    }
  }

  if (moduleId === "followUp") {
    dispatch(setFollowUps(flatData.followUp || []));
  }
};

const getBasicInfoSource = (flatData = {}) => flatData.basicInfo || {};

const pickItemsAtLineIndex = (items = [], lineIndex) => {
  if (lineIndex == null || lineIndex < 0 || !Array.isArray(items)) return items;
  const item = items[lineIndex];
  return item == null ? [] : [item];
};

export const applyAssessmentVoiceSection = (
  section,
  flatData = {},
  dispatch,
  { mapIdsFromDefaultList, assessmentState = {}, defaultList = [], prescriptionState = {} } = {}
) => {
  const basicInfo = getBasicInfoSource(flatData);
  const moduleId = section.parentId || section.id;
  const childId = section.childId;
  const { lineIndex } = section;

  if (moduleId === "basicInfo" && childId) {
    switch (childId) {
      case "topInformant":
        dispatch(
          setTopInformant(basicInfo.informant || basicInfo.topInformant || null)
        );
        return;
      case "presentingComplaints": {
        const complaints = pickItemsAtLineIndex(
          basicInfo.presentingComplaints || [],
          lineIndex
        );
        dispatch(
          setChiefComplaint(normalizePresentingComplaintsForForm(complaints))
        );
        return;
      }
      case "historyOfPresentIllness":
        dispatch(
          setHistoryOfPresentIllness(
            pickItemsAtLineIndex(basicInfo.historyOfPresentIllness || [], lineIndex)
          )
        );
        return;
      case "currentMedications": {
        const meds = pickItemsAtLineIndex(
          basicInfo.currentMedications || basicInfo.currentMedication || [],
          lineIndex
        );
        const mappedMeds = mapMedicationsForAssessment(meds);
        if (lineIndex != null) {
          dispatch(
            setMedicationData([
              ...(prescriptionState.medicationData || []),
              ...mappedMeds,
            ])
          );
        } else {
          dispatch(setMedicationData(mappedMeds));
        }
        return;
      }
      case "investigations":
        dispatch(
          setLabResults(
            pickItemsAtLineIndex(
              basicInfo.labResults || basicInfo.investigations || [],
              lineIndex
            )
          )
        );
        return;
      case "pastMedicalHistory": {
        const normalizedHistory = normalizePastMedicalHistoryForForm(
          pickItemsAtLineIndex(basicInfo.pastMedicalHistory || [], lineIndex),
          defaultList
        );
        dispatch(
          setMedicalHistoryData(
            mapIdsFromDefaultList
              ? mapIdsFromDefaultList(normalizedHistory)
              : normalizedHistory
          )
        );
        return;
      }
      case "obstetricHistory": {
        const obstetricHistory = basicInfo.obstetricHistory;
        if (!isEmptyObstetricHistory(obstetricHistory)) {
          dispatch(addObstetricDetails(obstetricHistory));
        }
        return;
      }
      case "gynecHistory":
        dispatch(setGynecHistoryData(basicInfo.gynecHistory || basicInfo.gyneacHistory || {}));
        return;
      default:
        return;
    }
  }

  if (moduleId === "physicalExamination" && childId) {
    const pe = flatData.physicalExamination;
    if (!pe || typeof pe !== "object") return;
    switch (childId) {
      case "vitals":
        dispatch(setVitalsData(pe.vitals || {}));
        return;
      case "examinations":
        dispatch(setPhysicalExaminationBasicData(pe.examination || pe.examinations || {}));
        return;
      case "others":
        dispatch(setPhysicalExaminationOthersData(pe.others || []));
        return;
      default:
        return;
    }
  }

  if (moduleId === "functionalAssessment" && childId) {
    const fa = flatData.functionalAssessment;
    if (!fa || typeof fa !== "object") return;
    const current = assessmentState.functionalAssessmentData || {};
    if (childId === "assessment") {
      const {
        referredToPhysiotherapyForReview,
        referredToPhysiotherapy,
        others,
        ...assessmentFields
      } = fa;
      dispatch(
        setFunctionalAssessmentData({
          ...current,
          ...assessmentFields,
        })
      );
      return;
    }
    if (childId === "others") {
      dispatch(
        setFunctionalAssessmentData({
          ...current,
          others: coerceVoiceTextToRichText(fa.others),
        })
      );
      return;
    }
    if (childId === "referredToPhysiotherapy") {
      dispatch(
        setReferredDocForReview(
          fa.referredToPhysiotherapyForReview || fa.referredToPhysiotherapy || null
        )
      );
    }
    return;
  }

  if (moduleId === "treatmentPlan" && childId) {
    const tp = flatData.treatmentPlan || {};
    dispatch(
      setTreatmentPlanData({
        ...(assessmentState.treatmentPlanData || {}),
        [childId]: coerceVoiceTextToRichText(tp[childId]),
      })
    );
    return;
  }

  if (moduleId === "additionalNotes" && childId) {
    const notes = flatData.additionalNotes || {};
    const value =
      childId === "specialInstructions"
        ? notes.specialInstructions ?? notes.specialInstruction
        : notes[childId];
    dispatch(
      setAdditionalNotesData({
        ...(assessmentState.additionalNotesData || {}),
        [childId]: coerceVoiceTextToRichText(value),
      })
    );
    return;
  }

  if (moduleId === "provisionalDiagnosis") {
    dispatch(setProvisionalDiagnosis(sanitizeProvisionalDiagnosis(flatData.provisionalDiagnosis)));
  }
};

export const applyConsultantNotesVoiceSection = (section, flatData = {}, dispatch) => {
  const moduleId = section.parentId || section.id;
  const childId = section.childId;

  if (moduleId === "fluidBalance" && childId) {
    const fb = flatData.fluidBalance || {};
    dispatch(
      setFluidBalance({
        ...(flatData.fluidBalance || {}),
        [childId]: fb[childId],
      })
    );
    return;
  }

  const value = childId ? flatData[moduleId]?.[childId] ?? flatData[childId] : flatData[moduleId];

  switch (moduleId) {
    case "clinicalAssessmentPlan":
      dispatch(
        setClinicalAssessmentPlan(
          coerceVoiceTextToRichText(flatData.clinicalAssessmentPlan || value || "")
        )
      );
      break;
    case "vitals":
      dispatch(setConsultantVitals(flatData.vitals || value || {}));
      break;
    case "examinations": {
      const examination = resolveExaminationFromVoiceData({
        generalExamination:
          flatData.generalExamination ||
          flatData.physicalExamination?.generalExamination,
        physicalExamination: flatData.physicalExamination,
        examination: flatData.examination || flatData.examinations || value,
      });
      dispatch(setConsultantExaminationBasicData(examination));
      dispatch(setExamination(examination));
      break;
    }
    case "medication":
    case "medications":
    case "currentMedication":
    case "currentMedications": {
      const savedMedication = [flatData.medication, flatData.medications].find(
        (items) => Array.isArray(items) && items.length > 0
      );
      const currentMedication =
        [flatData.currentMedication, flatData.currentMedications, value].find(
          (items) => Array.isArray(items) && items.length > 0
        ) || [];
      const medicationSource = savedMedication || currentMedication;
      const hasPrescriptionRows = medicationSource.some(
        (medication) =>
          medication?.tmm_medicine_name ||
          medication?.tmm_id ||
          medication?.tcm_tmr_type
      );
      const mappedMedication = hasPrescriptionRows
        ? medicationSource
        : mapCurrentMedicationToPrescription(medicationSource);

      dispatch(setMedication(mappedMedication));
      dispatch(setMedicationData(mappedMedication));
      break;
    }
    case "labInvestigation":
    case "investigations":
      dispatch(
        setLabInvestigation(
          filterMeaningfulLabInvestigations(
            flatData.labInvestigation || flatData.investigations || value || []
          )
        )
      );
      break;
    case "additionalRemarks":
      dispatch(
        setAdditionalRemarks(
          coerceVoiceTextToRichText(flatData.additionalRemarks || value || "")
        )
      );
      break;
    case "fluidBalance":
      dispatch(setFluidBalance(flatData.fluidBalance || value || {}));
      break;
    default:
      break;
  }
};

export const applyProgressNotesVoiceSection = (section, flatData = {}, dispatch) => {
  const moduleId = section.parentId || section.id;

  switch (moduleId) {
    case "chiefComplaint":
      dispatch(
        setProgressChiefComplaint(
          normalizePresentingComplaintsForForm(flatData.chiefComplaint || [])
        )
      );
      break;
    case "findings":
    case "progressSummary":
      dispatch(
        setFindings(
          coerceVoiceTextToRichText(flatData.findings || flatData.progressSummary || "")
        )
      );
      break;
    case "vitals":
      dispatch(
        setProgressVitals(
          flatData.vitals ||
            flatData.physicalExamination?.vitals ||
            {}
        )
      );
      break;
    case "examinations": {
      const examination = resolveExaminationFromVoiceData({
        generalExamination:
          flatData.generalExamination ||
          flatData.physicalExamination?.generalExamination,
        physicalExamination: flatData.physicalExamination,
        examination:
          flatData.examination ||
          flatData.examinations ||
          flatData.physicalExamination?.examination,
      });
      dispatch(setProgressExaminationBasicData(examination));
      break;
    }
    case "additionalRemarks":
      dispatch(
        setProgressAdditionalRemarks(
          coerceVoiceTextToRichText(flatData.additionalRemarks || "")
        )
      );
      break;
    default:
      break;
  }
};

export const applyVoiceSectionToForm = (
  section,
  flatData,
  formType,
  dispatch,
  context = {}
) => {
  switch (formType) {
    case FORM_TYPES.assessments:
      applyAssessmentVoiceSection(section, flatData, dispatch, context);
      break;
    case FORM_TYPES.consultantNotes:
    case FORM_TYPES.crossReferral:
      applyConsultantNotesVoiceSection(section, flatData, dispatch);
      break;
    case FORM_TYPES.progressNotes:
      applyProgressNotesVoiceSection(section, flatData, dispatch);
      break;
    case FORM_TYPES.dischargeSummary:
      applyDischargeSummaryVoiceSection(section, flatData, dispatch, context);
      break;
    default:
      applyAssessmentVoiceSection(section, flatData, dispatch, context);
      break;
  }
};

export const applyAllVoiceDataToForm = (
  flatData,
  formType,
  dispatch,
  context = {}
) => {
  switch (formType) {
    case FORM_TYPES.assessments:
      context.addDataToStore?.(
        normalizeAssessmentVoiceData(flatData, context.defaultList || []),
        true
      );
      break;
    case FORM_TYPES.consultantNotes:
    case FORM_TYPES.crossReferral:
      applyConsultantNotesVoiceSection(
        { id: "clinicalAssessmentPlan" },
        flatData,
        dispatch
      );
      applyConsultantNotesVoiceSection({ id: "vitals" }, flatData, dispatch);
      applyConsultantNotesVoiceSection({ id: "examinations" }, flatData, dispatch);
      applyConsultantNotesVoiceSection({ id: "medication" }, flatData, dispatch);
      applyConsultantNotesVoiceSection({ id: "labInvestigation" }, flatData, dispatch);
      applyConsultantNotesVoiceSection({ id: "additionalRemarks" }, flatData, dispatch);
      applyConsultantNotesVoiceSection({ id: "fluidBalance" }, flatData, dispatch);
      break;
    case FORM_TYPES.progressNotes:
      applyProgressNotesVoiceSection({ id: "chiefComplaint" }, flatData, dispatch);
      applyProgressNotesVoiceSection({ id: "findings" }, flatData, dispatch);
      applyProgressNotesVoiceSection({ id: "vitals" }, flatData, dispatch);
      applyProgressNotesVoiceSection({ id: "examinations" }, flatData, dispatch);
      applyProgressNotesVoiceSection({ id: "additionalRemarks" }, flatData, dispatch);
      break;
    case FORM_TYPES.dischargeSummary:
      addDischargeDataToStore(normalizeDischargeSummaryVoicePayload(flatData), dispatch);
      break;
    default:
      context.addDataToStore?.(
        normalizeAssessmentVoiceData(flatData, context.defaultList || []),
        true
      );
      break;
  }
};
