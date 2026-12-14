/**
 * Contract smoke tests for NHCX service payloads (live branch stubbed).
 */
const posted = [];
let mockNhcxHttpError = null;
const { canAcknowledgePayment, canRaiseErroneous, erroneousAmountError, erroneousDocumentError, readErroneous } = require("../integration/nhcxDashboardMap");

jest.mock("../api/nhcxClient", () => ({
  __esModule: true,
  default: {
    post: (path, body, config) => {
      posted.push({ path, body, config });
      if (mockNhcxHttpError) {
        const res = mockNhcxHttpError;
        mockNhcxHttpError = null;
        return Promise.resolve(res);
      }
      if (String(path).includes("mangal-kamna-patra")) {
        return Promise.resolve({
          status: 200,
          data: new Blob(["%PDF-1.1"], { type: "application/pdf" }),
          headers: {
            "content-type": "application/pdf",
            "content-disposition": 'attachment; filename="Mangal_Kamna_Patra_EPI-9.pdf"',
          },
        });
      }
      return Promise.resolve({ data: { success: true, data: {} } });
    },
    get: () => Promise.resolve({ data: { data: {} } }),
  },
  NHCX_TAT_ROOT: "/api/v1/abdm/nhcx/tat",
  NHCX_TX_ROOT: "/api/v1/abdm/nhcx/transactionsNhcx",
  NHCX_PARTICIPANT_ROOT: "/api/v1/abdm/nhcx/participantNhcx",
  NHCX_MOCK: false,
  isNhcxMock: () => false,
  NHCX_SANDBOX_ABHA: "91560876717185",
  NHCX_DUMMY_PAYER: false,
  NHCX_PROVIDER_ID: "SBX_000497",
  NHCX_PRACTITIONER_HPR_ID: "hiu_211_DJ8QZR",
}));

