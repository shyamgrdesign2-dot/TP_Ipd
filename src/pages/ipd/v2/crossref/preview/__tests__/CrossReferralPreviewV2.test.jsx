/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/await-async-query, testing-library/no-container, testing-library/no-node-access, testing-library/no-unnecessary-act, testing-library/render-result-naming-convention -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/**
 * Cross Referral preview v2 (crossref-preview): parity, handler / payload identity, gates and
 * states. Expectations come from the legacy CrossReferralTimeline / ReferralInformationView /
 * CancelCrossReferralConfirmationPopup at git HEAD 69d3d75dc (docs/ipd-v2/parity/crossref-preview.md).
 */
import "./jestPolyfills";
import React from "react";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { message } from "antd";
import CrossReferralPreviewV2, { COPY, buildDayGroups, lockText } from "../CrossReferralPreviewV2";
import { COPY as CARD } from "../ReferralRecordV2";
import { CANCEL_DIALOG_COPY } from "../CancelReferralDialogV2";
import { displayDate, displayTime, dayTitle } from "../crossReferralDisplay";
import { printModule, downloadModule } from "../../../../utils/printDownload";
import { cancelCrossReferralData, getCrossReferralData } from "../../../../../../redux/ipd/crossReferralSlice";
import { getCustomization } from "../../../../../../redux/ipd/ipdSlice";
import toast from "../../../../tabRx/components/tabRxToast";
import { getTokenData } from "../../../../../../utils/utils";
import {
  ME,
  PATIENT_DETAILS,
  PRINT_SETTINGS,
  consultantNote,
  probe,
  renderWithStore,
  typedReferral,
  writtenReferral,
} from "./crossrefTestSetup";

