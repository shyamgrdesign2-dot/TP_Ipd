/**
 * PDF Generator Component
 * Main component that generates PDFs based on configurable settings and data
 *
 * @example
 * <PDFGenerator
 *   settings={settingsData.dischargeSummary}
 *   data={dischargeSummaryData}
 * />
 */

import React from "react";
import PDFDocument from "./PDFDocument";
import { registerFonts } from "./utils/fontRegistration";
import { renderDischargeSummary } from "./sections/discharge/DischargeSummaryRenderer";
import { renderConsultantNotes } from "./sections/consultation/ConsultantNotesRenderer";
import { renderProgressNotes } from "./sections/progressNotes/ProgressNotesRenderer";
import { renderAdmissionAssessment } from "./sections/discharge/AdmissionAssessmentRenderer";
import { renderOTNotes } from "./sections/discharge/OTNotesRenderer";
import { renderCrossReferral } from "./sections/discharge/CrossReferralRenderer";
import { renderAdmissionDetails } from "./sections/admission/AdmissionDetailsRenderer";

// Register fonts once
let fontsRegistered = false;
if (!fontsRegistered) {
  try {
    registerFonts();
    fontsRegistered = true;
  } catch (error) {
    console.error("Error registering fonts:", error);
  }
}

const PDFGenerator = ({
  settings,
  data,
  documentType,
  patientData: patientDataFromProps,
  frequencyList,
  timingList,
  isIpdDynamicDischargeHeadingEnabled = false,
  // Force the DRAFT watermark on regardless of the data's own print flags. Used by the
  // historical-version preview, where every non-current version is shown as DRAFT.
  forceDraftWatermark = false,
}) => {
  // Validate props
  if (!settings) {
    console.error("PDFGenerator: settings prop is required");
    return null;
  }

  if (!data) {
    console.error("PDFGenerator: data prop is required");
    return null;
  }

  // Extract patient data
  const patientData =
    patientDataFromProps || data.patientInformation || data.patient || {};
  const workflow = data?.workflow || {};
  const isFullyDischarged = !!(
    workflow.finallyDischarged ??
    data?.finallyDischarged ??
    workflow.isDischarged ??
    data?.isDischarged ??
    patientDataFromProps?.isDischarged ??
    patientData?.isDischarged ??
    false
  );
  // v0.6 §2.1 / D-021 — `finalPrintReady` from the DS GET is THE watermark gate: an approved
  // summary prints WITHOUT the DRAFT watermark once the final bill is paid (billingCleared) OR the
  // patient has left (finallyDischarged). The old rule here waited for full discharge only, so a
  // billing-cleared summary kept its DRAFT stamp. When the payload doesn't carry the field
  // (legacy / non-GENX-2 hospitals), the fully-discharged rule stays as the fallback.
  const finalPrintReady =
    data?.finalPrintReady ?? workflow.finalPrintReady ?? null;
  const showDraftWatermark =
    documentType === "dischargeSummary" &&
    (forceDraftWatermark ||
      (finalPrintReady != null ? !finalPrintReady : !isFullyDischarged));

  // Get format settings - formatStyle is now always an array
  const formatSettings = settings.formatStyle || [];

  const { fontSize } = settings.pageFormat || {};

  // Render content based on document type
  let contentSections = [];

  switch (documentType) {
    case "dischargeSummary":
      contentSections = renderDischargeSummary(
        data,
        formatSettings,
        frequencyList,
        timingList,
        fontSize
      );
      break;

    case "assessments":
      contentSections = renderAdmissionAssessment(
        data,
        formatSettings,
        frequencyList,
        timingList,
        fontSize
      );
      break;

    case "progressNotes":
      contentSections = renderProgressNotes(data, formatSettings);
      break;

    case "consultationNotes":
      contentSections = renderConsultantNotes(
        data,
        formatSettings,
        frequencyList,
        timingList,
        fontSize
      );
      break;

    case "otNotes":
      contentSections = renderOTNotes(data, formatSettings);
      break;

    case "crossReferral":
      contentSections = renderCrossReferral(data, formatSettings);
      break;

    case "admissionDetails":
      contentSections = renderAdmissionDetails(data, formatSettings, fontSize);
      break;

    default:
      console.error(`Unknown document type: ${documentType}`);
      break;
  }

  return (
    <PDFDocument 
      settings={settings} 
      patientData={patientData} 
      documentType={documentType}
      fullData={data}
      showDraftWatermark={showDraftWatermark}
      isIpdDynamicDischargeHeadingEnabled={isIpdDynamicDischargeHeadingEnabled}
    >
      {contentSections}
    </PDFDocument>
  );
};

export default PDFGenerator;
