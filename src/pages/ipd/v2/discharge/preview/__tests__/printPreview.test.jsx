/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-container, testing-library/no-node-access, testing-library/render-result-naming-convention -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/**
 * Discharge Summary print preview page (v2 chrome): every legacy action and state, wired to the
 * shared controller's handlers and gated by the legacy conditions (v0.6 print gate, version
 * preview, shared route, loading and failed reads).
 */
import "../__testSupport__/jestPolyfills";
import React from "react";
import { fireEvent, screen } from "@testing-library/react";
import { renderV2 } from "../../../__tests__/testUtils";
import PreviewDischargeSummaryV2, {
  APPROVAL_NOTICE,
  LOAD_ERROR_TITLE,
  PRINT_PREVIEW_TITLE,
  versionPreviewTitle,
} from "../PreviewDischargeSummaryV2";

let mockController = {};
jest.mock("../../../../dischargeSummary/usePreviewDischargeSummaryController", () => ({
  __esModule: true,
  default: () => mockController,
}));
const mockDocumentProps = [];
jest.mock("react-pdf", () => ({
  __esModule: true,
  Document: (props) => {
    mockDocumentProps.push(props);
    return <div data-testid="pdf-document">{props.file ? props.children : props.noData}</div>;
  },
  Page: (props) => <div data-testid="pdf-page" data-page={props.pageNumber} data-width={props.width} />,
}));

const pdfBlob = new Blob(["x"]);

const renderPage = (over = {}) => {
  mockController = {
    divRef: { current: null },
    divWidth: 640,
    numPages: 2,
    printBlob: pdfBlob,
    pdfFile: pdfBlob,
    pdfUrl: "blob:pdf",
    patientDetailsLoading: false,
    patientDetailsError: "",
    summaryError: "",
    versionPreview: undefined,
    isVersionPreview: false,
    versionAllowPrint: false,
    isSharedPreviewRoute: false,
    patientDetails: { details: { id: 7 }, admissionId: 11 },
    dsPrintAllowed: true,
    effectivePrintAllowed: true,
    handleDrawerConfigureSettings: jest.fn(),
    onDocumentLoadSuccess: jest.fn(),
    handlePrintClick: jest.fn(),
    handleDownloadClick: jest.fn(),
    handleBackToSummary: jest.fn(),
    ...over,
  };
  return renderV2(<PreviewDischargeSummaryV2 />, { ipdUi: "v2", route: "/ipd/discharge-summary/preview" });
};

beforeEach(() => {
  mockDocumentProps.length = 0;
});

test("legacy title, actions and preview are present and wired to the controller", () => {
  const { container } = renderPage();
  expect(container.querySelector('[data-ipd-v2="discharge-print-preview"]')).toBeTruthy();
  expect(screen.getByRole("heading", { level: 1, name: PRINT_PREVIEW_TITLE })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Preview" })).toBeInTheDocument();
  expect(screen.queryByText(APPROVAL_NOTICE)).toBeNull();

  const c = mockController;
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  fireEvent.click(screen.getByRole("button", { name: /Configure Print Setting/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Print$/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Download$/ }));
  expect(c.handleBackToSummary).toHaveBeenCalledTimes(1);
  expect(c.handleDrawerConfigureSettings).toHaveBeenCalledTimes(1);
  expect(c.handlePrintClick).toHaveBeenCalledTimes(1);
  expect(c.handleDownloadClick).toHaveBeenCalledTimes(1);

  // Same react-pdf inputs as legacy: the blob file, the load handler, pages at the measured width.
  const doc = mockDocumentProps[mockDocumentProps.length - 1];
  expect(doc.file).toBe(pdfBlob);
  expect(doc.onLoadSuccess).toBe(c.onDocumentLoadSuccess);
  const pages = screen.getAllByTestId("pdf-page");
  expect(pages.map((p) => p.getAttribute("data-page"))).toEqual(["1", "2"]);
  expect(pages[0].getAttribute("data-width")).toBe("640");
});

test("v0.6 print gate: approval notice, print and download disabled", () => {
  renderPage({ dsPrintAllowed: false, effectivePrintAllowed: false });
  expect(screen.getByText(APPROVAL_NOTICE)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^Print$/ })).toBeDisabled();
  expect(screen.getByRole("button", { name: /^Download$/ })).toBeDisabled();
});

test("print and download wait for the PDF (legacy disabled conditions)", () => {
  renderPage({ printBlob: null, pdfUrl: null });
  expect(screen.getByRole("button", { name: /^Print$/ })).toBeDisabled();
  expect(screen.getByRole("button", { name: /^Download$/ })).toBeDisabled();
});

test("printable version preview: version title, no Configure Print Setting, no approval notice", () => {
  renderPage({
    isVersionPreview: true,
    versionAllowPrint: true,
    versionPreview: { version: 3 },
    dsPrintAllowed: false,
  });
  expect(screen.getByRole("heading", { level: 1, name: "Discharge Summary: v3" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Configure Print Setting/ })).toBeNull();
  expect(screen.queryByText(APPROVAL_NOTICE)).toBeNull();
  expect(screen.getByRole("button", { name: /^Print$/ })).toBeEnabled();
});

test("view-only version preview: no print surface at all", () => {
  renderPage({ isVersionPreview: true, versionAllowPrint: false, versionPreview: {}, effectivePrintAllowed: false });
  expect(screen.getByRole("heading", { level: 1, name: versionPreviewTitle(undefined) })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Print$/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /^Download$/ })).toBeNull();
  expect(screen.getAllByTestId("pdf-page")).toHaveLength(2);
});

test("loading admission details, failed read and the shared route keep the legacy states", () => {
  const loading = renderPage({ patientDetailsLoading: true });
  expect(screen.getAllByText("Loading admission details...").length).toBeGreaterThan(0);
  loading.unmount();

  const failed = renderPage({ summaryError: "Failed to fetch discharge summary." });
  expect(screen.getByText(LOAD_ERROR_TITLE)).toBeInTheDocument();
  expect(screen.getByText("Failed to fetch discharge summary.")).toBeInTheDocument();
  failed.unmount();

  const building = renderPage({ isSharedPreviewRoute: true, pdfUrl: null });
  expect(screen.getAllByText("Generating PDF...").length).toBeGreaterThan(0);
  building.unmount();

  const { container } = renderPage({ isSharedPreviewRoute: true, pdfUrl: "blob:shared" });
  const frame = container.querySelector("iframe");
  expect(frame).toHaveAttribute("title", "Discharge Summary PDF");
  expect(frame).toHaveAttribute("src", "blob:shared");
  expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
});

test("copy has no em dash", () => {
  expect(versionPreviewTitle(4)).toBe("Discharge Summary: v4");
  expect(versionPreviewTitle(4)).not.toMatch(/—/);
});