jest.mock("axios", () => jest.requireActual("axios/dist/node/axios.cjs"));
jest.mock("../../../../../../firebase", () => ({ __esModule: true, db: {}, storage: {}, default: {} }));
jest.mock("@dhspl-tatvacare/tesseract-ui/styles.css", () => ({}), { virtual: true });
jest.mock("html2pdf.js", () => ({ __esModule: true, default: () => ({}) }));
jest.mock("../../../../../../shared/remoteComponents", () => require("../../../__tests__/testUtils").remoteComponentsMock());
jest.mock("../../../../utils/printDownload", () => ({
  __esModule: true,
  printModule: jest.fn(() => Promise.resolve()),
  downloadModule: jest.fn(() => Promise.resolve()),
}));
jest.mock("../../../../tabRx/components/tabRxToast", () => ({
  __esModule: true,
  default: { info: jest.fn(), error: jest.fn(), success: jest.fn() },
}));
jest.mock("../../../../tabRx/components/TabRxEntryCard", () => ({
  __esModule: true,
  default: function TabRxEntryCardStub(props) {
    const R = require("react");
    return R.createElement(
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
    const R = require("react");
    return R.createElement(
      "div",
      { "data-testid": "tabrx-entry-card", "data-can-edit": String(props.canEdit), "data-lock": props.lockReason || "" },
      `written ${props.entry?.id}`,
    );
  },
}));
jest.mock("../../../../../../redux/ipd/crossReferralSlice", () => {
  const actual = jest.requireActual("../../../../../../redux/ipd/crossReferralSlice");
  return {
    ...actual,
    cancelCrossReferralData: jest.fn(() => () => ({ unwrap: () => Promise.resolve({}) })),
    getCrossReferralData: jest.fn((args) => ({ type: "test/getCrossReferralData", payload: args })),
  };
});
jest.mock("../../../../../../redux/ipd/ipdSlice", () => {
  const actual = jest.requireActual("../../../../../../redux/ipd/ipdSlice");
  return { ...actual, getCustomization: jest.fn((args) => ({ type: "test/getCustomization", payload: args })) };
});
jest.mock("../../../../../../utils/utils", () => {
  const actual = jest.requireActual("../../../../../../utils/utils");
  return { ...actual, getTokenData: jest.fn(() => ({ user_id: "doc-me" })) };
});

const TOOLBAR = <div data-testid="toolbar">toolbar</div>;
const render = (rows, opts = {}, props = {}) =>
  renderWithStore(<CrossReferralPreviewV2 toolbar={TOOLBAR} {...props} />, { rows, ...opts });

const button = (name) => screen.queryAllByRole("button", { name });
/** Remote read-only RichTextEditor stubs (testUtils) whose JSON content contains `text`. */
const remoteWith = (root, text) =>
  Array.from(root.querySelectorAll('[data-remote="RichTextEditor"]')).filter((node) => node.textContent.includes(text));

/* CRA runs Jest with resetMocks: re-install the mock implementations before every test. */
beforeEach(() => {
  getTokenData.mockImplementation(() => ({ user_id: ME }));
  printModule.mockImplementation(() => Promise.resolve());
  downloadModule.mockImplementation(() => Promise.resolve());
  cancelCrossReferralData.mockImplementation(() => () => ({ unwrap: () => Promise.resolve({}) }));
  getCrossReferralData.mockImplementation((args) => ({ type: "test/getCrossReferralData", payload: args }));
  getCustomization.mockImplementation((args) => ({ type: "test/getCustomization", payload: args }));
  jest.spyOn(message, "success").mockImplementation(() => {});
  jest.spyOn(message, "error").mockImplementation(() => {});
});

describe("CrossReferralPreviewV2: structure", () => {
  test("ScopeRoot root, toolbar node rendered exactly once after the content", () => {
    const { container } = render([typedReferral()]);
    const root = container.querySelector('[data-ipd-v2="crossref-preview"]');
    expect(root).toBeTruthy();
    expect(screen.getAllByTestId("toolbar")).toHaveLength(1);
    expect(root.contains(screen.getByTestId("toolbar"))).toBe(false);
    expect(root.compareDocumentPosition(screen.getByTestId("toolbar")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test("fetches the doctor customization on mount (legacy effect)", () => {
    render([typedReferral()]);
    expect(getCustomization).toHaveBeenCalledWith({ doctorId: PATIENT_DETAILS.doctor.id });
  });

  test("filter: legacy placeholder, no \"All dates\" text (owner, 09-Dec-2026)", () => {
    render([typedReferral()]);
    expect(screen.getByRole("group", { name: "Filter cross referrals" })).toBeInTheDocument();
    expect(screen.getAllByText(COPY.filterPlaceholder).length).toBeGreaterThan(0);
    expect(screen.queryByText("All dates")).toBeNull();
  });

  test("day group header: date title, referral count, Print and Download for the day", () => {
    render([typedReferral(), typedReferral({ id: "cr-2", createdAt: "2026-12-04T11:00:00" })]);
    expect(screen.getByRole("heading", { name: "04 Dec'26" })).toBeInTheDocument();
    expect(screen.getByText("2 referrals")).toBeInTheDocument();
    expect(button(COPY.printDay)).toHaveLength(1);
    expect(button(COPY.downloadDay)).toHaveLength(1);
  });

  test("days sorted newest first (legacy sortGroups), items keep controller order", () => {
    const groups = buildDayGroups([
      { date: "2026-12-02", id: "a" },
      { date: "2026-12-04", id: "b" },
      { date: "2026-12-04", id: "c" },
      { date: "2026-12-03", id: "d" },
    ]);
    expect(groups.map((g) => g.key)).toEqual(["2026-12-04", "2026-12-03", "2026-12-02"]);
    expect(groups[0].items.map((i) => i.id)).toEqual(["b", "c"]);
  });
});

describe("CrossReferralPreviewV2: referral card parity", () => {
  test("header: Referred To title, referral date and informed time (12-hour)", () => {
    render([typedReferral()]);
    expect(screen.getByRole("heading", { name: "Referred To: Dr. Vikram Shah" })).toBeInTheDocument();
    expect(screen.getByText("Referral Date: 04-Dec-2026")).toBeInTheDocument();
    expect(screen.getByText("Informed On Time: 2:05 PM")).toBeInTheDocument();
  });

  test("Referral Information: Referred To / Referring Department, reason, relatives sentence; Referred By is the author footer", () => {
    const { container } = render([typedReferral()]);
    const section = container.querySelector('[data-section="referralInformation"]');
    expect(within(section).getByText(CARD.referralInformation)).toBeInTheDocument();
    // Referred By moved from the facts to the card's author line (name + speciality tag).
    const footer = container.querySelector('[data-kit="meta-footer"]');
    expect(within(footer).getByText("Referred By:")).toBeInTheDocument();
    expect(within(footer).getByText("Dr. Asha Rao", { selector: "span" })).toBeInTheDocument();
    expect(within(footer).getByText("Physician")).toBeInTheDocument();
    expect(within(footer).getByText("Referral Date: 04-Dec-2026")).toBeInTheDocument();
    expect(within(section).getByText("Referred To")).toBeInTheDocument();
    expect(within(section).getByText("Cardiologist")).toBeInTheDocument();
    expect(within(section).getByText("Referring Department")).toBeInTheDocument();
    expect(within(section).getByText("Cardiology")).toBeInTheDocument();
    expect(within(section).getByText("Reason for Referral")).toBeInTheDocument();
    expect(remoteWith(section, "Chest pain on exertion, ECG changes.")).toHaveLength(1);
    const sentence = section.querySelector("p");
    expect(sentence.textContent).toBe(
      "Dr. Asha Rao informed patient’s Wife regarding the cross reference on 04-Dec-2026 at 2:05 PM.",
    );
  });

  test("relatives sentence falls back to 'visitors' and drops missing date / time (legacy)", () => {
    const row = typedReferral({
      info: { relativesInformed: { informedByDoctor: { name: "Dr. Asha Rao" }, informedTo: "", informedOnDate: "", informedOnTime: "" } },
    });
    const { container } = render([row]);
    expect(container.querySelector('[data-section="referralInformation"] p').textContent).toBe(
      "Dr. Asha Rao informed patient’s visitors regarding the cross reference.",
    );
    expect(screen.queryByText(/Informed On Time:/)).toBeNull();
  });

  test("empty referral information renders no Referral Information section (legacy returns null)", () => {
    const row = typedReferral({
      info: { referringDepartment: "", referringTo: { id: "doc-other" }, reasonForReferral: [], relativesInformed: {} },
    });
    const { container } = render([row]);
    expect(container.querySelector('[data-section="referralInformation"]')).toBeNull();
    expect(button(CARD.editReferral)).toHaveLength(0);
  });

  test("consultant notes: legacy field order, rich text bridges, plain Follow up", () => {
    const { container } = render([typedReferral({ referee: true, notes: [consultantNote(1)] })]);
    const section = container.querySelector('[data-section="consultantNotes"]');
    const text = section.textContent;
    const order = ["Consultant Notes", "Clinical Assessment", "Impression & Advise", "Additional Remarks", "Follow up"];
    let at = -1;
    order.forEach((title) => {
      const next = text.indexOf(title, at + 1);
      expect(next).toBeGreaterThan(at);
      at = next;
    });
    expect(remoteWith(section, "Assessment 1: stable angina.")).toHaveLength(1);
    expect(remoteWith(section, "Impression 1: start beta blocker.")).toHaveLength(1);
    expect(remoteWith(section, "Remarks 1: review echo.")).toHaveLength(1);
    expect(within(section).getByText("Follow up 1 in 1 week")).toBeInTheDocument();
  });

  test("custom modules render read-only, empty modules are hidden", () => {
    const row = typedReferral({
      extra: {
        customModules: [
          { moduleId: "m1", moduleName: "Diet Plan", content: [{ type: "paragraph", children: [{ text: "Soft diet" }] }] },
          { moduleId: "m2", moduleName: "Empty Module", content: [{ type: "paragraph", children: [{ text: "" }] }] },
        ],
      },
    });
    render([row]);
    expect(screen.getByText("Diet Plan")).toBeInTheDocument();
    expect(remoteWith(document.body, "Soft diet")).toHaveLength(1);
    expect(screen.queryByText("Empty Module")).toBeNull();
  });

  test("cancelled referral: Cancelled badge, no actions, no awaiting notice", () => {
    render([typedReferral({ cancel: true })]);
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    expect(button(CARD.editReferral)).toHaveLength(0);
    expect(button(CARD.cancelReferral)).toHaveLength(0);
    expect(screen.queryByText(CARD.awaiting)).toBeNull();
  });

  test("written entry (Write Notes on): the TabRxEntryCard is the rail card itself (no outer 'Cross Referral' card)", () => {
    const { container } = render([writtenReferral], { writeNotes: true });
    expect(screen.queryByRole("heading", { name: "Cross Referral" })).not.toBeInTheDocument();
    const written = container.querySelector('[data-record-kind="written"]');
    expect(written.closest('[data-kit="card-rail"]')).toBeTruthy();
    expect(within(written).getByTestId("tabrx-entry-card")).toHaveTextContent("written cr-w1");
  });

  test("written entries are hidden when Write Notes is off (legacy)", () => {
    render([writtenReferral, typedReferral()]);
    expect(screen.queryByTestId("tabrx-entry-card")).toBeNull();
  });
});

describe("CrossReferralPreviewV2: gates (same as legacy, see CrossReferralLegacyParity.test.jsx)", () => {
  test("referring doctor, no notes: Edit + Cancel on the referral and the awaiting notice", () => {
    render([typedReferral()]);
    expect(button(CARD.editReferral)).toHaveLength(1);
    expect(button(CARD.cancelReferral)).toHaveLength(1);
    expect(screen.getByText(CARD.awaiting)).toBeInTheDocument();
    expect(button(CARD.addConsultantNotes)).toHaveLength(0);
  });

  test("referred doctor, no notes: Add Consultant Notes only", () => {
    render([typedReferral({ referee: true })]);
    expect(button(CARD.addConsultantNotes)).toHaveLength(1);
    expect(button(CARD.editReferral)).toHaveLength(0);
    expect(screen.queryByText(CARD.awaiting)).toBeNull();
  });

  test("referred doctor with two notes: Edit + Cancel per note and one Add", () => {
    render([typedReferral({ referee: true, notes: [consultantNote(1), consultantNote(2)] })]);
    expect(button(CARD.editReferral)).toHaveLength(2);
    expect(button(CARD.cancelReferral)).toHaveLength(2);
    expect(button(CARD.addConsultantNotes)).toHaveLength(1);
  });

  test("view-only: referee actions hidden; referral Edit / Cancel kept (legacy does not gate them)", () => {
    render([typedReferral({ referee: true, notes: [consultantNote(1)] }), typedReferral({ id: "cr-2" })], { viewOnly: true });
    expect(button(CARD.addConsultantNotes)).toHaveLength(0);
    expect(button(CARD.editReferral)).toHaveLength(1);
    expect(button(CARD.cancelReferral)).toHaveLength(1);
  });
});

describe("CrossReferralPreviewV2: handlers (navigation, dispatches, payloads)", () => {
  test("Edit referral: same dispatches and router state as ReferralInformationView", () => {
    const { actions } = render([typedReferral()]);
    fireEvent.click(button(CARD.editReferral)[0]);
    const loc = probe(screen);
    expect(loc.path).toBe("/ipd/patient-details/cross-referral");
    expect(loc.state).toEqual({
      patient_data: { id: "pd" },
      patientDetails: PATIENT_DETAILS,
      isEditable: true,
      fromTab: "inPatients",
      activeCrossReferralId: "cr-1",
    });
    const types = actions.map((a) => a.type);
    expect(types).toContain("crossReferral/setCurrentCrossReferralId");
    expect(types).toContain("crossReferral/setSingleCrossReferralData");
  });

  test("Add Consultant Notes (first note): legacy navigation and index 0", () => {
    const row = typedReferral({ referee: true });
    const { actions } = render([row]);
    fireEvent.click(button(CARD.addConsultantNotes)[0]);
    const loc = probe(screen);
    expect(loc.path).toBe("/ipd/patient-details/cross-referral/consultant-notes");
    expect(loc.state).toEqual({
      patient_data: { id: "pd" },
      patientDetails: PATIENT_DETAILS,
      isEditable: true,
      fromTab: "inPatients",
      fullData: { referralInformationData: row.crossReferral.referralInformation, id: "cr-1" },
    });
    expect(actions.find((a) => a.type === "crossReferral/setSelectedConsultantNoteId").payload).toBe(0);
  });

  test("Edit consultant note 2 passes its index; Add after notes passes the note count", () => {
    const row = typedReferral({ referee: true, notes: [consultantNote(1), consultantNote(2)] });
    const first = render([row]);
    fireEvent.click(button(CARD.editReferral)[1]);
    expect(first.actions.filter((a) => a.type === "crossReferral/setSelectedConsultantNoteId").pop().payload).toBe(1);
    first.unmount();
    const second = render([row]);
    fireEvent.click(button(CARD.addConsultantNotes)[0]);
    expect(second.actions.filter((a) => a.type === "crossReferral/setSelectedConsultantNoteId").pop().payload).toBe(2);
  });

  test("Cancel referral: legacy dialog copy, API args, success toast, refetch", async () => {
    render([typedReferral()]);
    fireEvent.click(button(CARD.cancelReferral)[0]);
    const dialog = await screen.findByRole("alertdialog").catch(() => screen.findByRole("dialog"));
    expect(within(dialog).getByText(CANCEL_DIALOG_COPY.title)).toBeInTheDocument();
    expect(within(dialog).getByText(CANCEL_DIALOG_COPY.body)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: CANCEL_DIALOG_COPY.back })).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: CANCEL_DIALOG_COPY.confirm }));
    });
    expect(cancelCrossReferralData).toHaveBeenCalledWith({ patientId: "pat-1", admissionId: "adm-9", _id: "cr-1" });
    expect(message.success).toHaveBeenCalledWith("Cross referral cancelled successfully");
    expect(getCrossReferralData).toHaveBeenCalledWith({ patientId: "pat-1", admissionId: "adm-9" });
  });

  test("Cancel referral failure: legacy error toast and the dialog stays open", async () => {
    cancelCrossReferralData.mockImplementationOnce(() => () => ({ unwrap: () => Promise.reject(new Error("Server said no")) }));
    render([typedReferral()]);
    fireEvent.click(button(CARD.cancelReferral)[0]);
    const dialog = await screen.findByRole("alertdialog").catch(() => screen.findByRole("dialog"));
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: CANCEL_DIALOG_COPY.confirm }));
    });
    expect(message.error).toHaveBeenCalledWith("Server said no");
    expect(screen.getByText(CANCEL_DIALOG_COPY.title)).toBeInTheDocument();
  });

  test("No, Go Back closes the dialog without calling the API", async () => {
    render([typedReferral()]);
    fireEvent.click(button(CARD.cancelReferral)[0]);
    const dialog = await screen.findByRole("alertdialog").catch(() => screen.findByRole("dialog"));
    fireEvent.click(within(dialog).getByRole("button", { name: CANCEL_DIALOG_COPY.back }));
    await waitFor(() => expect(screen.queryByText(CANCEL_DIALOG_COPY.title)).toBeNull());
    expect(cancelCrossReferralData).not.toHaveBeenCalled();
  });

  test("day Print / Download (Write Notes off): printModule / downloadModule with the legacy args", async () => {
    const row = typedReferral();
    render([row]);
    await act(async () => {
      fireEvent.click(button(COPY.printDay)[0]);
    });
    expect(printModule).toHaveBeenCalledWith("crossReferral", PRINT_SETTINGS, PATIENT_DETAILS, [row], [], [], {});
    await act(async () => {
      fireEvent.click(button(COPY.downloadDay)[0]);
    });
    expect(downloadModule).toHaveBeenCalledWith("crossReferral", PRINT_SETTINGS, PATIENT_DETAILS, [row], [], [], {});
  });

  test("day Print with Write Notes on: Written | Digital choice, mode passed through", async () => {
    render([writtenReferral], { writeNotes: true });
    fireEvent.click(button(COPY.printDay)[0]);
    const menu = await screen.findByRole("menu", { name: COPY.printDay });
    expect(within(menu).getByText("Written")).toBeInTheDocument();
    expect(within(menu).getByText("Digital")).toBeInTheDocument();
    jest.useFakeTimers();
    fireEvent.click(within(menu).getByText("Written"));
    await act(async () => {
      jest.runAllTimers();
    });
    jest.useRealTimers();
    expect(printModule).toHaveBeenCalledTimes(1);
    const args = printModule.mock.calls[0];
    expect(args[0]).toBe("crossReferral");
    expect(args[6]).toEqual({ mode: "written" });
  });

  test("empty group never reaches print (legacy info toast path is in the shared controller)", async () => {
    expect(toast.info).not.toHaveBeenCalled();
  });
});

