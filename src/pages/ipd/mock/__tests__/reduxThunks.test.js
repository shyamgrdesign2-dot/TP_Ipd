/** @jest-environment ./src/pages/ipd/mock/__testenv__/jsdomNoCanvas.js */
/**
 * End to end through the real axiosService instance (with its dev-only install hook) and the
 * real IPD redux thunks: every request is for a demo patient, so nothing reaches the network.
 */
import { MOCK_PATIENTS } from "../fixtures/common";

jest.mock("axios", () => jest.requireActual("axios/dist/node/axios.cjs"));
jest.mock("../../../../firebase", () => ({ __esModule: true, db: {}, storage: {}, default: {} }));

const S = MOCK_PATIENTS.stylus;
const T = MOCK_PATIENTS.typed;
const ids = (p) => ({ patientId: p.patientId, admissionId: p.admissionId });

let store;
let slices;
const ORIGINAL_ENV = process.env.NODE_ENV;

beforeAll(async () => {
  const util = require("util");
  if (!global.TextEncoder) global.TextEncoder = util.TextEncoder;
  if (!global.TextDecoder) global.TextDecoder = util.TextDecoder;
  jest.spyOn(console, "info").mockImplementation(() => {});
  jest.spyOn(console, "log").mockImplementation(() => {});
  window.localStorage.setItem("ipd-mock", "1");
  // The install hook in axiosService only runs in development builds.
  process.env.NODE_ENV = "development";
  const api = (await import("../../../../api/services/axiosService")).default;
  expect(api.__ipdMockInstalled).toBe(true);
  const { configureStore } = await import("@reduxjs/toolkit");
  slices = {
    progressNotes: await import("../../../../redux/ipd/progressNotesSlice"),
    consultantNotes: await import("../../../../redux/ipd/consultantNotesSlice"),
    assessment: await import("../../../../redux/ipd/assessmentsFormSlice"),
    otNotes: await import("../../../../redux/ipd/otNotesSlice"),
    crossReferral: await import("../../../../redux/ipd/crossReferralSlice"),
    dischargeSummary: await import("../../../../redux/ipd/dischargeSummarySlice"),
  };
  store = configureStore({
    reducer: Object.fromEntries(Object.entries(slices).map(([k, m]) => [k, m.default])),
    middleware: (gdm) => gdm({ serializableCheck: false, immutableCheck: false }),
  });
});

afterAll(() => {
  process.env.NODE_ENV = ORIGINAL_ENV;
  window.localStorage.clear();
});

it("progress and consultant notes thunks fulfil for both patients", async () => {
  for (const p of [S, T]) {
    const pn = await store.dispatch(slices.progressNotes.getProgressNotes(ids(p)));
    expect(pn.meta.requestStatus).toBe("fulfilled");
    const cn = await store.dispatch(slices.consultantNotes.getConsultantNotes(ids(p)));
    expect(cn.meta.requestStatus).toBe("fulfilled");
  }
  expect(store.getState().progressNotes.progressNotes.length).toBeGreaterThan(5);
});

it("assessment, OT, cross referral and discharge summary thunks fulfil", async () => {
  for (const p of [S, T]) {
    const results = await Promise.all([
      store.dispatch(slices.assessment.getAssessmentsData(ids(p))),
      store.dispatch(slices.otNotes.getOtNotesData(ids(p))),
      store.dispatch(slices.crossReferral.getCrossReferralData(ids(p))),
      store.dispatch(slices.dischargeSummary.getDischargeSummaryData(ids(p))),
      store.dispatch(slices.dischargeSummary.getDischargeSummaryVersions(ids(p))),
    ]);
    results.forEach((r) => expect(r.meta.requestStatus).toBe("fulfilled"));
  }
  const state = store.getState();
  expect(state.otNotes.otNotesData).toHaveLength(2);
  expect(state.crossReferral.crossReferralData.length).toBeGreaterThan(0);
  expect(state.assessment.assessmentsData).toBeTruthy();
});
