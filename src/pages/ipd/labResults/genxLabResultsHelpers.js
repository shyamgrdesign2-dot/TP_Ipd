/**
 * genxLabResultsHelpers: pure helpers of the GenX lab report list, shared by the legacy view
 * (GenxLabResults.jsx) and the v2 view (v2/aux/LabResultsV2.jsx).
 * Moved VERBATIM from GenxLabResults.jsx lines 16-25 (git HEAD 69d3d75dc).
 * Do not edit behaviour here. Presentation lives in the views.
 */

export const fileNameFor = (result) => `lab-report-${result.sampleId || result.labResultId}.pdf`;

// The preview picks the PDF viewer only when the URL contains ".pdf".
export const pdfPreviewUrl = (base64, fileName) => `data:application/pdf;base64,${base64}#${fileName}`;

// Certified dates arrive as DD-MM-YYYY; the preview header needs YYYY-MM-DD.
export const toIsoDate = (value) => {
  const [day, month, year] = String(value || "").split("-");
  return year && month && day ? `${year}-${month}-${day}` : undefined;
};
