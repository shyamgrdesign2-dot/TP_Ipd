const { packageRuleSnapshot } = require("../integration/nhcxPackageRules");
const {
  cycleCalendarDate,
  cycleSessionError,
  cycleBioIsToday,
  cycleWire,
  cyclicClaimBlockers,
  cyclicClaimError,
  cyclicClaimReady,
  cyclicPackages,
  cyclesStepReady,
  isCyclicPackage,
  maxCyclesAllowed,
  readCyclicSessionStep,
} = require("../integration/nhcxCyclic");

const dialysis = {
  package_code: "MG072D",
  condition: { cyclic_procedure: "Y", max_cycles_allowed: "6" },
};

describe("NHCX cyclic visits", () => {
  it("reads the cyclic flag without putting visits on the claim", () => {
    expect(isCyclicPackage(dialysis)).toBe(true);
    expect(isCyclicPackage({ package_code: "MG001A" })).toBe(false);
    expect(maxCyclesAllowed(dialysis)).toBe(6);
    expect(packageRuleSnapshot(dialysis)).toEqual({
      cyclic_procedure: "Y",
      max_cycles_allowed: "6",
    });
    expect(cyclicPackages(
      [{ package_code: "MG072D" }],
      [dialysis],
      {},
    )[0].package_code).toBe("MG072D");
    expect(cycleWire("2026-09-01", "09:00")).toBe("2026-09-01T09:00:00+05:30");
    expect(cycleCalendarDate("2026-09-01T00:30:00+05:30")).toBe("2026-09-01");
  });

  it("rejects a visit that the save API would reject", () => {
    const base = {
      packageCode: "MG072D",
      sessions: [],
      maxCycles: 6,
      admissionAt: "2026-09-01T08:00:00+05:30",
      dischargeAt: "2026-09-03T18:00:00+05:30",
      now: "2026-09-02T12:00:00+05:30",
    };
    expect(cycleSessionError({
      ...base,
      startTime: "2026-09-02T09:00:00+05:30",
      endTime: "2026-09-03T13:00:00+05:30",
    })).toMatch(/same day/);
    expect(cycleSessionError({
      ...base,
      startTime: "2026-09-02T09:00:00+05:30",
      endTime: "2026-09-02T08:00:00+05:30",
    })).toMatch(/after the start/);
    expect(cycleSessionError({
      ...base,
      startTime: "2026-09-02T09:00:00+05:30",
      endTime: "2026-09-02T11:00:00+05:30",
    })).toBe("");
    expect(cycleSessionError({
      ...base,
      startTime: "2026-09-02T09:00:00+05:30",
      endTime: "2026-09-02T12:00:00+05:30",
    })).toBe("");
    expect(cycleSessionError({
      ...base,
      startTime: "2026-09-02T15:00:00+05:30",
      endTime: "2026-09-02T16:00:00+05:30",
    })).toMatch(/future/);
    expect(cycleSessionError({
      ...base,
      startTime: "2026-08-31T09:00:00+05:30",
      endTime: "2026-08-31T13:00:00+05:30",
    })).toMatch(/outside/);
    expect(cycleSessionError({
      ...base,
      maxCycles: 1,
      sessions: [{ session_date: "2026-09-01" }],
      startTime: "2026-09-02T09:00:00+05:30",
      endTime: "2026-09-02T13:00:00+05:30",
    })).toMatch(/at most 1/);
    expect(cycleSessionError({
      ...base,
      maxCycles: 1,
      sessions: [{ session_date: "2026-09-02" }],
      startTime: "2026-09-02T09:00:00+05:30",
      endTime: "2026-09-02T13:00:00+05:30",
    })).toMatch(/Only one cycle per day/);
    expect(cycleSessionError({
      ...base,
      startTime: "2026-09-02T09:00:00+05:30",
      requireEnd: false,
    })).toBe("");
  });

  it("blocks a cyclic claim until the saved visits fit the stay", () => {
    const packages = [dialysis];
    expect(cyclicClaimError({ packages, sessionsByCode: {} })).toMatch(/Load the cycles/);
    expect(cyclicClaimError({
      packages,
      sessionsByCode: { MG072D: { loaded: true, sessions: [], maxCycles: 6 } },
    })).toMatch(/at least one cycle/);
    expect(cyclicClaimError({
      packages,
      sessionsByCode: {
        MG072D: {
          loaded: true,
          sessions: [{ session_date: "2026-09-01", start_time: "2026-09-01T09:00:00+05:30", status: "in_progress" }],
          maxCycles: 6,
        },
      },
    })).toMatch(/still open/);
    expect(cyclicClaimError({
      packages,
      admissionAt: "2026-09-02T08:00:00+05:30",
      dischargeAt: "2026-09-04T18:00:00+05:30",
      sessionsByCode: {
        MG072D: {
          loaded: true,
          sessions: [{ session_date: "2026-09-01", end_time: "2026-09-01T13:00:00+05:30" }],
          maxCycles: 6,
        },
      },
    })).toMatch(/outside/);
    expect(cyclicClaimError({
      packages,
      admissionAt: "2026-09-01T08:00:00+05:30",
      dischargeAt: "2026-09-04T18:00:00+05:30",
      sessionsByCode: {
        MG072D: {
          loaded: true,
          maxCycles: 6,
          sessions: [{
            session_date: "2026-09-01",
            start_time: "2026-09-01T09:00:00+05:30",
            end_time: "2026-09-01T13:00:00+05:30",
          }],
        },
      },
    })).toBe("");
    expect(cyclicClaimError({ packages: [{ package_code: "MG001A" }] })).toBe("");
  });

  it("prefers patientDetails claim_ready and blockers", () => {
    const step = {
      is_cyclic: true,
      status: "in_progress",
      packages: [{
        package_code: "MG072D",
        claim_ready: false,
        blockers: ["Cycle on 2026-09-01 of MG072D still open - add end_time before claim"],
      }],
    };
    expect(readCyclicSessionStep({ steps: { cyclic_session: step } })).toEqual(step);
    expect(cyclicClaimReady(step)).toBe(false);
    expect(cyclicClaimBlockers(step)[0]).toMatch(/still open/);
    expect(cyclicClaimError({ cyclicStep: step })).toMatch(/still open/);
    expect(cyclesStepReady({ cyclicStep: step })).toBe(false);
    expect(cyclicClaimReady({
      is_cyclic: true,
      packages: [{ package_code: "MG072D", claim_ready: true }],
    })).toBe(true);
    expect(readCyclicSessionStep({ steps: { cyclic_session: {} } })).toBe(null);
  });

  it("accepts only a biometric scanned today (IST)", () => {
    const now = new Date("2026-10-27T03:00:00+05:30");
    expect(cycleBioIsToday({ verified: true, verified_at: "2026-10-26T18:15:31.399Z" }, now)).toBe(false);
    expect(cycleBioIsToday({ verified: true, verified_at: "2026-10-26T19:00:00.000Z" }, now)).toBe(true);
    expect(cycleBioIsToday({ verified: false, verified_at: "2026-10-27T01:00:00Z" }, now)).toBe(false);
    expect(cycleBioIsToday(null, now)).toBe(false);
  });
});

