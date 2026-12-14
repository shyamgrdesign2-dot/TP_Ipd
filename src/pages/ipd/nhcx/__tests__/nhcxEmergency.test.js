const {
  EMERGENCY_DOCUMENT_NAME,
  emergencyDocumentError,
  emergencyUploadFields,
  isEmergencyAdmission,
  pickEmergencyDocument,
} = require("../integration/nhcxEmergency");

const row = (stage, extra = {}) => ({
  document_id: `${stage}-id`,
  stage,
  package_code: "Emergency",
  code: "MAND0408",
  name: EMERGENCY_DOCUMENT_NAME,
  url: `${stage}.pdf`,
  fileName: `${stage}_notes.pdf`,
  contentType: "application/pdf",
  preview_url: `https://blob/${stage}.pdf?sig=x`,
  ...extra,
});

describe("isEmergencyAdmission", () => {
  it("reads Admission Type 100020 / 100073", () => {
    expect(isEmergencyAdmission({ 100020: { 100073: "EMERGENCY" } })).toBe(true);
    expect(isEmergencyAdmission({ 100020: { 100073: "emergency" } })).toBe(true);
    expect(isEmergencyAdmission({ 100020: { 100073: "PLANNED" } })).toBe(false);
    expect(isEmergencyAdmission({})).toBe(false);
    expect(isEmergencyAdmission(undefined)).toBe(false);
  });

  it("finds link 100073 under any questionnaire key", () => {
    expect(isEmergencyAdmission({ "Admission Details": { 100073: "EMERGENCY" } })).toBe(true);
    expect(isEmergencyAdmission({ 100008: { 100060: "x" }, other: { 100073: "PLANNED" } })).toBe(false);
  });
});

describe("emergencyUploadFields", () => {
  it("uploads into package Emergency with MAND0408 and the fixed name", () => {
    expect(emergencyUploadFields("U1", "pre_auth")).toEqual({
      unique_id: "U1",
      stage: "pre_auth",
      package_code: "Emergency",
      code: "MAND0408",
      name: EMERGENCY_DOCUMENT_NAME,
    });
  });
});

describe("pickEmergencyDocument", () => {
  it("ignores a real package's own MAND0408", () => {
    expect(pickEmergencyDocument([row("pre_auth", { package_code: "MG072C" })], "pre_auth")).toBeNull();
  });

  it("takes the pre-auth file on the pre-auth step", () => {
    expect(pickEmergencyDocument([row("pre_auth"), row("claim")], "pre_auth")).toMatchObject({ url: "pre_auth.pdf" });
  });

  it("prefers the claim file on the claim step, else the pre-auth one", () => {
    expect(pickEmergencyDocument([row("pre_auth"), row("claim")], "claim")).toMatchObject({ url: "claim.pdf" });
    expect(pickEmergencyDocument([row("pre_auth")], "claim")).toMatchObject({
      url: "pre_auth.pdf",
      fileName: "pre_auth_notes.pdf",
      preview_url: "https://blob/pre_auth.pdf?sig=x",
    });
  });
});

describe("emergencyDocumentError", () => {
  it("blocks submit only for an emergency without a file", () => {
    expect(emergencyDocumentError(true, null)).not.toBe("");
    expect(emergencyDocumentError(true, { url: "a.pdf" })).toBe("");
    expect(emergencyDocumentError(false, null)).toBe("");
  });
});
