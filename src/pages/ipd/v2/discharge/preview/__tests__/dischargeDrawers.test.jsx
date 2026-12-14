/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-node-access, testing-library/no-unnecessary-act, testing-library/render-result-naming-convention -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/**
 * Discharge drawers (v2): the discharge details drawer (payload identity with the legacy drawer,
 * required-field toasts, labels per flow, the clearFormData ref, picker value glue), the
 * confirmation popup (copy per apiToCall, go back / confirm semantics, loading), the version PDF
 * viewer, and the workspace-only switch (the InPatients list keeps the legacy drawers).
 */
import "../__testSupport__/jestPolyfills";
import React, { createRef } from "react";
import dayjs from "dayjs";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { message } from "antd";
import { renderV2 } from "../../../__tests__/testUtils";
import DischargeConfirmationModal from "../../../../dischargeSummary/components/DischargeConfirmationModal";
import DischargeConfirmationPopup from "../../../../dischargeSummary/components/DischargeConfirmationPopup";
import DischargeConfirmationDrawerV2 from "../DischargeConfirmationDrawerV2";
import DischargeConfirmationPopupV2, { GO_BACK_LABEL } from "../DischargeConfirmationPopupV2";
import DischargeVersionPdfModalV2, { VERSION_TITLE } from "../DischargeVersionPdfModalV2";
import { getDischargeConfirmationCopy } from "../../../../dischargeSummary/components/dischargeConfirmationPopupHelpers";
import {
  confirmationDrawerTitle,
  confirmationSaveLabel,
  toFieldOptions,
  toPickerTime,
  toStoredDate,
  toStoredTime,
} from "../dischargeConfirmationView";
import { isDischargeV2Workspace } from "../dischargeV2Scope";

jest.mock("axios", () => jest.requireActual("axios/dist/node/axios.cjs"));
jest.mock("../../../../../../firebase", () => ({ __esModule: true, db: {}, storage: {}, default: {} }));
jest.mock("html2pdf.js", () => ({ __esModule: true, default: () => ({}) }));
jest.mock("../../../../../../shared/remoteComponents", () =>
  require("../../../__tests__/testUtils").remoteComponentsMock()
);
const mockMasters = {};
jest.mock("../../../../../../api/services/ipd/ipdService", () => ({
  __esModule: true,
  default: {
    getMastersConfig: jest.fn((key) => Promise.resolve(mockMasters[key] || { values: [] })),
    getGenxMastersLookup: jest.fn(() => Promise.resolve({ values: [] })),
  },
}));
let mockVersionController = {};
jest.mock("../../../../dischargeSummary/components/useDischargeVersionPdfController", () => ({
  __esModule: true,
  default: () => mockVersionController,
}));
jest.mock("react-pdf", () => ({
  __esModule: true,
  pdfjs: { GlobalWorkerOptions: {} },
  Document: (props) => <div data-testid="pdf-document">{props.file ? props.children : null}</div>,
  Page: (props) => <div data-testid="pdf-page" data-page={props.pageNumber} data-width={props.width} />,
}));

const WORKSPACE = "/ipd/patient-details";
const flush = () => act(async () => {});

beforeEach(() => {
  Object.keys(mockMasters).forEach((key) => delete mockMasters[key]);
  jest.spyOn(message, "warning").mockImplementation(() => {});
});
afterEach(() => {
  jest.restoreAllMocks();
});

/* ---- Discharge details drawer -------------------------------------------------------------- */

const approvalProps = (submitClick) => ({
  open: { dateOfDischarge: "05-12-2026" },
  closeClick: jest.fn(),
  submitClick,
  dateOfDischarge: "05-12-2026",
  timeOfDischarge: "02:05 PM",
  dischargeSummaryType: "LAMA",
  dischargeRemarks: [{ type: "paragraph", children: [{ text: "Stable at discharge" }] }],
  apiToCall: "sendForDischargeApproval",
});

test("send for approval: the v2 drawer submits exactly the legacy payload", async () => {
  mockMasters.dischargeSummaryType = { values: [{ value: "Normal", label: "Normal" }, { value: "LAMA", label: "LAMA" }] };
  mockMasters.dischargeReason = { values: [{ value: "Recovered", label: "Recovered" }] };
  mockMasters.dischargePriority = { values: [{ value: "Routine", label: "Routine" }] };

  const legacySubmit = jest.fn();
  const legacy = renderV2(<DischargeConfirmationModal {...approvalProps(legacySubmit)} />, {
    route: WORKSPACE,
    ipdUi: "legacy",
  });
  await flush();
  fireEvent.click(screen.getByRole("button", { name: "Send Summary for Approval" }));
  expect(legacySubmit).toHaveBeenCalledTimes(1);
  legacy.unmount();

  const v2Submit = jest.fn();
  renderV2(<DischargeConfirmationModal {...approvalProps(v2Submit)} />, { route: WORKSPACE, ipdUi: "v2" });
  await screen.findByRole("heading", { name: "Add Discharge Details" });
  // The lazy v2 chunk mounts outside act, so wait for its mount effects (props -> form state).
  await waitFor(() => expect(screen.getAllByText("LAMA").length).toBeGreaterThan(0));
  await flush();
  fireEvent.click(screen.getByRole("button", { name: "Send Summary for Approval" }));
  expect(v2Submit).toHaveBeenCalledTimes(1);

  expect(v2Submit.mock.calls[0][0]).toEqual(legacySubmit.mock.calls[0][0]);
  expect(v2Submit.mock.calls[0][0]).toMatchObject({
    dateOfDischarge: "05-12-2026",
    timeOfDischarge: "02:05 PM",
    dischargeType: "LAMA",
    dischargeSummaryType: "LAMA",
    dischargeRemarks: "Stable at discharge",
  });
});