describe("NHCX Doctor Portal contracts", () => {
  let svc;
  beforeEach(() => {
    posted.length = 0;
    mockNhcxHttpError = null;
    jest.resetModules();
    // eslint-disable-next-line global-require
    svc = require("../api/nhcxService");
  });

  const lastBody = () => posted[posted.length - 1].body;
  const lastPath = () => posted[posted.length - 1].path;

  it("validate-coverage-eligibility sends purpose validation + providerId", async () => {
    await svc.validateCoverageEligibility({
      memberid: "SBXSTG090",
      patient_unique_id: "PAT-1",
      abhanumber: "91560876717185",
      payerid: "1518@hcx",
      purpose: "validation",
      unique_id: "EPI-9",
      policyNumber: "PMJAY/HP/S/G",
      providerId: "SBX_000497",
    });
    expect(lastPath()).toContain("/validate-coverage-eligibility");
    expect(lastBody().purpose).toBe("validation");
    expect(lastBody().providerId).toBe("SBX_000497");
  });

  it("get-coverage-eligibility-result forwards purpose validation", async () => {
    await svc.getEligibilityResult({
      patient_unique_id: "PAT-1",
      abhanumber: "91560876717185",
      unique_id: "EPI-9",
      purpose: "validation",
    });
    expect(lastPath()).toContain("/get-coverage-eligibility-result");
    expect(lastBody().purpose).toBe("validation");
  });

  it("submitPreAuth sends full docs body", async () => {
    await svc.submitPreAuth({
      patient_unique_id: "PAT-1",
      unique_id: "EPI-9",
      abhanumber: "91-1",
      providerId: "SBX_000497",
      policyNumber: "PMJAY/HP/S/G",
      useCase: "new",
      admissionDate: "2026-05-20T15:19:00.000+05:30",
      expectedLengthOfStayDays: 5,
      practitionerHprId: "hiu_211_DJ8QZR",
      diagnosis: [{ code: "I48.91", display: "AF", type: "admitting" }],
      selectedPackages: [
        {
          package_code: "MG036A",
          category_code: "MC",
          stratification_allowed: "Y",
          procedures: [{ code: "MG036A", display: "AF", category: "Procedure" }],
          documents: [
            {
              code: "MAND0339",
              name: "Clinical notes",
              contentType: "application/pdf",
              fileName: "notes.pdf",
              url: "local://notes.pdf",
            },
          ],
        },
      ],
      questionnaire_answers: [
        {
          questionnaire_id: "100003",
          questionnaire_url: "https://payer.gov.in/policy/questionnaire/100003",
          answers: [{ link_id: "100004", value: "YES" }],
        },
      ],
      authentication_consent: {
        verified: true,
        method: "face_auth",
        verified_at: "2026-05-20T15:19:00.000+05:30",
        reference_id: "ref-1",
      },
    });
    const b = lastBody();
    expect(lastPath()).toContain("/pre-authorization");
    expect(b.providerId).toBe("SBX_000497");
    expect(b.selectedPackages[0].package_code).toBe("MG036A");
    expect(b.questionnaire_answers[0].questionnaire_id).toBe("100003");
    expect(b.authentication_consent.verified).toBe(true);
    expect(b.estimatedAmount).toBeUndefined();
  });

  it("submitPreAuth forwards submit_type and reason", async () => {
    await svc.submitPreAuth({
      patient_unique_id: "PAT-1",
      unique_id: "EPI-9",
      submit_type: "enhancement",
      reason: " added implant ",
    });
    expect(lastBody().submit_type).toBe("enhancement");
    expect(lastBody().reason).toBe("added implant");
  });

  it("auth-requirements eligibility result forwards purpose", async () => {
    await svc.getEligibilityResult({
      patient_unique_id: "PAT-1",
      abhanumber: "91560876717185",
      unique_id: "EPI-9",
      purpose: "auth-requirements",
    });
    expect(lastBody().purpose).toBe("auth-requirements");
  });

  it("save-draft-pre-authorization uses the same body shape as submit", async () => {
    await svc.saveDraftPreAuth({
      patient_unique_id: "165611",
      unique_id: "d6310416-4ead-43ff-98ac-362da56fd395",
      abhanumber: "91706624745370",
      providerId: "SBX_000497",
      policyNumber: "PMJAY/HP/S/G",
      useCase: "new",
      admissionDate: "2026-05-20T15:19:00.000+05:30",
      expectedLengthOfStayDays: 5,
      practitionerHprId: "hiu_211_DJ8QZR",
      diagnosis: [{ code: "R07.9", display: "Chest Pain / Cardiac", type: "admitting" }],
      selectedPackages: [{
        package_code: "LM100",
        category_code: "MO",
        stratification_allowed: "Y",
        stratification_details: { code: "STRAT006b", name: "HDU", amount: 2700, currency: "INR" },
        procedures: [{ code: "LM100", display: "LAMA DAMA Procedure", category: "Procedure" }],
        documents: [],
      }],
      questionnaire_answers: [{
        questionnaire_id: "100003",
        questionnaire_url: "https://payer.gov.in/policy/questionnaire/100003",
        answers: [{ link_id: "100004", value: "YES" }],
      }],
      authentication_consent: {
        verified: true,
        method: "aadhaar_otp",
        verified_at: "2026-05-20T15:19:00.000+05:30",
        reference_id: "60793973-8820-4d65-854b-4f5610f7e573",
      },
      estimatedAmount: 999,
    });
    expect(lastPath()).toContain("/save-draft-pre-authorization");
    const b = lastBody();
    expect(b.policyNumber).toBe("PMJAY/HP/S/G");
    expect(b.selectedPackages[0].package_code).toBe("LM100");
    expect(b.authentication_consent.method).toBe("aadhaar_otp");
    expect(b.estimatedAmount).toBeUndefined();
  });

  it("maps claim words to finalBillAmount and keeps passthrough fields", async () => {
    await svc.submitClaim({
      patient_unique_id: "PAT-1",
      unique_id: "EPI-9",
      abhanumber: "91-1",
      billedAmount: 48000,
      sanctioned: 40000,
      packageCode: "GS-SU-03",
      lengthOfStay: 3,
      dischargeDate: "2026-08-14",
      documents: [{ code: "D1", fileName: "a.pdf", contentType: "application/pdf", url: "azure-name.pdf" }],
      discharge_consent: [{
        questionnaire_id: "100466",
        questionnaire_url: "https://payer.gov.in/policy/questionnaire/100466",
        answers: [{
          link_id: "135477",
          url: "53cd5182-a4c0-4c1f-bb85-939cc4fae7ba.pdf",
          contentType: "application/pdf",
          title: "declaration.pdf",
          fileName: "declaration.pdf",
        }],
      }],
    });
    const submitted = lastBody();
    expect(lastPath()).toContain("/claim-submission");
    expect(submitted.finalBillAmount).toBe(48000);
    expect(submitted.package_code).toBe("GS-SU-03");
    expect(submitted.useCase).toBe("claim");
    expect(submitted.actualLengthOfStayDays).toBe(3);
    expect(submitted.billedAmount).toBeUndefined();
    expect(submitted.sanctioned).toBeUndefined();
    expect(submitted.documents[0].url).toBe("azure-name.pdf");
    expect(submitted.discharge_consent[0].answers[0].fileName).toBe("declaration.pdf");

    await svc.submitClaim({
      patient_unique_id: "PAT-1",
      unique_id: "EPI-9",
      abhanumber: "91-1",
      finalBillAmount: 1000,
      admissionDate: "2026-08-01T10:00:00.000+05:30",
      packages: [
        { package_code: "MG001A", serviced_start: "2026-08-01T10:00:00.000+05:30", serviced_end: "2026-08-04T10:00:00.000+05:30" },
      ],
      authentication_consent: {
        verified: true,
        method: "IRIS",
        verified_at: "2026-10-14T08:00:00.000Z",
        reference_id: "txn-iris",
      },
    });
    expect(lastBody().admissionDate).toBe("2026-08-01T10:00:00.000+05:30");
    expect(lastBody().authentication_consent.method).toBe("IRIS");
    expect(lastBody().packages[0].package_code).toBe("MG001A");
    expect(lastBody().packages[0].serviced_end).toBe("2026-08-04T10:00:00.000+05:30");

    await svc.saveDraftClaim({
      patient_unique_id: "PAT-1",
      unique_id: "EPI-9",
      abhanumber: "91-1",
      billedAmount: 48000,
      packageCode: "GS-SU-03",
      lengthOfStay: 3,
      dischargeDate: "2026-08-14",
      documents: [{ code: "D1", fileName: "a.pdf", contentType: "application/pdf", url: "azure-name.pdf" }],
      discharge_consent: submitted.discharge_consent,
    });
    expect(lastPath()).toContain("/save-draft-claim");
    expect(lastBody().finalBillAmount).toBe(submitted.finalBillAmount);
    expect(lastBody().documents[0].url).toBe("azure-name.pdf");
  });

  it("posts tat/status with unique_id", async () => {
    await svc.getTatStatus({ unique_id: "EPI-9" });
    expect(lastPath()).toContain("/api/v1/abdm/nhcx/tat/status");
    expect(lastPath()).not.toContain("transactionsNhcx");
    expect(lastBody()).toEqual({ unique_id: "EPI-9" });
  });

  it("posts notification unread-count, list, and mark-read", async () => {
    await svc.getNotificationUnreadCount();
    expect(lastPath()).toContain("/api/v1/abdm/nhcx/tat/notifications/unread-count");
    expect(lastBody()).toEqual({});

    await svc.listNotifications({ unread_only: true, page: 1, page_size: 20 });
    expect(lastPath()).toContain("/api/v1/abdm/nhcx/tat/notifications");
    expect(lastPath()).not.toContain("unread-count");
    expect(lastBody()).toEqual({ unread_only: true, page: 1, page_size: 20 });

    await svc.markNotificationRead({ id: "n-1" });
    expect(lastPath()).toContain("/api/v1/abdm/nhcx/tat/notifications/mark-read");
    expect(lastBody()).toEqual({ id: "n-1" });

    await svc.markAllNotificationsRead();
    expect(lastPath()).toContain("/api/v1/abdm/nhcx/tat/notifications/mark-read");
    expect(lastBody()).toEqual({ all: true });
  });

  it("includes late justification on claim when set and omits when empty", async () => {
    await svc.submitClaim({
      patient_unique_id: "PAT-1",
      unique_id: "EPI-9",
      abhanumber: "91-1",
      finalBillAmount: 1000,
      dischargeDate: "2026-08-14",
      late_justification: "Patient transferred late",
      late_justification_doc: {
        url: "justification.pdf",
        fileName: "justification.pdf",
        contentType: "application/pdf",
      },
    });
    expect(lastPath()).toContain("/claim-submission");
    expect(lastBody().late_justification).toBe("Patient transferred late");
    expect(lastBody().late_justification_doc.url).toBe("justification.pdf");

    await svc.submitClaim({
      patient_unique_id: "PAT-1",
      unique_id: "EPI-9",
      abhanumber: "91-1",
      finalBillAmount: 1000,
      dischargeDate: "2026-08-14",
      late_justification: "",
      late_justification_doc: null,
    });
    expect(lastBody().late_justification).toBeUndefined();
    expect(lastBody().late_justification_doc).toBeUndefined();
  });

  it("posts multipart document fields and drops the json Content-Type", async () => {
    const file = new File(["%PDF"], "scan.pdf", { type: "application/pdf" });
    await svc.uploadNhcxDocument({
      unique_id: "EPI-9",
      stage: "pre_auth",
      package_code: "MC022A",
      code: "MAND0059",
      name: "ECG",
    }, file);
    expect(lastPath()).toContain("/documents/upload");
    const body = lastBody();
    expect(body).toBeInstanceOf(FormData);
    expect(body.get("unique_id")).toBe("EPI-9");
    expect(body.get("stage")).toBe("pre_auth");
    expect(body.get("package_code")).toBe("MC022A");
    expect(body.get("code")).toBe("MAND0059");
    expect(body.get("name")).toBe("ECG");
    expect(body.get("file")).toBeTruthy();
    const headers = {
      "Content-Type": "application/json",
      delete(name) { delete this[name]; },
    };
    posted[posted.length - 1].config.transformRequest[0](body, headers);
    expect(headers["Content-Type"]).toBeUndefined();
  });

  it("uploads and lists query_response documents and includes query_response on submit bodies", async () => {
    const file = new File(["%PDF"], "query.pdf", { type: "application/pdf" });
    await svc.uploadNhcxDocument({
      unique_id: "EPI-9",
      stage: "claim",
      purpose: "query_response",
      name: "Query response document",
    }, file);
    expect(lastPath()).toContain("/documents/upload");
    expect(lastBody().get("purpose")).toBe("query_response");
    expect(lastBody().get("stage")).toBe("claim");

    await svc.listNhcxDocuments({
      unique_id: "EPI-9",
      stage: "pre_auth",
      purpose: "query_response",
    });
    expect(lastPath()).toContain("/documents/list");
    expect(lastBody()).toEqual({
      unique_id: "EPI-9",
      stage: "pre_auth",
      purpose: "query_response",
    });

    await svc.submitPreAuth({
      patient_unique_id: "PAT-1",
      unique_id: "EPI-9",
      abhanumber: "91-1",
      submit_type: "pre_auth_query_response",
      selectedPackages: [{ package_code: "LM100", procedures: [{ code: "LM100", display: "X", category: "Procedure" }], documents: [] }],
      query_response: {
        remarks: "Please see attached",
        documents: [{ url: "q.pdf", fileName: "q.pdf", contentType: "application/pdf" }],
      },
    });
    expect(lastPath()).toContain("/pre-authorization");
    expect(lastBody().query_response.remarks).toBe("Please see attached");
    expect(lastBody().query_response.documents[0].url).toBe("q.pdf");

    await svc.submitClaim({
      patient_unique_id: "PAT-1",
      unique_id: "EPI-9",
      abhanumber: "91-1",
      finalBillAmount: 1000,
      dischargeDate: "2026-08-14",
      query_response: { remarks: "", documents: [] },
    });
    expect(lastBody().query_response).toBeUndefined();
  });

  it("rejects a file over 10 MB before the request", async () => {
    const file = new File(["x"], "big.pdf", { type: "application/pdf" });
    Object.defineProperty(file, "size", { value: 11 * 1024 * 1024 });
    await expect(svc.uploadNhcxDocument({ unique_id: "EPI-9", stage: "pre_auth" }, file)).rejects.toThrow(/10 MB/);
    expect(posted).toHaveLength(0);
  });

  it("searches ICD rows by package, specialty, and query", async () => {
    await svc.searchPackageMaster({ package_code: "MC022A", specialty_code: "MC", query: "" });
    expect(lastPath()).toContain("/package-master/search");
    expect(lastBody()).toEqual({ package_code: "MC022A", specialty_code: "MC", query: "" });

    await svc.searchPackageMaster({ package_code: "MC022A", specialty_code: "MC", query: "heart" });
    expect(lastBody().query).toBe("heart");
  });

  it("face auth posts unique_id, process, txnId and aadhaar", async () => {
    await svc.faceAuthInit({ unique_id: "EPI-9", process: "Preauth" });
    expect(lastPath()).toContain("/faceauth/init");
    expect(lastBody()).toEqual({ unique_id: "EPI-9", process: "Preauth" });

    await svc.faceAuthCapturePid({ unique_id: "EPI-9", process: "Preauth", txnId: "txn-1" });
    expect(lastPath()).toContain("/capture/pid");
    expect(lastBody()).toEqual({ unique_id: "EPI-9", process: "Preauth", txnId: "txn-1" });

    await svc.faceAuthVerify({
      unique_id: "EPI-9",
      process: "Discharge",
      txnId: "txn-1",
      aadhaar: "123412341234",
    });
    expect(lastPath()).toContain("/v2/auth/verify");
    expect(lastBody()).toEqual({
      unique_id: "EPI-9",
      process: "Discharge",
      txnId: "txn-1",
      aadhaar: "123412341234",
    });
    expect(JSON.stringify(lastBody())).not.toContain("<encrypted>");

    await svc.faceAuthStatus({ unique_id: "EPI-9" });
    expect(lastPath()).toContain("/biometric/status");
    expect(lastBody()).toEqual({ unique_id: "EPI-9" });
  });

  it("fingerprint auth posts init and verify without aadhaar", async () => {
    await svc.fingerprintAuthInit({ unique_id: "EPI-9", process: "Preauth" });
    expect(lastPath()).toContain("/biometric/auth/init");
    expect(lastBody()).toEqual({ unique_id: "EPI-9", process: "Preauth", authMode: "FINGERPRINT" });

    await svc.fingerprintAuthVerify({
      unique_id: "EPI-9",
      process: "Discharge",
      txnId: "txn-fp",
      fingerPrintAuthPid: "pid-stand-in",
    });
    expect(lastPath()).toContain("/biometric/auth/verify");
    expect(lastBody()).toEqual({
      unique_id: "EPI-9",
      process: "Discharge",
      txnId: "txn-fp",
      authMode: "FINGERPRINT",
      fingerPrintAuthPid: "pid-stand-in",
    });

    await svc.irisAuthInit({ unique_id: "EPI-9", process: "Preauth" });
    expect(lastPath()).toContain("/biometric/auth/init");
    expect(lastBody()).toEqual({ unique_id: "EPI-9", process: "Preauth", authMode: "IRIS" });
    await svc.irisAuthVerify({
      unique_id: "EPI-9",
      process: "Discharge",
      txnId: "txn-iris",
      irisAuthPid: "pid-stand-in",
    });
    expect(lastBody()).toEqual({
      unique_id: "EPI-9",
      process: "Discharge",
      txnId: "txn-iris",
      authMode: "IRIS",
      irisAuthPid: "pid-stand-in",
    });
    expect(lastBody().aadhaar).toBeUndefined();
  });

  it("claim body keeps discharge questionnaire answers", async () => {
    await svc.submitClaim({
      patient_unique_id: "PAT-1",
      unique_id: "EPI-9",
      abhanumber: "91-1",
      finalBillAmount: 1000,
      questionnaire_answers: [{
        questionnaire_id: "100024",
        questionnaire_url: "https://payer.gov.in/policy/questionnaire/100024",
        answers: [{ link_id: "100095", value: "remarks" }],
      }],
    });
    expect(lastPath()).toContain("/claim-submission");
    expect(lastBody().questionnaire_answers[0].questionnaire_id).toBe("100024");
    expect(lastBody().questionnaire_answers[0].answers[0].value).toBe("remarks");
    expect(lastBody().finalBillAmount).toBe(1000);
  });

  it("payment ack returns the success envelope", async () => {
    const env = await svc.acknowledgePayment({
      unique_id: "EPI-9",
      patient_unique_id: "PAT-1",
      abhanumber: "91560876717185",
      claimNumber: "CLM-1",
    });
    expect(lastPath()).toContain("/payment-acknowledgment");
    expect(lastBody()).toMatchObject({
      unique_id: "EPI-9",
      patient_unique_id: "PAT-1",
      claimNumber: "CLM-1",
      abhanumber: "91560876717185",
    });
    expect(env).toEqual({ success: true, data: {} });
  });

  it("reads can_acknowledge only when the backend sends true", () => {
    expect(canAcknowledgePayment({ can_acknowledge: true })).toBe(true);
    expect(canAcknowledgePayment({ steps: { payment: { can_acknowledge: true } } })).toBe(true);
    expect(canAcknowledgePayment({ progress: { payment_notice: { can_acknowledge: true } } })).toBe(true);
    expect(canAcknowledgePayment({ data: { can_acknowledge: true } })).toBe(true);
    expect(canAcknowledgePayment({ can_acknowledge: false })).toBe(false);
    expect(canAcknowledgePayment({})).toBe(false);
    expect(canAcknowledgePayment(null)).toBe(false);
  });

  it("raises an erroneous claim for the balance only", async () => {
    await svc.raiseClaimArbitration({
      unique_id: "EPI-9",
      differenceAmount: 1150,
      remarks: "Balance amount",
      documents: [{ code: "INF", contentType: "application/pdf", fileName: "justification.pdf", url: "azure-name.pdf" }],
      reasonCode: "partialpayment",
    });
    expect(lastPath()).toContain("/claim-arbitration");
    expect(lastBody()).toEqual({
      unique_id: "EPI-9",
      differenceAmount: 1150,
      remarks: "Balance amount",
      documents: [{ code: "INF", contentType: "application/pdf", fileName: "justification.pdf", url: "azure-name.pdf" }],
    });
    const open = {
      eligible: true,
      status: "not_raised",
      claimed_amount: 3105,
      approved_amount: 1955,
      max_amount: 1150,
    };
    expect(readErroneous({ data: { erroneous: open } })).toEqual(open);
    expect(canRaiseErroneous(open)).toBe(true);
    expect(canRaiseErroneous({
      ...open,
      eligible: false,
      blocked_reason: "Acknowledge the settled payment (workflow 17) before raising an erroneous claim",
    })).toBe(false);
    expect(canRaiseErroneous({ ...open, status: "pending" })).toBe(false);
    expect(canRaiseErroneous({ ...open, status: "queried" })).toBe(false);
    expect(canRaiseErroneous({ ...open, status: "error" })).toBe(true);
    expect(erroneousAmountError(open, 1151)).toMatch(/cannot be more than 1150/);
    expect(erroneousAmountError(open, 1150)).toBe("");
    expect(erroneousDocumentError(null)).toMatch(/supporting document/);
    expect(erroneousDocumentError({ name: "justification.pdf" })).toBe("");
    expect(canRaiseErroneous({
      ...open,
      eligible: false,
      deduction_percent: 21,
      blocked_reason: "Deduction is 21% (more than 20%) - goes to Reappeal (CRC), not Erroneous claim",
    })).toBe(false);
  });

  it("shows the package API message when medical and surgical packages are combined", async () => {
    mockNhcxHttpError = {
      status: 400,
      data: { statusCode: 400, error: "Bad Request", message: "Medical and surgical packages cannot be combined" },
    };
    await expect(svc.selectPackage({
      unique_id: "EPI-9",
      selectedPackages: [
        { package_code: "SG096A", category_code: "SG", stratification_allowed: "N" },
        { package_code: "MG004A", category_code: "MG", stratification_allowed: "Y" },
      ],
    })).rejects.toThrow("Medical and surgical packages cannot be combined");
  });

  it("keeps resume on pre-auth until the claim is submitted", () => {
    const map = require("../integration/nhcxDashboardMap");
    expect(map.resumeBeatFromProgress({
      current_stage: "claim",
      enhancement_pending: true,
    })).toBe("preauth");
    expect(map.resumeBeatFromProgress({
      current_stage: "claim",
      steps: {
        pre_authorization: {
          requests: [{ request_no: 2, submission_type: "enhancement", status: "queried" }],
        },
      },
    })).toBe("preauth");
    expect(map.resumeBeatFromProgress({
      current_stage: "claim",
      enhancement_pending: true,
      steps: { claim: { status: "in_progress" } },
    })).toBe("claim");
    expect(map.resumeBeatFromProgress({
      current_stage: "admission",
      enhancement_pending: true,
    })).toBe("preauth");
    // IPD ward/bed + NHCX admission completed must not skip unfinished pre-auth.
    expect(map.resumeBeatFromProgress({
      current_stage: "claim",
      ward: "A1",
      bed: "12",
      admissionId: "ADM-1",
      progress: {
        coverage_eligibility: { success: true, status: "completed" },
        selected_package: { success: true, status: "completed" },
        pre_auth: { success: false, status: "not_started" },
        claim: { success: false, status: "not_started" },
      },
      steps: {
        admission: { status: "completed", at: "2026-10-22T03:12:40.933Z" },
        pre_authorization: { status: "not_started" },
        claim: { status: "not_started" },
      },
    })).toBe("preauth");
    expect(map.isPreauthNotStarted({
      progress: { pre_auth: { status: "not_started" } },
      steps: { admission: { status: "completed" } },
    })).toBe(true);
    const meta = map.metaFromProgress({
      steps: {
        pre_authorization: {
          packages: [{ package_code: "MG001A", package_status: "approved" }],
          requests: [],
          total_approved_amount: 5000,
        },
      },
    });
    expect(meta.preauthPackages).toHaveLength(1);
    expect(meta.totalApprovedAmount).toBe(5000);
    expect(map.mapDashboardRow({ enhancement_pending: true, approved_amount: 8000 }).approved_amount).toBe(8000);
    expect(map.mapDashboardRow({ pending_communications: 2 }).pending_communications).toBe(2);
    expect(map.dashboardCashlessCategory({ pending_communications: 1, overall_status: "in_progress" })).toBe("attention");
    expect(map.dashboardCashlessCategory({ overall_status: "cancelled", current_stage: "claim" })).toBe("cancelled");
    expect(map.dashboardRowMayCancelPreauth({
      unique_id: "U1",
      overall_status: "in_progress",
      current_stage: "pre_auth",
    })).toBe(true);
    expect(map.dashboardRowMayCancelPreauth({
      unique_id: "U1",
      overall_status: "cancelled",
    })).toBe(false);
    expect(map.dashboardRowMayCancelPreauth({
      unique_id: "U1",
      overall_status: "in_progress",
      raw: { steps: { claim: { status: "in_progress" } } },
    })).toBe(false);
  });

  it("cancels a pre-auth with the payer reference and a reason", async () => {
    await svc.cancelPreAuth({
      unique_id: "EPI-9",
      intimationNumber: "AUTH-1",
      reasonCode: "TRT_NOT_REQUIRED",
      reasonDisplay: "Treatment not required",
      remarks: "  Beneficiary left  ",
    });
    expect(lastPath()).toContain("/cancel-preauthorization");
    expect(lastBody()).toEqual({
      unique_id: "EPI-9",
      intimationNumber: "AUTH-1",
      reasonCode: "TRT_NOT_REQUIRED",
      reasonDisplay: "Treatment not required",
      remarks: "Beneficiary left",
    });
  });

  it("keeps a newborn birth proof on pre-auth and claim, and lists payers", async () => {
    const proof = { code: "BCF", url: "birth.pdf", fileName: "birth.pdf" };
    await svc.submitPreAuth({
      patient_unique_id: "PAT-1",
      unique_id: "EPI-9",
      abhanumber: "91-1",
      newborn_birth_proof: proof,
    });
    expect(lastBody().newborn_birth_proof).toEqual(proof);
    await svc.submitClaim({
      patient_unique_id: "PAT-1",
      unique_id: "EPI-9",
      abhanumber: "91-1",
      finalBillAmount: 1000,
      newborn_birth_proof: proof,
    });
    expect(lastBody().newborn_birth_proof).toEqual(proof);
    await svc.listPayers({ role: "payer", search: "Himachal", entitytype: "NON_GOV" });
    expect(lastPath()).toContain("/participants-list");
    expect(lastBody()).toEqual({ role: "payer", search: "Himachal", entitytype: "NON_GOV" });
    expect(lastBody().fromdate).toBeUndefined();
    expect(lastBody().todate).toBeUndefined();
  });

  it("sends discovery coverage eligibility with payername", async () => {
    await svc.discoveryCoverageEligibility({
      identifiertype: "MemberId",
      identifiervalue: "SBXSTG004",
      unique_id: "EPI-9",
      payerid: "1518@hcx",
      payername: "SHA HP",
    });
    expect(lastPath()).toContain("/discovery-coverage-eligibility");
    expect(lastBody()).toEqual({
      identifiertype: "MemberId",
      identifiervalue: "SBXSTG004",
      unique_id: "EPI-9",
      purpose: "discovery",
      payerid: "1518@hcx",
      payername: "SHA HP",
    });
    await svc.requestInsurancePlan({
      payerid: "1518@hcx",
      policyNumber: "PMJAY/HP/S/G",
      providerId: "SBX_000497",
      unique_id: "EPI-9",
    });
    expect(lastPath()).toContain("/insurance-plan");
    expect(lastBody().policyNumber).toBe("PMJAY/HP/S/G");
    expect(lastBody().providerId).toBe("SBX_000497");
  });

  it("reads payer communications for the episode", async () => {
    await svc.getPatientCommunications({ unique_id: "EPI-9", patient_unique_id: "PAT-1" });
    expect(lastPath()).toContain("/get-patient-communications");
    expect(lastBody().unique_id).toBe("EPI-9");
    expect(lastBody().patient_unique_id).toBe("PAT-1");
  });

  it("asks for discharge requirements with the selected type", async () => {
    await svc.getClaimRequirements({ unique_id: "EPI-9", discharge_type: "DTH" });
    expect(lastPath()).toContain("/get-claim-requirements");
    expect(lastBody()).toEqual({ unique_id: "EPI-9", discharge_type: "DTH" });
  });

  it("sends the unspecified procedure and amount without stratification", async () => {
    await svc.submitPreAuth({
      patient_unique_id: "PAT-1",
      unique_id: "EPI-9",
      abhanumber: "91-1",
      providerId: "SBX_000497",
      useCase: "new",
      selectedPackages: [{
        package_code: "SGU100",
        category_code: "SG",
        unspecified: true,
        proposed_amount: 10000,
        stratification_allowed: "Y",
        stratification_details: { code: "STRAT", amount: 1 },
        procedures: [{ display: "Laparoscopic excision", category: "Procedure" }],
        documents: [],
      }],
    });
    const pkg = lastBody().selectedPackages[0];
    expect(pkg.proposed_amount).toBe(10000);
    expect(pkg.procedures[0].display).toBe("Laparoscopic excision");
    expect(pkg.stratification_allowed).toBeUndefined();
    expect(pkg.stratification_details).toBeUndefined();
    expect(pkg.unspecified).toBeUndefined();
  });

  it("updateAdmission sends the created admission id, ward title, room title, and episode", async () => {
    await svc.updateNhcxAdmission({
      admissionId: "ADM-83H3CUKKBL",
      ward: "ICU",
      bed: "ICU_BED_4",
      unique_id: "e42e7a6a-8abb-4dc1-a691-2699d406730b",
    });
    expect(lastPath()).toContain("/updateAdmission");
    expect(lastBody()).toEqual({
      admissionId: "ADM-83H3CUKKBL",
      ward: "ICU",
      bed: "ICU_BED_4",
      unique_id: "e42e7a6a-8abb-4dc1-a691-2699d406730b",
    });
  });

  it("saves, lists, and deletes a cyclic visit without adding it to the claim", async () => {
    const report = {
      url: "dialysis-1.pdf",
      fileName: "dialysis-1.pdf",
      contentType: "application/pdf",
      preview_url: "https://preview.example/dialysis-1.pdf",
    };
    const bioAuth = {
      verified: true,
      method: "FACE_AUTH",
      verified_at: "2026-09-01T08:55:10.657Z",
      reference_id: "4f08cb86-fb9d-4711-9a0e-e85415f5390b",
    };
    await svc.saveCyclicSession({
      unique_id: "EPI-9",
      package_code: "MG072D",
      start_time: "2026-09-01T09:00:00+05:30",
      end_time: "2026-09-01T13:00:00+05:30",
      bio_auth: bioAuth,
      report,
    });
    expect(lastPath()).toContain("/cyclic/session/save");
    expect(lastBody()).toEqual({
      unique_id: "EPI-9",
      package_code: "MG072D",
      start_time: "2026-09-01T09:00:00+05:30",
      end_time: "2026-09-01T13:00:00+05:30",
      bio_auth: bioAuth,
      report: {
        url: "dialysis-1.pdf",
        fileName: "dialysis-1.pdf",
        contentType: "application/pdf",
      },
    });
    await svc.saveCyclicSession({
      unique_id: "EPI-9",
      package_code: "MG072D",
      session_date: "2026-09-01",
      end_time: "2026-09-01T14:00:00+05:30",
    });
    expect(lastBody()).toEqual({
      unique_id: "EPI-9",
      package_code: "MG072D",
      session_date: "2026-09-01",
      end_time: "2026-09-01T14:00:00+05:30",
    });
    await svc.listCyclicSessions({ unique_id: "EPI-9", package_code: "MG072D" });
    expect(lastPath()).toContain("/cyclic/session/list");
    expect(lastBody()).toEqual({ unique_id: "EPI-9", package_code: "MG072D" });
    await svc.deleteCyclicSession({ unique_id: "EPI-9", package_code: "MG072D", session_date: "2026-09-01" });
    expect(lastPath()).toContain("/cyclic/session/delete");
    expect(lastBody()).toEqual({ unique_id: "EPI-9", package_code: "MG072D", session_date: "2026-09-01" });
  });

  it("downloads Mangal Kamna Patra as a PDF and lists claim documents", async () => {
    const downloaded = await svc.downloadMangalKamnaPatra({
      unique_id: "EPI-9",
      hospital_name: "City Hospital",
      doctor_name: "Dr. Mehta",
      admission_date: "2026-10-10",
      discharge_date: "2026-10-15",
    });
    expect(lastPath()).toContain("/documents/mangal-kamna-patra");
    expect(lastBody()).toEqual({
      unique_id: "EPI-9",
      hospital_name: "City Hospital",
      doctor_name: "Dr. Mehta",
      admission_date: "2026-10-10",
      discharge_date: "2026-10-15",
    });
    expect(posted[posted.length - 1].config?.responseType).toBe("blob");
    expect(downloaded.filename).toBe("Mangal_Kamna_Patra_EPI-9.pdf");
    expect(downloaded.blob).toBeInstanceOf(Blob);
    await svc.listNhcxDocuments({ unique_id: "EPI-9", stage: "claim" });
    expect(lastPath()).toContain("/documents/list");
    expect(lastBody()).toEqual({ unique_id: "EPI-9", stage: "claim" });
  });
});

