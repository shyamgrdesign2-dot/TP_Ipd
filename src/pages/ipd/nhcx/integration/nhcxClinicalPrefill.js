/**
 * Prefill NHCX questionnaires from IPD Admission Assessment (primary)
 * then Case Manager / OPD visit (fallback).
 * Empty answers only — never overwrite doctor edits.
 * Fetch/network lives in fetchClinicalPrefill (kept separate for unit tests).
 */

import { questionLabelKey } from "./nhcxHelpers";

const FAMILY_DISEASES = [
  { key: "diabetes", label: "diabetes", patterns: [/diabetes/i] },
  { key: "hypertension", label: "hypertension", patterns: [/hypertension/i, /\bhtn\b/i] },
  { key: "heart", label: "heart disease", patterns: [/heart\s*disease/i, /\bcad\b/i, /\bihd\b/i, /coronary/i] },
  { key: "stroke", label: "stroke", patterns: [/stroke/i, /\bcva\b/i] },
  { key: "cancer", label: "cancer", patterns: [/cancer/i, /carcinoma/i, /malignancy/i] },
  { key: "tuberculosis", label: "tuberculosis", patterns: [/tuberculosis/i, /\btb\b/i] },
  { key: "asthma", label: "asthma", patterns: [/asthma/i] },
];

const PLACEHOLDER_TAG = /^(medical condition|family history|lifestyle|allergies)$/i;
const HABIT_TAG = /tobacco|smoking|drinking|alcohol|addiction/i;

/** Personal History fields with no clinical source — default Normal until doctor edits. */
const PERSONAL_HISTORY_NORMAL_DEFAULTS = new Set([
  "appetite",
  "bowels",
  "nutrition",
  "diet",
]);

/** General Findings Yes/No fields — default No when Assessment has no finding. */
const GENERAL_FINDINGS_NO_DEFAULTS = new Set([
  "cyanosis",
  "pallor",
  "malnutrition",
  "oedema in feet",
  "edema in feet",
]);

function asList(value) {
  return Array.isArray(value) ? value : [];
}

function enabledTags(section) {
  return asList(section?.tags).filter((tag) => {
    if (String(tag?.enable || "").toUpperCase() !== "Y") return false;
    const title = String(tag?.title || "").trim();
    if (!title || PLACEHOLDER_TAG.test(title)) return false;
    return true;
  });
}

function sectionById(history, tmmhsId) {
  return asList(history).find((row) => Number(row?.tmmhs_id) === tmmhsId) || null;
}

function tagMatches(title, patterns) {
  const text = String(title || "");
  return patterns.some((re) => re.test(text));
}

function presentAbsentToYesNo(entry) {
  if (entry == null) return "";
  if (typeof entry === "object") {
    const value = entry.value;
    const title = String(entry.title || entry.label || "").toLowerCase();
    if (value === 1 || title === "present" || title === "yes") return "Yes";
    if (value === 2 || title === "absent" || title === "no") return "No";
    return "";
  }
  const raw = String(entry).trim().toLowerCase();
  if (raw === "1" || raw === "present" || raw === "yes") return "Yes";
  if (raw === "2" || raw === "absent" || raw === "no") return "No";
  return "";
}

function pickVital(...candidates) {
  for (const value of candidates) {
    if (value == null || value === "") continue;
    if (typeof value === "object") continue;
    const text = String(value).trim();
    if (text) return text;
  }
  return "";
}

function computeBmi(heightCm, weightKg) {
  const h = Number(heightCm);
  const w = Number(weightKg);
  if (!(h > 0) || !(w > 0)) return "";
  const meters = h / 100;
  if (!(meters > 0)) return "";
  return (w / (meters * meters)).toFixed(2);
}

/** Merge medical history: primary wins when it has sections; else fallback. */
export function mergeMedicalHistory(primary, fallback) {
  const primaryList = asList(primary);
  if (primaryList.length) return primaryList;
  return asList(fallback);
}

/**
 * Self / Family / None (never auto Both — doctor edits).
 * Self = Medical Condition (2); Family = Family History (3).
 */