test("mark discharged: missing reason raises the legacy toast and does not submit", async () => {
  const submitClick = jest.fn();
  renderV2(
    <DischargeConfirmationDrawerV2
      open
      closeClick={jest.fn()}
      submitClick={submitClick}
      dischargeSummaryType="Normal"
      apiToCall="markPatientAsDischarged"
    />,
    { route: WORKSPACE, ipdUi: "v2" },
  );
  await flush();
  fireEvent.click(screen.getByRole("button", { name: "Discharge" }));
  expect(message.warning).toHaveBeenCalledWith("Reason for Discharge is required.");
  expect(submitClick).not.toHaveBeenCalled();
});

test("drawer fields per flow: labels, required marks, planning fields gate", async () => {
  renderV2(
    <DischargeConfirmationDrawerV2 open closeClick={jest.fn()} submitClick={jest.fn()} apiToCall="markIntimationDischarge" />,
    { route: WORKSPACE, ipdUi: "v2" },
  );
  await flush();
  expect(screen.getByRole("heading", { name: "Add Intimate Discharge Details" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Continue" })).toBeInTheDocument();
  expect(screen.getAllByText("Intimation Date").length).toBeGreaterThan(0);
  expect(screen.getAllByText("Intimation Time").length).toBeGreaterThan(0);
  // Intimation flow has no type / reason / priority / remarks (legacy).
  expect(screen.queryByText("Reason for Discharge")).toBeNull();
  expect(screen.queryByText("Additional Remarks")).toBeNull();
});

test("send for approval shows every legacy field", async () => {
  renderV2(
    <DischargeConfirmationDrawerV2 open closeClick={jest.fn()} submitClick={jest.fn()} apiToCall="sendForDischargeApproval" />,
    { route: WORKSPACE, ipdUi: "v2" },
  );
  await flush();
  ["Discharge Date", "Discharge Time", "Discharge Summary Type", "Reason for Discharge", "Discharge Priority", "Additional Remarks"].forEach(
    (label) => expect(screen.getAllByText(label).length).toBeGreaterThan(0),
  );
  // Non-MAHE hospital: no planning fields (legacy showPlanningFields gate).
  expect(screen.queryByText("Readmission risk")).toBeNull();
});

test("the forwarded ref exposes the legacy clearFormData", async () => {
  const ref = createRef();
  renderV2(
    <DischargeConfirmationDrawerV2 ref={ref} open closeClick={jest.fn()} submitClick={jest.fn()} apiToCall="initiateDischarge" />,
    { route: WORKSPACE, ipdUi: "v2" },
  );
  await flush();
  expect(typeof ref.current.clearFormData).toBe("function");
});

test("title and save label copy per flow are the legacy strings", () => {
  const flow = (apiToCall) => ({
    apiToCall,
    isIntimationFlow: apiToCall === "markIntimationDischarge",
    isEditDischargeDetailsFlow: apiToCall === "updateDischargeDetails",
    isInitiateFlow: apiToCall === "initiateDischarge",
  });
  expect(confirmationDrawerTitle(flow("updateDischargeDetails"))).toBe("Add Edit Discharge Details");
  expect(confirmationDrawerTitle(flow("initiateDischarge"))).toBe("Add Intimate Discharge");
  expect(confirmationSaveLabel(flow("updateDischargeDetails"))).toBe("Save Changes");
  expect(confirmationSaveLabel(flow("initiateDischarge"))).toBe("Intimate Discharge");
  expect(confirmationSaveLabel(flow("markPatientAsDischarged"))).toBe("Discharge");
  expect(confirmationSaveLabel(flow("sendForDischargeApproval"))).toBe("Send Summary for Approval");
});

test("picker glue stores exactly what the legacy antd onChange stored", () => {
  const picked = new Date(2026, 11, 5, 14, 5);
  expect(toStoredDate(picked, "DD-MM-YYYY")).toBe(dayjs(picked).format("DD-MM-YYYY"));
  expect(toStoredDate(null, "DD-MM-YYYY")).toBeNull();
  expect(toStoredTime("14:05", "hh:mm A")).toBe(dayjs(picked).format("hh:mm A"));
  expect(toStoredTime("00:30", "hh:mm A")).toBe("12:30 AM");
  expect(toStoredTime(null, "hh:mm A")).toBeNull();
  expect(toPickerTime(dayjs("02:05 PM", "hh:mm A"))).toBe("14:05");
  expect(toPickerTime(null)).toBeNull();
});

test("legacy option labels become plain text, values unchanged", () => {
  expect(
    toFieldOptions([
      { value: "Normal", label: <div>Normal</div> },
      { value: 718, label: <div>Low</div>, name: "Low" },
    ]),
  ).toEqual([
    { value: "Normal", label: "Normal" },
    { value: 718, label: "Low" },
  ]);
});

/* ---- Confirmation popup -------------------------------------------------------------------- */

test("popup: legacy copy, go back cancels once, confirm only confirms", async () => {
  const onCancel = jest.fn();
  const onConfirm = jest.fn();
  renderV2(
    <DischargeConfirmationPopupV2 isModalOpen apiToCall="markPatientAsDischarged" onCancel={onCancel} onConfirm={onConfirm} />,
    { route: WORKSPACE, ipdUi: "v2" },
  );
  const copy = getDischargeConfirmationCopy("markPatientAsDischarged");
  expect(screen.getByText(copy.confirmTitle)).toBeInTheDocument();
  expect(screen.getByText(copy.warningBody)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: copy.confirmButtonLabel }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(onCancel).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: GO_BACK_LABEL }));
  expect(onCancel).toHaveBeenCalledTimes(1);
});

