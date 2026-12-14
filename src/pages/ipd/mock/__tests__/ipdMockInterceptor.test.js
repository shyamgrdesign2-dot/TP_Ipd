/** @jest-environment ./src/pages/ipd/mock/__testenv__/jsdomNoCanvas.js */
import fs from "fs";
import path from "path";
import axios from "axios";
import mainConfig from "../../../../config";
import {
  IPD_MOCK_STORAGE_KEY,
  handleIpdMockRequest,
  installIpdMock,
  isIpdMockActive,
  mockPatientKeyFor,
  resetIpdMockStore,
  syncIpdMockOptIn,
} from "../ipdMockInterceptor";
import { MOCK_PATIENTS } from "../fixtures/common";

// axios 1.x ships ESM that this Jest setup does not transform; use its CJS build.
jest.mock("axios", () => jest.requireActual("axios/dist/node/axios.cjs"));
// writtenEntriesApi reaches src/utils/utils.js, which initialises Firebase on import.
jest.mock("../../../../firebase", () => ({ __esModule: true, db: {}, storage: {}, default: {} }));

const IPD = mainConfig.ipd_api_url;
const S = MOCK_PATIENTS.stylus;
const T = MOCK_PATIENTS.typed;
const q = (p) => `patientId=${p.patientId}&admissionId=${p.admissionId}`;

/** A stand-in for the network adapter: records what reached "the server". */
const fakeNetwork = (data = { ok: true }) =>
  jest.fn(async (config) => ({ data, status: 200, statusText: "OK", headers: {}, config, request: {} }));

const call = (config, network = fakeNetwork()) =>
  handleIpdMockRequest({ method: "get", headers: {}, ...config }, network, { latency: 0 });

beforeAll(() => {
  // writtenEntriesApi pulls in src/utils/utils.js, whose deps expect these browser globals.
  const util = require("util");
  if (!global.TextEncoder) global.TextEncoder = util.TextEncoder;
  if (!global.TextDecoder) global.TextDecoder = util.TextDecoder;
  jest.spyOn(console, "info").mockImplementation(() => {});
});

beforeEach(() => {
  window.localStorage.clear();
  resetIpdMockStore();
});

describe("opt-in and production safety", () => {
  it("is inert outside development, even when opted in", () => {
    window.localStorage.setItem(IPD_MOCK_STORAGE_KEY, "1");
    expect(process.env.NODE_ENV).toBe("test");
    expect(isIpdMockActive()).toBe(false);
    expect(isIpdMockActive({ env: "production" })).toBe(false);
  });

  it("needs the opt-in flag in development", () => {
    expect(isIpdMockActive({ env: "development" })).toBe(false);
    window.localStorage.setItem(IPD_MOCK_STORAGE_KEY, "1");
    expect(isIpdMockActive({ env: "development" })).toBe(true);
  });

  it("?ipdMock=1 / ?ipdMock=0 on an /ipd URL toggles the flag; other paths are ignored", () => {
    syncIpdMockOptIn({ pathname: "/appointments", search: "?ipdMock=1" });
    expect(window.localStorage.getItem(IPD_MOCK_STORAGE_KEY)).toBeNull();
    syncIpdMockOptIn({ pathname: "/ipd/inPatients", search: "?ipdMock=1" });
    expect(window.localStorage.getItem(IPD_MOCK_STORAGE_KEY)).toBe("1");
    syncIpdMockOptIn({ pathname: "/ipd/patient-details", search: "?ipdMock=0" });
    expect(window.localStorage.getItem(IPD_MOCK_STORAGE_KEY)).toBeNull();
  });

  it("an installed interceptor leaves every request untouched when inactive", async () => {
    window.localStorage.setItem(IPD_MOCK_STORAGE_KEY, "1");
    const network = fakeNetwork({ real: true });
    const instance = axios.create({ adapter: network });
    installIpdMock(instance);
    installIpdMock(instance); // idempotent
    const res = await instance.get(`${IPD}/progress-notes?${q(S)}`);
    expect(res.data).toEqual({ real: true });
    expect(network).toHaveBeenCalledTimes(1);
  });
});

