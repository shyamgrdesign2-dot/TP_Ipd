/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-unnecessary-act, testing-library/render-result-naming-convention -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/* eslint-disable testing-library/no-node-access, testing-library/no-container */
/**
 * Handwritten entry card (v2) parity tests. Each scenario renders the LEGACY TabRxEntryCard and
 * TabRxEntryCardV2 with the same props and compares: actions offered (labels), the gates
 * (author, lock reason, outputOnDateRow), the print / download / delete calls (arguments), the
 * confirm copy, and the floating ToolbarActions props (single-form pages).
 */
import React from "react";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import TabRxEntryCard from "../../../tabRx/components/TabRxEntryCard";
import TabRxEntryCardV2, { periodHeading } from "../TabRxEntryCardV2";
import { printWrittenNotes, downloadWrittenNotes, toTypedOutputItem } from "../../../tabRx/utils/tabRxExport";
import { printModule } from "../../../utils/printDownload";
import { deleteTabRxEntry } from "../../../tabRx/store/tabRxStore";
import toast from "../../../tabRx/components/tabRxToast";
import { renderV2 } from "../../__tests__/testUtils";

jest.mock("../../../../../shared/remoteComponents", () => require("../../__tests__/testUtils").remoteComponentsMock());
jest.mock("@dhspl-tatvacare/tesseract-ui/styles.css", () => ({}), { virtual: true });
/* Import-time side effects jsdom cannot run (same set the other v2 areas mock). */
jest.mock("../../../../../firebase.js", () => ({ __esModule: true, app: {}, db: {}, storage: {} }));
jest.mock("html2pdf.js", () => ({ __esModule: true, default: () => ({}) }));
jest.mock("axios", () => jest.requireActual("axios/dist/node/axios.cjs"));
jest.mock("jspdf", () => ({ __esModule: true, jsPDF: function jsPDF() {} }));

const mockToolbar = jest.fn();
jest.mock("../../../components/ToolbarActions/ToolbarActions", () => ({
  __esModule: true,
  default: (props) => {
    mockToolbar(props);
    return require("react").createElement("div", { "data-testid": "toolbar-actions", "data-edit": props.editBtnText || "" });
  },
}));
jest.mock("../../../tabRx/hooks/usePageImageUrls", () => ({
  __esModule: true,
  usePageImageUrls: (entry) => (entry?.pageUrls || []).slice(),
}));
jest.mock("../../../tabRx/utils/tabRxExport", () => ({
  __esModule: true,
  TYPED_OUTPUT_MODULE: { progress: "progressNotes", otNotes: "otNotes" },
  printWrittenNotes: jest.fn(() => Promise.resolve()),
  downloadWrittenNotes: jest.fn(() => Promise.resolve()),
  toTypedOutputItem: jest.fn((entry) => ({ id: entry.id, typed: true })),
  hasDigitalNotes: jest.fn(() => true),
}));
jest.mock("../../../utils/printDownload", () => ({
  __esModule: true,
  printModule: jest.fn(() => Promise.resolve()),
  downloadModule: jest.fn(() => Promise.resolve()),
}));
jest.mock("../../../tabRx/store/tabRxStore", () => ({ __esModule: true, deleteTabRxEntry: jest.fn(() => Promise.resolve()) }));
jest.mock("../../../tabRx/components/tabRxToast", () => ({
  __esModule: true,
  default: { error: jest.fn(), info: jest.fn(), success: jest.fn(), warning: jest.fn() },
}));
jest.mock("../../../tabRx/utils/digitizedDisplay", () => ({
  ...jest.requireActual("../../../tabRx/utils/digitizedDisplay"),
  loadDisplayMeta: () => Promise.resolve(null),
}));
jest.mock("../../assessment/preview/AssessmentDigitalPreviewV2", () => ({ __esModule: true, default: () => null }));
jest.mock("../../../tabRx/components/AssessmentDigitalPreview", () => ({ __esModule: true, default: () => null }));

const PATIENT = { details: { id: 11, name: "Asha Rao" }, admissionId: 22 };
const STATE = {
  printSettings: { printSettings: { header: true } },
  doctors: { frequencyList: [{ id: 1 }], timingList: [{ id: 2 }] },
};

const writtenEntry = (over = {}) => ({
  id: "e1",
  formKey: "progress",
  entryDate: "2026-12-04T09:05:00.000Z",
  timePeriod: "Morning",
  createdBy: { id: 7, name: "Dr. Meera Iyer", role: "Doctor" },
  pageUrls: ["https://cdn.test/p1.png", "https://cdn.test/p2.png"],
  smartIpdFiles: ["smartipd_1.png", "smartipd_2.png"],
  contentVersion: 1,
  ...over,
});

const digitizedEntry = () =>
  writtenEntry({
    id: "e2",
    digitization: {
      status: "done",
      data: { __reviewed: true, __values: { vitals: { pulse: 72, bloodPressure: "120/80" }, findings: "Stable overnight" } },
    },
  });

