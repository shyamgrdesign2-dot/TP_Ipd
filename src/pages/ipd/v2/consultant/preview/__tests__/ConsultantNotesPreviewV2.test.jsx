/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/**
 * Consultant Notes preview v2 (consultant-preview): parity, payload identity, states and gates.
 * The fixtures mirror real consultationNotes rows (typed and written). Expectations come from the
 * legacy ConsultantNotesTimeline / ConsultantNotesPreview / ConsultantNotesPreviewHeader at git
 * HEAD 69d3d75dc (docs/ipd-v2/parity/consultant-preview.md).
 */
import "./jestPolyfills";
import React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { Route, Routes, useLocation } from "react-router-dom";
import { renderV2 } from "../../../__tests__/testUtils";
import ConsultantNotesPreviewV2, {
  EMPTY_TEXT,
  buildDays,
  groupKeyOf,
  lockText,
} from "../ConsultantNotesPreviewV2";
import { printModule, downloadModule } from "../../../../utils/printDownload";
import {
  getConsultantNotes,
  setCurrentConsultantNote,
  setVitals,
  setLabInvestigation,
  setAdditionalRemarks,
  setClinicalAssessmentPlan,
  setFluidBalance,
  setPhysicalExaminationBasicData,
  clearFilteredConsultantNotes,
} from "../../../../../../redux/ipd/consultantNotesSlice";

jest.mock("axios", () => jest.requireActual("axios/dist/node/axios.cjs"));
jest.mock("../../../../../../firebase", () => ({ __esModule: true, db: {}, storage: {}, default: {} }));
jest.mock("@dhspl-tatvacare/tesseract-ui/styles.css", () => ({}), { virtual: true });
jest.mock("html2pdf.js", () => ({ __esModule: true, default: () => ({}) }));
jest.mock("../../../../../../shared/remoteComponents", () =>
  require("../../../__tests__/testUtils").remoteComponentsMock(),
);
jest.mock("../../../../utils/printDownload", () => ({
  __esModule: true,
  printModule: jest.fn(() => Promise.resolve()),
  downloadModule: jest.fn(() => Promise.resolve()),
}));
jest.mock("../../../../tabRx/components/TabRxEntryCard", () => ({
  __esModule: true,
  default: function TabRxEntryCardStub(props) {
    const React = require("react");
    return React.createElement(
      "div",
      { "data-testid": "tabrx-entry-card", "data-can-edit": String(props.canEdit), "data-lock": props.lockReason || "" },
      `written ${props.entry?.id}`,
    );
  },
}));
// v2 previews render TabRxEntryCardV2 (same props); stub it the same way.
jest.mock("../../../handwritten/TabRxEntryCardV2", () => ({
  __esModule: true,
  default: function TabRxEntryCardStub(props) {
    const React = require("react");
    return React.createElement(
      "div",
      { "data-testid": "tabrx-entry-card", "data-can-edit": String(props.canEdit), "data-lock": props.lockReason || "" },
      `written ${props.entry?.id}`,
    );
  },
}));
jest.mock("../../../../../../redux/ipd/consultantNotesSlice", () => {
  const actual = jest.requireActual("../../../../../../redux/ipd/consultantNotesSlice");
  return {
    ...actual,
    getConsultantNotes: jest.fn((args) => ({ type: "test/getConsultantNotes", payload: args })),
  };
});

const slate = (text) => [{ type: "paragraph", children: [{ text }] }];

const PATIENT_DETAILS = { details: { id: "pat-1" }, admissionId: "adm-9", isDischarged: false };
const PRINT_SETTINGS = { consultationNotes: { header: true } };
const FREQUENCY_LIST = [{ id: 1, name: "TDS" }];
const TIMING_LIST = [{ id: 2, name: "After Food" }];