describe("cycles asked on a cyclic package", () => {
  const { cycleCount, cycleInputRange, cyclesOfRow, withCycles } = require("../integration/nhcxCyclic");
  const dialysis = { package_code: "MG072D", condition: { cyclic_procedure: "Y", max_cycles_allowed: "6" } };

  it("keeps the typed cycles between 1 and the plan maximum", () => {
    expect(cycleCount(3, 6)).toBe(3);
    expect(cycleCount(9, 6)).toBe(6);
    expect(cycleCount(0, 6)).toBe(1);
    expect(cycleCount(null, 6)).toBe(1);
    expect(cycleCount(2.7, null)).toBe(2);
  });

  it("sends cycles only for a cyclic package", () => {
    expect(withCycles({ package_code: "MG072D" }, { ...dialysis, cycles: 3 })).toEqual({ package_code: "MG072D", cycles: 3 });
    expect(withCycles({ package_code: "MG072D" }, dialysis)).toEqual({ package_code: "MG072D", cycles: 1 });
    expect(withCycles({ package_code: "SB001A" }, { package_code: "SB001A", cycles: 3 })).toEqual({ package_code: "SB001A" });
    expect(cyclesOfRow({ cycles: 4 })).toBe(4);
  });

  it("an approved package cannot go below its approved cycles", () => {
    expect(cycleInputRange({ approved_cycles: 3, max_cycles_allowed: 6 })).toEqual({ min: 3, max: 6 });
    expect(cycleInputRange({ approved_cycles: null, max_cycles_allowed: 6 })).toEqual({ min: 1, max: 6 });
    expect(cycleInputRange({})).toEqual({ min: 1, max: null });
  });
});