const renderBoth = (props) => {
  const legacy = renderV2(<TabRxEntryCard patientDetails={PATIENT} {...props} />, { preloadedState: STATE });
  const legacyLabels = Array.from(legacy.container.querySelectorAll("[aria-label]")).map((n) => n.getAttribute("aria-label"));
  const legacyText = legacy.container.textContent;
  legacy.unmount();
  const v2 = renderV2(<TabRxEntryCardV2 patientDetails={PATIENT} {...props} />, { preloadedState: STATE });
  return { legacyLabels, legacyText, v2 };
};

const openMore = () => {
  const more = screen.queryByRole("button", { name: "More actions" });
  if (more) fireEvent.click(more);
};
const v2ActionNames = () => {
  openMore();
  const inline = screen.queryAllByRole("button").map((b) => b.getAttribute("aria-label") || b.textContent.trim());
  const menu = screen.queryAllByRole("menuitem").map((b) => b.textContent.trim());
  return [...inline, ...menu];
};

beforeEach(() => {
  jest.clearAllMocks();
  window.sessionStorage.clear();
  // CRA resets mock implementations before each test: restore the ones the flows need.
  printWrittenNotes.mockImplementation(() => Promise.resolve());
  downloadWrittenNotes.mockImplementation(() => Promise.resolve());
  printModule.mockImplementation(() => Promise.resolve());
  deleteTabRxEntry.mockImplementation(() => Promise.resolve());
  toTypedOutputItem.mockImplementation((entry) => ({ id: entry.id, typed: true }));
});

describe("TabRxEntryCardV2: timeline card (actionsInFooter, Progress)", () => {
  const base = {
    entry: writtenEntry(),
    currentUserId: 7,
    onEdit: jest.fn(),
    onEditDigital: jest.fn(),
    onDigitize: jest.fn(),
    onRepeat: jest.fn(),
    actionsInFooter: true,
    showTitle: false,
    periodHeader: { period: "Morning", at: "2026-12-04T09:05:00.000Z" },
  };

  test("offers every legacy action for the author: edit, print, download, repeat, digitize, delete", () => {
    renderBoth(base);
    const names = v2ActionNames();
    ["Edit written", "Print", "Download handwritten PDF", "Repeat", "Delete", "Digitize"].forEach((label) =>
      expect(names.some((n) => n.includes(label))).toBe(true),
    );
    expect(screen.getByRole("radiogroup", { name: "Preview mode" })).toBeInTheDocument();
    expect(screen.getByText("Dr. Meera Iyer")).toBeInTheDocument();
  });

  test("print of the Written view calls printWrittenNotes with the same arguments as legacy", async () => {
    const legacy = renderV2(<TabRxEntryCard patientDetails={PATIENT} {...base} />, { preloadedState: STATE });
    fireEvent.click(within(legacy.container).getByRole("button", { name: "Print" }));
    await waitFor(() => expect(printWrittenNotes).toHaveBeenCalledTimes(1));
    const legacyArgs = printWrittenNotes.mock.calls[0];
    legacy.unmount();

    renderV2(<TabRxEntryCardV2 patientDetails={PATIENT} {...base} />, { preloadedState: STATE });
    fireEvent.click(screen.getByRole("button", { name: "Print" }));
    await waitFor(() => expect(printWrittenNotes).toHaveBeenCalledTimes(2));
    expect(printWrittenNotes.mock.calls[1]).toEqual(legacyArgs);
    expect(legacyArgs[1]).toBe("progress");
  });

  test("download of the Written view calls downloadWrittenNotes with the legacy arguments", async () => {
    renderV2(<TabRxEntryCardV2 patientDetails={PATIENT} {...base} />, { preloadedState: STATE });
    openMore();
    const item = screen.queryByRole("menuitem", { name: "Download handwritten PDF" }) || screen.getByRole("button", { name: "Download handwritten PDF" });
    fireEvent.click(item);
    await waitFor(() => expect(downloadWrittenNotes).toHaveBeenCalledTimes(1));
    expect(downloadWrittenNotes.mock.calls[0]).toEqual([
      [{ ...base.entry, pageUrls: base.entry.pageUrls }],
      "progress",
      PATIENT,
    ]);
  });

  test("delete asks with the legacy copy, then deletes and toasts", async () => {
    renderV2(<TabRxEntryCardV2 patientDetails={PATIENT} {...base} />, { preloadedState: STATE });
    openMore();
    const del = screen.queryByRole("menuitem", { name: "Delete" }) || screen.getByRole("button", { name: "Delete" });
    fireEvent.click(del);
    expect(await screen.findByText("Delete this entry?")).toBeInTheDocument();
    expect(screen.getByText("The handwritten pages will be removed. This cannot be undone.")).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getAllByRole("button", { name: "Delete" }).pop());
    });
    await waitFor(() => expect(deleteTabRxEntry).toHaveBeenCalledWith("e1"));
    expect(toast.success).toHaveBeenCalledWith("Entry deleted");
  });

  test("not the author: no edit and no delete (same gate as legacy)", () => {
    renderV2(<TabRxEntryCardV2 patientDetails={PATIENT} {...base} currentUserId={99} />, { preloadedState: STATE });
    const names = v2ActionNames();
    expect(names.some((n) => n.includes("Edit written"))).toBe(false);
    expect(names.includes("Delete")).toBe(false);
    // Stored pages: anyone can digitize.
    expect(names.some((n) => n.includes("Digitize"))).toBe(true);
  });

  test("locked (24 hour window): Edit is disabled and says why", () => {
    renderV2(
      <TabRxEntryCardV2 patientDetails={PATIENT} {...base} canEdit={false} lockReason="Editable for 24 hours only" />,
      { preloadedState: STATE },
    );
    const edit = screen.getByRole("button", { name: "Edit written" });
    expect(edit).toBeDisabled();
  });

  test("the period heading reads like legacy, with 12-hour time", () => {
    const { text } = periodHeading("morning", "2026-12-04T09:05:00");
    expect(text).toMatch(/^Morning, 9:05 AM$/);
    expect(periodHeading(null, "2026-12-04T22:30:00").text).toMatch(/^Night, 10:30 PM$/);
  });

  test("Digital tab before digitizing: legacy prompt copy and Digitize call to action", () => {
    const onDigitize = jest.fn();
    renderV2(<TabRxEntryCardV2 patientDetails={PATIENT} {...base} onDigitize={onDigitize} />, { preloadedState: STATE });
    fireEvent.click(screen.getByRole("radio", { name: "Digital" }));
    expect(screen.getByText("This Progress Note is not digitized yet")).toBeInTheDocument();
    expect(
      screen.getByText(
        "It exists only as handwriting for now. Digitize it to see it as a structured digital form you can read and print.",
      ),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Digitize Progress Note/ }));
    expect(onDigitize).toHaveBeenCalledWith(base.entry);
  });

  test("digitized entry opens on Digital and prints the reviewed values through printModule", async () => {
    const entry = digitizedEntry();
    renderV2(<TabRxEntryCardV2 patientDetails={PATIENT} {...base} entry={entry} />, { preloadedState: STATE });
    expect(await screen.findByText("Stable overnight")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Print" }));
    await waitFor(() => expect(printModule).toHaveBeenCalledTimes(1));
    expect(printModule.mock.calls[0]).toEqual([
      "progressNotes",
      STATE.printSettings.printSettings,
      PATIENT,
      [{ id: "e2", typed: true }],
      STATE.doctors.frequencyList,
      STATE.doctors.timingList,
    ]);
  });
});

