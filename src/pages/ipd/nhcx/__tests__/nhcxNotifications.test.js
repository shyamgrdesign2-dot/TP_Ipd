/**
 * Unit tests for NHCX notification display helpers (inbox slice A).
 */
const {
  notificationSeverityColor,
  isInsurancePlanNotification,
  notificationStepHint,
  notificationOpensCase,
} = require("../integration/nhcxNotifications");

describe("nhcxNotifications helpers", () => {
  it("maps severity to Tag colours and null to neutral", () => {
    expect(notificationSeverityColor("success")).toBe("green");
    expect(notificationSeverityColor("warning")).toBe("gold");
    expect(notificationSeverityColor("error")).toBe("red");
    expect(notificationSeverityColor("info")).toBe("blue");
    expect(notificationSeverityColor(null)).toBe("default");
    expect(notificationSeverityColor("")).toBe("default");
  });

  it("detects insurance-plan types that must not open a case", () => {
    expect(isInsurancePlanNotification("INSURANCE_PLAN_RECEIVED")).toBe(true);
    expect(isInsurancePlanNotification("INSURANCE_PLAN_EMPTY")).toBe(true);
    expect(isInsurancePlanNotification("CLAIM_APPROVED")).toBe(false);
  });

  it("returns short step hints from type", () => {
    expect(notificationStepHint("PREAUTH_APPROVED")).toBe("Pre-auth");
    expect(notificationStepHint("ENHANCEMENT_QUERIED")).toBe("Query");
    expect(notificationStepHint("CLAIM_QUERIED")).toBe("Query");
    expect(notificationStepHint("CLAIM_APPROVED")).toBe("Claim");
    expect(notificationStepHint("PAYMENT_SETTLED")).toBe("Payment");
    expect(notificationStepHint("TAT_BREACHED")).toBe("TAT");
    expect(notificationStepHint("INSURANCE_PLAN_RECEIVED")).toBe("Plan");
    expect(notificationStepHint("")).toBe("");
  });

  it("opens a case only when unique_id is present and type is not insurance plan", () => {
    expect(notificationOpensCase({
      type: "CLAIM_APPROVED",
      unique_id: "EPI-1",
    })).toBe(true);
    expect(notificationOpensCase({
      type: "INSURANCE_PLAN_RECEIVED",
      unique_id: "EPI-1",
    })).toBe(false);
    expect(notificationOpensCase({
      type: "CLAIM_APPROVED",
      unique_id: "",
    })).toBe(false);
    expect(notificationOpensCase(null)).toBe(false);
  });
});
