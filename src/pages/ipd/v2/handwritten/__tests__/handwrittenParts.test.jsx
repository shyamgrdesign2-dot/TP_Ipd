/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-unnecessary-act, testing-library/render-result-naming-convention -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/* eslint-disable testing-library/no-node-access, testing-library/no-container */
/**
 * Handwritten v2 building blocks: entry-mode button, Write Notes empty state, the discharge
 * written summary (ToolbarActions props parity with legacy), the digitized values renderer,
 * the page viewer, the review form sheet (Enter moves to the next field), icon names and copy.
 */
import React from "react";
import fs from "fs";
import path from "path";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import EntryModeButtonV2 from "../EntryModeButtonV2";
import WriteNotesEmptyStateV2 from "../WriteNotesEmptyStateV2";
import DischargeWrittenViewV2, { DISCHARGE_WRITTEN_COPY } from "../DischargeWrittenViewV2";
import { DischargeWrittenView } from "../../../tabRx/components/DischargeSummaryActions";
import DigitizedContentV2, { NOTHING_READ_TEXT } from "../DigitizedContentV2";
import WrittenViewV2, { NO_PAGES_TEXT } from "../WrittenViewV2";
import FormSheetV2 from "../FormSheetV2";
import { ScopeRoot, SectionCardForm } from "../../kit";
import { ALL_HW_ICON_NAMES } from "../handwrittenIcons";
import { listTabRxEntries } from "../../../tabRx/services/writtenEntriesApi";
import { renderV2 } from "../../__tests__/testUtils";
import * as handwritten from "..";

jest.mock("../../../../../shared/remoteComponents", () => require("../../__tests__/testUtils").remoteComponentsMock());
jest.mock("@dhspl-tatvacare/tesseract-ui/styles.css", () => ({}), { virtual: true });
jest.mock("../../../../../firebase.js", () => ({ __esModule: true, app: {}, db: {}, storage: {} }));
jest.mock("html2pdf.js", () => ({ __esModule: true, default: () => ({}) }));
jest.mock("axios", () => jest.requireActual("axios/dist/node/axios.cjs"));
jest.mock("jspdf", () => ({ __esModule: true, jsPDF: function jsPDF() {} }));
jest.mock("../../../utils/printDownload", () => ({ __esModule: true, printModule: () => Promise.resolve(), downloadModule: () => Promise.resolve() }));
jest.mock("../../../tabRx/canvas/TabRxCanvas", () => ({ __esModule: true, default: () => null }));
jest.mock("../../../../../components/GenRxLoaders", () => ({ __esModule: true, default: () => null }));

const mockToolbar = jest.fn();
jest.mock("../../../components/ToolbarActions/ToolbarActions", () => ({
  __esModule: true,
  default: (props) => {
    mockToolbar(props);
    return require("react").createElement("div", { "data-testid": "toolbar-actions" });
  },
}));
jest.mock("../../../tabRx/hooks/usePageImageUrls", () => ({
  __esModule: true,
  usePageImageUrls: (entry) => (entry?.smartIpdFiles || []).map((f) => `https://cdn.test/${f}`),
}));
jest.mock("../../../tabRx/services/writtenEntriesApi", () => ({
  __esModule: true,
  listTabRxEntries: jest.fn(),
  subscribeTabRx: () => () => {},
}));
jest.mock("../../../tabRx/utils/tabRxExport", () => ({
  __esModule: true,
  printTabRxEntry: () => Promise.resolve(),
  downloadTabRxEntryPdf: () => Promise.resolve(),
}));

const PATIENT = { details: { id: 11 }, admissionId: 22 };
const STORE = { printSettings: { printSettings: {} }, doctors: { frequencyList: [], timingList: [] } };

beforeEach(() => {
  jest.clearAllMocks();
});

test("the public API exports every surface", () => {
  [
    "TabRxEditorV2",
    "TabRxReviewV2",
    "TabRxEntryCardV2",
    "WrittenViewV2",
    "DigitizedContentV2",
    "DigitalPreviewV2",
    "DischargeWrittenViewV2",
    "EntryModeButtonV2",
    "WriteNotesEmptyStateV2",
    "useV2TabRxConfirm",
  ].forEach((name) => expect(typeof handwritten[name]).toBe("function"));
});

describe("EntryModeButtonV2", () => {
  test("main button starts the default mode; the menu offers Stylus and Type (SPEC 18.7 copy)", () => {
    const onSelect = jest.fn();
    renderV2(<EntryModeButtonV2 label="Write Notes" noun="Notes" onSelect={onSelect} />);
    fireEvent.click(screen.getByRole("button", { name: "Stylus Notes" }));
    expect(onSelect).toHaveBeenLastCalledWith("tabRx");
    // DS Button split shape: its own caret ("More actions") opens the Stylus / Type menu.
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    expect(screen.getAllByText("Stylus Notes").length).toBeGreaterThan(1);
    expect(screen.getByText("Write on the canvas with a stylus")).toBeInTheDocument();
    expect(screen.getByText("Type Notes")).toBeInTheDocument();
    expect(screen.getByText("Fill the structured form")).toBeInTheDocument();
    expect(screen.getByText("Default")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("menuitem")[1]);
    expect(onSelect).toHaveBeenLastCalledWith("typeRx");
  });

  test("single: no menu", () => {
    renderV2(<EntryModeButtonV2 label="Write Form" single onSelect={() => {}} />);
    expect(screen.queryByRole("button", { name: "More actions" })).not.toBeInTheDocument();
  });
});

