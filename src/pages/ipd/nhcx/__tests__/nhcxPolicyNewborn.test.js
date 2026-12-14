jest.mock("../api/nhcxClient", () => ({ NHCX_DUMMY_PAYER: false }));
const dayjs = require("dayjs");
const {
  policyUseBlock,
  policyPeriod,
  policyNumberFromPolicy,
  normalizePayerList,
  coverageFromResult,
  discoveryPoliciesFromResult,
  eligibilityResultPending,
  insurancePlanPending,
  insurancePlanEmpty,
  noPoliciesFound,
  pollUntil,
  resolveNhcxProviderId,
  walletLimitMessage,
} = require("../integration/nhcxPolicy");
const {
  newbornAdmissionError,
  admissionNewbornBody,
  wirePatientDob,
  birthProofError,
  wireBirthProof,
  twinEpisodeWarning,
  defaultBeneficiary,
  beneficiaryLabel,
  beneficiaryAdmissionFields,
  ageFromDob,
} = require("../integration/nhcxNewborn");
const { mapDashboardRow, metaFromProgress } = require("../integration/nhcxDashboardMap");

describe("NHCX policy selection", () => {
  it("blocks an inactive policy and a policy outside its benefit period", () => {
    expect(policyUseBlock({ status: "Inactive" })).toMatch(/Inactive/);
    expect(policyUseBlock({ status: "Active" })).toBe("");
    expect(policyUseBlock({
      status: "Active",
      benefitPeriod: { start: "2026-01-01", end: "2026-06-01" },
    }, "2026-08-01")).toMatch(/ended/);
    expect(policyPeriod({ startDate: "2026-01-02", endDate: "2026-12-31" })).toEqual({
      start: "2026-01-02",
      end: "2026-12-31",
    });
    expect(normalizePayerList([{ payerid: "1000003538@hcx", name: "PM-JAY" }])).toEqual([
      { id: "1000003538@hcx", name: "PM-JAY" },
    ]);
    expect(normalizePayerList([{ participantcode: "1518@hcx", participantname: "SHA HP" }])).toEqual([
      { id: "1518@hcx", name: "SHA HP" },
    ]);
    expect(policyNumberFromPolicy({
      productid: "100217",
      productname: "PMJAY for Himachal",
    })).toBe("100217");
    expect(policyNumberFromPolicy({ policy_number: "PMJAY/TR/S/G" })).toBe("PMJAY/TR/S/G");
    expect(policyNumberFromPolicy({ productname: "PMJAY/HP/S/G" })).toBe("PMJAY/HP/S/G");
    expect(resolveNhcxProviderId({ hfrId: "HFR-1" }, "SBX_000497")).toBe("HFR-1");
    expect(resolveNhcxProviderId({}, "SBX_000497")).toBe("SBX_000497");
  });

  it("treats NHCX-1016 from get-policies as none found, not a failure", () => {
    const noScheme = {
      response: {
        status: 400,
        data: {
          statusCode: 400,
          error: "Bad Request",
          message: "NHCX-1016: No policies found for given beneficiary MemberId: SBXSTG999.",
        },
      },
    };
    expect(noPoliciesFound(noScheme)).toBe(true);
    /* Same shape for the other identifier types. */
    expect(noPoliciesFound({
      response: { status: 400, data: { message: "NHCX-1016: No policies found for given beneficiary AbhaNumber: 91560876717185." } },
    })).toBe(true);
    /* Anything else stays a real error so the message still surfaces. */
    expect(noPoliciesFound({ response: { status: 400, data: { message: "NHCX-1021: Invalid identifier" } } })).toBe(false);
    expect(noPoliciesFound({ response: { status: 401, data: { message: "Unauthorized" } } })).toBe(false);
    expect(noPoliciesFound({ response: { status: 500, data: { message: "No policies found" } } })).toBe(false);
    expect(noPoliciesFound(null)).toBe(false);
  });

  it("classifies insurance-plan pending vs empty and polls until ready", async () => {
    expect(insurancePlanPending({
      response: { status: 404, data: { message: "Insurance plan response not received yet" } },
    })).toBe(true);
    expect(insurancePlanEmpty({
      response: { status: 404, data: { message: "Insurance plan not found in payer response" } },
    })).toBe(true);
    expect(insurancePlanPending({
      response: { status: 404, data: { message: "Insurance plan not found in payer response" } },
    })).toBe(false);
    expect(discoveryPoliciesFromResult({
      policies: [{ policy_number: "PMJAY/HP/S/G", policy_active: true }],
    })[0].policy_number).toBe("PMJAY/HP/S/G");
    let n = 0;
    const value = await pollUntil({
      attempt: async () => {
        n += 1;
        if (n < 2) {
          const err = new Error("Coverage eligibility response not received yet");
          err.response = { status: 404, data: { message: err.message } };
          throw err;
        }
        return { ok: true };
      },
      isPending: eligibilityResultPending,
      intervalMs: 1,
      maxMs: 1000,
    });
    expect(value).toEqual({ ok: true });
    expect(n).toBe(2);
  });
});

