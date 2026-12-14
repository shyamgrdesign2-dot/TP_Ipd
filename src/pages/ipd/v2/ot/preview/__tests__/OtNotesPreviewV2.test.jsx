/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-container, testing-library/no-node-access -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/**
 * OT Notes preview v2 (ot-preview): parity, print / download / edit payload identity, states and
 * gates. Fixtures mirror real otNotes rows (typed and written). Expectations come from the legacy
 * OtNotesTimeline / SurgeryDetails / SurgeryTeam / OperativeNotes / IntraOperativeNotes /
 * PostOperativeNotes / FilledByCards read-only renderers at git HEAD 69d3d75dc
 * (docs/ipd-v2/parity/ot-preview.md).
 */
import "./jestPolyfills";
import React from "react";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { Route, Routes, useLocation } from "react-router-dom";
import { renderV2 } from "../../../__tests__/testUtils";
import OtNotesPreviewV2, {
  ACTION_LABELS,
  EMPTY_TEXT,
  buildDays,
  scheduleText,
  surgeryDateText,
} from "../OtNotesPreviewV2";
import {
  filledByModel,
  operativeNotesModel,
  otNoteSections,
  postOperativeModel,
  surgeryTeamModel,
} from "../otNoteModel";
import OtNotesTimeline from "../../../../otNotes/OtNotesTimeline";
import { buildOtGroupHeaderModel } from "../../../../otNotes/otNotesTimelineHelpers";
import { printModule, downloadModule } from "../../../../utils/printDownload";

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
jest.mock("../../../../../../redux/ipd/ipdSlice", () => {
  const actual = jest.requireActual("../../../../../../redux/ipd/ipdSlice");
  return { ...actual, getCustomization: (args) => ({ type: "test/getCustomization", payload: args }) };
});

const slate = (text) => [{ type: "paragraph", children: [{ text }] }];

const PATIENT_DETAILS = { details: { id: "pat-1" }, admissionId: "adm-9", isDischarged: false, doctor: { id: "doc-1" } };
const PRINT_SETTINGS = { otNotes: { header: true } };

const CUSTOMIZATION = [
  {
    id: "operativeNotes",
    title: "Operative Notes",
    children: [
      { id: "operativeFindings", title: "Operative Findings" },
      { id: "procedures", title: "Procedure" },
      { id: "additionalNotes", title: "Additional Notes" },
    ],
  },
  {
    id: "intraOperativeNotes",
    title: "Intra-operative Notes",
    children: [
      {
        id: "metrics",
        title: "Metrics",
        enabled: true,
        children: [
          { id: "bloodLoss", title: "Blood Loss", enabled: true },
          { id: "urineOutput", title: "Urine Output", enabled: true },
        ],
      },
      { id: "complicationsSeverity", title: "Complications", enabled: true },
      { id: "specimensSent", title: "Specimens Sent", enabled: true },
      { id: "implantsUsed", title: "Implants Used", enabled: false },
    ],
  },
  {
    id: "postOperativeNotes",
    title: "Post-operative Notes",
    children: [
      { id: "postOpDestination", title: "Post-op Destination", enabled: true },
      { id: "additionalInstructions", title: "Additional Instructions", enabled: true },
    ],
  },
];

