/**
 * Digitize review schemas.
 * Dynamic Form Studio formJson → FormSheet lives in ./formSheet.
 * Legacy Progress hardcoded fields remain only as a fallback in IpdTabRxReview
 * when formJson is missing.
 */
export const isReviewedData = (data) =>
  !!(data && data.__reviewed && data.__values);

export default { isReviewedData };
