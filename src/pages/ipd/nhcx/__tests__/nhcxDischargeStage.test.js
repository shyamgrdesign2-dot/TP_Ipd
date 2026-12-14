const {
  dischargeFromStatus, dischargeStageView, dischargeSubmitLabel, dischargeApprovedQuantities, claimNotSubmitted,
} = require("../integration/nhcxDischargeStage");

describe("NHCX discharge stage", () => {
  it("reads the discharge block of the claim status", () => {
    expect(dischargeFromStatus({})).toBeNull();
    const d = dischargeFromStatus({ data: { discharge: { status: "approved", workflow_id: "261", submission_count: 2 } } });
    expect(d).toMatchObject({ status: "approved", workflowId: "261", submissionCount: 2, errors: [], items: [] });
  });

  it("asks for the discharge first", () => {
    const v = dischargeStageView(null);
    expect(v).toMatchObject({ phase: "discharge", canSubmit: true, isQueryResponse: false });
    expect(dischargeSubmitLabel(v)).toBe("Submit discharge");
  });

  it("keeps submit off while the payer has the discharge", () => {
    expect(dischargeStageView({ status: "pending" })).toMatchObject({ phase: "discharge", awaiting: true, canSubmit: false });
  });

  it("lets a rejected or errored discharge be sent again, with the payer's reason", () => {
    const v = dischargeStageView({ status: "rejected", errors: [{ code: "PAYR-1324", message: "Invalid discharge stage" }] });
    expect(v).toMatchObject({ phase: "discharge", canSubmit: true, tone: "error" });
    expect(v.message).toMatch(/PAYR-1324 - Invalid discharge stage/);
    expect(dischargeStageView({ status: "error" }).canSubmit).toBe(true);
  });

  it("answers a discharge query", () => {
    const v = dischargeStageView({ status: "queried" });
    expect(v.isQueryResponse).toBe(true);
    expect(dischargeSubmitLabel(v)).toBe("Submit discharge query response");
  });

  it("moves to the claim after 261, or when the stage is skipped", () => {
    const v = dischargeStageView({ status: "approved" });
    expect(v.phase).toBe("claim");
    expect(dischargeSubmitLabel(v, { amountText: "₹10" })).toBe("Submit claim · ₹10");
    expect(dischargeSubmitLabel(v, { claimQuery: true })).toBe("Submit query response");
    expect(dischargeStageView(null, { skip: true }).phase).toBe("claim");
    expect(dischargeStageView({ status: "rejected" }, { claimSent: true }).phase).toBe("claim");
  });

  it("reads the cycles the payer kept at discharge", () => {
    expect(dischargeApprovedQuantities({
      items: [
        { package_code: "MO001A", approved_quantity: 3 },
        { package_code: "MO001A", item_type: "implant", approved_quantity: 1 },
        { package_code: "SB001A", approved_quantity: null },
      ],
    })).toEqual({ MO001A: 3 });
  });

  it("knows when no claim went yet", () => {
    expect(claimNotSubmitted({ status: "not_submitted" })).toBe(true);
    expect(claimNotSubmitted({ data: { status: "not_submitted" } })).toBe(true);
    expect(claimNotSubmitted({ status: "in_process" })).toBe(false);
    expect(claimNotSubmitted(null)).toBe(false);
  });
});