const typedNote = (overrides = {}) => ({
  _id: "ot-1",
  createdByName: "Dr. Asha Rao",
  createdByRole: "Surgeon",
  createdAt: "2026-12-04T09:05:00",
  updates: [
    { updatedByName: "Dr. Old", updatedBy: "u1", updatedAt: "2026-12-04T09:30:00" },
    { updatedByName: "Dr. Vikram Shah", updatedBy: "u2", updatedAt: "2026-12-04T15:10:00" },
  ],
  otNotes: {
    surgeryDetails: {
      procedureName: ["Laparoscopic Cholecystectomy", "Appendectomy"],
      anaesthesiaType: "General",
      diagnosis: slate("Acute calculous cholecystitis"),
      surgeryDate: "04 Dec 2026",
      surgeryStartTime: "09:30 AM",
      surgeryEndTime: "12:00 PM",
    },
    surgeryTeam: {
      primarySurgeon: [{ id: 1, name: "Dr. Mehta" }],
      secondarySurgeon: [],
      assistant: { name: "Dr. Iyer" },
      anaesthesiologist: "Dr. Khan",
      scrubNurse: [{ name: "Nurse Anu" }, { name: "Nurse Bina" }],
      floorCirculatingNurse: "",
    },
    operativeNotes: {
      operativeFindings: slate("Inflamed gall bladder with calculi"),
      operativeProcedure: slate("Four port technique"),
      operativeAdditionalNotes: slate(""),
    },
    intraOperativeNotes: {
      bloodLoss: "200 ml",
      urineOutput: "",
      complicationsSeverity: slate("None"),
      specimensSent: slate(""),
    },
    postOperativeNotes: {
      postOpDestination: "Surgical ICU",
      additionalInstructions: slate("NPO for 6 hours"),
    },
    customModules: [
      { moduleId: "m1", moduleName: "Implant Log", content: slate("Mesh 15x15") },
      { moduleId: "m2", moduleName: "Empty Module", content: slate("") },
    ],
    ...overrides.otNotes,
  },
  ...overrides.root,
});

const writtenNote = {
  _id: "ot-w1",
  createdAt: "2026-12-03T10:00:00",
  otNotes: {
    date: "2026-12-03T10:00:00",
    smartIpdFiles: ["presco/uuid-1/page-1.png"],
    timePeriod: "Morning",
  },
};

function LocationProbe() {
  const location = useLocation();
  return <pre data-testid="location">{JSON.stringify({ path: location.pathname, state: location.state })}</pre>;
}

function renderPreview({ notes = [typedNote()], props = {}, features = {}, state, otNotesExtra = {}, element } = {}) {
  return renderV2(
    <Routes>
      <Route
        path="/ipd/patient-details"
        element={element || <OtNotesPreviewV2 toolbar={<div data-testid="toolbar">toolbar</div>} {...props} />}
      />
      <Route path="*" element={<LocationProbe />} />
    </Routes>,
    {
      route: "/ipd/patient-details",
      state: state || { patientDetails: PATIENT_DETAILS, patient_data: { id: "pd" }, fromTab: "otNotes" },
      preloadedState: {
        otNotes: { otNotesData: notes, filteredOtNotesData: [], currentFilterRange: null, loading: false, ...otNotesExtra },
        ipd: { customization: { otNotes: CUSTOMIZATION } },
        printSettings: { printSettings: PRINT_SETTINGS },
        dischargeSummary: {},
      },
      reducers: { __actions: (s = [], action) => [...s, action] },
      features,
    },
  );
}

beforeEach(() => {
  printModule.mockClear();
  downloadModule.mockClear();
});

