/**
 * consultantNotesPreviewHelpers: pure display rules of one typed consultant note, shared by the
 * legacy view (ConsultantNotesPreview.jsx) and the v2 view
 * (v2/consultant/preview/ConsultantNoteBodyV2.jsx).
 * Moved VERBATIM from ConsultantNotesPreview.jsx lines 35-98 (git HEAD 69d3d75dc): the vitals
 * emptiness check, the vitals label / unit maps and formatter, the "has any content" rule and
 * camelToTitle. The closures became functions of their inputs; the statements are unchanged.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { isEmptyRichText } from "../../../components/PDFGenerator/index.js";

// Check if vitals has any non-empty values
export const hasVitalValues = (vitals = {}) =>
  Object.values(vitals).some(
    (value) => value !== null && value !== undefined && value !== ""
  );

// Format vitals as key-value pairs with label and value
export const formatVitalsItems = (vitals = {}, hasVitals) => {
  if (!hasVitals) return [];

  const vitalLabels = {
    pulse: "Pulse",
    bloodPressure: "Blood Pressure",
    temperature: "Temperature",
    spo2: "SpO2",
    respiratoryRate: "Respiratory Rate",
    weight: "Weight",
    height: "Height",
    generalRbs: "General RBS",
  };

  const vitalUnits = {
    pulse: "/min",
    bloodPressure: "mmHg",
    temperature: "°F",
    spo2: "%",
    respiratoryRate: "/min",
    weight: "kg",
    height: "cms",
    generalRbs: "mg/dl",
  };

  const vitalItems = [];
  Object.entries(vitals).forEach(([key, value]) => {
    if (value !== null && value !== undefined && value !== "") {
      const label = vitalLabels[key] || key;
      const unit = vitalUnits[key] || "";
      vitalItems.push({
        label,
        value: `${value}${unit}`,
      });
    }
  });

  return vitalItems;
};

export const hasConsultantNoteContent = ({
  clinicalAssessmentPlan,
  hasVitals,
  medication,
  labInvestigation,
  additionalRemarks,
  customModulesArray,
}) =>
  !isEmptyRichText(clinicalAssessmentPlan) ||
  hasVitals ||
  (Array.isArray(medication) && medication.length > 0) ||
  (Array.isArray(labInvestigation) && labInvestigation.length > 0) ||
  !isEmptyRichText(additionalRemarks) ||
  !!customModulesArray?.length;

export const camelToTitle = (str) => {
  return str
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (char) => char.toUpperCase())
    .trim();
};