describe("NHCX newborn admission", () => {
  it("requires the child fields and sends them only for a newborn case", () => {
    expect(newbornAdmissionError({ is_newborn: true, child_index: 1 })).toMatch(/name/);
    expect(newbornAdmissionError({
      is_newborn: true,
      child_name: "Baby",
      child_gender: "female",
      child_dob: "2026-12-01",
      child_index: 1,
    }, { format: () => "2026-08-01" })).toMatch(/future/);
    const input = {
      is_newborn: true,
      child_name: " Baby ",
      child_gender: "Male",
      child_dob: "2026-08-01",
      child_index: 2,
    };
    expect(newbornAdmissionError(input, { format: () => "2026-08-14" })).toBe("");
    expect(admissionNewbornBody(input)).toEqual({
      is_newborn: true,
      child_name: "Baby",
      child_gender: "male",
      child_dob: "2026-08-01",
      child_index: 2,
    });
    expect(admissionNewbornBody({})).toBeNull();
    expect(wirePatientDob({ dateOfBirth: "2020-01-15" })).toBe("2020-01-15");
  });

  it("requires a birth proof and warns when the same baby already has an open case", () => {
    expect(birthProofError({})).toMatch(/BCF/);
    expect(wireBirthProof({ code: "BCF", url: "file.pdf", fileName: "bc.pdf" })).toEqual({
      code: "BCF",
      url: "file.pdf",
      fileName: "bc.pdf",
    });
    const open = { patientId: "B1", newborn: true, overall_status: "in_progress" };
    expect(twinEpisodeWarning({ childId: "B1", episodes: [open] })).toMatch(/already has an open/);
    /* Twin = a different baby id */
    expect(twinEpisodeWarning({ childId: "B2", episodes: [open] })).toBe("");
    expect(twinEpisodeWarning({ childId: "B1", episodes: [{ ...open, overall_status: "completed" }] })).toBe("");
    expect(twinEpisodeWarning({ childId: "B1", episodes: [{ ...open, is_delete: 1 }] })).toBe("");
  });
});

