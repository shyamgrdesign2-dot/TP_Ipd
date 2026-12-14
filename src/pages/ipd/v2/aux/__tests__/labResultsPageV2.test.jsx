/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-container, testing-library/no-node-access, testing-library/no-unnecessary-act, testing-library/prefer-presence-queries, testing-library/render-result-naming-convention -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/**
 * Lab Results page v2 (Pathology / Scan) parity: tabs in redux, the pathology table (Name
 * column, date columns, categories, tests, values, flags, reference range copy), selection and
 * Add to Discharge Summary (same API arguments as the legacy view), search and empty states, and
 * the Scan tab (categories, request arguments, RecordCard bridge props, empty copy).
 */
import "../__testSupport__/textEncoderPolyfill";
import React from "react";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderV2 } from "../../__tests__/testUtils";

jest.mock("axios", () => jest.requireActual("axios/dist/node/axios.cjs"));
// firebase/storage needs web streams jsdom lacks; nothing here talks to firebase.
jest.mock("../../../../../firebase", () => ({ __esModule: true, app: {}, db: {}, storage: {} }));
jest.mock("../../../../../api/services/ipd/ApiLabResults", () => ({
  __esModule: true,
  default: {
    getPathologyResults: jest.fn(),
    getZydusLabResults: jest.fn(),
    getAddedToDischargeSummaryTests: jest.fn(),
    updatePathologyResults: jest.fn(),
    getScanResults: jest.fn(),
    getZydusRadiologyOrders: jest.fn(),
  },
}));
jest.mock("../../../../medicalRecords/components/recordCard/RecordCard", () => ({
  __esModule: true,
  default: function RecordCardStub(props) {
    return (
      <div data-testid="record-card" data-ipd={String(props.isIpd)}>
        {props.cardData.display_name}
      </div>
    );
  },
}));

/* eslint-disable import/first */
import ApiLabResults from "../../../../../api/services/ipd/ApiLabResults";
import labResultsReducer from "../../../../../redux/ipd/labResultsSlice";
import LabResultsPageV2 from "../LabResultsPageV2";
import PathologyResultsV2, { ReferenceRangeContent, rangeText, toFilterRange } from "../PathologyResultsV2";
import ScanResultsV2 from "../ScanResultsV2";
import Pathologyresults from "../../../labResults/PathologyResults";
/* eslint-enable import/first */

const ROUTE_STATE = { patientDetails: { details: { id: "P1" }, admissionId: "A1", mrno: "M1" } };

const BASE = labResultsReducer(undefined, { type: "@@init" });

const PATHOLOGY = [
  {
    key: "1",
    category: "Haematology (2)",
    tests: [
      { key: "1-1-1", name: "Haemoglobin", refRange: { min: 12, max: 16 }, values: { "01-12-2026": { value: "10.2 g/dL" }, "03-12-2026": { value: "13 g/dL" } } },
      { key: "1-1-2", name: "WBC", refRange: { min: 4, max: 11 }, values: { "01-12-2026": { value: "12" } } },
    ],
  },
  {
    key: "2",
    category: "Biochemistry (1)",
    tests: [{ key: "2-1-1", name: "Creatinine", refRange: { min: null, max: null }, values: {} }],
  },
];

const stateWith = (overrides = {}) => ({
  labResults: {
    ...BASE,
    pathologyResults: PATHOLOGY,
    availableDates: ["01-12-2026", "03-12-2026"],
    expandedCategories: ["1"],
    selectedTests: ["1-1-1"],
    selectedCategories: [],
    ...overrides,
  },
});

const renderWith = (ui, overrides) =>
  renderV2(ui, { state: ROUTE_STATE, preloadedState: stateWith(overrides), reducers: { labResults: labResultsReducer } });

beforeEach(() => {
  jest.clearAllMocks();
  // Reads fail quietly (the rejected case keeps the preloaded rows) and selections never land,
  // so each test controls the table and the selection from its fixture.
  ApiLabResults.getPathologyResults.mockResolvedValue({ error: "offline" });
  ApiLabResults.getAddedToDischargeSummaryTests.mockReturnValue(new Promise(() => {}));
  ApiLabResults.updatePathologyResults.mockResolvedValue({ ok: true });
  ApiLabResults.getScanResults.mockResolvedValue([
    { _id: "s1", createdAt: "2026-12-01", docs: { subCategory: "ct_scan", fileUrl: "https://files.example/ct.pdf", filename: "CT Head.pdf" } },
  ]);
});