describe("routing", () => {
  it("recognises mock requests by id, UHID or admission number", () => {
    expect(mockPatientKeyFor(`/x?patientId=${T.patientId}`)).toBe("typed");
    expect(mockPatientKeyFor(`/x?mrno=${S.uhid}`)).toBe("stylus");
    expect(mockPatientKeyFor("/x?patientId=145303267914")).toBeNull();
  });

  it("passes non-mock requests to the network unchanged", async () => {
    const network = fakeNetwork({ real: true });
    const config = { url: `${IPD}/progress-notes?patientId=145303267914&admissionId=99`, method: "put", data: "{}" };
    const res = await call(config, network);
    expect(network).toHaveBeenCalledTimes(1);
    expect(network.mock.calls[0][0]).toMatchObject(config);
    expect(res.data).toEqual({ real: true });
  });

  it("never sends a mock-patient write to the network and keeps it in memory", async () => {
    const network = fakeNetwork();
    const before = (await call({ url: `${IPD}/progress-notes?${q(T)}` }, network)).data;
    const save = await call(
      { url: `${IPD}/progress-notes?${q(T)}`, method: "put", data: JSON.stringify({ date: "2026-12-07T10:00:00.000Z", vitals: { pulse: 80 } }) },
      network
    );
    expect(save.data.data._id).toMatch(/^ipdmock-typed-pn-new-/);
    const after = (await call({ url: `${IPD}/progress-notes?${q(T)}` }, network)).data;
    expect(after).toHaveLength(before.length + 1);
    // unknown routes are answered locally too
    const other = await call({ url: `${IPD}/patients/transfer-ward?admissionId=${T.admissionId}`, method: "put", data: "{}" }, network);
    expect(other.data.success).toBe(true);
    expect(network).not.toHaveBeenCalled();
  });

  it("adds the demo rows to the active InPatients list only", async () => {
    const network = fakeNetwork({ patients: [{ _id: "real-1", details: { id: "1", name: "Real" } }], pagination: { total: 1 } });
    const listUrl = (extra) =>
      `${IPD}/patients?page=1&limit=100&search=&ward=&patientId=&startDate=&endDate=&doctorIdsFilter=&sort=admittedOn:desc${extra}`;
    const active = await call({ url: listUrl("&isDischarged=false&sentForApproval=false&isIntimateDischarged=false") }, network);
    const ids = active.data.patients.map((row) => row._id);
    expect(ids).toEqual([S.admissionDocId, T.admissionDocId, "real-1"]);
    const discharged = await call({ url: listUrl("&isDischarged=true&sentForApproval=false&isIntimateDischarged=false") }, network);
    expect(discharged.data.patients.map((row) => row._id)).toEqual(["real-1"]);
  });

  it("strips mock admission ids from the billing batch", async () => {
    const network = fakeNetwork({});
    await call({ baseURL: "https://billing.example", url: `/api/v1/billing/ipd-bill/getByAdmissionIds?admissionIds=real-9&admissionIds=${S.admissionId}` }, network);
    expect(network.mock.calls[0][0].url).toBe("/api/v1/billing/ipd-bill/getByAdmissionIds?admissionIds=real-9");
    const onlyMock = fakeNetwork({});
    await call({ baseURL: "https://billing.example", url: `/api/v1/billing/ipd-bill/getByAdmissionIds?admissionIds=${S.admissionId}` }, onlyMock);
    expect(onlyMock).not.toHaveBeenCalled();
  });

  it("serves handwritten page images that exist under public/ipd-mock", async () => {
    const rows = (await call({ url: `${IPD}/progress-notes?${q(S)}` })).data;
    const files = rows.flatMap((row) => row.progressNotes.smartIpdFiles);
    expect(files.length).toBeGreaterThan(0);
    for (const name of files) {
      const res = await call({ url: `https://digitize.example/api/v1/presco/file-url?fileName=${name}` });
      const rel = new URL(res.data.fileUrl).pathname;
      expect(fs.existsSync(path.join(process.cwd(), "public", rel))).toBe(true);
    }
  });

  it("appends demo Presco templates after the clinic's own", async () => {
    const network = fakeNetwork({ records: [{ id: "real-tpl" }] });
    const res = await call({ url: "https://digitize.example/api/v1/presco/templates?type=ipd&formKey=progress" }, network);
    expect(res.data.records.map((t) => t.id)).toEqual(["real-tpl", "ipdmock-tpl-progress"]);
    expect(res.data.records[1].formJson.sections.length).toBeGreaterThan(0);
  });
});

