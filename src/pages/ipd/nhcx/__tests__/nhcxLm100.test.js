const dayjs = require("dayjs");
const {
  isLm100Case, readLm100Rules, lm100Days, newLm100Stay, lm100Total, lm100Error, wireLm100, restoreLm100,
  pruneLm100Tiers, lm100ClaimFields,
} = require("../integration/nhcxLm100");

const options = [
  { code: "STRAT006a", name: "Routine Ward", amount: 1500 },
  { code: "STRAT006c", name: "ICU", amount: 3600 },
];
const at = (s) => dayjs(s);

describe("NHCX LM100", () => {
  it("applies only to LAMA / DAMA before surgery", () => {
    expect(isLm100Case("LAMA", "Before surgery")).toBe(true);
    expect(isLm100Case("DAMA", "Before surgery")).toBe(true);
    expect(isLm100Case("LAMA", "After surgery")).toBe(false);
    expect(isLm100Case("DTH", "Before surgery")).toBe(false);
  });

  it("reads tiers and the multi-stay flag from the rules", () => {
    const r = readLm100Rules({ lama_before_surgery: { lm100: { stratification_options: options, allow_multiple_stays: true } } });
    expect(r.options).toHaveLength(2);
    expect(r.allowMultiple).toBe(true);
    expect(readLm100Rules({}).present).toBe(false);
    expect(readLm100Rules({ lama_before_surgery: { lm100: { stratification_options: options } } }).allowMultiple).toBe(false);
  });

  it("rounds days up with a minimum of one", () => {
    expect(lm100Days(at("2026-10-09T12:00"), at("2026-10-12T12:00"))).toBe(3);
    expect(lm100Days(at("2026-10-09T10:30"), at("2026-10-09T17:00"))).toBe(1);
    expect(lm100Days(at("2026-10-09T12:00"), at("2026-10-12T12:01"))).toBe(4);
    expect(lm100Days(at("2026-10-12T12:00"), at("2026-10-09T12:00"))).toBe(0);
  });

  it("totals rate x days across stays", () => {
    const stays = [
      newLm100Stay({ code: "STRAT006a", start: at("2026-10-16T05:00"), end: at("2026-10-17T10:00"), days: 1 }),
      newLm100Stay({ code: "STRAT006a", start: at("2026-10-17T10:00"), end: at("2026-10-19T05:00"), days: 2 }),
    ];
    expect(lm100Total(stays, options)).toBe(4500);
    expect(lm100ClaimFields(stays, options)).toEqual({ finalBillAmount: 4500, actualLengthOfStayDays: 3 });
  });

  it("validates tier, period, days, window, overlap and the multi-stay gate", () => {
    const admissionAt = at("2026-10-09T10:00");
    const dischargeAt = at("2026-10-12T12:00");
    const ok = newLm100Stay({ code: "STRAT006a", start: at("2026-10-09T12:00"), end: at("2026-10-12T12:00"), days: 3 });
    const base = { options, admissionAt, dischargeAt, allowMultiple: true };
    expect(lm100Error({ ...base, stays: [ok] })).toBe("");
    expect(lm100Error({ ...base, stays: [{ ...ok, code: "" }] })).toMatch(/ward tier/);
    expect(lm100Error({ ...base, stays: [{ ...ok, days: 4 }] })).toMatch(/between 1 and 3/);
    expect(lm100Error({ ...base, stays: [{ ...ok, start: at("2026-10-08T12:00") }] })).toMatch(/before admission/);
    expect(lm100Error({ ...base, stays: [{ ...ok, end: at("2026-10-13T12:00") }] })).toMatch(/after discharge/);
    expect(lm100Error({ ...base, stays: [ok, { ...ok, key: "b" }] })).toMatch(/overlap/);
    expect(lm100Error({ ...base, allowMultiple: false, stays: [ok, { ...ok, key: "b" }] })).toMatch(/Only one/);
    expect(lm100Error({ ...base, options: [], stays: [ok] })).toMatch(/not available/);
  });

  it("sends the flat contract for one stay and stays[] for several", () => {
    const a = newLm100Stay({ code: "STRAT006a", start: at("2026-10-09T12:00"), end: at("2026-10-12T12:00"), days: 3 });
    const b = newLm100Stay({ code: "STRAT006c", start: at("2026-10-12T12:00"), end: at("2026-10-13T12:00"), days: 1 });
    const one = wireLm100([a]);
    expect(one.stratification).toEqual({ code: "STRAT006a" });
    expect(one.days).toBe(3);
    expect(one.stays).toBeUndefined();
    expect(wireLm100([a, b]).stays).toHaveLength(2);
    expect(wireLm100([])).toBeNull();
  });

  it("restores a saved draft and clears tiers the plan dropped", () => {
    const saved = { stratification: { code: "GONE" }, startDate: "2026-10-09T12:00:00.000+05:30", endDate: "2026-10-12T12:00:00.000+05:30", days: 3 };
    const rows = pruneLm100Tiers(restoreLm100(saved), options);
    expect(rows).toHaveLength(1);
    expect(rows[0].code).toBe("");
    expect(rows[0].days).toBe(3);
    expect(restoreLm100({ stays: [saved, saved] })).toHaveLength(2);
  });
});
