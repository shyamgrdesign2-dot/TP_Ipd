const {
  readEnhancementStatus,
  submitButtonLabel,
  needsEnhancementReason,
  isSubmitRefreshError,
  claimAlreadySubmitted,
  claimEnhancementBlock,
  canOfferPreauthCancel,
  latestPreAuthNumber,
  preauthCancelledClaimBlock,
  isBiometricReauthError,
  missingPreAuthDocuments,
  preauthClaimSeed,
  allowPreauthPackageModify,
  packageRowRemovable,
  packageStatusTag,
  claimablePackageCodes,
  keepClaimable,
  enhancementPackageSplit,
  preauthSubmitDisabled,
  preauthSubmitBlocked,
  isPreauthResubmitSubmit,
  normalizePreauthCancelOutcome,
  preauthCancelIntimation,
  PREAUTH_CANCEL_REASONS,
  staysOf,
  hasStays,
  canChangeWard,
  canExtendStay,
  stayRemovable,
  addCalendarDays,
  defaultStayStart,
  normalizeItemDays,
  itemMaxDays,
  daysBetween,
  stayOnDate,
  wardChangeOptions,
  stayWire,
  staysPayload,
  stayAmount,
  planWardChange,
  planExtend,
  canEditStays,
  editRowsFromStays,
  planEditStays,
} = require("../integration/nhcxEnhancement");