test("WriteNotesEmptyStateV2: Add <title>, the host text and the Stylus <noun> button", () => {
  const onSelect = jest.fn();
  renderV2(
    <WriteNotesEmptyStateV2 formKey="progress" formTitle="Progress Notes" emptyStateText="such as Vitals" onSelect={onSelect} />,
  );
  expect(screen.getByText("Add Progress Notes")).toBeInTheDocument();
  expect(screen.getByText("such as Vitals")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Stylus Notes" }));
  expect(onSelect).toHaveBeenCalledWith("tabRx");
});

describe("DischargeWrittenViewV2", () => {
  const entry = {
    id: "ds1",
    formKey: "dischargeSummary",
    entryDate: "2026-12-04T09:05:00.000Z",
    createdBy: { id: 7, name: "Dr. Meera Iyer", role: "Doctor" },
    smartIpdFiles: ["smartipd_1.png"],
  };

  test("no written summary yet: legacy copy and Write summary", async () => {
    listTabRxEntries.mockImplementation(() => Promise.resolve([]));
    renderV2(<DischargeWrittenViewV2 patientDetails={PATIENT} />, { preloadedState: STORE });
    expect(await screen.findByText(DISCHARGE_WRITTEN_COPY.noWrittenTitle)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Write summary/ })).toBeInTheDocument();
    expect(screen.queryByTestId("toolbar-actions")).not.toBeInTheDocument();
  });

  test("read only: no Write summary", async () => {
    listTabRxEntries.mockImplementation(() => Promise.resolve([]));
    renderV2(<DischargeWrittenViewV2 patientDetails={PATIENT} readOnly />, { preloadedState: STORE });
    expect(await screen.findByText(DISCHARGE_WRITTEN_COPY.noWrittenTitle)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Write summary/ })).not.toBeInTheDocument();
  });

  test("written pages: ToolbarActions gets the legacy props (Continue writing, print, download)", async () => {
    listTabRxEntries.mockImplementation(() => Promise.resolve([entry]));
    const legacy = renderV2(<DischargeWrittenView patientDetails={PATIENT} />, { preloadedState: STORE });
    await waitFor(() => expect(mockToolbar).toHaveBeenCalled());
    await act(async () => {});
    const legacyProps = mockToolbar.mock.calls[mockToolbar.mock.calls.length - 1][0];
    legacy.unmount();
    mockToolbar.mockClear();
    renderV2(<DischargeWrittenViewV2 patientDetails={PATIENT} />, { preloadedState: STORE });
    await waitFor(() => expect(mockToolbar).toHaveBeenCalled());
    await act(async () => {});
    const v2Props = mockToolbar.mock.calls[mockToolbar.mock.calls.length - 1][0];
    const strip = (p) =>
      Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === "function" ? "fn" : k === "leading" ? "node" : v]));
    expect(strip(v2Props)).toEqual(strip(legacyProps));
    expect(v2Props.editBtnText).toBe("Continue writing");
    expect(screen.getByText("Dr. Meera Iyer")).toBeInTheDocument();
  });
});

describe("DigitizedContentV2", () => {
  test("renders sections, facts, lists and long text; hides empty and switched-off values", () => {
    renderV2(
      <DigitizedContentV2
        data={{
          vitals: { pulse: 72, bloodPressure: "120/80", spo2: "" },
          medications: [{ name: "Paracetamol", dose: "500 mg" }, { name: "" }],
          history: [{ name: "DM", enable: "N" }],
          findings: "Chest clear.\nAbdomen soft.",
        }}
      />,
    );
    expect(screen.getByText(/^72\s?\/min$/)).toBeInTheDocument();
    expect(screen.getByText("120/80 mmHg")).toBeInTheDocument();
    expect(screen.getByText("Paracetamol")).toBeInTheDocument();
    // Owner 07-Dec-2026: repeating rows use the inline Rx format (name, then its values), never a
    // table and never "Label: value | ..." text.
    expect(screen.getByText("(500 mg)")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByText(/Dose: 500 mg/)).not.toBeInTheDocument();
    expect(screen.queryByText("DM")).not.toBeInTheDocument();
    expect(screen.getByText(/Chest clear/)).toBeInTheDocument();
  });

  test("flat facts render label above value (ValueGrid), never as an inline run-on line", () => {
    const { container } = renderV2(
      <DigitizedContentV2 data={{ vitals: { pulse: 72, bloodPressure: "120/80" }, allergies: ["Dust", "Pollen"] }} />,
    );
    const grid = container.querySelector('[data-kit="value-grid"]');
    expect(grid).not.toBeNull();
    expect(grid.querySelectorAll("dt").length).toBe(2);
    expect(container.textContent).not.toMatch(/\|/);
    expect(screen.getByText("Dust")).toBeInTheDocument();
    expect(screen.getByText("Pollen")).toBeInTheDocument();
  });

  test("nothing found: legacy message", () => {
    renderV2(<DigitizedContentV2 data={{}} />);
    expect(screen.getByText(NOTHING_READ_TEXT)).toBeInTheDocument();
  });
});