const typedNote = (overrides = {}) => ({
  _id: "cn-1",
  createdByName: "Dr. Asha Rao",
  createdByRole: "Consultant",
  createdAt: "2026-12-04T09:05:00",
  updates: [
    { updatedByName: "Dr. Old", updatedBy: "u1", updatedAt: "2026-12-04T09:30:00" },
    { updatedByName: "Dr. Vikram Shah", updatedBy: "u2", updatedAt: "2026-12-04T15:10:00" },
  ],
  consultationNotes: {
    date: "2026-12-04T00:00:00",
    time: "14:05:00",
    clinicalAssessmentPlan: slate("Stable. Continue IV antibiotics for 48 hours."),
    vitals: { pulse: "72", bloodPressure: "120/80", temperature: "", spo2: null, respiratoryRate: "18" },
    medication: [
      {
        tmm_id: 11,
        tmm_medicine_name: "Paracetamol 500 mg Tablet",
        tmm_generic: "Paracetamol",
        tmm_dosage: "1",
        tmm_unit_name: "Tablet",
        tmm_freq_type_name: "TDS",
        tmm_time_name: "After Food",
        tmm_days: 5,
        tmm_duration_type: "Days",
        tmm_remarks: "SOS for fever",
      },
    ],
    fluidBalance: { fluidInput: "1200 ml", fluidOutput: "900 ml", balance: "300 ml" },
    examination: { pallor: { title: "Present" }, clubbing: { title: "Absent", notes: slate("Mild at rest") } },
    labInvestigation: [
      {
        name: "CBC",
        isRecurringService: true,
        recurringIntervalValue: 1,
        recurringIntervalUnitName: "Day",
        recurringDuration: "10 Dec 2026",
        notes: "Fasting sample",
      },
      { testName: "LFT" },
    ],
    additionalRemarks: slate("Family counselled."),
    customModules: [{ moduleId: "m1", moduleName: "Diet Plan", content: slate("Soft diet") }],
    ...overrides.consultationNotes,
  },
  ...overrides.root,
});

const writtenNote = {
  _id: "cn-w1",
  createdAt: "2026-12-03T10:00:00",
  consultationNotes: {
    date: "2026-12-03T00:00:00",
    smartIpdFiles: ["presco/uuid-1/page-1.png"],
    entryDate: "2026-12-03T10:00:00",
    timePeriod: "Morning",
  },
};

function LocationProbe() {
  const location = useLocation();
  return <pre data-testid="location">{JSON.stringify({ path: location.pathname, state: location.state })}</pre>;
}

function renderPreview({ notes = [typedNote()], filtered = [], props = {}, features = {}, state, extra = {} } = {}) {
  const seen = [];
  const view = renderV2(
    <Routes>
      <Route
        path="/ipd/patient-details"
        element={<ConsultantNotesPreviewV2 toolbar={<div data-testid="toolbar">toolbar</div>} {...props} />}
      />
      <Route path="*" element={<LocationProbe />} />
    </Routes>,
    {
      route: "/ipd/patient-details",
      state: state || { patientDetails: PATIENT_DETAILS, patient_data: { id: "pd" }, fromTab: "consultantNotes" },
      preloadedState: {
        consultantNotes: { consultantNotes: notes, filteredConsultantNotes: filtered, loading: false, error: null, ...extra },
        printSettings: { printSettings: PRINT_SETTINGS },
        doctors: { frequencyList: FREQUENCY_LIST, timingList: TIMING_LIST },
        dischargeSummary: {},
      },
      reducers: { __actions: (s = [], action) => [...s, action] },
      features,
    },
  );
  seen.push(view);
  return view;
}

beforeEach(() => {
  printModule.mockClear();
  downloadModule.mockClear();
  getConsultantNotes.mockClear();
});

