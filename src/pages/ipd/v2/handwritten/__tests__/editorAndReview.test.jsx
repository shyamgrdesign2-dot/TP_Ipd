/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-unnecessary-act -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/* eslint-disable testing-library/no-node-access, testing-library/no-container */
/**
 * Stylus editor and digitize review (v2) parity tests. Each flow runs on the LEGACY view and on
 * the v2 view against the same mocked services, and compares the request arguments (payload
 * identity: saveTabRxEntry, saveReviewedProgressNote), plus the legacy copy of every state.
 */
import React from "react";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import IpdTabRxEditor from "../../../tabRx/IpdTabRxEditor";
import IpdTabRxReview from "../../../tabRx/IpdTabRxReview";
import TabRxEditorV2, { EDITOR_COPY, patientLineOf } from "../TabRxEditorV2";
import { keepOnScreen } from "../useEditorOrientation";
import TabRxReviewV2, { REVIEW_COPY } from "../TabRxReviewV2";
import {
  getTabRxEntry,
  listAllFormEntries,
  saveTabRxEntry,
  digitizeAndSaveOcr,
  saveReviewedProgressNote,
  loadPrescoFormJson,
} from "../../../tabRx/services/writtenEntriesApi";
import { getTabRxDraft } from "../../../tabRx/services/writtenDraftsApi";
import { getMetadata, getTemplates } from "../../../tabRx/canvas/services/templateService";
import toast from "../../../tabRx/components/tabRxToast";
import { renderV2 } from "../../__tests__/testUtils";
import { optionArgFor, toDayjsTime, toHHmm, fromDropdownValue } from "../editorGlue";

jest.mock("../../../../../shared/remoteComponents", () => require("../../__tests__/testUtils").remoteComponentsMock());
jest.mock("@dhspl-tatvacare/tesseract-ui/styles.css", () => ({}), { virtual: true });
jest.mock("../../../../../firebase.js", () => ({ __esModule: true, app: {}, db: {}, storage: {} }));
jest.mock("html2pdf.js", () => ({ __esModule: true, default: () => ({}) }));
jest.mock("axios", () => jest.requireActual("axios/dist/node/axios.cjs"));
jest.mock("jspdf", () => ({ __esModule: true, jsPDF: function jsPDF() {} }));

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useNavigate: () => mockNavigate,
}));

/* The canvas engine is a bridge: a stub with the same imperative API. */
const mockCanvasData = {
  strokesByPage: { 1: [{ points: [[1, 2]] }] },
  pagesMetadata: [{ type: "blank" }],
  selectedTemplateId: "blank",
};
jest.mock("../../../tabRx/canvas/TabRxCanvas", () => {
  const R = require("react");
  return {
    __esModule: true,
    default: R.forwardRef((props, ref) => {
      R.useImperativeHandle(ref, () => ({
        getCanvasData: () => mockCanvasData,
        exportToImages: () => Promise.resolve({ blobs: ["page-1-blob"] }),
      }));
      return R.createElement("div", { "data-testid": "tabrx-canvas", "data-template": String(props.initialTemplateId) });
    }),
  };
});
jest.mock("../../../tabRx/canvas/services/templateService", () => ({
  __esModule: true,
  getMetadata: jest.fn(),
  getTemplates: jest.fn(),
}));
jest.mock("../../../tabRx/services/writtenEntriesApi", () => ({
  __esModule: true,
  getTabRxEntry: jest.fn(),
  listAllFormEntries: jest.fn(),
  saveTabRxEntry: jest.fn(),
  digitizeAndSaveOcr: jest.fn(),
  saveReviewedProgressNote: jest.fn(),
  loadPrescoFormJson: jest.fn(),
}));
jest.mock("../../../tabRx/services/writtenDraftsApi", () => ({
  __esModule: true,
  tabRxDraftKey: ({ admissionId, formKey, entryId }) => `${admissionId}:${formKey}:${entryId || "new"}`,
  getTabRxDraft: jest.fn(),
  putTabRxDraft: () => Promise.resolve(),
  deleteTabRxDraft: () => Promise.resolve(),
}));
jest.mock("../../../tabRx/services/tabRxDigitize", () => ({
  __esModule: true,
  getFormTemplatePref: () => null,
  setFormTemplatePref: () => {},
}));
jest.mock("../../../tabRx/utils/tabRxExport", () => ({
  __esModule: true,
  resolveSmartIpdPageUrls: (files) => Promise.resolve(files.map((f) => `https://cdn.test/${f}`)),
}));
jest.mock("../../../tabRx/hooks/usePageImageUrls", () => ({
  __esModule: true,
  usePageImageUrls: (entry) => (entry?.smartIpdFiles || []).map((f) => `https://cdn.test/${f}`),
}));
jest.mock("../../../../../utils/utils", () => ({
  __esModule: true,
  getTokenData: () => ({ user_id: 7 }),
  isGenxIntegratedIpdHospital: () => false,
}));
jest.mock("../../../../../hooks/useOnlyViewMode", () => ({ __esModule: true, default: () => false }));
jest.mock("../../../../../redux/ipd/otNotesSlice", () => ({
  __esModule: true,
  getGenxSurgeonOptions: () => ({ type: "ot/genx" }),
  searchSurgeryProcedures: (q) => ({ type: "ot/search", payload: q }),
}));
jest.mock("../../../../../redux/ipd/inPatientsSlice", () => ({
  __esModule: true,
  fetchFilters: (args) => ({ type: "inPatients/filters", payload: args }),
}));
jest.mock("../../../../../redux/surgicalSlice", () => ({ __esModule: true, createSurgery: () => Promise.resolve() }));
jest.mock("../../../tabRx/components/tabRxToast", () => ({
  __esModule: true,
  default: { error: jest.fn(), info: jest.fn(), success: jest.fn(), warning: jest.fn() },
}));
jest.mock("../../../utils/printDownload", () => ({ __esModule: true, printModule: () => Promise.resolve(), downloadModule: () => Promise.resolve() }));
jest.mock("../../../../../components/GenRxLoaders", () => ({ __esModule: true, default: () => null }));

