const {
  isBlockedPackageCode,
  isUnspecifiedPackage,
  specialtyCategoryCode,
  unspecifiedAmountError,
  wirePackageSelection,
  wirePreAuthPackage,
  withUnspecifiedPreauthFallback,
  normalizeClaimRequirements,
  keepPresentDocs,
  keepPresentAnswers,
  keepClaimRequirementAnswers,
  unspecifiedDispositionKey,
  claimDischargeCode,
  suggestedDischargeStage,
  claimQuestionnaireError,
} = require("../integration/nhcxUnspecified");

describe("unspecified package", () => {
  it("recognises the flag and an XXU100 code, and never offers US001A", () => {
    expect(isUnspecifiedPackage({ package_code: "MG004A", unspecified: true })).toBe(true);
    expect(isUnspecifiedPackage({ package_code: "SGU100" })).toBe(true);
    expect(isUnspecifiedPackage({ package_code: "MG004A" })).toBe(false);
    expect(isBlockedPackageCode("US001A")).toBe(true);
    expect(isBlockedPackageCode("SGU100")).toBe(false);
  });

  it("sends the specialty and leaves stratification off the unspecified package", () => {
    expect(specialtyCategoryCode({ package_code: "SGU100", category_code: "US" })).toBe("SG");
    expect(wirePackageSelection({
      package_code: "SGU100",
      category_code: "US",
      unspecified: true,
      stratification_allowed: "Y",
      stratification_details: { code: "STRAT", amount: 1 },
    })).toEqual({ package_code: "SGU100", category_code: "SG" });
    expect(wirePreAuthPackage({
      package_code: "SGU100",
      category_code: "US",
      unspecified: true,
      documents: [{ code: "MAND1045", url: "file.pdf" }],
    }, { procedureName: "Laparoscopic excision", proposedAmount: 10000 })).toEqual({
      package_code: "SGU100",
      category_code: "SG",
      proposed_amount: 10000,
      procedures: [{ display: "Laparoscopic excision", category: "Procedure" }],
      documents: [{ code: "MAND1045", url: "file.pdf" }],
    });
    expect(unspecifiedAmountError(0)).toMatch(/greater than 0/);
    expect(unspecifiedAmountError(10000000)).toMatch(/9,999,999/);
    expect(unspecifiedAmountError(10000)).toBe("");
  });

  it("uses the fixed pre-auth list only when the eligibility result is empty", () => {
    const filled = withUnspecifiedPreauthFallback({
      mandatoryDocuments: [{ code: "MAND0001", name: "Notes" }],
      questionnaires: [{ id: "1" }],
    }, true);
    expect(filled.mandatoryDocuments).toEqual([{ code: "MAND0001", name: "Notes" }]);
    const empty = withUnspecifiedPreauthFallback({ mandatoryDocuments: [], questionnaires: [] }, true);
    expect(empty.mandatoryDocuments[0].code).toBe("MAND1045");
    expect(empty.questionnaires[0].id).toBe("106329");
    expect(withUnspecifiedPreauthFallback({ mandatoryDocuments: [], questionnaires: [] }, false).mandatoryDocuments).toEqual([]);
  });

  it("keeps uploads that are still on the new discharge requirements", () => {
    expect(unspecifiedDispositionKey("DTH")).toBe("DTH");
    expect(unspecifiedDispositionKey("home")).toBe("");
    const next = normalizeClaimRequirements({
      discharge_type: "DTH",
      unspecified: true,
      documents: [{ package_code: "SGU100", code: "MAND0368", name: "Discharge summary", required: true }],
      questionnaires: [{
        questionnaire_id: "106295",
        questionnaire_url: "https://payer.gov.in/policy/questionnaire/106295",
        title: "Live Discharge",
        scope: "case",
        items: [{ link_id: "9598095", question: "Photo", type: "attachment" }],
      }],
      discharge_consent: { questionnaire_id: "100466", link_id: "135477", text: "MS declaration" },
      rules: { max_claim_amount: 10000, surgery_date_required: true },
    });
    expect(next.documents[0].package_code).toBe("SGU100");
    expect(next.questionnaires[0].scope).toBe("case");
    expect(next.rules.max_claim_amount).toBe(10000);
    expect(keepPresentDocs({ MAND0368: { url: "a" }, ADN: { url: "b" } }, next.documents)).toEqual({
      MAND0368: { url: "a" },
    });
    expect(keepPresentAnswers({
      106295: { 9598095: { url: "photo" }, 9598094: "gone" },
      100005: { 100096: "old" },
    }, next.questionnaires)).toEqual({
      106295: { 9598095: { url: "photo" } },
    });
    // Claim requirements prune discharge forms but keep pre-auth questionnaire bags.
    expect(keepClaimRequirementAnswers({
      106295: { 9598095: { url: "photo" }, 9598094: "gone" },
      100005: { 100096: "from-preauth" },
    }, next.questionnaires)).toEqual({
      106295: { 9598095: { url: "photo" } },
      100005: { 100096: "from-preauth" },
    });
  });

  it("requires the death questionnaire before a DTM claim", () => {
    expect(claimDischargeCode("death")).toBe("DTM");
    expect(suggestedDischargeStage([], "Death on table with incision")).toBe("During surgery");
    expect(claimQuestionnaireError({ dispositionCode: "DTM", questionnaires: [] })).toMatch(/100025/);
    expect(claimQuestionnaireError({
      dispositionCode: "LAMA",
      questionnaires: [{
        id: "100136",
        items: [{ link_id: "1", question: "LAMA Date", type: "date", required: true }],
      }],
      answers: {},
    })).toMatch(/LAMA Date is mandatory/);
  });
});