describe("cycles step lists only approved cyclic packages", () => {
  const { approvedCyclicPackages } = require("../integration/nhcxCyclic");
  const mg = { package_code: "MG072C", condition: { cyclic_procedure: "Y" } };
  const er = { package_code: "ER003A", condition: { cyclic_procedure: "Y" } };

  it("uses the pre-auth page statuses when known", () => {
    const packageStatuses = [
      { package_code: "MG072C", package_status: "approved" },
      { package_code: "ER003A", package_status: "rejected" },
    ];
    expect(approvedCyclicPackages([mg, er], { packageStatuses }).map((p) => p.package_code)).toEqual(["MG072C"]);
  });

  it("falls back to the cycles step packages, else leaves the list", () => {
    const cyclicStep = { is_cyclic: true, packages: [{ package_code: "MG072C" }] };
    expect(approvedCyclicPackages([mg, er], { cyclicStep }).map((p) => p.package_code)).toEqual(["MG072C"]);
    expect(approvedCyclicPackages([mg, er]).map((p) => p.package_code)).toEqual(["MG072C", "ER003A"]);
  });
});

describe("NHCX two cyclic packages, one without cycles", () => {
  const er = { package_code: "ER003A", condition: { cyclic_procedure: "Y", max_cycles_allowed: "5" } };
  const done = [{ session_date: "2026-11-25", start_time: "2026-11-25T12:00:00+05:30", end_time: "2026-11-25T12:40:00+05:30" }];

  it("server step: the package with no cycle does not block the claim", () => {
    const step = {
      is_cyclic: true,
      packages: [
        { package_code: "MG072D", total_cycles: 1, claim_ready: true, blockers: [] },
        // older backend: still lists it as a blocker
        { package_code: "ER003A", total_cycles: 0, claim_ready: false, blockers: ["Cyclic package ER003A: no cycle (session) added"] },
      ],
    };
    expect(cyclicClaimReady(step)).toBe(true);
    expect(cyclicClaimBlockers(step)).toEqual([]);
    expect(cyclicClaimError({ cyclicStep: step })).toBe("");
    expect(cyclesStepReady({ cyclicStep: step })).toBe(true);
  });

  it("server step: no cycle anywhere still blocks", () => {
    const step = {
      is_cyclic: true,
      packages: [
        { package_code: "MG072D", total_cycles: 0, claim_ready: false, blockers: ["no cycle MG072D"] },
        { package_code: "ER003A", total_cycles: 0, claim_ready: false, blockers: ["no cycle ER003A"] },
      ],
    };
    expect(cyclicClaimReady(step)).toBe(false);
    expect(cyclicClaimBlockers(step)).toEqual(["no cycle MG072D", "no cycle ER003A"]);
  });

  it("server step: left_out_of_claim from the backend is honoured", () => {
    const step = { is_cyclic: true, packages: [{ package_code: "MG072D", total_cycles: 0, claim_ready: true, left_out_of_claim: true, blockers: [] }] };
    expect(cyclicClaimReady(step)).toBe(true);
  });

  it("local fallback: one package with finished cycles is enough", () => {
    const sessionsByCode = { MG072D: { loaded: true, sessions: done }, ER003A: { loaded: true, sessions: [] } };
    expect(cyclicClaimError({ packages: [dialysis, er], sessionsByCode })).toBe("");
    expect(cyclesStepReady({ packages: [dialysis, er], sessionsByCode })).toBe(true);
    const none = { MG072D: { loaded: true, sessions: [] }, ER003A: { loaded: true, sessions: [] } };
    expect(cyclicClaimError({ packages: [dialysis, er], sessionsByCode: none })).toMatch(/Add at least one cycle for MG072D/);
    expect(cyclesStepReady({ packages: [dialysis, er], sessionsByCode: none })).toBe(false);
  });

  it("an open cycle still blocks", () => {
    const open = { MG072D: { loaded: true, sessions: [{ session_date: "2026-11-25", start_time: "2026-11-25T12:00:00+05:30" }] }, ER003A: { loaded: true, sessions: [] } };
    expect(cyclicClaimError({ packages: [dialysis, er], sessionsByCode: open })).toMatch(/still open/);
  });
});

describe("NHCX claim closed by the payer", () => {
  const { normalizeOutcome, OUTCOME } = require("../integration/nhcxStatus");
  it("reads closed as a decision (not awaiting the payer), so the claim can be sent again", () => {
    expect(normalizeOutcome("closed", "claim")).toBe(OUTCOME.REJECTED);
    expect(normalizeOutcome("in_process", "claim")).toBe(OUTCOME.PENDING);
    expect(normalizeOutcome("approved", "claim")).toBe(OUTCOME.SETTLED);
  });
});
