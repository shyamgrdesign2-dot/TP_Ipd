const { readClaimPayment } = require("../integration/nhcxClaimPayment");

describe("NHCX claim payment", () => {
  it("reads the backend amount", () => {
    expect(readClaimPayment({ claim_submit_payment: { amount: 1800, source: "package" } }))
      .toEqual({ amount: 1800, packageAmount: 1800 });
  });

  it("reads a wrapped response", () => {
    expect(readClaimPayment({ data: { claim_submit_payment: { amount: 3000, source: "package" } } })?.amount).toBe(3000);
  });

  it("keeps 0 for a cyclic package with no cycle done", () => {
    expect(readClaimPayment({ claim_submit_payment: { amount: 0, source: "package" } })?.amount).toBe(0);
  });

  it("an LM100 amount carries the package price to come back to", () => {
    expect(readClaimPayment({ claim_submit_payment: { amount: 2000, source: "lm100", package_amount: 1800 } }))
      .toEqual({ amount: 2000, packageAmount: 1800 });
    expect(readClaimPayment({ claim_submit_payment: { amount: 2000, source: "lm100" } })?.packageAmount).toBeNull();
  });

  it("is null when the backend sent none", () => {
    expect(readClaimPayment({})).toBeNull();
    expect(readClaimPayment({ claim_submit_payment: null })).toBeNull();
    expect(readClaimPayment(null)).toBeNull();
  });
});