test("popup: go back does nothing while the confirm is loading", () => {
  const onCancel = jest.fn();
  renderV2(
    <DischargeConfirmationPopupV2 isModalOpen isConfirmLoading apiToCall="initiateDischarge" onCancel={onCancel} onConfirm={jest.fn()} />,
    { route: WORKSPACE, ipdUi: "v2" },
  );
  fireEvent.click(screen.getByRole("button", { name: GO_BACK_LABEL }));
  expect(onCancel).not.toHaveBeenCalled();
});

test("popup: the close cross cancels once, also while loading (legacy CommonModal)", () => {
  const onCancel = jest.fn();
  renderV2(
    <DischargeConfirmationPopupV2 isModalOpen isConfirmLoading apiToCall="initiateDischarge" onCancel={onCancel} onConfirm={jest.fn()} />,
    { route: WORKSPACE, ipdUi: "v2" },
  );
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(onCancel).toHaveBeenCalledTimes(1);
});

test("popup copy per apiToCall is the legacy text", () => {
  expect(getDischargeConfirmationCopy("sendForDischargeApproval")).toEqual({
    confirmTitle: "Confirm Send Summary for Approval",
    confirmButtonLabel: "Yes, Send Summary for Approval",
    warningBody:
      "This will send the discharge summary for approval. Please ensure the summary details are complete before proceeding.",
  });
  expect(getDischargeConfirmationCopy("updateDischargeDetails").confirmTitle).toBe("Confirm Edit Discharge Details");
  expect(getDischargeConfirmationCopy("markIntimationDischarge").confirmButtonLabel).toBe("Yes, Mark Intimate Discharge");
});

test("switch: v2 popup in the patient workspace, legacy popup on the InPatients list", async () => {
  const props = { isModalOpen: true, apiToCall: "sendForDischargeApproval", onCancel: jest.fn(), onConfirm: jest.fn() };
  const v2 = renderV2(<DischargeConfirmationPopup {...props} />, { route: WORKSPACE, ipdUi: "v2" });
  await waitFor(() => expect(document.querySelector('[data-ipd-v2="discharge-confirmation-popup"]')).toBeTruthy());
  v2.unmount();

  renderV2(<DischargeConfirmationPopup {...props} />, { route: "/ipd/inPatients", ipdUi: "v2" });
  await flush();
  expect(screen.getByText("Confirm Send Summary for Approval")).toBeInTheDocument();
  expect(document.querySelector('[data-ipd-v2="discharge-confirmation-popup"]')).toBeNull();
  expect(isDischargeV2Workspace("/ipd/patient-details")).toBe(true);
  expect(isDischargeV2Workspace("/ipd/inPatients")).toBe(false);
});

/* ---- Version PDF viewer -------------------------------------------------------------------- */

test("version viewer: legacy title, loading, pages at the legacy width, close calls onClose", async () => {
  const onClose = jest.fn();
  mockVersionController = { pdfUrl: null, numPages: 0, setNumPages: jest.fn() };
  const first = renderV2(<DischargeVersionPdfModalV2 open onClose={onClose} loading />, { ipdUi: "v2" });
  expect(screen.getByRole("heading", { name: VERSION_TITLE })).toBeInTheDocument();
  expect(screen.getAllByText("Loading PDF...").length).toBeGreaterThan(0);
  first.unmount();

  mockVersionController = { pdfUrl: "blob:v", numPages: 2, setNumPages: jest.fn() };
  renderV2(<DischargeVersionPdfModalV2 open onClose={onClose} />, { ipdUi: "v2" });
  const pages = screen.getAllByTestId("pdf-page");
  expect(pages.map((p) => p.getAttribute("data-page"))).toEqual(["1", "2"]);
  expect(pages[0].getAttribute("data-width")).toBe("820");
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(onClose).toHaveBeenCalledTimes(1);
});
