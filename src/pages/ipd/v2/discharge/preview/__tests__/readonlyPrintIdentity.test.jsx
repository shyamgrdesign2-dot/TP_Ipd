/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/**
 * Print / download / PDF identity: the legacy read-only summary (DischargeSummaryReadonly) and
 * the v2 document (DischargeSummaryDocumentV2) run the SAME controller, so through the host ref
 * they build the PDF with the same PDFGenerator props and call print / download with the same
 * arguments.
 */
import "../__testSupport__/jestPolyfills";
import React, { createRef } from "react";
import { act, waitFor } from "@testing-library/react";
import { renderV2 } from "../../../__tests__/testUtils";
import DischargeSummaryReadonly from "../../../../dischargeSummary/DischargeSummaryReadonly";
import DischargeSummaryDocumentV2 from "../DischargeSummaryDocumentV2";
import {
  handleDownloadDischargeSummary,
  printDischargeSummary,
} from "../../../../dischargeSummary/utils/helper";

jest.mock("axios", () => jest.requireActual("axios/dist/node/axios.cjs"));
jest.mock("../../../../../../firebase", () => ({ __esModule: true, db: {}, storage: {}, default: {} }));
jest.mock("lottie-react", () => ({ __esModule: true, default: () => null }));
jest.mock("html2pdf.js", () => ({ __esModule: true, default: () => ({}) }));
jest.mock("../../../../../../shared/remoteComponents", () =>
  require("../../../__tests__/testUtils").remoteComponentsMock()
);
jest.mock("../../../../dischargeSummary/utils/helper", () => ({
  __esModule: true,
  printDischargeSummary: jest.fn(),
  handleDownloadDischargeSummary: jest.fn(),
}));
const mockGeneratorProps = [];
jest.mock("../../../../../../components/PDFGenerator", () => ({
  __esModule: true,
  PDFGenerator: (props) => {
    mockGeneratorProps.push(props);
    return null;
  },
}));
jest.mock("@react-pdf/renderer", () => ({
  __esModule: true,
  pdf: (element) => ({
    toBlob: async () => {
      // Record the element's props exactly as the controller built them.
      element.type(element.props);
      return new Blob(["pdf"]);
    },
  }),
}));
jest.mock("react-pdf", () => ({
  __esModule: true,
  Document: (props) => <div data-testid="pdf-document">{props.children}</div>,
  Page: () => null,
}));
jest.mock("../../../../../../hooks/useResolvedAssetUrl", () => ({ __esModule: true, default: () => null }));
jest.mock("../../../../../../hooks/useTpmlReferenceId", () => ({
  __esModule: true,
  useResolvedPatientInfo: () => ({ name: "Asha Rao", mrnNo: "" }),
  default: () => null,
}));

const preloadedState = {
  printSettings: { printSettings: { dischargeSummary: { headerFooter: { header: {}, footer: {} } } }, fileStates: {} },
  dischargeSummary: {
    actualDischargeSummaryData: { patientInformation: { patientId: "P-7", mrnNo: "MRN-1" }, dischargeNotes: {} },
  },
  doctors: { frequencyList: [{ id: 1 }], timingList: [{ id: 2 }] },
};

global.URL.createObjectURL = jest.fn(() => "blob:built");

async function exercise(Component, extraProps = {}) {
  mockGeneratorProps.length = 0;
  printDischargeSummary.mockClear();
  handleDownloadDischargeSummary.mockClear();
  const ref = createRef();
  const view = renderV2(<Component ref={ref} {...extraProps} />, {
    preloadedState,
    route: "/ipd/patient-details",
    state: { patientDetails: { details: { id: 7 }, admissionId: 11 } },
  });
  await waitFor(() => expect(mockGeneratorProps.length).toBeGreaterThan(0));
  await act(async () => {
    ref.current.handlePrintClick();
    ref.current.handleDownloadClick();
  });
  const result = {
    generator: { ...mockGeneratorProps[mockGeneratorProps.length - 1] },
    print: printDischargeSummary.mock.calls[0],
    download: handleDownloadDischargeSummary.mock.calls[0],
  };
  view.unmount();
  return result;
}

test("legacy and v2 build the same PDF and print / download with the same arguments", async () => {
  const legacy = await exercise(DischargeSummaryReadonly);
  const v2 = await exercise(DischargeSummaryDocumentV2);

  expect(v2.generator).toEqual(legacy.generator);
  expect(v2.print).toEqual(legacy.print);
  expect(v2.download).toEqual(legacy.download);

  expect(legacy.generator).toMatchObject({
    documentType: "dischargeSummary",
    patientData: { name: "Asha Rao", mrnNo: "MRN-1" },
    forceDraftWatermark: false,
  });
  expect(legacy.print).toEqual([null, "P-7"]);
});

test("the active revision draft reaches the PDF the same way (data + draft watermark)", async () => {
  const draft = { patientInformation: { patientId: "P-7" }, dischargeNotes: { draft: true } };
  const legacy = await exercise(DischargeSummaryReadonly, { data: draft, forceDraftWatermark: true });
  const v2 = await exercise(DischargeSummaryDocumentV2, { data: draft, forceDraftWatermark: true });
  expect(v2.generator).toEqual(legacy.generator);
  expect(legacy.generator.data).toBe(draft);
  expect(legacy.generator.forceDraftWatermark).toBe(true);
});