const PATIENT_DETAILS = { details: { id: 11, name: "Asha Rao", gender: "Female", age: 18 }, admissionId: 22 };
const PATIENT_DATA = { pm_fullname: "Asha Rao" };
const STORE = {
  doctors: { profile: { um_name: "Dr. Meera Iyer" } },
  otNotes: { surgeryProcedureOptions: [{ name: "Appendectomy" }], genxSurgeonOptions: [] },
  inPatients: { filters: { doctor: [{ id: 3, name: "Dr. Kumar", role: "Doctor" }] } },
};

beforeEach(() => {
  jest.clearAllMocks();
  window.sessionStorage.clear();
  getMetadata.mockImplementation(() => Promise.resolve({ data: { format: 1 } }));
  getTemplates.mockImplementation(() => Promise.resolve({ success: true, data: [] }));
  getTabRxDraft.mockImplementation(() => Promise.resolve(null));
  listAllFormEntries.mockImplementation(() => Promise.resolve([]));
  getTabRxEntry.mockImplementation(() => Promise.resolve(null));
  saveTabRxEntry.mockImplementation((entry) =>
    Promise.resolve({ ...entry, id: "saved-1", smartIpdFiles: ["smartipd_1.png"], createdBy: entry.createdBy }),
  );
});

/* ---- Editor -------------------------------------------------------------------------------- */

const editorState = (over = {}) => ({
  patientDetails: PATIENT_DETAILS,
  patient_data: PATIENT_DATA,
  fromTab: "inPatients",
  formKey: "progress",
  ...over,
});

const saveOnce = async (ui, state) => {
  const view = renderV2(ui, { route: "/ipd/patient-details/tab-rx", state, preloadedState: STORE });
  await screen.findByTestId("tabrx-canvas");
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save written" }));
  });
  await waitFor(() => expect(saveTabRxEntry).toHaveBeenCalled());
  const args = saveTabRxEntry.mock.calls[saveTabRxEntry.mock.calls.length - 1][0];
  view.unmount();
  return args;
};

