/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-container, testing-library/no-node-access, testing-library/render-result-naming-convention -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/**
 * Lab Results workspace tab v2 (GenX reports) parity: rows with the report name, Open and
 * Download tonal actions with accessible names, Load more paging (same request arguments as the
 * legacy view), the full-width preview drawer passing DocumentPreview the legacy props, the
 * download file name / blob, and the legacy empty / error copy.
 */
import React from "react";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderV2 } from "../../__tests__/testUtils";

jest.mock("../../../../../api/services/ipd/ApiLabResults", () => ({
  __esModule: true,
  default: { getGenx2LabResults: jest.fn() },
}));
jest.mock("../../../labResults/labReportPdf", () => ({
  __esModule: true,
  buildLabReportBase64: jest.fn(async (result) => `BASE64-${result.labResultId}`),
  base64ToPdfBlob: jest.fn((base64) => ({ blob: base64 })),
}));
jest.mock("file-saver", () => ({ saveAs: jest.fn() }));
jest.mock("../../../../medicalRecords/components/documentPreview/DocumentPreview", () => ({
  __esModule: true,
  default: function DocumentPreviewStub(props) {
    return (
      <div data-testid="document-preview" data-url={props.cardData.url} data-date={props.cardData.investigation_date || ""}>
        <button type="button" onClick={props.onClose}>Close preview</button>
        <button type="button" onClick={props.handleDownload}>Preview download</button>
        <span data-testid="editable">{String(props.isEditable)}</span>
      </div>
    );
  },
}));

/* eslint-disable import/first */
import ApiLabResults from "../../../../../api/services/ipd/ApiLabResults";
import { saveAs } from "file-saver";
import { base64ToPdfBlob, buildLabReportBase64 } from "../../../labResults/labReportPdf";
import LabResultsV2 from "../LabResultsV2";
import GenxLabResults from "../../../labResults/GenxLabResults";
/* eslint-enable import/first */

const PATIENT = { patientDetails: { mrno: "UH-1001" } };
const page0 = {
  page: 0,
  totalPages: 2,
  data: [
    { labResultId: "L1", sampleId: "S1", serviceName: "Complete Blood Count", certifiedDate: "04-12-2026" },
    { labResultId: "L2", serviceName: "Liver Function Test with a very long name that should wrap onto two lines" },
  ],
};
const page1 = { page: 1, totalPages: 2, data: [{ labResultId: "L3", sampleId: "S3", serviceName: "Serum Creatinine" }] };

beforeEach(() => {
  // CRA's Jest config resets mocks between tests: re-install the implementations.
  jest.clearAllMocks();
  buildLabReportBase64.mockImplementation(async (result) => `BASE64-${result.labResultId}`);
  base64ToPdfBlob.mockImplementation((base64) => ({ blob: base64 }));
});

describe("LabResultsV2", () => {
  test("lists reports in one cluster with tonal Open / Download actions", async () => {
    ApiLabResults.getGenx2LabResults.mockResolvedValueOnce(page0);
    const { container } = renderV2(<LabResultsV2 />, { state: PATIENT });
    expect(await screen.findByText("Complete Blood Count")).toBeInTheDocument();
    expect(container.querySelector('[data-ipd-v2="lab-results-preview"]')).not.toBeNull();
    expect(screen.getByText("Lab reports")).toBeInTheDocument();
    expect(container.querySelectorAll('[data-row="lab-report"]')).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Open report: Complete Blood Count" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Download report: Complete Blood Count" })).toBeInTheDocument();
    expect(ApiLabResults.getGenx2LabResults).toHaveBeenCalledWith({ uhid: "UH-1001", page: 0 });
  });

  test("Load more requests the next page and appends rows", async () => {
    ApiLabResults.getGenx2LabResults.mockResolvedValueOnce(page0).mockResolvedValueOnce(page1);
    renderV2(<LabResultsV2 />, { state: PATIENT });
    fireEvent.click(await screen.findByRole("button", { name: "Load more" }));
    expect(await screen.findByText("Serum Creatinine")).toBeInTheDocument();
    expect(ApiLabResults.getGenx2LabResults).toHaveBeenLastCalledWith({ uhid: "UH-1001", page: 1 });
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  });

  test("Download saves the same blob and file name as legacy", async () => {
    ApiLabResults.getGenx2LabResults.mockResolvedValueOnce(page0);
    renderV2(<LabResultsV2 />, { state: PATIENT });
    fireEvent.click(await screen.findByRole("button", { name: "Download report: Complete Blood Count" }));
    await waitFor(() => expect(saveAs).toHaveBeenCalledWith({ blob: "BASE64-L1" }, "lab-report-S1.pdf"));
  });

  test("Open shows the full-width preview with the legacy DocumentPreview props", async () => {
    ApiLabResults.getGenx2LabResults.mockResolvedValueOnce(page0);
    renderV2(<LabResultsV2 />, { state: PATIENT });
    fireEvent.click(await screen.findByRole("button", { name: "Complete Blood Count" }));
    const preview = await screen.findByTestId("document-preview");
    expect(preview).toHaveAttribute("data-url", "data:application/pdf;base64,BASE64-L1#lab-report-S1.pdf");
    expect(preview).toHaveAttribute("data-date", "2026-12-04");
    expect(within(preview).getByTestId("editable")).toHaveTextContent("false");
    fireEvent.click(within(preview).getByText("Preview download"));
    expect(saveAs).toHaveBeenCalledWith({ blob: "BASE64-L1" }, "lab-report-S1.pdf");
    fireEvent.click(within(preview).getByText("Close preview"));
    await waitFor(() => expect(screen.queryByTestId("document-preview")).toBeNull());
  });

  test("states keep the legacy copy", async () => {
    const { unmount } = renderV2(<LabResultsV2 />, { state: { patientDetails: {} } });
    expect(screen.getByText("No Lab Results available")).toBeInTheDocument();
    expect(ApiLabResults.getGenx2LabResults).not.toHaveBeenCalled();
    unmount();

    ApiLabResults.getGenx2LabResults.mockResolvedValueOnce({ data: [], page: 0, totalPages: 0 });
    const second = renderV2(<LabResultsV2 />, { state: PATIENT });
    expect(await screen.findByText("No Lab Results available")).toBeInTheDocument();
    second.unmount();

    ApiLabResults.getGenx2LabResults.mockRejectedValueOnce(new Error("boom"));
    renderV2(<LabResultsV2 />, { state: PATIENT });
    expect(await screen.findByText("Could not load lab results. Please try again.")).toBeInTheDocument();
  });

  test("shows a loading skeleton while the first page loads", async () => {
    let resolve;
    ApiLabResults.getGenx2LabResults.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    renderV2(<LabResultsV2 />, { state: PATIENT });
    expect(screen.getByRole("status")).toBeInTheDocument();
    await act(async () => resolve(page0));
    expect(await screen.findByText("Complete Blood Count")).toBeInTheDocument();
  });

  test("legacy view makes the same request through the shared controller", async () => {
    ApiLabResults.getGenx2LabResults.mockResolvedValueOnce(page0);
    renderV2(<GenxLabResults />, { state: PATIENT });
    expect((await screen.findAllByText("Complete Blood Count")).length).toBeGreaterThan(0);
    expect(ApiLabResults.getGenx2LabResults).toHaveBeenCalledWith({ uhid: "UH-1001", page: 0 });
  });
});
