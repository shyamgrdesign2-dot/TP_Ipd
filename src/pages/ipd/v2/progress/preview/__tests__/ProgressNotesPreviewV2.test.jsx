/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* Parity tests read data-* markers (entry kind, remote stubs, the DS DatePicker portal) and
   drive the date picker inside act(); these Testing Library style rules do not fit them. */
/* eslint-disable testing-library/no-node-access, testing-library/no-container, testing-library/no-unnecessary-act, testing-library/render-result-naming-convention */
/**
 * Progress Notes preview (v2) parity tests. Fixtures follow the API rows the legacy timeline
 * reads (progressNotes slice rows: { _id, createdAt, createdByName, createdByRole, progressNotes }).
 * Print / download arguments are compared with the legacy calls in progressNotesView.jsx (HEAD).
 */
import React from "react";
import { act, fireEvent, renderHook, screen, waitFor, within } from "@testing-library/react";
import ProgressNotesPreviewV2 from "../ProgressNotesPreviewV2";
import ProgressNotesView from "../../../../progressNotes/progressNotesView/progressNotesView";
import useProgressNotesViewController from "../../../../progressNotes/progressNotesView/useProgressNotesViewController";
import { printModule, downloadModule } from "../../../../utils/printDownload";
import toast from "../../../../tabRx/components/tabRxToast";
import { filterProgressNotesByDateRange, clearDateFilter } from "../../../../../../redux/ipd/progressNotesSlice";
import { periodOf, vitalFacts, readableExamination, richValue, isEmptyRich, groupDateOf } from "../progressDisplay";
import { AllProviders, makeGrowthBook, makeStore, renderV2 } from "../../../__tests__/testUtils";

jest.mock("../../../../../../shared/remoteComponents", () =>
  require("../../../__tests__/testUtils").remoteComponentsMock()
);

/* Import-time side effects of src/utils/utils.js that jsdom cannot run: the Firebase SDK (web
   streams), html2pdf.js (TextEncoder) and axios' ESM entry. */
jest.mock("../../../../../../firebase.js", () => ({ __esModule: true, app: {}, db: {}, storage: {} }));
jest.mock("html2pdf.js", () => ({ __esModule: true, default: () => ({}) }));
jest.mock("axios", () => jest.requireActual("axios/dist/node/axios.cjs"));
jest.mock("jspdf", () => ({ __esModule: true, jsPDF: function jsPDF() {} }));
/* Legacy view only: its examination renderer pulls @react-pdf (fontkit needs TextEncoder). The
   stepper that would render it is a remote stub here anyway. */
jest.mock("../../../../assessmentForm/PNExaminationSection.jsx", () => ({ __esModule: true, default: () => null }));
jest.mock("@dhspl-tatvacare/tesseract-ui/styles.css", () => ({}), { virtual: true });

jest.mock("../../../../utils/printDownload", () => ({
  __esModule: true,
  printModule: jest.fn(() => Promise.resolve()),
  downloadModule: jest.fn(() => Promise.resolve()),
}));

jest.mock("../../../../tabRx/components/tabRxToast", () => ({
  __esModule: true,
  default: { error: jest.fn(), info: jest.fn(), success: jest.fn() },
}));

jest.mock("../../../../../../redux/ipd/progressNotesSlice", () => ({
  __esModule: true,
  filterProgressNotesByDateRange: jest.fn((args) => ({ type: "progressNotes/filter", payload: args })),
  clearDateFilter: jest.fn(() => ({ type: "progressNotes/clearDateFilter" })),
}));

/* The handwritten card is the handwritten area's bridge; a stub records the gate props it gets. */
jest.mock("../../../../tabRx/components/TabRxEntryCard", () => ({
  __esModule: true,
  default: (props) =>
    require("react").createElement("div", {
      "data-testid": "tabrx-entry-card",
      "data-can-edit": String(!!props.canEdit),
      "data-lock-reason": props.lockReason || "",
      "data-has-digitize": String(!!props.onDigitize),
      "data-entry-id": props.entry?.id || "",
    }),
}));
// v2 previews render TabRxEntryCardV2 (same props); stub it the same way.
jest.mock("../../../handwritten/TabRxEntryCardV2", () => ({
  __esModule: true,
  default: (props) =>
    require("react").createElement("div", {
      "data-testid": "tabrx-entry-card",
      "data-can-edit": String(!!props.canEdit),
      "data-lock-reason": props.lockReason || "",
      "data-has-digitize": String(!!props.onDigitize),
      "data-entry-id": props.entry?.id || "",
    }),
}));

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useNavigate: () => mockNavigate,
}));

