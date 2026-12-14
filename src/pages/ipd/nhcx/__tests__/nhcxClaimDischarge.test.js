/**
 * Unit tests for claim-step IPD discharge gate helpers.
 */
const {
  pickIpdDischargeDate,
  pickIpdAdmittedOn,
  pickIpdDischargeReason,
  mapIpdDischargeReasonToDisposition,
  resolveIpdDischargeFromList,
  resolveIpdAdmittedOnFromList,
  claimIpdDischargeGate,
  dischargeFromProgress,
} = require("../integration/nhcxClaimDischarge");

describe("nhcxClaimDischarge helpers", () => {
  it("picks discharge date from common IPD fields", () => {
    expect(pickIpdDischargeDate({ dateOfDischarge: "2026-10-21" })).toBe("2026-10-21");
    expect(pickIpdDischargeDate({ dischargedAt: "2026-10-20T10:00:00Z" })).toBe("2026-10-20T10:00:00Z");
    expect(pickIpdDischargeDate({})).toBe("");
  });

  it("picks IPD admittedOn (not NHCX admissionDate)", () => {
    expect(pickIpdAdmittedOn({ admittedOn: "2026-10-15T03:08:00.000Z" })).toBe("2026-10-15T03:08:00.000Z");
    expect(pickIpdAdmittedOn({ admissionDate: "2026-10-22T00:00:00.000Z" })).toBe("");
  });

  it("resolves discharged patient from list by patient id", () => {
    const list = [
      {
        patientId: "165611",
        isDischarged: true,
        dateOfDischarge: "2026-10-21",
        dischargeNo: "D-1",
        admittedOn: "2026-10-15T03:08:00.000Z",
      },
    ];
    expect(resolveIpdDischargeFromList(list, "165611")).toEqual({
      known: true,
      isDischarged: true,
      dateOfDischarge: "2026-10-21",
      dischargedAt: "2026-10-21",
      admittedOn: "2026-10-15T03:08:00.000Z",
      dischargeReason: "",
    });
    expect(resolveIpdDischargeFromList([], "165611")).toEqual({
      known: true,
      isDischarged: false,
      dateOfDischarge: "",
      admittedOn: "",
      dischargeReason: "",
    });
    expect(resolveIpdAdmittedOnFromList(list, "165611")).toBe("2026-10-15T03:08:00.000Z");
  });

  it("picks and maps IPD Reason for Discharge to claim Disposition", () => {
    expect(pickIpdDischargeReason({
      dischargeDetails: { dischargeReason: "Leaving against medical advice" },
    })).toBe("Leaving against medical advice");
    expect(pickIpdDischargeReason({
      dischargeType: "Normal",
    })).toBe("Normal");
    expect(mapIpdDischargeReasonToDisposition("Normal discharge (live)")).toBe("home");
    expect(mapIpdDischargeReasonToDisposition("Normal")).toBe("home");
    expect(mapIpdDischargeReasonToDisposition("Recovered")).toBe("home");
    expect(mapIpdDischargeReasonToDisposition("Death")).toBe("death");
    expect(mapIpdDischargeReasonToDisposition("Leaving against medical advice")).toBe("LAMA");
    expect(mapIpdDischargeReasonToDisposition("Against Medical Advice")).toBe("LAMA");
    expect(mapIpdDischargeReasonToDisposition("Discharge against medical advice")).toBe("DAMA");
    expect(mapIpdDischargeReasonToDisposition("Leaving against medical advice", { unspecified: true })).toBe("LAMA");
    expect(mapIpdDischargeReasonToDisposition("Normal discharge (live)", {
      dischargeTypes: [{ code: "DTH", label: "Normal discharge (live)" }],
    })).toBe("home");
    expect(mapIpdDischargeReasonToDisposition("unknown reason")).toBe("");
  });

  it("includes dischargeReason from the IPD list row", () => {
    const list = [{
      patientId: "165611",
      isDischarged: true,
      dateOfDischarge: "2026-10-21",
      dischargeReason: "Death",
      admittedOn: "2026-10-15T03:08:00.000Z",
    }];
    expect(resolveIpdDischargeFromList(list, "165611").dischargeReason).toBe("Death");
  });

  it("blocks submit only when lookup known and not discharged", () => {
    expect(claimIpdDischargeGate({ skipGate: true, known: true, isDischarged: false }).blockSubmit).toBe(false);
    expect(claimIpdDischargeGate({ known: false, isDischarged: false }).blockSubmit).toBe(false);
    expect(claimIpdDischargeGate({ known: true, isDischarged: true }).blockSubmit).toBe(false);
    const blocked = claimIpdDischargeGate({ known: true, isDischarged: false });
    expect(blocked.blockSubmit).toBe(true);
    expect(blocked.message).toMatch(/discharged/i);
  });
});

describe("dischargeFromProgress", () => {
  it("reads the live flag and time from patientDetails", () => {
    expect(dischargeFromProgress({ is_discharged: 1, dischargedAt: "2026-10-27T19:07:30.361Z" })).toEqual({
      known: true,
      isDischarged: true,
      dateOfDischarge: "2026-10-27T19:07:30.361Z",
      dischargedAt: "2026-10-27T19:07:30.361Z",
    });
  });
  it("not discharged has no date", () => {
    expect(dischargeFromProgress({ is_discharged: 0, dischargedAt: "x" })).toEqual({
      known: true,
      isDischarged: false,
      dateOfDischarge: "",
      dischargedAt: "",
    });
  });
  it("reads a wrapped response and returns null without the flag", () => {
    expect(dischargeFromProgress({ data: { is_discharged: 1, dischargedAt: "t" } }).isDischarged).toBe(true);
    expect(dischargeFromProgress({})).toBeNull();
    expect(dischargeFromProgress(null)).toBeNull();
  });
  it("carries ipd_dischargeType when the case has one", () => {
    expect(dischargeFromProgress({ is_discharged: 1, ipd_dischargeType: "Regular" }).ipdDischargeType).toBe("Regular");
    expect(dischargeFromProgress({ is_discharged: 1, ipd_dischargeType: null })).not.toHaveProperty("ipdDischargeType");
  });
});

describe("IPD discharge type to claim Disposition", () => {
  const discharge_types = [
    { code: "DTH", label: "Normal discharge (live)" },
    { code: "DTM", label: "Death" },
    { code: "LAMA", label: "Leaving against medical advice" },
    { code: "DAMA", label: "Discharge against medical advice" },
  ];
  const map = (value, unspecified = false) => mapIpdDischargeReasonToDisposition(value, {
    dischargeTypes: discharge_types,
    unspecified,
  });

  it.each([
    ["Regular", "home", "DTH"],
    ["REGULAR", "home", "DTH"],
    ["Normal", "home", "DTH"],
    ["Daycare", "home", "DTH"],
    ["DAYCARE", "home", "DTH"],
    ["Death", "death", "DTM"],
    ["Death Summary", "death", "DTM"],
    ["LAMA", "LAMA", "LAMA"],
    ["DAMA", "DAMA", "DAMA"],
  ])("%s", (value, normal, unspecified) => {
    expect(map(value)).toBe(normal);
    expect(map(value, true)).toBe(unspecified);
  });

  it("leaves an unknown or empty type unselected", () => {
    expect(map("Custom")).toBe("");
    expect(map(undefined)).toBe("");
  });
});