describe("TabRxEditorV2", () => {
  test("Save written sends the same saveTabRxEntry payload as legacy", async () => {
    // Both editors start at "now": pin the clock so a minute boundary between the two renders
    // cannot change entryDate or the derived time period (was flaky under a loaded runner).
    const RealDate = global.Date;
    const FIXED = new RealDate("2026-12-04T05:00:15.000Z").getTime();
    global.Date = class extends RealDate {
      constructor(...args) {
        super(...(args.length ? args : [FIXED]));
      }

      static now() {
        return FIXED;
      }
    };
    let legacy;
    let v2;
    try {
      legacy = await saveOnce(<IpdTabRxEditor />, editorState());
      v2 = await saveOnce(<TabRxEditorV2 />, editorState());
    } finally {
      global.Date = RealDate;
    }
    const { entryDate: legacyDate, ...legacyRest } = legacy;
    const { entryDate: v2Date, ...v2Rest } = v2;
    expect(v2Rest).toEqual(legacyRest);
    expect(v2Date).toBe(legacyDate);
    expect(v2Rest).toMatchObject({
      formKey: "progress",
      patientId: 11,
      admissionId: 22,
      createdBy: { id: 7, name: "Dr. Meera Iyer", role: "Doctor" },
      pageImages: ["page-1-blob"],
      contentVersion: 1,
    });
    expect(toast.success).toHaveBeenCalledWith("Progress Note saved");
  });

  test("renders the legacy chrome: title, patient line, filled by, letterhead, both CTAs", async () => {
    renderV2(<TabRxEditorV2 />, { route: "/ipd/patient-details/tab-rx", state: editorState(), preloadedState: STORE });
    await screen.findByTestId("tabrx-canvas");
    // DS Header (as kit EditorShell): outline back, title, patient line.
    expect(within(document.querySelector("header")).getByText("Progress Notes")).toBeInTheDocument();
    expect(screen.getByText("Asha Rao (F, 18Y)")).toBeInTheDocument();
    expect(screen.getByText("Dr. Meera Iyer")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go back" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Letterhead" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Digitize & Save/ })).toBeInTheDocument();
    // One "Being filled by" band (the forms' FilledByStrip): name, then Date, Time, Time period.
    expect(screen.getByText("Being filled by")).toBeInTheDocument();
    expect(screen.getByLabelText("Date")).toBeInTheDocument();
    expect(screen.getByLabelText("Time")).toBeInTheDocument();
    expect(screen.getByLabelText("Time period")).toBeInTheDocument();
  });

  test("Discharge Summary saves as a draft (Save draft label)", async () => {
    renderV2(<TabRxEditorV2 />, {
      route: "/ipd/patient-details/tab-rx",
      state: editorState({ formKey: "dischargeSummary" }),
      preloadedState: STORE,
    });
    await screen.findByTestId("tabrx-canvas");
    expect(screen.getByRole("button", { name: "Save draft" })).toBeInTheDocument();
  });

  test("OT Notes: surgery fields are shown and both CTAs stay disabled while required ones are missing", async () => {
    renderV2(<TabRxEditorV2 />, {
      route: "/ipd/patient-details/tab-rx",
      state: editorState({ formKey: "otNotes" }),
      preloadedState: STORE,
    });
    await screen.findByTestId("tabrx-canvas");
    // All five surgery fields sit in the OT row with visible labels (owner, 09-Dec-2026).
    const otRow = document.querySelector('[data-kit="ot-details"]');
    expect(within(otRow).getAllByText("Surgery date").length).toBeGreaterThan(0);
    expect(within(otRow).getAllByText("Surgery start").length).toBeGreaterThan(0);
    expect(screen.getByLabelText(/^Surgery end/)).toBeInTheDocument();
    expect(screen.getByText("Surgery/Procedure")).toBeInTheDocument();
    expect(screen.getByText("Primary surgeon")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save written" })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Digitize & Save/ })).toBeDisabled();
  });

  test("someone else's entry opens read-only with the legacy notice and the saved pages", async () => {
    getTabRxEntry.mockImplementation(() =>
      Promise.resolve({
        id: "e9",
        formKey: "progress",
        entryDate: "2026-12-04T09:05:00.000Z",
        createdBy: { id: 99, name: "Dr. Other" },
        smartIpdFiles: ["smartipd_9.png"],
      }),
    );
    renderV2(<TabRxEditorV2 />, {
      route: "/ipd/patient-details/tab-rx",
      state: editorState({ entryId: "e9" }),
      preloadedState: STORE,
    });
    expect(await screen.findByText("Only Dr. Other can edit this entry.")).toBeInTheDocument();
    expect(await screen.findByAltText("Handwritten page 1")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save written" })).not.toBeInTheDocument();
  });

  test("an entry that no longer exists shows the load error and Back", async () => {
    renderV2(<TabRxEditorV2 />, {
      route: "/ipd/patient-details/tab-rx",
      state: editorState({ entryId: "gone" }),
      preloadedState: STORE,
    });
    expect(await screen.findByText(EDITOR_COPY.loadError)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go back" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back" })).toBeInTheDocument();
  });

  test("glue: kit values become the legacy shapes", () => {
    const t = toDayjsTime("14:35", "2026-12-04T09:05:00");
    expect(t.hour()).toBe(14);
    expect(t.minute()).toBe(35);
    expect(t.second()).toBe(0);
    expect(toHHmm(t)).toBe("14:35");
    expect(toDayjsTime(null)).toBeNull();
    const opts = [{ key: "{\"name\":\"A\"}", value: "A", label: "A" }];
    expect(optionArgFor(["A"], opts)).toEqual([opts[0]]);
    expect(optionArgFor("A", opts)).toBe(opts[0]);
    expect(fromDropdownValue("")).toBeUndefined();
    expect(patientLineOf(PATIENT_DETAILS, PATIENT_DATA)).toBe("Asha Rao (F, 18Y)");
  });
});