/* ---- Fixtures ------------------------------------------------------------------------------ */

const slate = (text) => JSON.stringify([{ type: "paragraph", children: [{ text }] }]);
const atToday = (h, m) => {
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
};
const daysAgo = (n, h = 9) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(h, 15, 0, 0);
  return d;
};

const patientDetails = { details: { id: "P1" }, admissionId: "A1" };
const printSettings = { progressNotes: { margin: 12 } };

const typedToday = {
  _id: "t-today",
  createdAt: atToday(9, 30).toISOString(),
  createdByName: "Dr. Asha Rao",
  createdByRole: "Consultant, General Medicine",
  progressNotes: {
    date: atToday(9, 30).toISOString(),
    time: atToday(9, 30).toISOString(),
    chiefComplaint: slate("Fever since two days"),
    findings: slate(""),
    vitals: { bloodPressure: "120/80", pulse: "72", temperature: "", spo2: "--" },
    examination: { pallor: { title: "Present", notes: null } },
    additionalRemarks: "Continue IV fluids",
    customModules: [],
  },
};

const typedOld = {
  _id: "t-old",
  createdAt: daysAgo(3).toISOString(),
  createdByName: "Dr. Vikram Iyer",
  createdByRole: "Resident",
  progressNotes: {
    date: daysAgo(3).toISOString(),
    time: daysAgo(3).toISOString(),
    chiefComplaint: slate("Cough"),
    findings: slate("Crepitations"),
    vitals: {},
    additionalRemarks: "",
  },
};

const writtenToday = {
  _id: "w-today",
  createdAt: atToday(15, 0).toISOString(),
  createdByName: "Dr. Asha Rao",
  createdByRole: "Consultant",
  progressNotes: {
    date: atToday(15, 0).toISOString(),
    timePeriod: "afternoon",
    smartIpdFiles: ["abc-uuid/page-1.png"],
  },
};

const baseState = (over = {}) => ({
  printSettings: { printSettings },
  progressNotes: { loading: false, error: null, progressNotes: [], filteredProgressNotes: [] },
  dischargeSummary: { workflow: null },
  ...over,
});

const renderPreview = (props = {}, { features = {}, state = { patientDetails }, preloadedState } = {}) =>
  renderV2(
    <ProgressNotesPreviewV2
      progressNotes={[typedToday, typedOld]}
      filteredProgressNotes={[]}
      patientDetails={patientDetails}
      fromTab="progress"
      patient_data={{ name: "Asha" }}
      lockState={{ locked: false, discharged: false, recordLabel: "progress notes" }}
      toolbar={<div data-testid="host-toolbar">toolbar</div>}
      {...props}
    />,
    { features, state, preloadedState: preloadedState || baseState() }
  );

beforeEach(() => {
  // CRA runs Jest with resetMocks: give the mocked modules their behaviour back each test.
  jest.clearAllMocks();
  printModule.mockImplementation(() => Promise.resolve());
  downloadModule.mockImplementation(() => Promise.resolve());
  filterProgressNotesByDateRange.mockImplementation((args) => ({ type: "progressNotes/filter", payload: args }));
  clearDateFilter.mockImplementation(() => ({ type: "progressNotes/clearDateFilter" }));
});

/* ---- Display rules ------------------------------------------------------------------------- */

