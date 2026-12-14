const {
  claimDateError,
  claimServicePackages,
  claimServicePeriodError,
  packageClaimReasons,
} = require("../integration/nhcxHelpers");

describe("NHCX claim dates", () => {
  const now = "2026-08-10T12:00:00.000+05:30";

  it("blocks a future discharge or surgery, and a discharge before admission", () => {
    expect(claimDateError({
      dischargeAt: "2026-08-11T09:00:00.000+05:30",
      now,
    })).toMatch(/future/);
    expect(claimDateError({
      admissionAt: "2026-08-08T09:00:00.000+05:30",
      dischargeAt: "2026-08-07T09:00:00.000+05:30",
      now,
    })).toMatch(/before admission/);
    expect(claimDateError({
      admissionAt: "2026-08-01T09:00:00.000+05:30",
      dischargeAt: "2026-08-09T09:00:00.000+05:30",
      surgeryAt: "2026-08-10T09:00:00.000+05:30",
      now,
    })).toMatch(/after discharge/);
    expect(claimDateError({
      admissionAt: "2026-08-01T09:00:00.000+05:30",
      dischargeAt: "2026-08-09T09:00:00.000+05:30",
      surgeryAt: "2026-08-04T09:00:00.000+05:30",
      now,
    })).toBe("");
  });

  it("sends a service period only when the claim has more than one package", () => {
    const packages = [{ package_code: "MG001A" }, { package_code: "MG002A" }];
    expect(claimServicePackages([{ package_code: "MG001A" }], "2026-08-01", "2026-08-04")).toEqual([]);
    expect(claimServicePackages(packages, "2026-08-01T10:00:00.000+05:30", "2026-08-04T10:00:00.000+05:30")).toEqual([
      {
        package_code: "MG001A",
        serviced_start: "2026-08-01T10:00:00.000+05:30",
        serviced_end: "2026-08-04T10:00:00.000+05:30",
      },
      {
        package_code: "MG002A",
        serviced_start: "2026-08-01T10:00:00.000+05:30",
        serviced_end: "2026-08-04T10:00:00.000+05:30",
      },
    ]);
    expect(claimServicePeriodError(packages, null, null)).toMatch(/service period/);
    expect(claimServicePeriodError([{ package_code: "MG001A" }], null, null)).toBe("");
  });

  it("reads a rejection reason from the package when the claim has one", () => {
    expect(packageClaimReasons({
      packages: [{ package_code: "MG001A", reason: "Implant invoice missing" }],
    })).toEqual(["MG001A: Implant invoice missing"]);
  });

  it("labels a cancelled package as replaced and tolerates a null package code", () => {
    expect(packageClaimReasons({ packages: [
      { package_code: "SG017B", status: "cancelled", reason: "x" },
      { package_code: null, status: "cancelled" },
      { package_code: "LM100", status: "approved", reason: "ok" },
    ] })).toEqual([
      "SG017B: Replaced by LM100",
      "Pre-authorized package (cancelled): Replaced by LM100",
      "LM100: ok",
    ]);
  });
});
