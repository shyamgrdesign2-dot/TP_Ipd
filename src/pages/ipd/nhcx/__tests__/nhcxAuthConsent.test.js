import {
  biometricFromStatus,
  consentFromBiometric,
  isFingerprintConsent,
  isIrisConsent,
  reauthRequired,
  wireAuthConsent,
} from "../integration/nhcxAuthConsent";

const DONE = {
  taken: true,
  process: "Preauth",
  method: "FACE_AUTH",
  verified_at: "2026-10-04T09:49:00.000Z",
  token_valid: true,
  reauth_required: false,
  abha_matches_case: true,
  authentication_consent: {
    verified: true,
    method: "FACE_AUTH",
    verified_at: "2026-10-04T09:49:00.000Z",
    reference_id: "ad7ba23a-2990-4767-9b7a-5af92cc9fe6c",
  },
};

const NOT_DONE = {
  taken: false,
  process: "Preauth",
  reauth_required: false,
  authentication_consent: null,
};

describe("pre-auth biometric consent", () => {
  it("sends the status consent unchanged when biometric was taken", () => {
    const status = { biometric: DONE };
    expect(biometricFromStatus(status)).toBe(DONE);
    expect(reauthRequired(DONE)).toBe(false);
    expect(consentFromBiometric(DONE)).toEqual(DONE.authentication_consent);
    expect(wireAuthConsent(DONE.authentication_consent)).toEqual(DONE.authentication_consent);
  });

  it("still sends the consent when only the 30-minute token has lapsed", () => {
    const biometric = { ...DONE, token_valid: false, reauth_required: false };
    expect(reauthRequired(biometric)).toBe(false);
    expect(consentFromBiometric(biometric)).toEqual(DONE.authentication_consent);
  });

  it("asks for a new biometric only when reauth_required is true", () => {
    const biometric = { ...DONE, token_valid: false, reauth_required: true };
    expect(reauthRequired(biometric)).toBe(true);
    expect(consentFromBiometric(biometric)).toEqual(DONE.authentication_consent);
  });

  it("sends no face consent when biometric was not taken", () => {
    expect(consentFromBiometric(NOT_DONE)).toBeNull();
    expect(reauthRequired(NOT_DONE)).toBe(false);
  });

  it("maps a scan in this session onto the same four fields", () => {
    expect(wireAuthConsent({
      verified: true,
      method: "face_auth",
      verified_at: "2026-10-04T09:49:00.000Z",
      txnId: "ad7ba23a-2990-4767-9b7a-5af92cc9fe6c",
      expires_in: 1800,
    })).toEqual(DONE.authentication_consent);
  });

  it("leaves an undertaking exemption unchanged", () => {
    const exemption = {
      verified: false,
      method: "undertaking_exemption",
      verified_at: "2026-10-04T15:19:00.000+05:30",
      reference_id: "consent-100024-1",
    };
    expect(wireAuthConsent(exemption)).toEqual(exemption);
  });

  it("treats a fingerprint consent as already complete", () => {
    const consent = {
      verified: true,
      method: "FINGERPRINT",
      verified_at: "2026-10-07T08:00:00.000Z",
      reference_id: "txn-fp",
    };
    expect(isFingerprintConsent(consent)).toBe(true);
    expect(wireAuthConsent(consent)).toEqual(consent);
    expect(isFingerprintConsent({ ...consent, verified: false })).toBe(false);
  });

  it("passes an iris consent through unchanged", () => {
    const consent = {
      verified: true,
      method: "IRIS",
      verified_at: "2026-10-14T08:00:00.000Z",
      reference_id: "txn-iris",
    };
    expect(isIrisConsent(consent)).toBe(true);
    expect(wireAuthConsent(consent)).toEqual(consent);
    expect(isIrisConsent({ ...consent, verified: false })).toBe(false);
  });

  it("reads biometric from an unwrapped data envelope", () => {
    expect(biometricFromStatus({ data: { biometric: NOT_DONE } })).toEqual(NOT_DONE);
  });
});
