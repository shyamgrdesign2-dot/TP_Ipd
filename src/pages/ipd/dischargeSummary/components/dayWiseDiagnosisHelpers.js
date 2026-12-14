/**
 * dayWiseDiagnosisHelpers: the row mapping of the Day-wise Diagnosis Comparison table, shared by
 * the legacy view (DayWiseDiagnosisComparison.jsx) and the v2 view
 * (v2/discharge/preview/DayWiseDiagnosisComparisonV2.jsx).
 * Moved VERBATIM from DayWiseDiagnosisComparison.jsx lines 4-29 (git HEAD 69d3d75dc).
 * Do not edit behaviour here.
 */
const getRows = (data = {}) => {
  const rows =
    data?.dayWiseDiagnosisComparison ||
    data?.diagnosisDayWiseComparison ||
    data?.diagnosisAndSurgery?.dayWiseDiagnosisComparison ||
    data?.diagnosisAndSurgery?.dayWiseDiagnosis ||
    [];

  return Array.isArray(rows)
    ? rows.map((item, index) => ({
        key: item?.id || item?._id || `${item?.date || "date"}-${index}`,
        date: item?.date || item?.diagnosisDate || item?.filledDate || "-",
        dayWiseDiagnosis:
          item?.dayWiseDiagnosis ||
          item?.diagnosis ||
          item?.diagnosisName ||
          item?.clinicalDiagnosis ||
          "-",
        dischargeDiagnosis:
          item?.dischargeDiagnosis ||
          item?.finalDiagnosis ||
          item?.reportDiagnosis ||
          "-",
      }))
    : [];
};

export { getRows };
export default getRows;