describe("OtNotesPreviewV2: structure and parity", () => {
  test("renders inside its ScopeRoot with the toolbar node exactly once, after the content", () => {
    const { container } = renderPreview();
    const root = container.querySelector('[data-ipd-v2="ot-preview"]');
    expect(root).toBeTruthy();
    expect(screen.getAllByTestId("toolbar")).toHaveLength(1);
    expect(root.contains(screen.getByTestId("toolbar"))).toBe(false);
    expect(root.compareDocumentPosition(screen.getByTestId("toolbar")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test("renders the host locked notice node", () => {
    renderPreview({ props: { lockedBanner: <div data-testid="locked">locked</div> } });
    expect(screen.getByTestId("locked")).toBeInTheDocument();
  });

  test("filter: Filter by date control, no \"All dates\" text (owner, 09-Dec-2026)", () => {
    renderPreview();
    expect(screen.getByRole("group", { name: "Filter OT notes" })).toBeInTheDocument();
    expect(screen.getAllByText("Filter by date").length).toBeGreaterThan(0);
    expect(screen.queryByText("All dates")).toBeNull();
  });

  test("an active filter: the range shows in the filter control, no separate summary text (owner, 09-Dec-2026)", () => {
    renderPreview({ otNotesExtra: { currentFilterRange: { startDate: "2026-12-01", endDate: "2026-12-05" } } });
    expect(screen.getByRole("group", { name: "Filter OT notes" })).toBeInTheDocument();
    expect(screen.queryByText(/^Filtered:/)).toBeNull();
  });

  test("day group, procedure heading, surgery date and time with duration", () => {
    renderPreview();
    expect(document.querySelector('[data-kit="card-rail"]')).toBeTruthy();
    expect(screen.getByRole("heading", { name: "04 Dec'26" })).toBeInTheDocument();
    expect(screen.getByText("1 OT note")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Laparoscopic Cholecystectomy, Appendectomy" })).toBeInTheDocument();
    expect(screen.getByText("04-Dec-2026")).toBeInTheDocument();
    expect(screen.getByText("9:30 AM - 12:00 PM (2hr 30min)")).toBeInTheDocument();
  });

  test("every legacy section, in legacy order; empty custom modules stay hidden", () => {
    const { container } = renderPreview();
    const titles = Array.from(container.querySelectorAll('[data-kit="preview-section"] > [data-kit="section-heading"] h4')).map(
      (node) => node.textContent,
    );
    expect(titles).toEqual([
      "Surgery Details",
      "Surgery Team",
      "Operative Notes",
      "Intra-operative Notes",
      "Post-operative Notes",
      "Implant Log",
    ]);
    expect(screen.queryByText("Empty Module")).not.toBeInTheDocument();
  });

  test("Surgery Details rows with the legacy labels", () => {
    renderPreview();
    const section = document.querySelector('[data-ot-section="surgeryDetails"]');
    expect(within(section).getByText("Surgery/Procedure Name")).toBeInTheDocument();
    expect(within(section).getByText("Laparoscopic Cholecystectomy, Appendectomy")).toBeInTheDocument();
    expect(within(section).getByText("Anaesthesia Type")).toBeInTheDocument();
    expect(within(section).getByText("General")).toBeInTheDocument();
    expect(within(section).getByText("Diagnosis")).toBeInTheDocument();
    expect(within(section).getByText(/Acute calculous cholecystitis/)).toHaveAttribute("data-remote", "RichTextEditor");
  });

  test("Surgery Team member chips: filled roles only, names joined", () => {
    renderPreview();
    const team = screen.getByRole("list", { name: "Surgery Team" });
    const chips = within(team).getAllByRole("listitem").map((li) => li.textContent);
    expect(chips).toEqual([
      "Primary SurgeonDr. Mehta",
      "AssistantDr. Iyer",
      "AnaesthesiologistDr. Khan",
      "Scrub NurseNurse Anu, Nurse Bina",
    ]);
  });

  test("operative, intra-operative and post-operative fields follow the legacy read-only rules", () => {
    renderPreview();
    const op = document.querySelector('[data-ot-section="operativeNotes"]');
    expect(within(op).getByText("Operative Findings")).toBeInTheDocument();
    expect(within(op).getByText("Procedure")).toBeInTheDocument();
    expect(within(op).queryByText("Additional Notes")).not.toBeInTheDocument();

    const intra = document.querySelector('[data-ot-section="intraOperativeNotes"]');
    expect(within(intra).getByText("Metrics")).toBeInTheDocument();
    expect(within(intra).getByText("Blood Loss:")).toBeInTheDocument();
    expect(within(intra).getByText("200 ml")).toBeInTheDocument();
    expect(within(intra).queryByText("Urine Output:")).not.toBeInTheDocument();
    expect(within(intra).getByText("Complications")).toBeInTheDocument();
    expect(within(intra).queryByText("Specimens Sent")).not.toBeInTheDocument();
    expect(within(intra).queryByText("Implants Used")).not.toBeInTheDocument();

    const post = document.querySelector('[data-ot-section="postOperativeNotes"]');
    expect(within(post).getByText("Post-op Destination:")).toBeInTheDocument();
    expect(within(post).getByText("Surgical ICU")).toBeInTheDocument();
    expect(within(post).getByText("Additional Instructions")).toBeInTheDocument();
  });

  test("Created By and Last Filled By (last update only) in the card footer, 12-hour time", () => {
    renderPreview();
    expect(screen.getByText("Last Filled By:")).toBeInTheDocument();
    expect(screen.getByText("Dr. Vikram Shah")).toBeInTheDocument();
    expect(screen.queryByText("Dr. Old")).not.toBeInTheDocument();
    expect(screen.getByText("04-Dec-2026, 3:10 PM")).toBeInTheDocument();
    expect(screen.getByText("Created By:")).toBeInTheDocument();
    expect(screen.getByText("Dr. Asha Rao")).toBeInTheDocument();
    expect(screen.getByText("04-Dec-2026, 9:05 AM")).toBeInTheDocument();
  });

  test("two typed notes sharing one stepper group each keep their Created By line (legacy FilledByCards per body)", () => {
    const second = typedNote({ root: { _id: "ot-2", createdByName: "Dr. Second Author", updates: [] } });
    renderPreview({ notes: [typedNote(), second] });
    expect(screen.getAllByText("Created By:")).toHaveLength(2);
    expect(screen.getByText("Dr. Asha Rao")).toBeInTheDocument();
    expect(screen.getByText("Dr. Second Author")).toBeInTheDocument();
  });

  test("body is collapsed by default with View more, and toggles to View less", () => {
    renderPreview();
    const more = screen.getByRole("button", { name: /View more/ });
    expect(more).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(more);
    expect(screen.getByRole("button", { name: /View less/ })).toHaveAttribute("aria-expanded", "true");
  });

  test("View more comes back when late content (remote rich text) grows past the clamp", () => {
    const observers = [];
    const original = global.ResizeObserver;
    global.ResizeObserver = class {
      constructor(callback) {
        this.callback = callback;
        observers.push(this);
      }
      observe() {}
      disconnect() {}
    };
    const height = { scroll: 120, client: 120 };
    const scrollSpy = jest.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockImplementation(() => height.scroll);
    const clientSpy = jest.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(() => height.client);
    try {
      renderPreview();
      expect(screen.queryByRole("button", { name: /View more/ })).not.toBeInTheDocument();
      height.scroll = 900;
      height.client = 320;
      act(() => observers.forEach((observer) => observer.callback([])));
      expect(screen.getByRole("button", { name: /View more/ })).toHaveAttribute("aria-expanded", "false");
    } finally {
      scrollSpy.mockRestore();
      clientSpy.mockRestore();
      global.ResizeObserver = original;
    }
  });

  test("no em dash anywhere in the rendered text", () => {
    const { container } = renderPreview({ notes: [typedNote(), writtenNote], features: { "ipd-enable-presco": true } });
    expect(container.textContent).not.toMatch(/—/);
  });
});

describe("OtNotesPreviewV2: actions and payload identity", () => {
  test("icon-only actions carry the legacy labels as accessible names", () => {
    renderPreview();
    expect(screen.getByRole("button", { name: ACTION_LABELS.edit })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: ACTION_LABELS.print })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: ACTION_LABELS.download })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "More actions" })).toBeInTheDocument();
  });

  test("Edit navigates to the OT notes editor with the legacy router state", () => {
    renderPreview();
    fireEvent.click(screen.getByRole("button", { name: ACTION_LABELS.edit }));
    const location = JSON.parse(screen.getByTestId("location").textContent);
    expect(location.path).toBe("/ipd/patient-details/ot-notes");
    expect(location.state).toEqual({
      patient_data: { id: "pd" },
      patientDetails: PATIENT_DETAILS,
      isEditable: true,
      activeOtNoteId: "ot-1",
      fromTab: "otNotes",
    });
  });

  test("Print and Download call the legacy print / download modules with identical arguments", async () => {
    const note = typedNote();
    renderPreview({ notes: [note] });
    fireEvent.click(screen.getByRole("button", { name: ACTION_LABELS.print }));
    await waitFor(() => expect(printModule).toHaveBeenCalledTimes(1));
    expect(printModule).toHaveBeenCalledWith("otNotes", PRINT_SETTINGS, PATIENT_DETAILS, [note], [], [], {});
    fireEvent.click(screen.getByRole("button", { name: ACTION_LABELS.download }));
    await waitFor(() => expect(downloadModule).toHaveBeenCalledTimes(1));
    expect(downloadModule).toHaveBeenCalledWith("otNotes", PRINT_SETTINGS, PATIENT_DETAILS, [note], [], [], {});
  });

  test("view-only (discharged) hides Edit; Print stays primary", () => {
    renderPreview({
      state: { patientDetails: { ...PATIENT_DETAILS, isDischarged: true }, patient_data: { id: "pd" }, fromTab: "otNotes" },
    });
    expect(screen.queryByRole("button", { name: ACTION_LABELS.edit })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: ACTION_LABELS.print }).closest('[data-role="primary"]')).toBeTruthy();
  });

  test("written note (Write Notes on): ONE entry card (no outer record card), no record Edit, Written | Digital print choice", async () => {
    renderPreview({ notes: [writtenNote], features: { "ipd-enable-presco": true } });
    const card = document.querySelector('[data-record-kind="written"]');
    expect(card.querySelectorAll('section[data-kit="preview-card"]')).toHaveLength(1);
    expect(screen.queryByRole("button", { name: ACTION_LABELS.edit })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "OT Note" })).not.toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: "More actions" }));
    const menu = await screen.findByRole("menu", { name: "More actions" });
    const print = within(menu).getByRole("group", { name: "Print" });
    expect(within(print).getByText("Digital").closest("button")).toBeDisabled();
    fireEvent.click(within(print).getByText("Written"));
    await waitFor(() => expect(printModule).toHaveBeenCalledTimes(1));
    expect(printModule).toHaveBeenCalledWith("otNotes", PRINT_SETTINGS, PATIENT_DETAILS, [writtenNote], [], [], { mode: "written" });
  }, 30000);

  test("written notes are hidden when the Write Notes flag is off (legacy mapping)", () => {
    renderPreview({ notes: [writtenNote] });
    expect(screen.queryByTestId("tabrx-entry-card")).not.toBeInTheDocument();
    expect(screen.getByText(EMPTY_TEXT)).toBeInTheDocument();
  });
});

