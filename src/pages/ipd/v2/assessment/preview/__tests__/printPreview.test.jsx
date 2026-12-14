/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-container, testing-library/no-node-access -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/**
 * Admission Assessment print preview page, v2 chrome: every legacy action is present, wired to
 * the shared controller's handlers, disabled under the legacy conditions; area icon names exist
 * in the installed Tesseract library.
 */
import React from "react";
import fs from "fs";
import path from "path";
import { fireEvent, screen } from "@testing-library/react";
import { renderV2 } from "../../../__tests__/testUtils";
import PreviewAdmissionAssessmentV2, { PRINT_PREVIEW_TITLE } from "../print/PreviewAdmissionAssessmentV2";
import { ASSESSMENT_ICONS } from "../assessmentIcons";

let mockController = {};
jest.mock("../../../../assessmentForm/usePreviewAdmissionAssessmentController", () => ({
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

const handlers = () => ({
  handleDrawerConfigureSettings: jest.fn(),
  onDocumentLoadSuccess: jest.fn(),
  handlePrintClick: jest.fn(),
  handleDownloadClick: jest.fn(),
  handleBackToSummary: jest.fn(),
});

const renderPage = (over = {}) => {
  mockController = {
    divRef: { current: null },
    divWidth: 640,
    numPages: 2,
    printBlob: new Blob(["x"]),
    pdfUrl: "blob:pdf",
    ...handlers(),
    ...over,
  };
  return renderV2(<PreviewAdmissionAssessmentV2 />, { ipdUi: "v2" });
};

beforeEach(() => {
  mockDocumentProps.length = 0;
});

test("legacy title, actions and preview are present", () => {
  const { container } = renderPage();
  expect(container.querySelector('[data-ipd-v2="assessment-print-preview"]')).toBeTruthy();
  expect(screen.getByRole("heading", { level: 1, name: PRINT_PREVIEW_TITLE })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Preview" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Back" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Configure Print Setting/ })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Print$/ })).toBeEnabled();
  expect(screen.getByRole("button", { name: /Download/ })).toBeEnabled();
  expect(screen.getAllByTestId("pdf-page").map((p) => p.getAttribute("data-page"))).toEqual(["1", "2"]);
  expect(screen.getAllByTestId("pdf-page")[0].getAttribute("data-width")).toBe("640");
});

test("each action calls the controller handler (same functions legacy used)", () => {
  renderPage();
  const c = mockController;
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  fireEvent.click(screen.getByRole("button", { name: /Configure Print Setting/ }));
  fireEvent.click(screen.getByRole("button", { name: /Print$/ }));
  fireEvent.click(screen.getByRole("button", { name: /Download/ }));
  expect(c.handleBackToSummary).toHaveBeenCalledTimes(1);
  expect(c.handleDrawerConfigureSettings).toHaveBeenCalledTimes(1);
  expect(c.handlePrintClick).toHaveBeenCalledTimes(1);
  expect(c.handleDownloadClick).toHaveBeenCalledTimes(1);
  const doc = mockDocumentProps[mockDocumentProps.length - 1];
  expect(doc.file).toBe("blob:pdf");
  expect(doc.onLoadSuccess).toBe(c.onDocumentLoadSuccess);
});

test("Print waits for the blob and Download for the URL (legacy disabled rules)", () => {
  renderPage({ printBlob: null, pdfUrl: null, numPages: undefined });
  expect(screen.getByRole("button", { name: /Print$/ })).toBeDisabled();
  expect(screen.getByRole("button", { name: /Download/ })).toBeDisabled();
  expect(screen.getByText("Loading PDF...")).toBeInTheDocument();
});

test("area icon names exist in the installed Tesseract library", () => {
  const dist = path.resolve(__dirname, "../../../../../../../node_modules/@dhspl-tatvacare/tesseract-ui/dist/tesseract-ui.cjs");
  const src = fs.readFileSync(dist, "utf8");
  const at = src.indexOf("3-dots-circle,3-dots-more");
  const names = new Set(src.slice(src.lastIndexOf("`", at) + 1, src.indexOf("`", at)).split(/[,\s]+/));
  Object.values(ASSESSMENT_ICONS).forEach((name) => expect(names.has(name)).toBe(true));
});