/* ---- Review -------------------------------------------------------------------------------- */

const reviewState = (over = {}) => ({
  patientDetails: PATIENT_DETAILS,
  patient_data: PATIENT_DATA,
  fromTab: "inPatients",
  formKey: "progress",
  entryId: "e1",
  redigitize: true,
  ...over,
});
const NOTE = {
  id: "e1",
  formKey: "progress",
  entryDate: "2026-12-04T09:05:00.000Z",
  timePeriod: "Morning",
  createdBy: { id: 7, name: "Dr. Meera Iyer", role: "Doctor" },
  smartIpdFiles: ["smartipd_1.png"],
  smartIpdUuid: "uuid-1",
  pageMetadata: { pages: [] },
};

const reviewSave = async (ui) => {
  const view = renderV2(ui, { route: "/ipd/patient-details/tab-rx/review", state: reviewState(), preloadedState: STORE });
  const complaint = await screen.findByDisplayValue("Fever since 2 days");
  fireEvent.change(complaint, { target: { value: "Fever since 3 days" } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
  });
  await waitFor(() => expect(saveReviewedProgressNote).toHaveBeenCalled());
  const args = saveReviewedProgressNote.mock.calls[saveReviewedProgressNote.mock.calls.length - 1][0];
  view.unmount();
  return args;
};

describe("TabRxEditorV2 orientation", () => {
  test("portrait folds Save into one split button; Letterhead stays an icon; the toolbar is not moved", async () => {
    window.sessionStorage.setItem(
      "ipdTabRxView:editor:toolbar",
      JSON.stringify({ orientation: "vertical", position: { x: 20, y: 200 } }),
    );
    renderV2(<TabRxEditorV2 />, {
      route: "/ipd/patient-details/tab-rx",
      state: editorState(),
      preloadedState: STORE,
      mediaMatches: (query) => query.includes("portrait"),
    });
    await screen.findByTestId("tabrx-canvas");
    // Owner, 09-Dec-2026: a one-item "Page options" menu is gone; Letterhead keeps its icon.
    expect(screen.getByRole("button", { name: "Letterhead" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Page options" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save written" })).not.toBeInTheDocument();
    // Owner, 09-Dec-2026: the doctor's toolbar layout is kept; portrait does not re-dock it.
    const saved = JSON.parse(window.sessionStorage.getItem("ipdTabRxView:editor:toolbar"));
    expect(saved).toEqual({ orientation: "vertical", position: { x: 20, y: 200 } });
  });

  test("keepOnScreen: nudges an off-screen toolbar inside, leaves one that fits", () => {
    const viewport = { width: 768, height: 1024 };
    expect(keepOnScreen({ left: 900, top: 300, width: 60, height: 400 }, viewport)).toEqual({ x: 698, y: 300 });
    expect(keepOnScreen({ left: 20, top: 990, width: 560, height: 64 }, viewport)).toEqual({ x: 20, y: 950 });
    expect(keepOnScreen({ left: 20, top: 200, width: 60, height: 400 }, viewport)).toBeNull();
  });
});