describe("OtNotesPreviewV2: states", () => {
  test("empty: legacy empty text", () => {
    renderPreview({ notes: [] });
    expect(screen.getByText(EMPTY_TEXT)).toBeInTheDocument();
    expect(screen.queryByText("All dates")).not.toBeInTheDocument();
  });

  test("failed read (rejected sets otNotesData to {}): empty state, no crash", () => {
    renderPreview({ notes: {} });
    expect(screen.getByText(EMPTY_TEXT)).toBeInTheDocument();
  });

  test("loading with no rows: timeline skeleton with a spoken label", () => {
    renderPreview({ notes: [], otNotesExtra: { loading: true } });
    expect(screen.getByRole("status")).toHaveTextContent("Loading OT notes");
  });

  test("many notes: newest first, one card each; long names wrap (no truncation attributes)", () => {
    const long = "Exploratory laparotomy with extended right hemicolectomy and primary ileocolic anastomosis";
    renderPreview({
      notes: [
        typedNote(),
        typedNote({
          root: { _id: "ot-2", createdAt: "2026-12-05T08:00:00" },
          otNotes: { surgeryDetails: { procedureName: [long], surgeryDate: "05-12-2026" } },
        }),
      ],
    });
    const headings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(headings.indexOf("05 Dec'26")).toBeLessThan(headings.indexOf("04 Dec'26"));
    expect(screen.getByRole("heading", { name: long })).toBeInTheDocument();
    expect(screen.getByText("05-Dec-2026")).toBeInTheDocument();
  });

  test("missing optional data: no schedule row, untitled card falls back to OT Note", () => {
    renderPreview({ notes: [typedNote({ otNotes: { surgeryDetails: { anaesthesiaType: "Spinal" } } })] });
    expect(screen.getByRole("heading", { name: "OT Note" })).toBeInTheDocument();
    expect(screen.queryByText(/Surgery date:/)).not.toBeInTheDocument();
  });
});

