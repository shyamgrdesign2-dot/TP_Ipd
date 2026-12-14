const {
  packageCombineError,
  packageCartError,
  packageRuleSnapshot,
  packageConditionEntries,
  reservedPackageNote,
  approvalNotRequiredNote,
  enhancementHidden,
  enhancementBlocked,
  procedureKind,
  parentProcedureCodes,
  findParentPackageSuggestions,
  parentMissingError,
  childrenDependingOnParent,
  implantReviewError,
  implantLiveTotal,
  implantCountLimit,
  implantSectionVisible,
  wireImplantLines,
  dischargeSettlementEstimate,
  IMPLANT_LIMIT_ERROR,
  STANDALONE_PACKAGE_ERROR,
  ONE_CONSERVATIVE_ERROR,
  CONSERVATIVE_MEDICAL_ERROR,
  MEDICAL_ENHANCEMENT_ERROR,
  PREVIOUS_ENHANCEMENT_BLOCKED_ERROR,
} = require("../integration/nhcxPackageRules");

const pkg = (code, condition, extra = {}) => ({ package_code: code, condition, ...extra });

describe("NHCX package rules", () => {
  it("blocks a standalone package from sharing the cart", () => {
    const standalone = pkg("SA1", { standalone: "Y", procedure_type: "Surgical" });
    const other = pkg("SU1", { procedure_type: "Surgical" });
    expect(packageCombineError(standalone, [other])).toBe(STANDALONE_PACKAGE_ERROR);
    expect(packageCombineError(other, [standalone])).toBe(STANDALONE_PACKAGE_ERROR);
    expect(packageCombineError(standalone, [standalone])).toBe("");
  });

  it("treats medical, conservative, and surgical as distinct kinds", () => {
    expect(procedureKind(pkg("M", { procedure_type: "Medical" }))).toBe("medical");
    expect(procedureKind(pkg("C", { procedure_type: "Conservative" }))).toBe("conservative");
    expect(procedureKind(pkg("S", { procedure_type: "Surgical" }))).toBe("surgical");
    expect(procedureKind(pkg("X", {}))).toBe("");
  });

  it("allows medical + surgical; blocks two conservatives and conservative + medical", () => {
    const medicalY = pkg("MD1", { procedure_type: "Medical", enhancement_allowed: "Y" });
    const medical2 = pkg("MD2", { procedure_type: "Medical", enhancement_allowed: "Y" });
    const conservative = pkg("CO1", { procedure_type: "Conservative", enhancement_allowed: "Y" });
    const conservative2 = pkg("CO2", { procedure_type: "Conservative", enhancement_allowed: "Y" });
    const surgical = pkg("SU1", { procedure_type: "Surgical", enhancement_allowed: "Y" });

    expect(packageCombineError(surgical, [medicalY])).toBe("");
    expect(packageCombineError(medical2, [medicalY])).toBe("");
    expect(packageCombineError(conservative2, [conservative])).toBe(ONE_CONSERVATIVE_ERROR);
    expect(packageCombineError(conservative, [medicalY])).toBe(CONSERVATIVE_MEDICAL_ERROR);
    expect(packageCombineError(medicalY, [conservative])).toBe(CONSERVATIVE_MEDICAL_ERROR);
    expect(packageCartError([medicalY, surgical])).toBe("");
  });

  it("allows multiple medical only when the first medical allows enhancement", () => {
    const baseN = pkg("MD1", { procedure_type: "Medical", enhancement_allowed: "N" });
    const next = pkg("MD2", { procedure_type: "Medical", enhancement_allowed: "Y" });
    expect(packageCombineError(next, [baseN])).toBe(PREVIOUS_ENHANCEMENT_BLOCKED_ERROR);
    const baseY = pkg("MD1", { procedure_type: "Medical", enhancement_allowed: "Y" });
    expect(packageCombineError(next, [baseY])).toBe("");
    // Previous surgical allows enhancement, but the first medical in cart does not.
    expect(packageCombineError(next, [
      baseN,
      pkg("SU1", { procedure_type: "Surgical", enhancement_allowed: "Y" }),
    ])).toBe(MEDICAL_ENHANCEMENT_ERROR);
  });

  it("requires previous package enhancement_allowed Y for any next package", () => {
    const firstY = pkg("SU1", { procedure_type: "Surgical", enhancement_allowed: "Y" });
    const secondY = pkg("SU2", { procedure_type: "Surgical", enhancement_allowed: "Y" });
    const secondN = pkg("SU2", { procedure_type: "Surgical", enhancement_allowed: "N" });
    const third = pkg("SU3", { procedure_type: "Surgical", enhancement_allowed: "Y" });
    const firstN = pkg("SU1", { procedure_type: "Surgical", enhancement_allowed: "N" });

    expect(packageCombineError(secondY, [])).toBe("");
    expect(packageCombineError(secondY, [firstY])).toBe("");
    expect(packageCombineError(third, [firstY, secondY])).toBe("");
    expect(packageCombineError(secondY, [firstN])).toBe(PREVIOUS_ENHANCEMENT_BLOCKED_ERROR);
    expect(packageCombineError(third, [firstY, secondN])).toBe(PREVIOUS_ENHANCEMENT_BLOCKED_ERROR);
    expect(packageCartError([firstY, secondY, third])).toBe("");
    expect(packageCartError([firstN, secondY])).toBe(PREVIOUS_ENHANCEMENT_BLOCKED_ERROR);
  });

  it("reads parent_procedures and suggests parents from the catalog", () => {
    const child = pkg("IMP0007", { parent_procedures: ["MC009A", "MC010A"] });
    expect(parentProcedureCodes(child)).toEqual(["MC009A", "MC010A"]);
    expect(parentProcedureCodes(pkg("X", { parent_procedures: [{ package_code: "P1" }] }))).toEqual(["P1"]);
    const suggestions = findParentPackageSuggestions(child, [
      pkg("MC009A", { implant_applicable: "Y" }, { package_name: "Parent A", implants: [] }),
      pkg("OTHER", {}),
    ]);
    expect(suggestions.map((row) => row.package_code)).toEqual(["MC009A", "MC010A"]);
    expect(parentMissingError(child, [])).toMatch(/MC009A/);
    expect(parentMissingError(child, [pkg("MC009A", {})])).toBe("");
    expect(childrenDependingOnParent("MC009A", [child, pkg("MC009A", {})])).toHaveLength(1);
    expect(packageRuleSnapshot(child).parent_procedures).toEqual(["MC009A", "MC010A"]);
  });

  it("reads flags from the package or its condition and keeps submit allowed", () => {
    const reserved = { package_code: "GV1", govt_reserved: "Y", approval_not_required: "Y" };
    expect(packageRuleSnapshot(pkg("GV1", { govt_reserved: "Y", enhancement_allowed: "N" }))).toEqual({
      govt_reserved: "Y",
      enhancement_allowed: "N",
    });
    expect(reservedPackageNote([reserved])).toMatch(/state approval/);
    expect(approvalNotRequiredNote([reserved])).toMatch(/No pre-auth approval needed/);
    expect(enhancementBlocked({ enhancement_allowed: "N" })).toBe(true);
    expect(enhancementHidden([pkg("OK", { enhancement_allowed: "Y" })])).toBe(false);
    expect(enhancementHidden([pkg("NO", { enhancement_allowed: "N" })])).toBe(true);
  });

  it("lists every condition key/value for the cart info popover", () => {
    const entries = packageConditionEntries(pkg("SB039A", {
      procedure_type: "Surgical",
      enhancement_allowed: "N",
      implant_applicable: "Y",
      max_implants_allowed: "1",
    }));
    expect(entries).toEqual([
      ["enhancement_allowed", "N"],
      ["implant_applicable", "Y"],
      ["max_implants_allowed", "1"],
      ["procedure_type", "Surgical"],
    ]);
    expect(packageConditionEntries({ package_code: "X", enhancement_allowed: "Y" }))
      .toEqual([["enhancement_allowed", "Y"]]);
  });

  it("checks implant count locally and estimates a LAMA settlement without sending it", () => {
    const single = {
      ...pkg("IM1", { implant_applicable: "Y", multiple_implants_allowed: "N", max_implants_allowed: "4" }),
      implants: [{ code: "IMP1", name: "Screw", unit_cost: 150 }],
    };
    const multi = {
      ...pkg("IM2", { implant_applicable: "Y", multiple_implants_allowed: "Y", max_implants_allowed: "4" }),
      implants: [{ code: "IMP1", name: "Screw", unit_cost: 150 }],
    };
    expect(implantSectionVisible(pkg("IM1", { implant_applicable: "Y" }))).toBe(false);
    expect(implantCountLimit(single)).toBe(1);
    expect(implantReviewError(single, [{ code: "IMP1", quantity: 2 }])).toBe(IMPLANT_LIMIT_ERROR);
    expect(implantReviewError(multi, [{ code: "IMP1", quantity: 2 }])).toBe("");
    expect(implantLiveTotal(multi, [{ code: "IMP1", quantity: 2 }])).toBe(300);
    expect(wireImplantLines([{ code: "IMP1", quantity: 2, unit_cost: 150 }])).toEqual([{ code: "IMP1", quantity: 2 }]);
    expect(dischargeSettlementEstimate({ disposition: "LAMA", stage: "Before surgery" })).toEqual({ kind: "lm100" });
    expect(dischargeSettlementEstimate({ disposition: "DAMA", stage: "After surgery", approvedAmount: 1000 })).toEqual({
      kind: "percent",
      percent: 75,
      estimate: 750,
    });
    expect(dischargeSettlementEstimate({ disposition: "LAMA", stage: "During surgery", approvedAmount: 1000 })).toBeNull();
    expect(dischargeSettlementEstimate({ disposition: "DTH", stage: "After surgery", approvedAmount: 1000 })).toBeNull();
  });
});