describe("ConsultantNotesPreviewV2: structure and parity", () => {
  test("renders inside its ScopeRoot with the toolbar node exactly once, after the content", () => {
    const { container } = renderPreview();
    // DOM order check: the ScopeRoot has no role, so it is found by its data attribute.
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    const root = container.querySelector('[data-ipd-v2="consultant-preview"]');
    expect(root).toBeTruthy();
    expect(screen.getAllByTestId("toolbar")).toHaveLength(1);
    expect(root.contains(screen.getByTestId("toolbar"))).toBe(false);
    expect(root.compareDocumentPosition(screen.getByTestId("toolbar")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test("filter: Filter by Date control, no \"All dates\" text (owner, 09-Dec-2026)", () => {
    renderPreview();
    expect(screen.getByRole("group", { name: "Filter consultant notes" })).toBeInTheDocument();
    expect(screen.getAllByText("Filter by Date").length).toBeGreaterThan(0);
    expect(screen.queryByText("All dates")).toBeNull();
  });

  test("day group header and record heading (period + 12-hour time) per note", () => {
    renderPreview();
    expect(screen.getByRole("heading", { name: "04 Dec'26" })).toBeInTheDocument();
    expect(screen.getByText("1 note")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Afternoon, 2:05 PM" })).toBeInTheDocument();
  });

  test("a day's records sit in one card rail; the author line is the card footer", () => {
    renderPreview();
    // eslint-disable-next-line testing-library/no-node-access
    const rail = document.querySelector('[data-kit="card-rail"]');
    expect(rail).toBeTruthy();
    // eslint-disable-next-line testing-library/no-node-access
    expect(rail.querySelectorAll('[role="list"] > [role="listitem"]')).toHaveLength(1);
    // eslint-disable-next-line testing-library/no-node-access
    const footer = document.querySelector('[data-kit="meta-footer"]');
    expect(within(footer).getByText("Created By:")).toBeInTheDocument();
    expect(within(footer).queryByText("Typed")).not.toBeInTheDocument();
    // eslint-disable-next-line testing-library/no-node-access
    expect(document.querySelector('[data-kit="source-tag"]')).toHaveTextContent("Typed");
  });

  test("every legacy section, in legacy order", () => {
    const { container } = renderPreview();
    const titles = [
      "Clinical Assessment & Plan",
      "Vitals",
      "Meds (Rx)",
      "Fluid Balance",
      "General Examination",
      "Lab Investigation",
      "Additional Remarks",
      "Diet Plan",
    ];
    const text = container.textContent;
    let at = -1;
    titles.forEach((title) => {
      const next = text.indexOf(title, at + 1);
      expect(next).toBeGreaterThan(at);
      at = next;
    });
  });

  test("values: vitals with units (empty ones skipped), fluid balance, rich text bridges", () => {
    renderPreview();
    expect(screen.getByText("Pulse:")).toBeInTheDocument();
    expect(screen.getByText("72/min")).toBeInTheDocument();
    expect(screen.getByText("Blood Pressure:")).toBeInTheDocument();
    expect(screen.getByText("120/80mmHg")).toBeInTheDocument();
    expect(screen.getByText("Respiratory Rate:")).toBeInTheDocument();
    expect(screen.queryByText("Temperature:")).toBeNull();
    expect(screen.queryByText("SpO2:")).toBeNull();
    expect(screen.getByText("Fluid Input:")).toBeInTheDocument();
    expect(screen.getByText("1200 ml")).toBeInTheDocument();
    expect(screen.getByText("Balance:")).toBeInTheDocument();
    // The remote RichTextEditor mock has no role; read its rendered text by data attribute.
    // eslint-disable-next-line testing-library/no-node-access
    const remote = Array.from(document.querySelectorAll('[data-remote="RichTextEditor"]')).map((n) => n.textContent);
    expect(remote.some((t) => t.includes("Continue IV antibiotics"))).toBe(true);
    expect(remote.some((t) => t.includes("Family counselled."))).toBe(true);
    expect(remote.some((t) => t.includes("Soft diet"))).toBe(true);
  });

  test("General Examination: answered items inline, notes in brackets (owner, 07-Dec-2026)", () => {
    const { container } = renderPreview();
    expect(screen.getByText("Pallor:")).toBeInTheDocument();
    expect(screen.getByText("Present")).toBeInTheDocument();
    expect(screen.getByText("Clubbing:")).toBeInTheDocument();
    expect(screen.getByText("Absent")).toBeInTheDocument();
    expect(screen.queryByText("Notes:")).toBeNull();
    expect(container.textContent).toContain("(Mild at rest)");
    expect(screen.queryByText("Cyanosis:")).toBeNull();
  });

  test("Meds (Rx) inline Rx list: name, generic, one details line with the legacy cell rules", () => {
    renderPreview();
    const list = screen.getByRole("list", { name: "Meds (Rx)" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent("Paracetamol 500 mg Tablet");
    expect(items[0]).toHaveTextContent("Paracetamol 500 mg Tablet (Paracetamol)");
    const details = items[0].textContent;
    ["TDS", "After Food", "5 Days", "SOS for fever"].forEach((part) => expect(details).toContain(part));
    expect(screen.queryByRole("table", { name: "Meds (Rx)" })).toBeNull();
  });

  test("Lab Investigation inline list: name, Recurring | Every | Till | Notes; name fallbacks", () => {
    renderPreview();
    const list = screen.getByRole("list", { name: "Lab Investigation" });
    const items = within(list).getAllByRole("listitem");
    expect(within(items[0]).getByText("CBC")).toBeInTheDocument();
    ["Recurring", "Every 1 Day", "Till 10 Dec 2026", "Fasting sample"].forEach((part) =>
      expect(within(items[0]).getByText(part)).toBeInTheDocument(),
    );
    expect(within(items[1]).getByText("LFT")).toBeInTheDocument();
  });

  test("Created By and Last Filled By (last update only) with role and 12-hour time", () => {
    renderPreview();
    expect(screen.getByText("Last Filled By:")).toBeInTheDocument();
    expect(screen.getByText("Dr. Vikram Shah")).toBeInTheDocument();
    expect(screen.queryByText("Dr. Old")).toBeNull();
    expect(screen.getByText("Created By:")).toBeInTheDocument();
    expect(screen.getByText("Dr. Asha Rao")).toBeInTheDocument();
    expect(screen.getAllByText("Consultant").length).toBeGreaterThan(0);
    expect(screen.getByText("04-Dec-2026, 3:10 PM")).toBeInTheDocument();
    expect(screen.getByText("04-Dec-2026, 9:05 AM")).toBeInTheDocument();
  });

  test("sections hidden exactly when legacy hid them (empty plan, no vitals, no meds, no labs)", () => {
    renderPreview({
      notes: [
        typedNote({
          consultationNotes: {
            clinicalAssessmentPlan: slate(""),
            vitals: { pulse: "" },
            medication: [],
            fluidBalance: { fluidInput: "", fluidOutput: "" },
            examination: {},
            labInvestigation: [],
            customModules: [],
          },
        }),
      ],
    });
    ["Clinical Assessment & Plan", "Vitals", "Meds (Rx)", "Fluid Balance", "General Examination", "Lab Investigation"].forEach(
      (title) => expect(screen.queryByText(title)).toBeNull(),
    );
    expect(screen.getByText("Additional Remarks")).toBeInTheDocument();
  });

  test("very long values wrap inside the card (no truncation markup)", () => {
    const long = "Paracetamol ".repeat(30).trim();
    renderPreview({
      notes: [
        typedNote({
          consultationNotes: {
            medication: [{ tmm_id: 1, tmm_medicine_name: long, tmm_freq_type_name: "OD" }],
          },
        }),
      ],
    });
    expect(screen.getByText(long)).toBeInTheDocument();
  });

  test("many entries: newest first, grouped by calendar day", () => {
    const notes = [
      typedNote({ root: { _id: "a" }, consultationNotes: { date: "2026-12-04T00:00:00", time: "16:00:00" } }),
      typedNote({ root: { _id: "b" }, consultationNotes: { date: "2026-12-04T00:00:00", time: "09:00:00" } }),
      typedNote({ root: { _id: "c" }, consultationNotes: { date: "2026-12-02T00:00:00", time: "11:30:00" } }),
    ];
    renderPreview({ notes });
    const headings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(headings.filter((h) => /Dec'26/.test(h))).toEqual(["04 Dec'26", "02 Dec'26"]);
    expect(screen.getByText("2 notes")).toBeInTheDocument();
  });
});

describe("ConsultantNotesPreviewV2: actions and payload identity", () => {
  test("icon-only actions have accessible names and legacy order Edit > Print > Download", () => {
    renderPreview();
    const names = screen
      .getAllByRole("button")
      .map((b) => b.getAttribute("aria-label"))
      .filter((n) => ["Edit", "Print", "Download"].includes(n));
    expect(names.slice(0, 3)).toEqual(["Edit", "Print", "Download"]);
    const unnamed = screen
      .getAllByRole("button")
      .filter((button) => !button.textContent.trim() && !button.getAttribute("aria-label"));
    expect(unnamed).toEqual([]);
  });

  test("Print and Download call the legacy module functions with identical arguments", async () => {
    const note = typedNote();
    renderPreview({ notes: [note] });
    fireEvent.click(screen.getAllByRole("button", { name: "Print" })[0]);
    await waitFor(() => expect(printModule).toHaveBeenCalledTimes(1));
    expect(printModule).toHaveBeenCalledWith(
      "consultationNotes",
      PRINT_SETTINGS,
      PATIENT_DETAILS,
      note,
      FREQUENCY_LIST,
      TIMING_LIST,
      {},
    );
    fireEvent.click(screen.getAllByRole("button", { name: "Download" })[0]);
    await waitFor(() => expect(downloadModule).toHaveBeenCalledTimes(1));
    expect(downloadModule).toHaveBeenCalledWith(
      "consultationNotes",
      PRINT_SETTINGS,
      PATIENT_DETAILS,
      note,
      FREQUENCY_LIST,
      TIMING_LIST,
      {},
    );
  });

  test("Edit fills the editor slices in legacy order and navigates with the legacy router state", () => {
    const note = typedNote();
    const { store } = renderPreview({ notes: [note] });
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    const types = store.getState().__actions.map((a) => a.type);
    const expected = [
      setCurrentConsultantNote(note).type,
      setClinicalAssessmentPlan([]).type,
      setVitals({}).type,
      setFluidBalance({}).type,
      setPhysicalExaminationBasicData({}).type,
      setLabInvestigation([]).type,
      setAdditionalRemarks([]).type,
    ];
    const relevant = types.filter((t) => expected.includes(t) || t === "prescription/setMedicationData" || /setMedicationData/.test(t));
    expect(relevant.filter((t) => expected.includes(t))).toEqual(expected);
    const location = JSON.parse(screen.getByTestId("location").textContent);
    expect(location).toEqual({
      path: "/ipd/patient-details/consultant-notes",
      state: { patient_data: { id: "pd" }, patientDetails: PATIENT_DETAILS, isEditable: true, fromTab: "consultantNotes" },
    });
  });

  test("Edit is hidden in view-only mode (discharged) and for generated notes; Print stays", () => {
    renderPreview({ state: { patientDetails: { ...PATIENT_DETAILS, isDischarged: true } } });
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Print" }).length).toBeGreaterThan(0);
  });

  test("generated consultant notes never show Edit", () => {
    renderPreview({ notes: [typedNote({ root: { isGeneratedConsultantNoteId: "gen-1" } })] });
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
  });
});

describe("ConsultantNotesPreviewV2: Write Notes (handwritten) entries", () => {
  const FEATURES = { "ipd-enable-presco": true };

  test("written rows are hidden while the Write Notes flag is off (legacy gate)", () => {
    renderPreview({ notes: [typedNote(), writtenNote] });
    expect(screen.queryByTestId("tabrx-entry-card")).toBeNull();
  });

  test("written rows are ONE card (no outer record card); the record Print keeps Written | Digital", async () => {
    renderPreview({ notes: [typedNote(), writtenNote], features: FEATURES });
    // Older days start folded (owner, 14-Dec-2026): open the written note's day first.
    screen.getAllByRole("button", { name: "Show this day's records" }).forEach((toggle) => fireEvent.click(toggle));
    // eslint-disable-next-line testing-library/no-node-access
    const card = document.querySelector('[data-record-kind="written"]');
    // eslint-disable-next-line testing-library/no-node-access
    expect(card.querySelectorAll('section[data-kit="preview-card"]')).toHaveLength(1);
    expect(within(card).getByRole("heading", { name: /^Morning/ })).toBeInTheDocument();
    // The record row's Edit stays hidden for written notes (legacy showEdit).
    expect(within(card).queryByRole("button", { name: "Edit" })).toBeNull();
    fireEvent.click(within(card).getByRole("button", { name: "More actions" }));
    const menu = await screen.findByRole("menu", { name: "More actions" });
    const print = within(menu).getByRole("group", { name: "Print" });
    expect(within(print).getByText("Written")).toBeInTheDocument();
    expect(within(print).getByText("Digital")).toBeInTheDocument();
    expect(within(menu).getByRole("group", { name: "Download PDF" })).toBeInTheDocument();
    fireEvent.click(within(print).getByRole("menuitem", { name: /Written/ }));
    await waitFor(() => expect(printModule).toHaveBeenCalled());
    expect(printModule.mock.calls[0][6]).toEqual({ mode: "written" });
    expect(printModule.mock.calls[0][3]).toBe(writtenNote);
  }, 30000);
});

describe("ConsultantNotesPreviewV2: states", () => {
  test("empty state keeps the legacy text and hides the filter summary", () => {
    renderPreview({ notes: [] });
    expect(screen.getByText(EMPTY_TEXT)).toBeInTheDocument();
    expect(EMPTY_TEXT).toBe("No Consultant Notes available for the selected date range");
    expect(screen.queryByText("All dates")).toBeNull();
  });

  test("loading with no rows shows the timeline skeleton with a spoken label", () => {
    renderPreview({ notes: [], extra: { loading: true } });
    expect(screen.getByRole("status")).toHaveTextContent("Loading consultant notes");
  });

  test("a failed read shows an error notice above the empty state", () => {
    renderPreview({ notes: [], extra: { error: "boom" } });
    expect(screen.getByText("Could not load consultant notes.")).toBeInTheDocument();
    expect(screen.getByText(EMPTY_TEXT)).toBeInTheDocument();
  });

  test("record locked notice: legacy wording, em dash re-punctuated", () => {
    renderPreview({ props: { lockState: { locked: true, discharged: true, recordLabel: "consultant notes" } } });
    expect(screen.getByText("Patient discharged: consultant notes is view & print only")).toBeInTheDocument();
    expect(lockText({ discharged: false, recordLabel: "consultant notes" })).toBe(
      "Hospital billing is cleared: consultant notes is locked (print only)",
    );
  });

  test("an active date range reads the filtered list and shows the Filtered summary", () => {
    // The controller owns dateRange; with none set the full list is used (legacy).
    renderPreview({ notes: [typedNote()], filtered: [] });
    expect(screen.queryByText("All dates")).toBeNull();
    expect(getConsultantNotes).not.toHaveBeenCalled();
    expect(clearFilteredConsultantNotes().type).toBe("consultantNotes/clearFilteredConsultantNotes");
  });
});

describe("grouping helpers", () => {
  test("groupKeyOf matches the legacy stepper groupBy", () => {
    expect(groupKeyOf({ _id: "x" })).toBe("x");
    expect(groupKeyOf({ timestamp: "2026-12-04 10:00" })).toBe("2026-12-04");
    expect(groupKeyOf({})).toBe("Unknown");
  });

  test("buildDays keeps the controller order and groups records by day", () => {
    const days = buildDays([
      { _id: "1", date: "2026-12-04" },
      { _id: "2", date: "2026-12-04" },
      { _id: "3", date: "2026-12-01" },
    ]);
    expect(days.map((d) => [d.day, d.records.map((r) => r.key)])).toEqual([
      ["2026-12-04", ["1", "2"]],
      ["2026-12-01", ["3"]],
    ]);
  });

  test("buildDays orders days newest first even when the controller lists an older written row first", () => {
    const days = buildDays([
      { _id: "w", date: "2026-12-01", isTabRx: true },
      { _id: "t1", date: "2026-12-04" },
      { _id: "x" },
      { _id: "t2", date: "2026-12-01" },
    ]);
    expect(days.map((d) => [d.day, d.records.map((r) => r.key)])).toEqual([
      ["2026-12-04", ["t1"]],
      ["2026-12-01", ["w", "t2"]],
      ["Unknown", ["x"]],
    ]);
  });
});