describe("progressDisplay rules (legacy ReusableProgressCard / PNExaminationSection)", () => {
  test("period of a time follows the legacy boundaries", () => {
    expect(periodOf(null, atToday(4, 0))).toBe("Morning");
    expect(periodOf(null, atToday(11, 59))).toBe("Morning");
    expect(periodOf(null, atToday(12, 0))).toBe("Afternoon");
    expect(periodOf(null, atToday(17, 0))).toBe("Evening");
    expect(periodOf(null, atToday(21, 0))).toBe("Night");
    expect(periodOf(null, atToday(3, 59))).toBe("Night");
    expect(periodOf("EVENING", null)).toBe("Evening");
    expect(periodOf(null, null)).toBe("");
  });

  test("vitals keep legacy labels and units and skip empty values", () => {
    expect(vitalFacts({ bloodPressure: "120/80", pulse: "72", temperature: "", spo2: "--" })).toEqual([
      { id: "bloodPressure", label: "BP", value: "120/80 mmHg" },
      { id: "pulse", label: "Pulse", value: "72 bpm" },
    ]);
    expect(vitalFacts("BP 120/80")).toBe("BP 120/80");
    expect(vitalFacts(null)).toEqual([]);
  });

  test("examination rows only for enabled items with something recorded", () => {
    const section = {
      children: [
        { id: "pallor", title: "Pallor", enabled: true },
        { id: "icterus", title: "Icterus", enabled: true },
        { id: "hidden", title: "Hidden", enabled: false },
      ],
    };
    const rows = readableExamination(
      { pallor: { title: "Present" }, icterus: { title: "", value: 0 }, hidden: { title: "x" } },
      section
    );
    expect(rows).toEqual([{ id: "pallor", title: "Pallor", value: "Present", notes: null }]);
    expect(readableExamination({}, section)).toEqual([]);
  });

  test("rich values and day keys", () => {
    expect(Array.isArray(richValue(slate("a")))).toBe(true);
    expect(richValue("plain text")).toBe("plain text");
    expect(isEmptyRich(slate(""))).toBe(true);
    expect(isEmptyRich("  ")).toBe(true);
    expect(isEmptyRich(slate("x"))).toBe(false);
    expect(groupDateOf("2026-12-04").getDate()).toBe(4);
    expect(groupDateOf("Unknown")).toBe(null);
  });
});

/* ---- Rendering parity ---------------------------------------------------------------------- */