describe("NHCX linked newborn (tbl_patient_relation)", () => {
  const np = {
    is_newborn: true,
    child: { patient_unique_id: "100245", name: "Baby of Pooja Devi", gender: "male", dob: "2026-10-20", birth_order: 1 },
    parents: [
      { patient_unique_id: "100101", relation: "mother", name: "Pooja Devi", gender: "female", dob: "1998-05-15", mobile: "98" },
      { patient_unique_id: "100102", relation: "father", name: "Ramesh Kumar", gender: "male", dob: "1995-02-10", mobile: "97" },
    ],
    last_beneficiary: null,
  };

  it("sends only the parent link and needs a relation", () => {
    const input = { is_newborn: true, parent_patient_unique_id: 100101, parent_relation: "mother" };
    expect(newbornAdmissionError(input)).toBe("");
    expect(admissionNewbornBody(input)).toEqual({ is_newborn: true, parent_patient_unique_id: "100101", parent_relation: "mother" });
    expect(newbornAdmissionError({ ...input, parent_relation: "" })).toMatch(/beneficiary/);
  });

  it("legacy newborn meta (child fields + null parent) still sends the typed body", () => {
    expect(admissionNewbornBody({
      is_newborn: true,
      child_name: "Baby",
      child_gender: "male",
      child_dob: "2026-08-01",
      child_index: 1,
      parent_patient_unique_id: null,
      parent_relation: null,
    })).toEqual({ is_newborn: true, child_name: "Baby", child_gender: "male", child_dob: "2026-08-01", child_index: 1 });
  });

  it("defaults to the last case's parent, else the mother", () => {
    expect(defaultBeneficiary(np).patient_unique_id).toBe("100101");
    expect(defaultBeneficiary({ ...np, last_beneficiary: { parent_patient_unique_id: "100102" } }).patient_unique_id).toBe("100102");
    /* Last parent no longer linked -> mother */
    expect(defaultBeneficiary({ ...np, last_beneficiary: { parent_patient_unique_id: "999" } }).patient_unique_id).toBe("100101");
    expect(defaultBeneficiary({ parents: [] })).toBeNull();
  });

  it("labels and admission identity come from the beneficiary parent", () => {
    expect(beneficiaryLabel({ parent_relation: "mother" }, "Pooja Devi")).toBe("Beneficiary: Pooja Devi (Mother)");
    expect(beneficiaryLabel({ parent_relation: null }, "Pooja Devi")).toBe("Beneficiary: Pooja Devi");
    expect(ageFromDob("1998-05-15", dayjs("2026-10-29"))).toBe(28);
    expect(beneficiaryAdmissionFields(np.parents[0])).toMatchObject({
      patientName: "Pooja Devi",
      mobile: "98",
      gender: "female",
      dob: "1998-05-15",
    });
  });

  it("dashboard row shows the baby, the parent as beneficiary", () => {
    const row = mapDashboardRow({
      unique_id: "E1",
      patient_unique_id: "100245",
      patientName: "Pooja Devi",
      newborn: { is_newborn: true, child_name: "Baby of Pooja Devi", child_index: 1, parent_patient_unique_id: "100101", parent_relation: "mother" },
    });
    expect(row).toMatchObject({
      patientName: "Baby of Pooja Devi",
      beneficiaryName: "Pooja Devi",
      relation: "Child of mother",
      newborn: true,
      newbornParentId: "100101",
    });
    const normal = mapDashboardRow({ unique_id: "E2", patient_unique_id: "1", patientName: "Ravi" });
    expect(normal).toMatchObject({ patientName: "Ravi", beneficiaryName: null, relation: "Self", newbornParentId: null });
    expect(metaFromProgress({
      patientName: "Pooja Devi",
      newborn: { is_newborn: true, child_name: "Baby of Pooja Devi", parent_relation: "mother" },
    }).beneficiaryName).toBe("Pooja Devi");
    expect(metaFromProgress({ patientName: "Ravi" }).beneficiaryName).toBeUndefined();
  });

  it("reads policy_active and treats an unknown wallet as not over the limit", () => {
    expect(coverageFromResult({
      policy_active: false,
      message: "Policy Inactive / Expired. Beneficiary is not eligible.",
      start_date: "2025-01-01",
      end_date: "2025-12-31",
    }).active).toBe(false);
    expect(coverageFromResult({ policy_active: true, plan_name: "PMJAY", sum_insured: "1000" })).toMatchObject({
      active: true,
      planName: "PMJAY",
      sumInsured: "1000",
    });
    expect(eligibilityResultPending({ response: { status: 404, data: { message: "Coverage eligibility response not received yet" } } })).toBe(true);
    expect(walletLimitMessage({ packages_within_wallet: null })).toBe("");
    expect(walletLimitMessage({ packages_within_wallet: false, wallet_message: "Over wallet" })).toBe("Over wallet");
  });
});