describe("fixtures satisfy the consuming code", () => {
  it("list rows format for the InPatients table and the workspace header", async () => {
    const { formatPatientsForTable } = await import("../../inPatients/staticData");
    const { buildPatientRows } = await import("../fixtures/patients");
    const [row] = formatPatientsForTable(buildPatientRows({ search: "stylus" }));
    expect(row).toMatchObject({
      patientName: S.name,
      contactNumber: "9000000001",
      ward: "Surgical Ward",
      bedNumber: "SW-12",
      doctorName: "Dr. Arjun Mehta",
      admissionId: S.admissionId,
      mrno: S.uhid,
    });
    expect(row.patientData.details.uhid).toBe(S.uhid);
  });

  it("stylus notes are written AND digitized; typed notes are typed", async () => {
    const { isWrittenFormNote, unwrapRowToTabRx } = await import("../../tabRx/services/writtenEntriesApi");
    const forms = [
      ["progress", "/progress-notes"],
      ["consultantNotes", "/consultant-notes"],
      ["otNotes", "/ot-notes"],
      ["crossReferral", "/cross-referral"],
    ];
    for (const [formKey, route] of forms) {
      const stylus = (await call({ url: `${IPD}${route}?${q(S)}` })).data;
      const typed = (await call({ url: `${IPD}${route}?${q(T)}` })).data;
      expect(stylus.length).toBeGreaterThan(0);
      expect(typed.length).toBeGreaterThan(0);
      stylus.forEach((row) => {
        expect(isWrittenFormNote(row, formKey)).toBe(true);
      });
      // Every Stylus note is digitized except one deliberate Progress demo (07 Dec, 4:10 PM),
      // kept handwriting-only to show the Digitize call to action.
      const notDone = stylus.filter((row) => unwrapRowToTabRx(row, formKey).digitization.status !== "done");
      expect(notDone).toHaveLength(formKey === "progress" ? 1 : 0);
      typed.forEach((row) => expect(isWrittenFormNote(row, formKey)).toBe(false));
    }
    const ot = (await call({ url: `${IPD}/ot-notes?${q(T)}` })).data;
    expect(ot).toHaveLength(2);
  });

  it("assessment and discharge summary load for both patients", async () => {
    const { clinicalDischargeBody } = await import("../../../../utils/dischargeSummaryBody");
    for (const p of [S, T]) {
      const assessment = (await call({ url: `${IPD}/assessments?${q(p)}` })).data;
      expect(assessment._id).toBeTruthy();
      expect(assessment.assessment).toBeTruthy();
      const ds = (await call({ url: `${IPD}/discharged-summary?${q(p)}` })).data;
      expect(Object.keys(clinicalDischargeBody(ds)).length).toBeGreaterThan(5);
      const versions = (await call({ url: `${IPD}/discharged-summary/versions?${q(p)}` })).data;
      expect(versions.data.versions.length).toBeGreaterThanOrEqual(2);
    }
    const stylus = (await call({ url: `${IPD}/assessments?${q(S)}` })).data;
    expect(stylus.assessment.smartIpdFiles.length).toBeGreaterThan(0);
    expect(stylus.assessment.reviewedData).toBeTruthy();
  });

  it("labs, records and activity logs are filled", async () => {
    const genx = (await call({ url: `${IPD}/genx2/lab-results?uhid=${T.uhid}&page=0` })).data;
    expect(genx.data.length).toBeGreaterThan(0);
    const scans = (await call({ url: `${IPD}/docs?${q(S)}&category=scan_results` })).data;
    expect(scans.length).toBeGreaterThan(2);
    const records = (await call({ url: `${IPD}/docs?${q(S)}&category=medical_records` })).data;
    expect(records.length).toBeGreaterThan(2);
    const logs = (await call({ url: `${IPD}/activity-logs?admissionId=${S.admissionId}` })).data;
    expect(logs.length).toBeGreaterThan(10);
  });

  it("no fixture string contains an em dash", async () => {
    const dir = path.join(__dirname, "..", "fixtures");
    fs.readdirSync(dir).forEach((file) => {
      expect(fs.readFileSync(path.join(dir, file), "utf8")).not.toMatch(/\u2014/);
    });
  });
});
