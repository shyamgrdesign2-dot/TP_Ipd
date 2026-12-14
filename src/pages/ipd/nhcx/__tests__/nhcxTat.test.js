/**
 * Unit tests for NHCX TAT helpers (TC-31 first slice).
 */
const {
  claimTatGate,
  tatFlagColor,
  tatRemainingLabel,
  formatTatDuration,
  queryTatTimers,
  readClaimTatError,
} = require("../integration/nhcxTat");

describe("nhcxTat helpers", () => {
  it("leaves claim open when claim_submission is null", () => {
    expect(claimTatGate(null)).toEqual({
      disableSubmit: false,
      message: "",
      needJustification: false,
      suspicious: false,
    });
    expect(claimTatGate(undefined).disableSubmit).toBe(false);
  });

  it("disables submit when allowed is false", () => {
    const expired = claimTatGate({ allowed: false, blocked_reason: "expired" });
    expect(expired.disableSubmit).toBe(true);
    expect(expired.message).toMatch(/time-barred/i);

    const invalid = claimTatGate({ allowed: false, blocked_reason: "invalid_date" });
    expect(invalid.disableSubmit).toBe(true);
    expect(invalid.message).toMatch(/discharge date/i);
  });

  it("requires justification and flags suspicious without blocking when allowed", () => {
    const gate = claimTatGate({
      allowed: true,
      justification_required: true,
      suspicious: true,
    });
    expect(gate.disableSubmit).toBe(false);
    expect(gate.needJustification).toBe(true);
    expect(gate.suspicious).toBe(true);
  });

  it("formats remaining minutes and flag colors from server values", () => {
    expect(tatRemainingLabel(45)).toBe("due in 45 min");
    expect(tatRemainingLabel(-12)).toBe("overdue by 12 min");
    expect(tatRemainingLabel(0)).toBe("due now");
    expect(tatFlagColor("overdue")).toBe("red");
    expect(tatFlagColor("due_soon")).toBe("gold");
    expect(tatFlagColor("ok")).toBe("green");
  });

  it("rolls minutes up into months, days, hours, min and sec", () => {
    expect(tatRemainingLabel(21597)).toBe("due in 14 days 23 hours");
    expect(tatRemainingLabel(60)).toBe("due in 1 hour");
    expect(tatRemainingLabel(34)).toBe("due in 34 min");
    expect(tatRemainingLabel(0.75)).toBe("due in 45 sec");
    expect(tatRemainingLabel(-90)).toBe("overdue by 1 hour 30 min");
    expect(formatTatDuration(30 * 24 * 3600)).toBe("1 month");
    expect(formatTatDuration(45 * 24 * 3600 + 3600)).toBe("1 month 15 days");
  });

  it("filters query timers only", () => {
    const rows = queryTatTimers({
      timers: [
        { entity_type: "PREAUTH_QUERY", flag: "overdue", remaining_minutes: -5 },
        { entity_type: "CLAIM_SUBMISSION", flag: "ok", remaining_minutes: 100 },
        { entity_type: "CLAIM_QUERY", flag: "due_soon", remaining_minutes: 20 },
      ],
    });
    expect(rows.map((r) => r.entity_type)).toEqual(["PREAUTH_QUERY", "CLAIM_QUERY"]);
  });

  it("maps known claim TAT error codes", () => {
    expect(readClaimTatError({ response: { data: { code: "CLAIM_SUBMISSION_EXPIRED", message: "Too late" } } }))
      .toEqual({ field: "submit", message: "Too late" });
    expect(readClaimTatError({ response: { data: { code: "CLAIM_LATE_JUSTIFICATION_REQUIRED", message: "" } } })
      .field).toBe("justification");
    expect(readClaimTatError({ response: { data: { code: "OTHER", message: "x" } } })).toBeNull();
  });
});