describe("LabResultsPageV2", () => {
  test("tabs keep the legacy order and wording; the active tab lives in redux", async () => {
    const { container, store } = renderWith(<LabResultsPageV2 />);
    expect(container.querySelector('[data-ipd-v2="lab-results-page"]')).not.toBeNull();
    const tabs = screen.getAllByRole("tab").map((tab) => tab.textContent);
    expect(tabs).toEqual(["Pathology Results", "Scan Results"]);
    expect(container.querySelector('[data-pane="pathology"]')).not.toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Scan Results" }));
    expect(store.getState().labResults.activeTab).toBe("scan");
    expect(await screen.findByTestId("record-card")).toBeInTheDocument();
  });
});

describe("PathologyResultsV2", () => {
  test("table parity: Name and date columns, categories, tests, values and flags", async () => {
    renderWith(<PathologyResultsV2 />);
    await waitFor(() => expect(ApiLabResults.getPathologyResults).toHaveBeenCalled());
    const table = await screen.findByRole("table");
    const headers = within(table).getAllByRole("columnheader").map((th) => th.textContent);
    expect(headers).toEqual(["Name", "01-12-2026", "03-12-2026"]);
    expect(within(table).getByText("Haematology (2)")).toBeInTheDocument();
    expect(within(table).getByText("Biochemistry (1)")).toBeInTheDocument();
    expect(within(table).getByText("Haemoglobin")).toBeInTheDocument();
    expect(within(table).queryByText("Creatinine")).toBeNull();
    // 10.2 is below 12: flagged; 13 is in range: not flagged; a missing value shows "-".
    expect(within(table).getByText("below reference range")).toBeInTheDocument();
    expect(within(table).getByText("above reference range")).toBeInTheDocument();
    expect(within(table).getAllByText("-").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("button", { name: "Reference range: Haemoglobin" })).toBeInTheDocument();
    expect(ApiLabResults.getPathologyResults).toHaveBeenCalledWith({
      mrno: "M1",
      noOfDays: 6000,
      patientId: "P1",
      admissionId: "A1",
      filterStartDate: undefined,
      filterEndDate: undefined,
      search: "",
    });
  });

  test("category toggle expands and collapses through redux", async () => {
    const { store } = renderWith(<PathologyResultsV2 />);
    const toggle = await screen.findByRole("button", { name: /Biochemistry \(1\)/ });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(store.getState().labResults.expandedCategories).toContain("2");
    expect(await screen.findByText("Creatinine")).toBeInTheDocument();
  });

  test("selection rules and Add to Discharge Summary send the same payload as legacy", async () => {
    const v2 = renderWith(<PathologyResultsV2 />);
    // Selecting the last unselected test of a category also selects the category (legacy rule).
    fireEvent.click(await screen.findByRole("checkbox", { name: "Select WBC" }));
    expect(v2.store.getState().labResults.selectedTests).toEqual(["1-1-1", "1-1-2"]);
    expect(v2.store.getState().labResults.selectedCategories).toEqual(["1"]);
    // The toolbar keeps the legacy wrapper class and gets the v2 fixed dock (legacy placement).
    const dock = v2.container.querySelector("[data-v2-toolbar-dock]");
    expect(dock).toHaveClass("ipd-toolbar-lab-results");
    expect(dock).toContainElement(screen.getByRole("button", { name: /Add to Discharge Summary/ }));
    fireEvent.click(screen.getByRole("button", { name: /Add to Discharge Summary/ }));
    await waitFor(() => expect(ApiLabResults.updatePathologyResults).toHaveBeenCalledTimes(1));
    const v2Args = ApiLabResults.updatePathologyResults.mock.calls[0][0];
    v2.unmount();

    ApiLabResults.updatePathologyResults.mockClear();
    const legacy = renderWith(<Pathologyresults />, { selectedTests: ["1-1-1", "1-1-2"], selectedCategories: ["1"] });
    fireEvent.click(await screen.findByText("Add to Discharge Summary"));
    await waitFor(() => expect(ApiLabResults.updatePathologyResults).toHaveBeenCalledTimes(1));
    expect(ApiLabResults.updatePathologyResults.mock.calls[0][0]).toEqual(v2Args);
    expect(v2Args).toMatchObject({ patientId: "P1", admissionId: "A1" });
    legacy.unmount();
  });

  test("select all follows the legacy toggle (indeterminate becomes all)", async () => {
    const { store } = renderWith(<PathologyResultsV2 />);
    const all = await screen.findByRole("checkbox", { name: "Select all results" });
    expect(all).toHaveAttribute("aria-checked", "mixed");
    fireEvent.click(all);
    expect(store.getState().labResults.selectedTests).toEqual(["1-1-1", "1-1-2", "2-1-1"]);
  });

  test("search filters through the debounced redux search; clear resets at once", async () => {
    const { store } = renderWith(<PathologyResultsV2 />);
    const input = await screen.findByPlaceholderText("Search by test name or category");
    fireEvent.change(input, { target: { value: "wbc" } });
    await waitFor(() => expect(store.getState().labResults.searchText).toBe("wbc"), { timeout: 2000 });
    expect(screen.queryByText("Haemoglobin")).toBeNull();
    fireEvent.change(input, { target: { value: "" } });
    expect(store.getState().labResults.searchText).toBe("");
  });

  test("empty and loading states", async () => {
    const empty = renderWith(<PathologyResultsV2 />, { pathologyResults: [], availableDates: [] });
    expect(await screen.findByText("No Pathology Results available")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Add to Discharge Summary/ })).toBeInTheDocument();
    empty.unmount();

    ApiLabResults.getPathologyResults.mockReturnValue(new Promise(() => {}));
    renderWith(<PathologyResultsV2 />, { selectedTests: [] });
    expect(await screen.findByRole("status")).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });

  test("reference range copy and range helper", () => {
    renderV2(<ReferenceRangeContent refRange={{ min: 12, max: 16 }} />);
    expect(screen.getByText("Reference Range")).toBeInTheDocument();
    expect(screen.getByText("Male: 12 - 16")).toBeInTheDocument();
    expect(screen.getByText("Female: 12 - 16")).toBeInTheDocument();
    expect(screen.getByText(/Disclaimer: This range is only for reference/)).toBeInTheDocument();
    expect(toFilterRange(["2026-12-01", "2026-12-03"])).toEqual({ startDate: "2026-12-01", endDate: "2026-12-03" });
    expect(toFilterRange(null)).toBeNull();
    expect(rangeText({ min: null, max: null })).toBe("-");
    expect(rangeText({ min: 4, max: null })).toBe("4 - -");
  });
});

describe("ScanResultsV2", () => {
  test("categories, request arguments, RecordCard bridge and empty copy", async () => {
    renderWith(<ScanResultsV2 />);
    expect(await screen.findByText("CT Head.pdf")).toBeInTheDocument();
    expect(screen.getByTestId("record-card")).toHaveAttribute("data-ipd", "true");
    expect(ApiLabResults.getScanResults).toHaveBeenCalledWith({
      patientId: "P1",
      admissionId: "A1",
      subCategory: null,
      filterStartDate: undefined,
      filterEndDate: undefined,
      noOfDays: 1500,
      mrno: "M1",
    });
    const group = screen.getByRole("group", { name: "Scan category" });
    const all = within(group).getByRole("button", { name: "All" });
    expect(all).toHaveAttribute("aria-pressed", "true");
    const ct = within(group).getByRole("button", { name: "CT Scan" });
    ApiLabResults.getScanResults.mockResolvedValue([]);
    await act(async () => {
      fireEvent.click(ct);
    });
    expect(ApiLabResults.getScanResults).toHaveBeenLastCalledWith(expect.objectContaining({ subCategory: "ct_scan" }));
    expect(await screen.findByText("No Scan Results available")).toBeInTheDocument();
  });
});