describe("NHCX pre-auth enhancement", () => {
  it("reads package status, submit gate, and the approved total", () => {
    const gate = readEnhancementStatus({
      can_submit: false,
      submit_type: null,
      blocked_reason: "Previous request is still pending",
      total_approved_amount: 12000,
      package_statuses: [
        { package_code: "MG001A", package_status: "approved", editable: false, removable: false, approved_amount: 12000 },
      ],
      requests: [{ request_no: 1, submission_type: "pre_auth", status: "approved" }],
    });
    expect(gate.known).toBe(true);
    expect(gate.canSubmit).toBe(false);
    expect(gate.blockedReason).toContain("pending");
    expect(gate.totalApprovedAmount).toBe(12000);
    expect(gate.packageStatuses).toHaveLength(1);
    expect(submitButtonLabel("enhancement")).toBe("Submit Enhancement");
    expect(needsEnhancementReason("enhancement_query_response")).toBe(true);
    expect(isSubmitRefreshError('Pre-authorization state has changed. Please refresh.')).toBe(true);
  });

  it("blocks claim while the latest request is pending or queried", () => {
    expect(claimEnhancementBlock({
      requests: [{ request_no: 4, submission_type: "enhancement", status: "pending" }],
    })).toMatch(/enhancement request 4 is still pending/);
    expect(claimEnhancementBlock({
      requests: [
        { request_no: 1, submission_type: "pre_auth", status: "approved" },
        { request_no: 2, submission_type: "enhancement", status: "queried" },
      ],
    })).toMatch(/enhancement request 2 is still queried/);
    expect(claimEnhancementBlock({
      requests: [{ request_no: 1, submission_type: "pre_auth", status: "queried" }],
    })).toMatch(/pre-auth request 1 is still queried/);
    expect(claimEnhancementBlock({
      requests: [{ request_no: 1, submission_type: "pre_auth", status: "approved" }],
    })).toBe("");
    expect(claimEnhancementBlock({ enhancement_pending: true })).toMatch(/still pending/);
    expect(claimEnhancementBlock({ submit_type: "enhancement_query_response" })).toMatch(/query is still open/);
    expect(claimAlreadySubmitted({ steps: { claim: { status: "in_progress" } } })).toBe(true);
    expect(claimAlreadySubmitted({ blocked_reason: "Claim already submitted" })).toBe(true);
    expect(claimAlreadySubmitted({ steps: { claim: { status: "not_started" } } })).toBe(false);
    expect(canOfferPreauthCancel({ outcome: "approved", authReference: "AUTH-1", claimSubmitted: false })).toBe(true);
    expect(canOfferPreauthCancel({ outcome: "query", authReference: "AUTH-1" })).toBe(true);
    expect(canOfferPreauthCancel({ outcome: "approved", authReference: "", claimSubmitted: false })).toBe(false);
    expect(canOfferPreauthCancel({ outcome: "approved", authReference: "AUTH-1", claimSubmitted: true })).toBe(false);
    expect(canOfferPreauthCancel({ outcome: "rejected", authReference: "AUTH-1" })).toBe(false);
    expect(canOfferPreauthCancel({ outcome: "pending", authReference: "AUTH-1", cancelInFlight: true })).toBe(false);
    expect(preauthCancelledClaimBlock("cancelled")).toMatch(/cancelled/);
    expect(preauthCancelledClaimBlock("approved")).toBe("");
    expect(isBiometricReauthError({ code: "BIOMETRIC_REAUTH_REQUIRED" })).toBe(true);
  });

  it("reads nested data when the status body is wrapped", () => {
    const gate = readEnhancementStatus({
      data: { can_submit: true, submit_type: "pre_auth", package_statuses: [] },
    });
    expect(gate.canSubmit).toBe(true);
    expect(gate.submitType).toBe("pre_auth");
  });

  it("uses the latest request pre-auth number for cancel", () => {
    expect(latestPreAuthNumber({
      requests: [
        { request_no: 1, pre_auth_number: "OLD" },
        { request_no: 2, pre_auth_number: "NEW" },
      ],
    })).toBe("NEW");
  });

  it("accepts an enhancement upload stored on the package code", () => {
    const docs = [{ code: "MAND0873", name: "Admission Notes" }];
    expect(missingPreAuthDocuments({
      enhancementSplit: true,
      mandatoryDocs: docs,
      packageRows: [{ package_code: "SG101A", editable: true }],
      packageAuth: { SG101A: { mandatoryDocuments: docs } },
      docUploads: { "SG101A:MAND0873": { url: "notes.pdf" } },
    })).toEqual([]);
    expect(missingPreAuthDocuments({
      mandatoryDocs: docs,
      docUploads: {},
    })).toEqual(docs);
  });

  it("still requires docs on approved packages so they can be resubmitted", () => {
    const docs = [{ code: "MAND0873", name: "Admission Notes" }];
    expect(missingPreAuthDocuments({
      enhancementSplit: true,
      packageRows: [{ package_code: "SG101A", editable: false }],
      packageAuth: { SG101A: { mandatoryDocuments: docs } },
      docUploads: {},
    })).toEqual(docs);
    expect(missingPreAuthDocuments({
      enhancementSplit: true,
      packageRows: [{ package_code: "SG101A", editable: false }],
      packageAuth: { SG101A: { mandatoryDocuments: docs } },
      docUploads: { "SG101A:MAND0873": { url: "notes.pdf" } },
    })).toEqual([]);
  });

  it("uses the approved total and every package on an enhancement", () => {
    const seed = preauthClaimSeed({
      approvedAmount: 28750,
      total_approved_amount: 42550,
      values: {
        expectedLengthOfStayDays: 5,
        selectedPackages: [
          {
            package_code: "SG059A",
            category_code: "SG",
            approved_amount: 13800,
            procedures: [{ display: "Orchidectomy" }],
            documents: [{ code: "MAND0003", name: "Clinical notes", fileName: "notes.pdf" }],
          },
          {
            package_code: "SG101A",
            category_code: "SG",
            approved_amount: 28750,
            procedures: [{ display: "Caecopexy" }],
            documents: [{ code: "MAND0873", name: "Admission Notes", fileName: "admission.pdf" }],
          },
        ],
        questionnaire_answers: [{ questionnaire_id: "100003", answers: [{ link_id: "100004", value: "Yes" }] }],
      },
    });
    expect(seed.bill).toBe(42550);
    expect(seed.stay).toBe(5);
    expect(seed.packages.map((pkg) => pkg.package_code)).toEqual(["SG059A", "SG101A"]);
    expect(seed.packages[1].documents[0].code).toBe("MAND0873");
    expect(seed.questionnaireAnswers).toHaveLength(1);
  });

  it("allows local package modify before claim and overrides removable", () => {
    expect(allowPreauthPackageModify({ enhancementKnown: true, claimSubmitted: false })).toBe(true);
    expect(allowPreauthPackageModify({ enhancementKnown: true, claimSubmitted: true })).toBe(false);
    expect(allowPreauthPackageModify({ enhancementKnown: false, claimSubmitted: false })).toBe(false);
    expect(packageRowRemovable({ package_code: "A", removable: false }, { allowModify: true })).toBe(true);
    expect(packageRowRemovable({ package_code: "A", removable: false }, { allowModify: false })).toBe(false);
    expect(packageRowRemovable({ package_code: "A", removable: true }, { allowModify: false })).toBe(true);
    // Status comes from get-patient-preauth-status; fixture only needs package_status.
    expect(packageRowRemovable({
      package_code: "A",
      package_status: "superseded",
      removable: true,
      editable: true,
    }, { allowModify: true })).toBe(false);
    expect(packageStatusTag("superseded").label).toBe("suspended");
  });

  it("splits package panels whenever status exposes packages", () => {
    expect(enhancementPackageSplit({ enhancementKnown: false, packageCount: 1 })).toBe(false);
    expect(enhancementPackageSplit({ enhancementKnown: true, packageCount: 0 })).toBe(false);
    expect(enhancementPackageSplit({ enhancementKnown: true, packageCount: 1 })).toBe(true);
    expect(enhancementPackageSplit({ enhancementKnown: true, packageCount: 2 })).toBe(true);
  });

  it("re-enables submit when the pre-auth form is dirty", () => {
    expect(preauthSubmitDisabled({ canSubmit: false, formDirty: false })).toBe(true);
    expect(preauthSubmitDisabled({ canSubmit: false, formDirty: true })).toBe(false);
    expect(preauthSubmitDisabled({ canSubmit: true, formDirty: false })).toBe(false);
    expect(preauthSubmitBlocked({ canSubmit: false, formDirty: false, preauthDone: true })).toBe(true);
    expect(preauthSubmitBlocked({ canSubmit: false, formDirty: true, preauthDone: true })).toBe(false);
    expect(preauthSubmitBlocked({ canSubmit: null, formDirty: false, preauthDone: true })).toBe(true);
    expect(preauthSubmitBlocked({ canSubmit: true, formDirty: false, preauthDone: true })).toBe(false);
    expect(isPreauthResubmitSubmit("pre_auth_resubmission")).toBe(true);
    expect(isPreauthResubmitSubmit("pre_auth")).toBe(false);
  });

  it("maps cancel outcomes and intimation for dashboard cancel", () => {
    expect(normalizePreauthCancelOutcome("Partially Approved")).toBe("partial");
    expect(normalizePreauthCancelOutcome("queried")).toBe("query");
    expect(preauthCancelIntimation({
      requests: [{ request_no: 1, pre_auth_number: "AUTH-9" }],
    })).toBe("AUTH-9");
    expect(PREAUTH_CANCEL_REASONS.length).toBeGreaterThan(0);
  });

  it("filters claim packages to approved or partially approved only", () => {
    expect(claimablePackageCodes([])).toBeNull();
    expect(claimablePackageCodes(null)).toBeNull();
    const noneApproved = claimablePackageCodes([
      { package_code: "A", package_status: "cancelled" },
      { package_code: "B", package_status: "superseded" },
    ]);
    expect(noneApproved).toEqual(new Set());
    expect(keepClaimable(
      [{ package_code: "A" }, { package_code: "B" }, { code: "DOC1" }],
      noneApproved,
    )).toEqual([{ code: "DOC1" }]);
    const mixed = claimablePackageCodes([
      { package_code: "A", package_status: "approved" },
      { package_code: "B", package_status: "cancelled" },
      { package_code: "C", package_status: "partially_approved" },
    ]);
    expect([...mixed].sort()).toEqual(["A", "C"]);
    expect(keepClaimable(
      [{ package_code: "A" }, { package_code: "B" }, { package_code: "C" }],
      mixed,
    )).toEqual([{ package_code: "A" }, { package_code: "C" }]);
    expect(keepClaimable([{ package_code: "A" }], null)).toEqual([{ package_code: "A" }]);
  });
});