export function familyHistoryAnswers(medicalHistory) {
  const selfSection = sectionById(medicalHistory, 2);
  const familySection = sectionById(medicalHistory, 3);
  const selfTags = enabledTags(selfSection);
  const familyTags = enabledTags(familySection);
  const out = {};
  FAMILY_DISEASES.forEach((disease) => {
    const inSelf = selfTags.some((tag) => tagMatches(tag.title, disease.patterns));
    const inFamily = familyTags.some((tag) => tagMatches(tag.title, disease.patterns));
    if (inFamily) out[disease.key] = "Family";
    else if (inSelf) out[disease.key] = "Self";
    else out[disease.key] = "None";
  });
  return out;
}

export function allergiesYesNo(medicalHistory) {
  const section = sectionById(medicalHistory, 4);
  if (!section) return "";
  if (section.no_know_history === true) return "No";
  return enabledTags(section).length ? "Yes" : "No";
}

export function habitsYesNo(medicalHistory) {
  const section = sectionById(medicalHistory, 1);
  if (!section) return "";
  if (section.no_know_history === true) return "No";
  const tags = enabledTags(section);
  if (!tags.length) return "No";
  if (tags.some((tag) => HABIT_TAG.test(String(tag.title || "")))) return "Yes";
  return "No";
}

/** Normalize /assessments response into the assessment document with physicalExamination. */
export function unwrapAssessment(res) {
  if (res == null) return null;
  if (Array.isArray(res)) {
    for (const row of res) {
      const hit = unwrapAssessment(row);
      if (hit) return hit;
    }
    return null;
  }
  if (typeof res !== "object") return null;
  if (Array.isArray(res.data)) return unwrapAssessment(res.data);

  if (res.assessment && typeof res.assessment === "object") {
    const nested = res.assessment;
    if (nested.physicalExamination || nested.vitals || nested.basicInfo) return nested;
    if (nested.assessment) return unwrapAssessment(nested);
    return nested;
  }
  if (res.data?.assessment && typeof res.data.assessment === "object") {
    return unwrapAssessment(res.data);
  }
  if (res.data?.physicalExamination) return res.data;
  if (res.physicalExamination || res.vitals) return res;
  return null;
}

export function vitalsFromAssessment(assessment = {}) {
  const vitals = assessment?.physicalExamination?.vitals
    || assessment?.vitals
    || {};
  const height = pickVital(vitals.height);
  const weight = pickVital(vitals.weight);
  return {
    temperature: pickVital(vitals.temperature),
    pulse: pickVital(vitals.pulse),
    height,
    weight,
    bmi: pickVital(vitals.bmi) || computeBmi(height, weight),
  };
}

/** OPD Case Manager vitals row (temp/pres naming). */
export function vitalsFromCaseManager(caseManager = {}) {
  const rows = asList(caseManager?.vitals);
  const latest = rows[0] || {};
  const height = pickVital(latest.height);
  const weight = pickVital(latest.weight);
  return {
    temperature: pickVital(latest.temp, latest.temperature),
    pulse: pickVital(latest.pres, latest.pulse),
    height,
    weight,
    bmi: pickVital(latest.bmi) || computeBmi(height, weight),
  };
}

/** Assessment vitals first; fill gaps from Case Manager. */
export function vitalsFromSources(assessment, caseManager) {
  const primary = vitalsFromAssessment(assessment);
  const fallback = vitalsFromCaseManager(caseManager);
  return {
    temperature: primary.temperature || fallback.temperature,
    pulse: primary.pulse || fallback.pulse,
    height: primary.height || fallback.height,
    weight: primary.weight || fallback.weight,
    bmi: primary.bmi || fallback.bmi || computeBmi(
      primary.height || fallback.height,
      primary.weight || fallback.weight,
    ),
  };
}

export function examYesNoFromAssessment(assessment = {}) {
  const exam = assessment?.physicalExamination?.examination
    || assessment?.examination
    || {};
  return {
    cyanosis: presentAbsentToYesNo(exam.cynosis ?? exam.cyanosis),
    pallor: presentAbsentToYesNo(exam.pallor),
  };
}

