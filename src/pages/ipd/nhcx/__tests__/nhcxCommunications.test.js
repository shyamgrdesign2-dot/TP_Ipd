const {
  normalizeCommunications,
  splitQueryViews,
  respondToQueryVisible,
} = require("../integration/nhcxCommunications");

describe("nhcx communications", () => {
  it("returns empty views for a missing payload", () => {
    const views = splitQueryViews(null);
    expect(views.preauth.count).toBe(0);
    expect(views.claim.pending).toBe(false);
    expect(respondToQueryVisible(views.preauth, null)).toBe(false);
  });

  it("splits pre-auth and claim, and keeps resolved items out of pending", () => {
    const views = splitQueryViews({
      communications: [
        {
          flow_type: "preauth",
          pending: true,
          query: ["Upload the ECG"],
          reason: [{ text: "Clinical notes are incomplete" }],
          payer_code: "1518@hcx",
          raised_at: "2026-10-01T10:00:00.000Z",
        },
        {
          flow_type: "preauth",
          pending: false,
          status: "closed",
          query: ["Earlier question"],
        },
        {
          flow_type: "claim",
          status: "pending",
          query: "Discharge summary is missing",
          raised_at: "2026-10-02T08:00:00.000Z",
        },
      ],
    });
    expect(views.preauth.count).toBe(2);
    expect(views.preauth.pending).toBe(true);
    expect(views.preauth.queryLines).toEqual(["Upload the ECG", "Earlier question"]);
    expect(views.preauth.reasons).toEqual(["Clinical notes are incomplete"]);
    expect(views.preauth.payerCode).toBe("1518@hcx");
    expect(views.claim.pending).toBe(true);
    expect(views.claim.queryLines).toEqual(["Discharge summary is missing"]);
    expect(respondToQueryVisible(views.claim, null)).toBe(true);
    expect(respondToQueryVisible(views.preauth, "approved")).toBe(true);
  });

  it("unwraps data.communications and still shows respond when the outcome is query", () => {
    const items = normalizeCommunications({
      data: { communications: [{ flow_type: "claim", pending: false, query: ["Closed"] }] },
    });
    const views = splitQueryViews(items);
    expect(views.claim.pending).toBe(false);
    expect(respondToQueryVisible(views.claim, "query")).toBe(true);
  });
});