describe("WrittenViewV2", () => {
  test("pages, page counter, expand control with a name", () => {
    renderV2(<WrittenViewV2 pageCount={2} urls={["https://cdn.test/a.png", "https://cdn.test/b.png"]} />);
    expect(screen.getByAltText("Handwritten page 1")).toBeInTheDocument();
    expect(screen.getByAltText("Handwritten page 2")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Handwritten pages, page 1 of 2" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Expand" }));
    expect(screen.getByRole("dialog", { name: "Handwritten pages" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close (Esc)" })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  test("not expandable on the review page; empty state without pages", () => {
    const { unmount } = renderV2(<WrittenViewV2 pageCount={1} urls={["https://cdn.test/a.png"]} expandable={false} />);
    expect(screen.queryByRole("button", { name: "Expand" })).not.toBeInTheDocument();
    unmount();
    renderV2(<WrittenViewV2 pageCount={0} urls={[]} />);
    expect(screen.getByText(NO_PAGES_TEXT)).toBeInTheDocument();
  });
});

describe("FormSheetV2", () => {
  const form = {
    title: "Progress Note",
    sections: [
      {
        id: "s1",
        title: "Chief Complaint",
        fields: [
          { id: "complaint", type: "text", label: "Complaint", required: true, width: "half" },
          { id: "duration", type: "text", label: "Duration", width: "half", helpText: "In days" },
        ],
      },
      { id: "s2", title: "Empty", fields: [] },
    ],
  };

  test("sections, labels, required mark, help text; values go through setValue unchanged", () => {
    const setValue = jest.fn();
    renderV2(<FormSheetV2 form={form} values={{ complaint: "Fever" }} setValue={setValue} />);
    expect(screen.getByRole("heading", { name: "Progress Note" })).toBeInTheDocument();
    expect(screen.getByText("Chief Complaint")).toBeInTheDocument();
    expect(screen.getByText("In days")).toBeInTheDocument();
    expect(screen.getByText("No fields in this section.")).toBeInTheDocument();
    fireEvent.change(screen.getByDisplayValue("Fever"), { target: { value: "Fever, cough" } });
    expect(setValue).toHaveBeenCalledWith("complaint", "Fever, cough");
  });

  test("Enter moves to the next field", () => {
    // jsdom has no layout: report every element as rendered so the flow treats it as reachable.
    const spy = jest.spyOn(Element.prototype, "getClientRects").mockImplementation(() => [{ width: 1, height: 1 }]);
    renderV2(
      <ScopeRoot surface="test">
        <SectionCardForm>
          <FormSheetV2 form={form} values={{ complaint: "Fever", duration: "" }} setValue={() => {}} />
        </SectionCardForm>
      </ScopeRoot>,
    );
    const first = screen.getByDisplayValue("Fever");
    first.focus();
    fireEvent.keyDown(first, { key: "Enter" });
    const inputs = document.querySelectorAll("[data-field-id] input");
    expect(document.activeElement).toBe(inputs[1]);
    spy.mockRestore();
  });
});

describe("rules", () => {
  const installed = (() => {
    const dist = path.join(process.cwd(), "node_modules/@dhspl-tatvacare/tesseract-ui/dist/tesseract-ui.cjs");
    const src = fs.readFileSync(dist, "utf8");
    const at = src.indexOf("3-dots-circle,3-dots-more");
    return new Set(src.slice(src.lastIndexOf("`", at) + 1, src.indexOf("`", at)).split(/[,\s]+/).filter(Boolean));
  })();

  test("every handwritten icon name exists in the installed library", () => {
    const aliases = new Set(["chevron-down", "chevron-left"]);
    expect(ALL_HW_ICON_NAMES.filter((n) => !installed.has(n) && !aliases.has(n))).toEqual([]);
  });

  test("no em dash anywhere in the handwritten v2 sources", () => {
    const dir = path.resolve(__dirname, "..");
    const bad = fs
      .readdirSync(dir)
      .filter((f) => /\.(jsx?|css)$/.test(f))
      .filter((f) => fs.readFileSync(path.join(dir, f), "utf8").includes("—"));
    expect(bad).toEqual([]);
  });
});