describe("TabRxReviewV2", () => {
  beforeEach(() => {
    getTabRxEntry.mockImplementation(() => Promise.resolve({ ...NOTE }));
    digitizeAndSaveOcr.mockImplementation(() =>
      Promise.resolve({ ocrData: { root: { chiefComplaint: "Fever since 2 days" }, vitals: { bloodPressure: "120/80" } }, formJson: null }),
    );
    saveReviewedProgressNote.mockImplementation(() => Promise.resolve({}));
    loadPrescoFormJson.mockImplementation(() => Promise.resolve({ formJson: null }));
  });

  test("Save sends the same reviewed values as legacy (Progress fallback form)", async () => {
    const legacy = await reviewSave(<IpdTabRxReview />);
    const v2 = await reviewSave(<TabRxReviewV2 />);
    expect(v2).toEqual(legacy);
    expect(v2.reviewedValues.root.chiefComplaint).toBe("Fever since 3 days");
    expect(v2.reviewedValues.vitals.bloodPressure).toBe("120/80");
    expect(toast.success).toHaveBeenCalledWith("Digital Progress Note saved");
  });

  test("shows the written pages, the author and the digitize request of legacy", async () => {
    renderV2(<TabRxReviewV2 />, { route: "/ipd/patient-details/tab-rx/review", state: reviewState(), preloadedState: STORE });
    await screen.findByDisplayValue("Fever since 2 days");
    expect(screen.getByRole("heading", { level: 1, name: "Review Progress Notes" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Digitized Progress Note" })).toBeInTheDocument();
    expect(screen.getByAltText("Handwritten page 1")).toBeInTheDocument();
    expect(screen.getByRole("separator", { name: "Resize panes" })).toHaveAttribute("aria-valuenow", "48");
    expect(digitizeAndSaveOcr).toHaveBeenCalledWith(
      expect.objectContaining({ patientId: 11, admissionId: 22, entryId: "e1", fileNames: ["smartipd_1.png"], formKey: "progress" }),
    );
    ["Chief complaint", "Findings", "Additional remarks", "Blood pressure", "Temperature", "Heart rate", "Respiratory rate"].forEach(
      (label) => expect(screen.getAllByText(label).length).toBeGreaterThan(0),
    );
  });

  test("arrow keys move the split handle by 5 percent", async () => {
    renderV2(<TabRxReviewV2 />, { route: "/ipd/patient-details/tab-rx/review", state: reviewState(), preloadedState: STORE });
    await screen.findByDisplayValue("Fever since 2 days");
    const handle = screen.getByRole("separator", { name: "Resize panes" });
    fireEvent.keyDown(handle, { key: "ArrowRight" });
    expect(handle).toHaveAttribute("aria-valuenow", "53");
  });

  test("digitize failure: legacy copy, Retry digitize and Open handwriting editor", async () => {
    digitizeAndSaveOcr.mockImplementation(() => Promise.reject(new Error("boom")));
    renderV2(<TabRxReviewV2 />, { route: "/ipd/patient-details/tab-rx/review", state: reviewState(), preloadedState: STORE });
    expect(await screen.findByText(REVIEW_COPY.failedTitle)).toBeInTheDocument();
    expect(screen.getByText(REVIEW_COPY.failedText)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: REVIEW_COPY.openEditor }));
    expect(mockNavigate).toHaveBeenCalledWith(
      "/ipd/patient-details/tab-rx",
      expect.objectContaining({ state: expect.objectContaining({ formKey: "progress", entryId: "e1" }) }),
    );
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  test("nothing read: Fill by hand opens the empty Progress form", async () => {
    digitizeAndSaveOcr.mockImplementation(() => Promise.resolve({ empty: true, ocrData: null, formJson: null }));
    renderV2(<TabRxReviewV2 />, { route: "/ipd/patient-details/tab-rx/review", state: reviewState(), preloadedState: STORE });
    expect(await screen.findByText(REVIEW_COPY.nothingReadTitle)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: REVIEW_COPY.fillByHand }));
    expect(await screen.findByText("Chief complaint")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).not.toBeDisabled();
  });

  test("an entry that cannot be opened: legacy copy and Try again", async () => {
    getTabRxEntry.mockImplementation(() => Promise.resolve(null));
    renderV2(<TabRxReviewV2 />, {
      route: "/ipd/patient-details/tab-rx/review",
      state: reviewState(),
      preloadedState: STORE,
    });
    expect(await screen.findByText(REVIEW_COPY.loadErrorTitle)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: REVIEW_COPY.tryAgain })).toBeInTheDocument();
  });
});
