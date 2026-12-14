jest.mock("../api/nhcxClient", () => ({ NHCX_DUMMY_PAYER: false }));

import { buildBreakdown } from "../integration/nhcxBreakdown";

describe("buildBreakdown", () => {
  const progress = {
    unique_id: "U1",
    patientName: "Ramesh",
    selected_package: [{ package_code: "P1", package_name: "Appendectomy", amount: 20000 }],
    financials: { pre_auth_approved_amount: 18000, claimed_amount: 20000, claim_approved_amount: 18000, received_amount: 18000, fully_received: true },
    timeline: [
      { request_type: "pre_auth", status: "approved", at: "2026-01-01T10:00:00Z" },
      { request_type: "claim", status: "settled", at: "2026-01-05T10:00:00Z" },
    ],
  };

  it("closes a fully paid case with no erroneous claim", () => {
    const b = buildBreakdown({ progress });
    expect(b.state).toBe("closed");
    expect(b.money.shortfall).toBe(2000);
    expect(b.money.balance).toBe(0);
    expect(b.packages[0].requested).toBe(20000);
  });

  it("stays open while an erroneous claim can still be raised", () => {
    const b = buildBreakdown({ progress, payment: { erroneous: { eligible: true, status: "not_raised", max_amount: 2000 } } });
    expect(b.complete).toBe(false);
    expect(b.state).toBe("short_paid");
  });

  it("survives an empty episode", () => {
    expect(buildBreakdown({}).state).toBe("open");
  });
});