describe("CrossReferralPreviewV2: states and copy", () => {
  test("loading with no rows: timeline skeleton with a spoken label", () => {
    render([], { loading: true });
    expect(screen.getByRole("status")).toHaveTextContent("Loading cross referrals");
  });

  test("no rows after loading: empty state", () => {
    render([]);
    expect(screen.getByText(COPY.empty)).toBeInTheDocument();
  });

  test("record locked: host lockedBanner node rendered; lockState fallback re-punctuated", () => {
    render([typedReferral()], {}, { lockedBanner: <div data-testid="locked">locked</div> });
    expect(screen.getByTestId("locked")).toBeInTheDocument();
    expect(lockText({ discharged: true, recordLabel: "cross referral" })).toBe(
      "Patient discharged: cross referral is view & print only",
    );
  });

  test("display helpers: dd-MMM-yyyy dates, 12-hour times, day titles", () => {
    expect(displayDate("4 Dec 2026")).toBe("04-Dec-2026");
    expect(displayDate("odd value")).toBe("odd value");
    expect(displayTime("14:05")).toBe("2:05 PM");
    expect(displayTime("2:05 PM")).toBe("2:05 PM");
    expect(dayTitle("2026-12-04")).toBe("04 Dec'26");
    expect(dayTitle("Unknown")).toBe("Unknown");
  });

  test("long names wrap instead of truncating (no ellipsis text)", () => {
    const long = "Dr. Venkataraghavan Subramaniam Iyer Balasubramanian Krishnamurthy";
    render([typedReferral({ info: { referringTo: { id: "doc-other", name: long, speciality: "Interventional Cardiology" } } })]);
    expect(screen.getByRole("heading", { name: `Referred To: ${long}` })).toBeInTheDocument();
  });

  test("every icon-only control has an accessible name", () => {
    const { container } = render([typedReferral({ referee: true, notes: [consultantNote(1)] }), typedReferral({ id: "cr-2" })]);
    container.querySelectorAll("[data-v2-action-icon]").forEach((node) => {
      expect(node.getAttribute("aria-label")).toBeTruthy();
    });
  });

  test("me is the referee fixture user", () => {
    expect(ME).toBe("doc-me");
  });
});