describe("an enhancement with the payer does not hold up approved packages", () => {
  const dash = require("../integration/nhcxDashboardMap");
  const { preauthRequestWithPayer } = require("../integration/nhcxEnhancement");
  const progress = {
    current_stage: "claim",
    enhancement_pending: true,
    financials: { pre_auth_approved_amount: 6000 },
    steps: {
      pre_authorization: {
        submit_type: null,
        requests: [
          { request_no: 1, submission_type: "pre_auth", status: "approved" },
          { request_no: 2, submission_type: "enhancement", status: "pending" },
        ],
        packages: [
          { package_code: "MG072C", package_status: "approved" },
          { package_code: "ER003A", package_status: "pending" },
        ],
      },
    },
  };

  it("resumes past Pre-auth when a package is approved", () => {
    expect(dash.resumeBeatFromProgress(progress)).toBe("admission");
  });

  it("still holds on Pre-auth when nothing is approved", () => {
    const none = JSON.parse(JSON.stringify(progress));
    none.steps.pre_authorization.packages = [{ package_code: "ER003A", package_status: "pending" }];
    expect(dash.resumeBeatFromProgress(none)).toBe("preauth");
  });

  it("a request with the payer turns the pre-auth page read-only", () => {
    expect(preauthRequestWithPayer({ requests: progress.steps.pre_authorization.requests })).toBe(true);
    expect(preauthRequestWithPayer({ canSubmit: false, blockedReason: "Previous request is still pending" })).toBe(true);
    expect(preauthRequestWithPayer({ requests: [{ status: "approved" }], canSubmit: true })).toBe(false);
  });
});
