const { normalizeMedicalRecordDocs } = require("../integration/nhcxMedicalRecords");

describe("NHCX medical records picker helpers", () => {
  it("normalizes IPD /docs medical_records rows", () => {
    const rows = normalizeMedicalRecordDocs([
      {
        _id: "a1",
        docs: {
          name: "CBC report",
          subCategory: "pathology",
          fileUrl: "https://example.com/cbc.pdf",
          date: "2026-10-20",
        },
      },
      {
        _id: "a2",
        docs: { name: "No url", fileUrl: "" },
      },
    ]);
    expect(rows).toEqual([
      {
        id: "a1",
        name: "CBC report",
        url: "https://example.com/cbc.pdf",
        label: "CBC report · pathology · 2026-10-20",
      },
    ]);
  });
});
