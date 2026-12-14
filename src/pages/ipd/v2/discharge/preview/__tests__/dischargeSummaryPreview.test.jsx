/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-container, testing-library/no-node-access -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/**
 * Discharge Summary workspace tab (v2): parity with the legacy tab (lock notice, Day-wise
 * Diagnosis Comparison, Summary Progress tracker, PDF document, unchanged toolbar node, written
 * view bridge), the ref the host prints through, loading state, and the area icon names.
 */
import "../__testSupport__/jestPolyfills";
import React, { createRef } from "react";
import fs from "fs";
import path from "path";
import { fireEvent, screen, within } from "@testing-library/react";
import { renderV2 } from "../../../__tests__/testUtils";
import DischargeSummaryPreviewV2 from "../DischargeSummaryPreviewV2";
import { DAY_WISE_TITLE } from "../DayWiseDiagnosisComparisonV2";
import SummaryTrackerV2, { sectionStatusLabel } from "../SummaryTrackerV2";
import { DISCHARGE_ICONS, trackerSectionIcon } from "../dischargeIcons";
import { IPD } from "../../../../../../utils/locale";

jest.mock("axios", () => jest.requireActual("axios/dist/node/axios.cjs"));
jest.mock("../../../../../../firebase", () => ({ __esModule: true, db: {}, storage: {}, default: {} }));
jest.mock("lottie-react", () => ({ __esModule: true, default: () => null }));
jest.mock("html2pdf.js", () => ({ __esModule: true, default: () => ({}) }));
jest.mock("../../../../../../shared/remoteComponents", () =>
  require("../../../__tests__/testUtils").remoteComponentsMock()
);

let mockController = {};
const mockControllerCalls = [];
jest.mock("../../../../dischargeSummary/useDischargeSummaryReadonlyController", () => ({
  __esModule: true,
  default: (props, ref) => {
    mockControllerCalls.push({ props, ref });
    return mockController;
  },
}));
jest.mock("react-pdf", () => ({
  __esModule: true,
  Document: (props) => <div data-testid="pdf-document">{props.file ? props.children : props.noData}</div>,
  Page: (props) => <div data-testid="pdf-page" data-page={props.pageNumber} />,
}));
const mockWrittenProps = [];
jest.mock("../../../handwritten/DischargeWrittenViewV2", () => ({
  __esModule: true,
  default: (props) => {
    mockWrittenProps.push(props);
    return <div data-testid="written-view" />;
  },
}));

const summaryData = {
  patientInformation: { patientName: "Asha Rao", contactNumber: "9999999999" },
  dischargeNotes: {},
};

const activeDocument = {
  dayWiseDiagnosisComparison: [
    { id: "d1", date: "04-Dec-2026", dayWiseDiagnosis: "Viral fever", dischargeDiagnosis: "Dengue" },
    { id: "d2", date: "05-Dec-2026", diagnosis: "Dengue — NS1 positive" },
  ],
};

const baseProps = (over = {}) => ({
  view: "typed",
  lockNotice: false,
  isDsLocked: false,
  isOnlyViewMode: false,
  patientDetails: { details: { id: 7 }, admissionId: 11 },
  patient_data: { id: 7 },
  fromTab: "inPatients",
  dsActiveDocument: activeDocument,
  hasActiveRevisionDraft: false,
  dischargeSummaryReadonlyRef: createRef(),
  toolbar: <div data-testid="toolbar-node">toolbar</div>,
  ...over,
});

const renderTab = (props = {}, controller = {}) => {
  mockController = {
    divRef: { current: null },
    divWidth: 640,
    numPages: 2,
    printBlob: null,
    pdfUrl: "blob:pdf",
    isLoading: false,
    onDocumentLoadSuccess: jest.fn(),
    ...controller,
  };
  return renderV2(<DischargeSummaryPreviewV2 {...baseProps(props)} />, {
    ipdUi: "v2",
    preloadedState: { dischargeSummary: { actualDischargeSummaryData: summaryData } },
  });
};

beforeEach(() => {
  mockControllerCalls.length = 0;
  mockWrittenProps.length = 0;
});