export function mlcYesNo(admissionRow = {}) {
  if (!admissionRow || typeof admissionRow !== "object") return "";
  if (admissionRow.haveMLC === true || admissionRow.have_mlc === true) return "Yes";
  if (admissionRow.haveMLC === false || admissionRow.have_mlc === false) return "No";
  const mlcno = String(
    admissionRow.mlcno
    || admissionRow.mlcNumber
    || admissionRow.metadata?.mlcno
    || admissionRow.patientData?.mlcno
    || "",
  ).trim();
  if (!mlcno || mlcno === "0") return "No";
  return "Yes";
}

/** Normalize assessment / case-manager payloads into one clinical bag. */
export function buildClinicalPrefill({
  medicalHistory,
  caseManager,
  assessment,
  admissionRow,
} = {}) {
  // Assessment past history primary; Case Manager medical_history fallback.
  const history = mergeMedicalHistory(
    assessment?.basicInfo?.pastMedicalHistory,
    medicalHistory,
  );
  const vitals = vitalsFromSources(assessment, caseManager);
  const exam = examYesNoFromAssessment(assessment);
  const family = familyHistoryAnswers(history);
  const admittedOn = admissionRow?.admittedOn
    || admissionRow?.admitted_on
    || admissionRow?.patientData?.admittedOn
    || admissionRow?.admissionDate
    || "";
  return {
    ...vitals,
    ...exam,
    knownAllergies: allergiesYesNo(history),
    habitsAddictions: habitsYesNo(history),
    family,
    mlc: mlcYesNo(admissionRow),
    admittedOn: admittedOn ? String(admittedOn) : "",
  };
}

function matchChoiceOption(options, wanted) {
  const target = String(wanted || "").trim().toLowerCase();
  if (!target) return "";
  const list = asList(options).filter((o) => typeof o === "string");
  const hit = list.find((o) => String(o).trim().toLowerCase() === target);
  return hit != null ? hit : wanted;
}

/**
 * Map clinical bag → questionLabelKey Map for fillEmptyQuestionnaireAnswers.
 * Resolves choice options (including leading spaces from payer payloads).
 */
export function clinicalPrefillKnownMap(questionnaires, clinical = {}) {
  const known = new Map();
  if (!clinical || typeof clinical !== "object") return known;

  const semantic = {
    temperature: clinical.temperature,
    "pulse rate per minute": clinical.pulse,
    pulse: clinical.pulse,
    "height(in cm)": clinical.height,
    "height (in cm)": clinical.height,
    height: clinical.height,
    "weight(in kg)": clinical.weight,
    "weight (in kg)": clinical.weight,
    weight: clinical.weight,
    bmi: clinical.bmi,
    cyanosis: clinical.cyanosis,
    pallor: clinical.pallor,
    "known allergies": clinical.knownAllergies,
    "habits/addictions": clinical.habitsAddictions,
    "medico legal case": clinical.mlc,
    diabetes: clinical.family?.diabetes,
    hypertension: clinical.family?.hypertension,
    "heart disease": clinical.family?.heart,
    stroke: clinical.family?.stroke,
    cancer: clinical.family?.cancer,
    tuberculosis: clinical.family?.tuberculosis,
    asthma: clinical.family?.asthma,
  };

  (questionnaires || []).forEach((q) => {
    (q.items || []).forEach((item) => {
      const key = questionLabelKey(item.question);
      if (!key || known.has(key)) return;
      let value = semantic[key];
      // Exact-key defaults only (avoid "nutrition" loose-matching "Malnutrition").
      if ((value == null || value === "") && PERSONAL_HISTORY_NORMAL_DEFAULTS.has(key)) {
        value = "Normal";
      }
      if ((value == null || value === "") && GENERAL_FINDINGS_NO_DEFAULTS.has(key)) {
        value = "No";
      }
      if (value == null || value === "") {
        const loose = Object.keys(semantic).find((sk) => key.includes(sk) || sk.includes(key));
        value = loose ? semantic[loose] : "";
      }
      if (value == null || value === "") return;
      if (String(item.type || "").toLowerCase() === "choice") {
        value = matchChoiceOption(item.options, value);
      }
      if (value != null && value !== "") known.set(key, value);
    });
  });
  return known;
}

