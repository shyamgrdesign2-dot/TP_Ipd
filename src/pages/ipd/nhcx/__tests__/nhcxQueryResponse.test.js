/**
 * Unit tests for optional NHCX query_response helpers.
 */
const {
  buildQueryResponsePayload,
  isPreauthQueryResponseSubmit,
  isClaimQueryResponseSubmit,
  mapListedQueryResponseDocs,
  wireQueryResponseDocuments,
} = require("../integration/nhcxQueryResponse");

describe("nhcxQueryResponse helpers", () => {
  it("builds query_response only when remarks or documents exist", () => {
    expect(buildQueryResponsePayload({})).toBeNull();
    expect(buildQueryResponsePayload({ remarks: "  " })).toBeNull();
    expect(buildQueryResponsePayload({ remarks: "Need labs" })).toEqual({
      remarks: "Need labs",
    });
    expect(buildQueryResponsePayload({
      documents: [{ url: "a.pdf", fileName: "a.pdf", contentType: "application/pdf", name: "Note" }],
    })).toEqual({
      documents: [{ url: "a.pdf", fileName: "a.pdf", contentType: "application/pdf", name: "Note" }],
    });
  });

  it("drops http(s) urls from wire documents", () => {
    expect(wireQueryResponseDocuments([
      { url: "https://cdn.example/a.pdf", fileName: "a.pdf" },
      { url: "azure-name.pdf", fileName: "b.pdf", contentType: "application/pdf" },
    ])).toEqual([
      { url: "azure-name.pdf", fileName: "b.pdf", contentType: "application/pdf" },
    ]);
  });

  it("detects pre-auth and claim query-response submits", () => {
    expect(isPreauthQueryResponseSubmit("pre_auth_query_response")).toBe(true);
    expect(isPreauthQueryResponseSubmit("enhancement_query_response")).toBe(true);
    expect(isPreauthQueryResponseSubmit("enhancement")).toBe(false);
    expect(isClaimQueryResponseSubmit({ claimQueryOpen: true })).toBe(true);
    expect(isClaimQueryResponseSubmit({ claimOutcome: "query", claimQueryOpen: false })).toBe(true);
    expect(isClaimQueryResponseSubmit({ claimOutcome: "settled", claimQueryOpen: false })).toBe(false);
  });

  it("maps listed documents into local descriptors", () => {
    expect(mapListedQueryResponseDocs([
      { url: "q.pdf", file_name: "q.pdf", content_type: "application/pdf", title: "Query note" },
      { url: "https://x/y.pdf" },
    ])).toEqual([
      { url: "q.pdf", fileName: "q.pdf", contentType: "application/pdf", name: "Query note" },
    ]);
  });
});