describe("shared helpers and model", () => {
  test("buildOtGroupHeaderModel: overnight duration, reviewed handwritten clock fallback", () => {
    const overnight = buildOtGroupHeaderModel(
      [{ originalEntry: { otNotes: { surgeryDetails: { surgeryStartTime: "11:00 PM", surgeryEndTime: "01:30 AM" } } } }],
      false,
    );
    expect(overnight.surgeryTime).toBe("2hr 30min");
    expect(overnight.printChoices).toBeNull();
    const reviewed = buildOtGroupHeaderModel(
      [{ originalEntry: { otNotes: { reviewedData: { surgeryDetails: { surgeryStartTime: { title: "10:00 AM" }, surgeryEndTime: "10:45 AM" } } } } }],
      true,
    );
    expect(reviewed.startTime).toBe("10:00 AM");
    expect(reviewed.surgeryTime).toBe("45min");
    expect(reviewed.printChoices.map((c) => c.key)).toEqual(["written", "digital"]);
  });

  test("scheduleText and surgeryDateText", () => {
    expect(scheduleText({ startTime: "09:30 AM", endTime: "", surgeryTime: "" })).toBe("9:30 AM");
    expect(scheduleText({ startTime: "", endTime: "", surgeryTime: "" })).toBe("");
    expect(surgeryDateText("04 Dec 2026")).toBe("04-Dec-2026");
    expect(surgeryDateText("04-12-2026")).toBe("04-Dec-2026");
    expect(surgeryDateText("sometime")).toBe("sometime");
  });

  test("buildDays groups by the legacy stepper key, newest first", () => {
    const days = buildDays([
      { date: "2026-12-03T04:30:00.000Z" },
      { date: "2026-12-05T04:30:00.000Z" },
      { date: "2026-12-05T02:30:00.000Z" },
    ]);
    expect(days.map((d) => d.records.length)).toEqual([2, 1]);
  });

  test("model mirrors legacy hides: no customization or no data hides the note sections", () => {
    expect(operativeNotesModel(undefined, { operativeFindings: slate("x") })).toBeNull();
    expect(operativeNotesModel(CUSTOMIZATION[0], {})).toBeNull();
    expect(postOperativeModel(CUSTOMIZATION[2], { postOpDestination: "Ward 3" }).items).toEqual([
      { id: "postOpDestination", kind: "fact", title: "Post-op Destination", value: "Ward 3" },
    ]);
    expect(surgeryTeamModel({ primarySurgeon: [], assistant: "" })).toBeNull();
    expect(otNoteSections({ otNotes: { date: "x", reviewedData: {} } }, CUSTOMIZATION)).toEqual([]);
    expect(filledByModel({})).toBeNull();
  });
});

describe("legacy OtNotesTimeline (flag off) still renders through the shared controller", () => {
  test("stepper with data, legacy empty text without", () => {
    const { unmount } = renderPreview({ element: <OtNotesTimeline /> });
    expect(document.querySelector('[data-remote="ReusableStepper"]')).toBeTruthy();
    unmount();
    renderPreview({ notes: [], element: <OtNotesTimeline /> });
    expect(screen.getByText(EMPTY_TEXT)).toBeInTheDocument();
  });
});