test("typed view: the production preview as legacy renders it (day-wise, tracker, PDF), then the toolbar node", () => {
  const { container } = renderTab();
  // Owner, 07-Dec-2026: "I wanted my exact older discharge summary". The legacy container and
  // components, no v2 re-skin.
  const legacy = container.querySelector(".ipd-adm-assess-container-readable.ipd-discharge-summary-container-readable");
  expect(legacy).toBeTruthy();
  expect(container.querySelector('[data-ipd-v2="discharge-preview"] .ipd-discharge-summary-container-readable')).toBeNull();
  // Owner, 09-Dec-2026: the day-wise table is the v2 collapsible section card (kit table), in its
  // own ScopeRoot inside the legacy container; the tracker and PDF pages stay legacy.
  const dayWise = legacy.querySelector('[data-ipd-v2="discharge-day-wise"] [data-discharge="day-wise-diagnosis"]');
  expect(dayWise).toBeTruthy();
  expect(within(dayWise).getByRole("heading", { name: DAY_WISE_TITLE })).toBeInTheDocument();
  expect(within(dayWise).getByRole("button", { name: /collapse section/i })).toBeInTheDocument();
  expect(within(legacy).getByText("Viral fever")).toBeInTheDocument();
  expect(legacy.querySelector(".discharge-summary-readonly-shell")).toBeTruthy();
  expect(screen.getAllByTestId("pdf-page").map((p) => p.getAttribute("data-page"))).toEqual(["1", "2"]);

  // The toolbar node exactly once, after the content.
  const toolbar = screen.getAllByTestId("toolbar-node");
  expect(toolbar).toHaveLength(1);
  expect(legacy.compareDocumentPosition(toolbar[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

function escape(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

test("the host ref and the legacy data props reach the shared controller", () => {
  const ref = createRef();
  renderTab({ dischargeSummaryReadonlyRef: ref, hasActiveRevisionDraft: true });
  const last = mockControllerCalls[mockControllerCalls.length - 1];
  expect(last.ref).toBe(ref);
  expect(last.props.data).toBe(activeDocument);
  expect(last.props.forceDraftWatermark).toBe(true);

  renderTab({ hasActiveRevisionDraft: false });
  const next = mockControllerCalls[mockControllerCalls.length - 1];
  expect(next.props.data).toBeUndefined();
  expect(next.props.forceDraftWatermark).toBe(false);
});

test("day-wise table is hidden when there are no rows (legacy returned null)", () => {
  renderTab({ dsActiveDocument: {} });
  expect(screen.queryByText(DAY_WISE_TITLE)).toBeNull();
});

test("loading: the legacy spinner while the summary or PDF is not ready", () => {
  const { container } = renderTab({}, { isLoading: true, pdfUrl: null });
  expect(container.querySelector(".ds-loading-wrapper .ant-spin")).toBeTruthy();
  expect(screen.queryByTestId("pdf-document")).toBeNull();
});

test("lock notice renders above the content when the host passes one", () => {
  renderTab({ lockNotice: <div data-testid="lock-notice">locked</div> });
  expect(screen.getByTestId("lock-notice")).toBeInTheDocument();
});

test("SummaryTrackerV2: rows open one at a time and show the legacy field badges", () => {
  renderV2(<SummaryTrackerV2 />, {
    ipdUi: "v2",
    preloadedState: { dischargeSummary: { actualDischargeSummaryData: summaryData } },
  });
  const basic = IPD.DEFAULT_DISCHARGE_SUMMARY_FORM_STRUCTURE[0];
  const trigger = screen.getByRole("button", { name: new RegExp(escape(basic.heading || basic.title)) });
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(trigger);
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  const region = document.getElementById(trigger.getAttribute("aria-controls"));
  expect(region).toBeTruthy();
  basic.children.forEach((child) => {
    expect(within(region).getAllByText(child.title).length).toBeGreaterThan(0);
  });
  expect(within(region).getAllByText(/Information Added|Not Filled Yet/).length).toBe(basic.children.length);

  // Opening another closes the first (legacy single open id).
  const second = IPD.DEFAULT_DISCHARGE_SUMMARY_FORM_STRUCTURE[1];
  fireEvent.click(screen.getByRole("button", { name: new RegExp(escape(second.heading || second.title)) }));
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(screen.getByRole("button", { name: new RegExp(escape(second.heading || second.title)) }));
  expect(document.querySelector('[data-section] [role="region"]')).toBeNull();
});

test("section status copy is the legacy chip text", () => {
  expect(sectionStatusLabel({ filled: 0, total: 12 })).toBe("Not Filled Yet");
  expect(sectionStatusLabel({ filled: 3, total: 12 })).toBe("03/12 Information Added");
});

test("written view: the handwritten viewer bridge with the legacy props, no toolbar", () => {
  renderTab({ view: "written", isDsLocked: true, toolbar: null, lockNotice: <div data-testid="lock-notice" /> });
  expect(screen.getByTestId("written-view")).toBeInTheDocument();
  expect(screen.getByTestId("lock-notice")).toBeInTheDocument();
  const props = mockWrittenProps[mockWrittenProps.length - 1];
  expect(props.readOnly).toBe(true);
  expect(props.fromTab).toBe("inPatients");
  expect(props.patientDetails).toEqual({ details: { id: 7 }, admissionId: 11 });
  expect(screen.queryByTestId("toolbar-node")).toBeNull();
  expect(screen.queryByTestId("pdf-document")).toBeNull();
});

test("area icon names exist in the installed Tesseract library", () => {
  const dist = path.resolve(__dirname, "../../../../../../../node_modules/@dhspl-tatvacare/tesseract-ui/dist/tesseract-ui.cjs");
  const src = fs.readFileSync(dist, "utf8");
  const at = src.indexOf("3-dots-circle,3-dots-more");
  const names = new Set(src.slice(src.lastIndexOf("`", at) + 1, src.indexOf("`", at)).split(/[,\s]+/));
  const used = [
    ...Object.values(DISCHARGE_ICONS),
    ...IPD.DEFAULT_DISCHARGE_SUMMARY_FORM_STRUCTURE.map(trackerSectionIcon),
  ];
  used.forEach((name) => expect(names.has(name)).toBe(true));
});