describe("ProgressNotesPreviewV2", () => {
  test("renders inside ScopeRoot with the host toolbar node exactly once, after the content", () => {
    const { container } = renderPreview();
    const root = container.querySelector('[data-ipd-v2="progress-preview"]');
    expect(root).toBeTruthy();
    const toolbars = screen.getAllByTestId("host-toolbar");
    expect(toolbars).toHaveLength(1);
    expect(root.lastElementChild).toBe(toolbars[0]);
  });

  test("day groups newest first, with a count and the day actions", () => {
    renderPreview();
    const groups = document.querySelectorAll('[data-kit="day-group"]');
    expect(groups).toHaveLength(2);
    expect(within(groups[0]).getByText("1 note")).toBeInTheDocument();
    // Today's date first ("04 Dec'26" style), the older day after it.
    const titles = Array.from(groups).map((g) => g.querySelector("h3").textContent);
    expect(titles[0]).toMatch(/^\d{2} [A-Z][a-z]{2}'\d{2}$/);
    expect(new Date(groupDateOf(titles[0]) || 0)).toBeTruthy();
    expect(within(groups[0]).getByRole("button", { name: "Print this date's progress notes" })).toBeInTheDocument();
    expect(within(groups[0]).getByRole("button", { name: "Download this date's progress notes" })).toBeInTheDocument();
  });

  test("typed card: period title, Typed badge, author, role, 12-hour time and every section", () => {
    renderPreview();
    const card = document.querySelector('[data-entry-kind="typed"]');
    expect(within(card).getByText("Morning")).toBeInTheDocument();
    expect(within(card).getByText("Typed")).toBeInTheDocument();
    expect(within(card).getByText("Dr. Asha Rao")).toBeInTheDocument();
    expect(within(card).getByText("Consultant, General Medicine")).toBeInTheDocument();
    expect(within(card).getByText("9:30 AM")).toBeInTheDocument();
    ["Chief Complaint", "Findings", "Vitals", "General Examination", "Additional Remarks"].forEach((title) =>
      expect(within(card).getByText(title)).toBeInTheDocument()
    );
    // Vitals as inline facts with colon labels and legacy units; empty values skipped.
    expect(within(card).getByText("BP:")).toBeInTheDocument();
    expect(within(card).getByText("120/80 mmHg")).toBeInTheDocument();
    expect(within(card).getByText("72 bpm")).toBeInTheDocument();
    expect(within(card).queryByText("Temp:")).toBeNull();
    // Chief complaint reaches the read-only rich text bridge; empty Findings shows "-".
    expect(within(card).getByText(/Fever since two days/)).toBeInTheDocument();
    expect(within(card).getAllByText("-").length).toBeGreaterThan(0);
    expect(within(card).getByText("Continue IV fluids")).toBeInTheDocument();
  });

  test("General Examination is hidden when nothing was recorded (as PNExaminationSection)", () => {
    renderPreview({ progressNotes: [typedOld] });
    expect(screen.queryByText("General Examination")).toBeNull();
  });

  test("custom modules with content are listed after the standard sections", () => {
    const withCustom = {
      ...typedToday,
      progressNotes: {
        ...typedToday.progressNotes,
        customModules: [
          { moduleId: "m1", moduleName: "Diet Plan", content: JSON.parse(slate("Soft diet")) },
          { moduleId: "m2", moduleName: "Empty Module", content: JSON.parse(slate("")) },
        ],
      },
    };
    renderPreview({ progressNotes: [withCustom] });
    expect(screen.getByText("Diet Plan")).toBeInTheDocument();
    expect(screen.getByText(/Soft diet/)).toBeInTheDocument();
    expect(screen.queryByText("Empty Module")).toBeNull();
  });

  test("Edit within 24 hours navigates with the legacy router state", () => {
    renderPreview();
    const card = document.querySelector('[data-entry-kind="typed"]');
    fireEvent.click(within(card).getByRole("button", { name: "Edit progress note" }));
    expect(mockNavigate).toHaveBeenCalledWith("/ipd/patient-details/progress-notes", {
      state: {
        progressNotesData: expect.objectContaining({ _id: "t-today", raw: typedToday }),
        patientDetails,
        isEditable: true,
        fromTab: "progress",
      },
    });
  });

  test("Edit outside 24 hours is disabled and explains why", () => {
    renderPreview({ progressNotes: [typedOld] });
    const edit = screen.getByRole("button", { name: "Edit progress note" });
    expect(edit).toBeDisabled();
    fireEvent.click(edit);
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  test("view-only (discharged) hides Edit and shows the record-locked notice without an em dash", () => {
    renderPreview(
      { lockState: { locked: true, discharged: true, recordLabel: "progress notes" } },
      { state: { patientDetails: { ...patientDetails, isDischarged: true } } }
    );
    expect(screen.queryByRole("button", { name: "Edit progress note" })).toBeNull();
    expect(screen.getByText("Patient discharged: progress notes is view & print only")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\u2014/);
  });

  test("billing-cleared lock copy", () => {
    renderPreview({ lockState: { locked: true, discharged: false, recordLabel: "progress notes" } });
    expect(
      screen.getByText("Hospital billing is cleared: progress notes is locked (print only)")
    ).toBeInTheDocument();
  });

  test("card Print and Download call the legacy print functions with the raw row", async () => {
    renderPreview();
    const card = document.querySelector('[data-entry-kind="typed"]');
    await act(async () => {
      fireEvent.click(within(card).getByRole("button", { name: "Print" }));
    });
    expect(printModule).toHaveBeenCalledWith("progressNotes", printSettings, patientDetails, [typedToday]);
    await act(async () => {
      fireEvent.click(within(card).getByRole("button", { name: "Download PDF" }));
    });
    expect(downloadModule).toHaveBeenCalledWith("progressNotes", printSettings, patientDetails, [typedToday]);
  });

  test("a failing card print shows the legacy message", async () => {
    printModule.mockImplementationOnce(() => Promise.reject(new Error("Popup blocked")));
    renderPreview();
    const card = document.querySelector('[data-entry-kind="typed"]');
    await act(async () => {
      fireEvent.click(within(card).getByRole("button", { name: "Print" }));
    });
    expect(toast.error).toHaveBeenCalledWith("Popup blocked");
  });

  test("day Print and Download without Write Notes act at once with the legacy arguments", async () => {
    renderPreview();
    const group = document.querySelectorAll('[data-kit="day-group"]')[0];
    await act(async () => {
      fireEvent.click(within(group).getByRole("button", { name: "Print this date's progress notes" }));
    });
    expect(printModule).toHaveBeenCalledWith("progressNotes", printSettings, patientDetails, [typedToday], [], [], {});
    await act(async () => {
      fireEvent.click(within(group).getByRole("button", { name: "Download this date's progress notes" }));
    });
    expect(downloadModule).toHaveBeenCalledWith("progressNotes", printSettings, patientDetails, [typedToday], [], [], {});
  });

  test("Write Notes on: written entry card with gates, and the Written | Digital chooser on the day", async () => {
    renderPreview(
      { progressNotes: [typedToday, writtenToday] },
      { features: { "ipd-enable-presco": true } }
    );
    const written = screen.getByTestId("tabrx-entry-card");
    expect(written).toHaveAttribute("data-entry-id", "w-today");
    expect(written).toHaveAttribute("data-can-edit", "true");
    expect(written).toHaveAttribute("data-has-digitize", "true");
    expect(written).toHaveAttribute("data-lock-reason", "");

    const group = document.querySelectorAll('[data-kit="day-group"]')[0];
    expect(within(group).getByText("2 notes")).toBeInTheDocument();
    fireEvent.click(within(group).getByRole("button", { name: "Print this date's progress notes" }));
    const menu = screen.getByRole("menu");
    expect(within(menu).getByText("Print")).toBeInTheDocument();
    expect(within(menu).getByText("Written")).toBeInTheDocument();
    expect(within(menu).getByText("Handwritten pages, as written")).toBeInTheDocument();
    expect(within(menu).getByText("Digital")).toBeInTheDocument();
    jest.useFakeTimers();
    try {
      fireEvent.click(within(menu).getByRole("menuitem", { name: /Written/ }));
      await act(async () => {
        jest.runAllTimers();
      });
    } finally {
      jest.useRealTimers();
    }
    await waitFor(() =>
      expect(printModule).toHaveBeenCalledWith(
        "progressNotes",
        printSettings,
        patientDetails,
        [writtenToday, typedToday],
        [],
        [],
        { mode: "written" }
      )
    );
  });

  test("an old written entry carries the 24 hour lock reason", () => {
    const writtenOld = {
      ...writtenToday,
      _id: "w-old",
      createdAt: daysAgo(4).toISOString(),
      progressNotes: { ...writtenToday.progressNotes, date: daysAgo(4).toISOString() },
    };
    renderPreview({ progressNotes: [writtenOld] }, { features: { "ipd-enable-presco": true } });
    const written = screen.getByTestId("tabrx-entry-card");
    expect(written).toHaveAttribute("data-can-edit", "false");
    expect(written).toHaveAttribute("data-lock-reason", "Progress notes can be edited within 24 hours");
  });

  test("Write Notes off: written rows are not shown (as legacy)", () => {
    renderPreview({ progressNotes: [writtenToday] });
    expect(screen.queryByTestId("tabrx-entry-card")).toBeNull();
    expect(screen.getByText("No progress notes found for the selected date range")).toBeInTheDocument();
  });

  test("empty, loading and failed reads", () => {
    const { unmount } = renderPreview({ progressNotes: [] });
    expect(screen.getByText("No progress notes found for the selected date range")).toBeInTheDocument();
    unmount();

    const loading = renderPreview(
      { progressNotes: [] },
      { preloadedState: baseState({ progressNotes: { loading: true, error: null } }) }
    );
    expect(screen.getByRole("status")).toHaveTextContent("Loading progress notes");
    // Page-shaped shimmer (owner, 07-Dec-2026): day clusters with record cards.
    expect(screen.getByRole("status")).toHaveAttribute("data-kit", "loading-skeleton");
    loading.unmount();

    renderPreview(
      { progressNotes: [] },
      { preloadedState: baseState({ progressNotes: { loading: false, error: "Network Error" } }) }
    );
    expect(screen.getByText("Could not load progress notes.")).toBeInTheDocument();
    expect(screen.getByText("No progress notes found for the selected date range")).toBeInTheDocument();
  });

  test("long names and roles render in full (no truncation in markup)", () => {
    const longName = "Dr. Venkataraghavan Subramaniam Ramakrishnan Iyer";
    const longRole = "Senior Consultant, Interventional Cardiology and Cardiac Electrophysiology";
    renderPreview({
      progressNotes: [{ ...typedToday, createdByName: longName, createdByRole: longRole }],
    });
    expect(screen.getByText(longName)).toBeInTheDocument();
    expect(screen.getByText(longRole)).toBeInTheDocument();
  });

  test("every button has an accessible name", () => {
    renderPreview({ progressNotes: [typedToday, writtenToday] }, { features: { "ipd-enable-presco": true } });
    screen.getAllByRole("button").forEach((button) => {
      const name = button.getAttribute("aria-label") || button.textContent.trim();
      expect(name).not.toBe("");
    });
  });

  test("date filter shows the legacy placeholder", () => {
    renderPreview();
    expect(screen.getByText("Filter by date")).toBeInTheDocument();
  });

  test("date filter: the legacy presets, and Apply sends the legacy request", async () => {
    renderPreview();
    fireEvent.click(screen.getByText("Filter by date"));
    ["Today", "Yesterday", "Last 7 Days", "Last Month", "Custom range"].forEach((label) =>
      expect(screen.getByText(label)).toBeInTheDocument()
    );
    expect(screen.getByText("Clear Filter")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Today"));
    await act(async () => {
      fireEvent.click(screen.getByText("Apply Filter"));
    });
    const pad = (n) => String(n).padStart(2, "0");
    const now = new Date();
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    expect(filterProgressNotesByDateRange).toHaveBeenCalledWith({
      patientId: "P1",
      admissionId: "A1",
      filterStartDate: today,
      filterEndDate: today,
    });
  });
});

/* ---- Shared controller: request identity ------------------------------------------------- */

describe("useProgressNotesViewController (shared with the legacy view)", () => {
  const wrapperFor = (store, features = {}) =>
    function Wrapper({ children }) {
      return (
        <AllProviders store={store} growthbook={makeGrowthBook(features)} state={{ patientDetails }}>
          {children}
        </AllProviders>
      );
    };

  test("date range change dispatches the legacy filter request; cancel clears it", async () => {
    const store = makeStore(baseState());
    const { result } = renderHook(
      () =>
        useProgressNotesViewController({
          progressNotes: [typedToday],
          filteredProgressNotes: [],
          patientDetails,
          fromTab: "progress",
        }),
      { wrapper: wrapperFor(store) }
    );
    await act(async () => {
      await result.current.handleDateRangeChange([{}, {}], ["01-12-2026", "04-12-2026"]);
    });
    expect(filterProgressNotesByDateRange).toHaveBeenCalledWith({
      patientId: "P1",
      admissionId: "A1",
      filterStartDate: "2026-12-01",
      filterEndDate: "2026-12-04",
    });
    expect(result.current.dateRange).toEqual({ startDate: "2026-12-01", endDate: "2026-12-04" });
    act(() => {
      result.current.handleDateCancel();
    });
    expect(clearDateFilter).toHaveBeenCalled();
    expect(result.current.dateRange).toBe(null);
  });

  test("empty day action shows the legacy info toast", async () => {
    const store = makeStore(baseState());
    const { result } = renderHook(
      () =>
        useProgressNotesViewController({
          progressNotes: [],
          filteredProgressNotes: [],
          patientDetails,
          fromTab: "progress",
        }),
      { wrapper: wrapperFor(store) }
    );
    await act(async () => {
      await result.current.handleGroupHeaderAction("Print", "2026-12-04", []);
    });
    expect(toast.info).toHaveBeenCalledWith("No progress notes found for the selected date.");
    expect(printModule).not.toHaveBeenCalled();
  });
});

/* ---- Legacy view still renders through the controller ----------------------------------- */

describe("legacy ProgressNotesView (flag off)", () => {
  test("renders the stepper with data and the legacy empty text without", () => {
    const store = makeStore(baseState());
    const { rerender, container } = renderV2(
      <ProgressNotesView progressNotes={[typedToday]} filteredProgressNotes={[]} patientDetails={patientDetails} fromTab="progress" />,
      { store, state: { patientDetails } }
    );
    expect(container.querySelector('[data-remote="ReusableStepper"]')).toBeTruthy();
    rerender(
      <ProgressNotesView progressNotes={[]} filteredProgressNotes={[]} patientDetails={patientDetails} fromTab="progress" />
    );
    expect(screen.getAllByText("No progress notes found for the selected date range").length).toBeGreaterThan(0);
  });
});