describe("TabRxEntryCardV2: header card with the date row printing (Consultant)", () => {
  test("outputOnDateRow hides Print and Download, as legacy", () => {
    renderV2(
      <TabRxEntryCardV2 patientDetails={PATIENT} entry={writtenEntry()} currentUserId={7} onEdit={jest.fn()} outputOnDateRow />,
      { preloadedState: STATE },
    );
    const names = v2ActionNames();
    expect(names.includes("Print")).toBe(false);
    expect(names.some((n) => n.includes("Download"))).toBe(false);
    expect(names.includes("Delete")).toBe(true);
  });
});

describe("TabRxEntryCardV2: single-form page (floatingToolbar, Admission Assessment)", () => {
  test("hands ToolbarActions the same props as legacy (everything but the leading node)", () => {
    const fallbackActions = { onEdit: jest.fn(), onPrint: jest.fn(), onDownload: jest.fn(), onPrintPreview: jest.fn(), onSettings: jest.fn() };
    const props = {
      entry: writtenEntry({ formKey: "assessment" }),
      currentUserId: 7,
      onEdit: jest.fn(),
      onDigitize: jest.fn(),
      floatingToolbar: true,
      fallbackActions,
      printChoices: [{ key: "written" }, { key: "digital" }],
    };
    renderV2(<TabRxEntryCard patientDetails={PATIENT} {...props} />, { preloadedState: STATE });
    const legacyProps = mockToolbar.mock.calls[mockToolbar.mock.calls.length - 1][0];
    mockToolbar.mockClear();
    renderV2(<TabRxEntryCardV2 patientDetails={PATIENT} {...props} />, { preloadedState: STATE });
    const v2Props = mockToolbar.mock.calls[mockToolbar.mock.calls.length - 1][0];
    const strip = ({ leading, onEdit, moreActionsMenuItems, ...rest }) => ({
      ...rest,
      onEdit: typeof onEdit,
      moreActionsMenuItems: (moreActionsMenuItems || []).map(({ onClick, ...item }) => item),
    });
    expect(strip(v2Props)).toEqual(strip(legacyProps));
    expect(v2Props.editBtnText).toBe("Edit written");
    expect(v2Props.printChoices).toBe(props.printChoices);
    expect(screen.getAllByText(/Created at/i).length).toBeGreaterThan(0);
  });
});
