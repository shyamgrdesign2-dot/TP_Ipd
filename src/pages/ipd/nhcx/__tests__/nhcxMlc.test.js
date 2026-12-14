const {
  MLC_NOT_ALLOWED_MESSAGE,
  isMedicoLegalCase,
  medicoLegalAnswer,
  mlcForPackages,
  mlcPreAuthError,
  planPackagesOf,
  withMlcDocuments,
} = require("../integration/nhcxMlc");

const mlcDocument = { code: "MAND0384", name: "MLC/ FIR if traumatic", category_code: "DIA" };
const rows = [
  { package_code: "SB043A", mlc_applicable: true, mlc_documents: [mlcDocument] },
  { package_code: "SB001A", mlc_applicable: false, mlc_documents: [] },
];
const stored = { code: "MAND0384", name: mlcDocument.name, contentType: "application/pdf", fileName: "mlc.pdf", url: "a.pdf" };

describe("medico legal answer", () => {
  it("reads 100020 / 100076", () => {
    expect(isMedicoLegalCase({ 100020: { 100076: "Yes" } })).toBe(true);
    expect(isMedicoLegalCase({ 100020: { 100076: "No" } })).toBe(false);
    expect(isMedicoLegalCase({})).toBe(false);
    expect(isMedicoLegalCase(undefined)).toBe(false);
  });

  it("finds it under another questionnaire key too", () => {
    expect(medicoLegalAnswer({ other: { 100076: "Yes" } })).toBe("Yes");
  });
});

describe("mlcForPackages", () => {
  it("allows Yes when a selected package is an MLC package", () => {
    expect(mlcForPackages(["SB001A", "SB043A"], rows)).toEqual({
      known: true,
      allowed: true,
      packages: ["SB043A"],
      documents: [{ package_code: "SB043A", code: "MAND0384", name: mlcDocument.name }],
    });
  });

  it("does not allow it without one", () => {
    expect(mlcForPackages(["SB001A"], rows)).toMatchObject({ known: true, allowed: false, documents: [] });
  });

  it("is unknown while a package has no mlc_applicable", () => {
    expect(mlcForPackages(["SB001A", "XX"], rows).known).toBe(false);
    expect(mlcForPackages(["XX"], [{ package_code: "XX" }]).known).toBe(false);
    expect(mlcForPackages([], rows).known).toBe(false);
  });

  it("skips a row without the field for a later one", () => {
    expect(mlcForPackages(["SB043A"], [{ package_code: "SB043A" }, ...rows]).allowed).toBe(true);
  });
});

describe("planPackagesOf", () => {
  it("flattens the plan", () => {
    const plan = { insurance_plans: [{ categories: [{ packages: [rows[0]] }, { packages: [rows[1]] }] }] };
    expect(planPackagesOf(plan)).toEqual(rows);
    expect(planPackagesOf(null)).toEqual([]);
  });
});

describe("withMlcDocuments", () => {
  const mlc = mlcForPackages(["SB043A", "SB001A"], rows);
  const uploads = { "SB043A:MAND0384": { ...stored, preview_url: "https://x" } };
  const other = { code: "MAND0409", url: "b.pdf" };

  it("adds the file to its own package on a Yes, without preview_url", () => {
    expect(withMlcDocuments([other], "SB043A", { isMlcCase: true, mlc, uploads })).toEqual([other, stored]);
    expect(withMlcDocuments([other], "SB001A", { isMlcCase: true, mlc, uploads })).toEqual([other]);
  });

  it("adds nothing on a No", () => {
    expect(withMlcDocuments([other], "SB043A", { isMlcCase: false, mlc, uploads })).toEqual([other]);
  });

  it("does not repeat a saved copy", () => {
    const saved = { code: "MAND0384", url: "old.pdf" };
    expect(withMlcDocuments([saved], "SB043A", { isMlcCase: true, mlc, uploads })).toEqual([stored]);
  });

  it("never sends a link", () => {
    const linked = { "SB043A:MAND0384": { ...stored, url: "https://blob/a.pdf" } };
    expect(withMlcDocuments([], "SB043A", { isMlcCase: true, mlc, uploads: linked })).toEqual([]);
  });
});

describe("mlcPreAuthError", () => {
  const mlc = mlcForPackages(["SB043A"], rows);

  it("passes a No, and an unknown plan (the backend checks it)", () => {
    expect(mlcPreAuthError({ isMlcCase: false, mlc, uploads: {} })).toBe("");
    expect(mlcPreAuthError({ isMlcCase: true, mlc: mlcForPackages(["XX"], []), uploads: {} })).toBe("");
  });

  it("refuses Yes on a non-MLC package", () => {
    expect(mlcPreAuthError({ isMlcCase: true, mlc: mlcForPackages(["SB001A"], rows), uploads: {} })).toBe(MLC_NOT_ALLOWED_MESSAGE);
  });

  it("wants the document", () => {
    expect(mlcPreAuthError({ isMlcCase: true, mlc, uploads: {} })).toBe("Upload: MLC/ FIR if traumatic");
    expect(mlcPreAuthError({ isMlcCase: true, mlc, uploads: { "SB043A:MAND0384": stored } })).toBe("");
  });
});
