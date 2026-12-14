/**
 * Pre-auth biometric block from get-patient-preauth-status.
 * The response never includes the access token. Draft and submit send
 * authentication_consent only, and only when biometric.taken is true.
 */

function isBag(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/** biometric lives on the status body, or under data / values after unwrap. */
export function biometricFromStatus(status) {
  const bags = [status, status?.data, status?.values, status?.data?.values].filter(isBag);
  const found = bags.find((bag) => isBag(bag.biometric));
  return found ? found.biometric : null;
}

/** Both the 30-minute token and the refresh token are gone. */
export function reauthRequired(biometric) {
  return biometric?.reauth_required === true;
}

/**
 * Consent to put on save-draft and pre-authorization.
 * taken: true → the backend object, unchanged, even when reauth_required is true.
 * The backend decides on submit and returns BIOMETRIC_REAUTH_REQUIRED if it must be redone.
 * taken: false → nothing to send.
 * token_valid: false with reauth_required: false still returns this object.
 * The backend refreshes that token on submit.
 */
export function consentFromBiometric(biometric) {
  if (!isBag(biometric) || biometric.taken !== true) return null;
  const consent = biometric.authentication_consent;
  if (!isBag(consent)) return null;
  return consent;
}

export function isFaceAuthConsent(consent) {
  return String(consent?.method || "").toLowerCase() === "face_auth" && consent?.verified === true;
}

export function isFingerprintConsent(consent) {
  return String(consent?.method || "").toLowerCase() === "fingerprint" && consent?.verified === true;
}

export function isIrisConsent(consent) {
  return String(consent?.method || "").toLowerCase() === "iris" && consent?.verified === true;
}

/**
 * Face success becomes the four-field submit object.
 * A consent already returned by the status API is copied field-for-field.
 * Undertaking and other methods pass through.
 */
export function wireAuthConsent(consent) {
  if (!isBag(consent)) return null;
  if (String(consent.method || "").toLowerCase() !== "face_auth") return consent;
  return {
    verified: consent.verified === true,
    method: "FACE_AUTH",
    verified_at: String(consent.verified_at || consent.verifiedAt || ""),
    reference_id: String(consent.reference_id || consent.txnId || consent.referenceId || ""),
  };
}