describe("NHCX item-level enhancement (stays)", () => {
  const rates = [
    { code: "STRAT_GEN", name: "General ward", amount: 1800, currency: "INR" },
    { code: "STRAT_HDU", name: "HDU", amount: 2700, currency: "INR" },
    { code: "STRAT_ICU", name: "ICU", amount: 3600, currency: "INR" },
  ];
  // General ward, 1 Oct for 4 days (to 5 Oct), approved. The payer's rate for it is 2070.
  const approvedStay = {
    stay_key: "STRAT_GEN|2026-10-01",
    ward_code: "STRAT_GEN",
    ward_name: "General ward",
    start_date: "2026-10-01",
    end_date: "2026-10-05",
    days: 4,
    amount: 2070,
    status: "approved",
    editable: false,
    can_extend: true,
  };
  const row = {
    package_code: "MG001A",
    package_status: "approved",
    stays: [approvedStay],
    can_change_ward: true,
    can_extend: true,
  };

  it("an old response without stays behaves as before", () => {
    const old = { package_code: "MG001A", package_status: "approved", approved_removable: true };
    expect(hasStays(old)).toBe(false);
    expect(staysOf(old)).toEqual([]);
    expect(canChangeWard(old)).toBe(false);
    expect(canExtendStay(old, approvedStay)).toBe(false);
    expect(packageRowRemovable(old)).toBe(true);
  });

  it("shows actions only when the backend flags allow them", () => {
    expect(canChangeWard(row)).toBe(true);
    expect(canExtendStay(row, approvedStay)).toBe(true);
    expect(canExtendStay({ ...row, can_extend: false }, approvedStay)).toBe(false);
    expect(canExtendStay(row, { ...approvedStay, can_extend: false })).toBe(false);
    expect(canChangeWard({ ...row, package_status: "superseded" })).toBe(false);
  });

  it("only a never-approved open stay can be removed", () => {
    const open = { ...approvedStay, stay_key: "STRAT_HDU|2026-10-03", ward_code: "STRAT_HDU", status: "new", editable: true, can_extend: false, approved_days: undefined };
    const shortened = { ...approvedStay, status: "new", editable: true, days: 2, approved_days: 4 };
    expect(stayRemovable({ ...row, stays: [approvedStay, open] }, open)).toBe(true);
    expect(stayRemovable({ ...row, stays: [shortened, open] }, shortened)).toBe(false);
    expect(stayRemovable({ ...row, stays: [open] }, open)).toBe(false);
  });

  it("dates: days between, stay on a date, end of the last stay as the default start", () => {
    expect(daysBetween("2026-10-01", "2026-10-05")).toBe(4);
    expect(daysBetween("2026-10-30", "2026-11-02")).toBe(3);
    expect(Number.isNaN(daysBetween("bad", "2026-10-05"))).toBe(true);
    expect(stayOnDate(row, "2026-10-03")).toBe(approvedStay);
    expect(stayOnDate(row, "2026-10-05")).toBeNull();
    expect(defaultStayStart(row, "2026-10-10")).toBe("2026-10-05");
    expect(defaultStayStart({ package_code: "X" }, "2026-10-10")).toBe("2026-10-10");
    expect(addCalendarDays("2026-10-30", 3)).toBe("2026-11-02");
  });

  it("whole days >= 1 and the backend max, when it sent one", () => {
    expect(normalizeItemDays(2, null)).toBe(2);
    expect(normalizeItemDays(0, null)).toBeNull();
    expect(normalizeItemDays(8, 7)).toBeNull();
    expect(itemMaxDays({ max_days: 2 })).toBe(2);
    expect(itemMaxDays({}, {})).toBeNull();
  });

  it("change ward offers every ward except the one the patient is in on that date", () => {
    expect(wardChangeOptions(rates, row, "2026-10-03").map((r) => r.code)).toEqual(["STRAT_HDU", "STRAT_ICU"]);
    // after the stay the patient is in no ward of this package: all of them, so going back is possible
    expect(wardChangeOptions(rates, row, "2026-10-05")).toHaveLength(3);
    expect(wardChangeOptions(rates, { package_code: "X" })).toHaveLength(3);
  });

  it("a stay goes as start_date + days + the ward with its rate, never an amount or key", () => {
    expect(stayWire(approvedStay, rates)).toEqual({
      start_date: "2026-10-01",
      days: 4,
      stratification_details: { code: "STRAT_GEN", name: "General ward", amount: 1800, currency: "INR" },
    });
  });

  it("amount is one rate: the backend's, else the ward's plan rate; never days x rate", () => {
    expect(stayAmount(approvedStay, rates)).toBe(2070);
    expect(stayAmount({ ...approvedStay, amount: undefined }, rates)).toBe(1800);
    expect(stayAmount({ ward_code: "NOPE", days: 9 }, rates)).toBe(0);
  });

  describe("change ward (NHCX case 1): from a date inside the stay", () => {
    const plan = planWardChange({ row, options: rates, ward: rates[1], from: "2026-10-03", to: "2026-10-05" });

    it("shortens the current stay to the from date and adds the new ward", () => {
      expect(plan.error).toBeUndefined();
      expect(plan.stays).toEqual([
        { start_date: "2026-10-01", days: 2, stratification_details: { code: "STRAT_GEN", name: "General ward", amount: 1800, currency: "INR" } },
        { start_date: "2026-10-03", days: 2, stratification_details: { code: "STRAT_HDU", name: "HDU", amount: 2700, currency: "INR" } },
      ]);
      expect(plan.stays.every((st) => !("amount" in st) && !("quantity" in st))).toBe(true);
    });

    it("previews one rate per ward and the total (no days x rate)", () => {
      expect(plan.preview).toEqual([
        { ward: "General ward", start: "2026-10-01", end: "2026-10-03", days: 2, amount: 2070, was: "2026-10-01 to 2026-10-05" },
        { ward: "HDU", start: "2026-10-03", end: "2026-10-05", days: 2, amount: 2700 },
      ]);
      expect(plan.total).toBe(4770);
      expect(plan.newDays).toBe(2);
    });
  });

  describe("change ward (NHCX case 2): from the end of the stay", () => {
    it("leaves the old stay alone and adds the ward after it", () => {
      const plan = planWardChange({ row, options: rates, ward: rates[1], from: "2026-10-05", to: "2026-10-07" });
      expect(plan.stays).toEqual([
        { start_date: "2026-10-05", days: 2, stratification_details: { code: "STRAT_HDU", name: "HDU", amount: 2700, currency: "INR" } },
      ]);
      expect(plan.total).toBe(2070 + 2700);
    });

    it("a downgrade or a return to an earlier ward is an ordinary change", () => {
      expect(planWardChange({ row, options: rates, ward: rates[0], from: "2026-10-05", to: "2026-10-06" }).error).toBeUndefined();
    });
  });

  it("change ward refuses bad dates", () => {
    expect(planWardChange({ row, options: rates, ward: rates[1], from: "2026-10-01", to: "2026-10-05" }).error).toMatch(/same day/);
    expect(planWardChange({ row, options: rates, ward: rates[1], from: "2026-10-03", to: "2026-10-03" }).error).toMatch(/after the start/);
    expect(planWardChange({ row, options: rates, ward: null, from: "2026-10-03", to: "2026-10-05" }).error).toMatch(/ward/);
    expect(planWardChange({ row, options: rates, ward: rates[1], from: "2026-09-20", to: "2026-10-05" }).error).toBeDefined();
  });

  it("a date inside an earlier stay (not the last one) is refused", () => {
    const first = { ...approvedStay, end_date: "2026-10-03", days: 2 };
    const second = { ...approvedStay, stay_key: "STRAT_HDU|2026-10-03", ward_code: "STRAT_HDU", ward_name: "HDU", start_date: "2026-10-03", end_date: "2026-10-05", days: 2 };
    expect(planWardChange({ row: { ...row, stays: [first, second] }, options: rates, ward: rates[2], from: "2026-10-02", to: "2026-10-04" }).error).toMatch(/last stay/);
  });

  it("same ward, later end date: a NEW stay of the same ward from the current end (the payer wants a new item)", () => {
    const plan = planExtend({ row, options: rates, stay: approvedStay, to: "2026-10-07" });
    expect(plan.stays).toEqual([
      { start_date: "2026-10-05", days: 2, stratification_details: { code: "STRAT_GEN", name: "General ward", amount: 1800, currency: "INR" } },
    ]);
    expect(plan.preview).toEqual([
      { ward: "General ward", start: "2026-10-01", end: "2026-10-05", days: 4, amount: 2070 },
      { ward: "General ward", start: "2026-10-05", end: "2026-10-07", days: 2, amount: 2070 },
    ]);
    expect(plan.total).toBe(4140);
    expect(plan.newDays).toBe(2);
    expect(planExtend({ row, options: rates, stay: approvedStay, to: "2026-10-05" }).error).toMatch(/after the current end/);
  });

  it("only the last stay can be extended", () => {
    const later = { ...approvedStay, stay_key: "STRAT_HDU|2026-10-05", ward_code: "STRAT_HDU", ward_name: "HDU", start_date: "2026-10-05", end_date: "2026-10-07", days: 2 };
    expect(planExtend({ row: { ...row, stays: [approvedStay, later] }, options: rates, stay: approvedStay, to: "2026-10-09" }).error).toMatch(/last stay/);
  });

  it("keeps the other open stays when one is added, and restores the shortened stay when its successor is removed", () => {
    const shortened = { ...approvedStay, end_date: "2026-10-03", days: 2, status: "new", editable: true, approved_days: 4 };
    const hdu = { stay_key: "STRAT_HDU|2026-10-03", ward_code: "STRAT_HDU", ward_name: "HDU", start_date: "2026-10-03", end_date: "2026-10-05", days: 2, status: "new", editable: true };
    const split = { ...row, stays: [shortened, hdu] };
    expect(staysPayload(split, rates, { add: { start_date: "2026-10-05", days: 1, ward: rates[2] } }).map((st) => st.start_date)).toEqual([
      "2026-10-01",
      "2026-10-03",
      "2026-10-05",
    ]);
    expect(staysPayload(split, rates, { remove: hdu.stay_key })).toEqual([
      { start_date: "2026-10-01", days: 4, stratification_details: { code: "STRAT_GEN", name: "General ward", amount: 1800, currency: "INR" } },
    ]);
  });

  describe("edit the stays of an approved package (resubmission)", () => {
    it("is offered only when the backend allows it", () => {
      expect(canEditStays({ ...row, can_edit_stays: true })).toBe(true);
      expect(canEditStays(row)).toBe(false);
      expect(canEditStays({ ...row, can_edit_stays: true, package_status: "superseded" })).toBe(false);
      expect(canEditStays({ package_code: "X", can_edit_stays: true })).toBe(false);
    });

    it("starts from the stays the package has", () => {
      expect(editRowsFromStays(row)).toEqual([
        { key: approvedStay.stay_key, ward_code: "STRAT_GEN", ward_name: "General ward", from: "2026-10-01", to: "2026-10-05" },
      ]);
    });

    it("a corrected ward becomes the full list of stays, one rate per ward", () => {
      const plan = planEditStays({ options: rates, rows: [{ ward_code: "STRAT_ICU", from: "2026-10-01", to: "2026-10-05" }] });
      expect(plan.stays).toEqual([
        { start_date: "2026-10-01", days: 4, stratification_details: { code: "STRAT_ICU", name: "ICU", amount: 3600, currency: "INR" } },
      ]);
      expect(plan.total).toBe(3600);
    });

    it("several stays are sorted and summed; touching is fine", () => {
      const plan = planEditStays({
        options: rates,
        rows: [
          { ward_code: "STRAT_HDU", from: "2026-10-03", to: "2026-10-05" },
          { ward_code: "STRAT_GEN", from: "2026-10-01", to: "2026-10-03" },
        ],
      });
      expect(plan.stays.map((st) => st.start_date)).toEqual(["2026-10-01", "2026-10-03"]);
      expect(plan.total).toBe(1800 + 2700);
    });

    it("refuses a missing ward, bad dates, overlap, before admission, or no stay", () => {
      expect(planEditStays({ options: rates, rows: [] }).error).toMatch(/At least one/);
      expect(planEditStays({ options: rates, rows: [{ ward_code: "", from: "2026-10-01", to: "2026-10-03" }] }).error).toMatch(/ward/);
      expect(planEditStays({ options: rates, rows: [{ ward_code: "STRAT_GEN", from: "2026-10-03", to: "2026-10-03" }] }).error).toMatch(/end date/);
      expect(
        planEditStays({
          options: rates,
          rows: [
            { ward_code: "STRAT_GEN", from: "2026-10-01", to: "2026-10-04" },
            { ward_code: "STRAT_ICU", from: "2026-10-03", to: "2026-10-05" },
          ],
        }).error,
      ).toMatch(/overlap/);
      expect(planEditStays({ options: rates, admissionDay: "2026-10-02", rows: [{ ward_code: "STRAT_GEN", from: "2026-10-01", to: "2026-10-03" }] }).error).toMatch(/admission/);
    });
  });
});

describe("approved packages go ahead while an enhancement is with the payer", () => {
  const { claimEnhancementBlock: block, hasApprovedPackage } = require("../integration/nhcxEnhancement");
  const requests = [
    { request_no: 1, submission_type: "pre_auth", status: "approved" },
    { request_no: 2, submission_type: "enhancement", status: "pending" },
  ];
  const preauthPackages = [
    { package_code: "MG072C", package_status: "approved" },
    { package_code: "ER003A", package_status: "pending" },
  ];

  it("a pending or queried enhancement does not block the claim of the approved package", () => {
    expect(hasApprovedPackage({ preauthPackages })).toBe(true);
    expect(block({ preauthRequests: requests, preauthPackages })).toBe("");
    expect(block({ preauthRequests: [requests[0], { ...requests[1], status: "queried" }], preauthPackages, enhancementPending: true })).toBe("");
  });

  it("without an approved package it still blocks, as before", () => {
    expect(block({ preauthRequests: requests })).toBe("Claim cannot be submitted: enhancement request 2 is still pending");
    expect(block({ preauthRequests: [{ request_no: 1, submission_type: "pre_auth", status: "pending" }], preauthPackages })).toBe(
      "Claim cannot be submitted: pre-auth request 1 is still pending",
    );
  });
});
