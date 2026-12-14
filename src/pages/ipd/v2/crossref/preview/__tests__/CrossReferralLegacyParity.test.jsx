/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-container, testing-library/no-node-access, testing-library/render-result-naming-convention -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/**
 * Legacy vs v2 parity for the Cross Referral timeline. Renders the LEGACY CrossReferralTimeline
 * (now a thin view over useCrossReferralTimelineController) with a ReusableStepper stand-in that
 * renders every group header and item exactly as the remote stepper would, and the v2 preview,
 * on the SAME fixtures, then compares what each shows: referral Edit / Cancel, consultant note
 * Edit / Cancel, "Add Consultant Notes", the awaiting notice, the Cancelled tag, and the
 * Referred To / date / time header values. It also proves the legacy view still renders after the
 * controller extraction (legacy mode smoke test).
 */
import "./jestPolyfills";
import React from "react";
import { fireEvent, screen } from "@testing-library/react";
import CrossReferralTimeline from "../../../../crossReferral/CrossReferralTimeline";
import CrossReferralPreviewV2 from "../CrossReferralPreviewV2";
import { COPY as CARD } from "../ReferralRecordV2";
import { getTokenData } from "../../../../../../utils/utils";
import { getCustomization } from "../../../../../../redux/ipd/ipdSlice";
import { crossReferralTimelineGroupBy, crossReferralTimelineSortGroups } from "../../../../crossReferral/crossReferralTimelineHelpers";
import { ME, consultantNote, probe, renderWithStore, typedReferral } from "./crossrefTestSetup";

jest.mock("axios", () => jest.requireActual("axios/dist/node/axios.cjs"));
jest.mock("../../../../../../firebase", () => ({ __esModule: true, db: {}, storage: {}, default: {} }));
jest.mock("@dhspl-tatvacare/tesseract-ui/styles.css", () => ({}), { virtual: true });
jest.mock("html2pdf.js", () => ({ __esModule: true, default: () => ({}) }));
/* Remote components: RichTextEditor / GenericCard as tagged stubs, ReusableStepper renders its
   groups (legacy groupBy / sortGroups / renderGroupHeader) and every item's renderStepItem. */
jest.mock("../../../../../../shared/remoteComponents", () => {
  const R = require("react");
  const base = require("../../../__tests__/testUtils").remoteComponentsMock();
  const make = (name) => {
    if (name === "GenericCard") {
      return function GenericCardStub(props) {
        return R.createElement("div", { "data-remote": "GenericCard", "data-title": props.title }, props.title);
      };
    }
    if (name === "ReusableStepper") {
      return function ReusableStepperStub({ data = [], groupBy, sortGroups, renderGroupHeader, toolbar }) {
        const groups = new Map();
        data.forEach((item) => {
          const key = groupBy(item);
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push(item);
        });
        const keys = Array.from(groups.keys()).sort(sortGroups);
        return R.createElement(
          "div",
          { "data-remote": "ReusableStepper" },
          R.createElement("span", { "data-testid": "stepper-toolbar" }, toolbar?.label),
          keys.map((key) =>
            R.createElement(
              "section",
              { key, "data-group": key },
              renderGroupHeader(key, groups.get(key), null),
              groups.get(key).map((item, index) => R.createElement(R.Fragment, { key: index }, item.renderStepItem())),
            ),
          ),
        );
      };
    }
    return base.createRemoteComponent(name);
  };
  return { ...base, createRemoteComponent: make };
});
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
    return R.createElement("div", { "data-testid": "tabrx-entry-card" }, `written ${props.entry?.id}`);
  },
}));
// v2 previews render TabRxEntryCardV2 (same props); stub it the same way.
jest.mock("../../../handwritten/TabRxEntryCardV2", () => ({
  __esModule: true,
  default: function TabRxEntryCardStub(props) {
    const R = require("react");
    return R.createElement("div", { "data-testid": "tabrx-entry-card" }, `written ${props.entry?.id}`);
  },
}));
jest.mock("../../../../components/IpdCustomModule.jsx", () => ({
  __esModule: true,
  default: function IpdCustomModuleStub(props) {
    const R = require("react");
    return R.createElement("div", { "data-testid": "custom-module" }, props.module?.moduleName);
  },
}));
jest.mock("../../../../../../redux/ipd/ipdSlice", () => {
  const actual = jest.requireActual("../../../../../../redux/ipd/ipdSlice");
  return { ...actual, getCustomization: jest.fn((args) => ({ type: "test/getCustomization", payload: args })) };
});
jest.mock("../../../../../../utils/utils", () => {
  const actual = jest.requireActual("../../../../../../utils/utils");
  return { ...actual, getTokenData: jest.fn(() => ({ user_id: "doc-me" })) };
});

beforeEach(() => {
  getTokenData.mockImplementation(() => ({ user_id: ME }));
  getCustomization.mockImplementation((args) => ({ type: "test/getCustomization", payload: args }));
});

/** What the LEGACY timeline shows (img alt / GenericCard / text). */
function legacyFacts(container) {
  const referral = Array.from(container.querySelectorAll(".ipdcrt-section-container")).filter((node) =>
    node.querySelector(".heading")?.textContent.includes("Referral Information"),
  );
  const notes = Array.from(container.querySelectorAll(".ipdf-consultant-note-container"));
  const count = (nodes, alt) => nodes.reduce((sum, node) => sum + node.querySelectorAll(`img[alt="${alt}"]`).length, 0);
  return {
    referralEdit: count(referral, "Edit"),
    referralCancel: count(referral, "Cancel"),
    noteEdit: count(notes, "Edit"),
    noteCancel: count(notes, "Cancel"),
    add: container.querySelectorAll('[data-remote="GenericCard"]').length,
    awaiting: container.textContent.includes(CARD.awaiting),
    cancelledTag: /Cancelled/.test(container.querySelector(".ipdot-readonly-ot-header-title")?.textContent || ""),
    noteSections: notes.length,
  };
}

/** What the v2 preview shows. */
function v2Facts(container) {
  const inside = (selector, name) =>
    Array.from(container.querySelectorAll(selector)).reduce(
      (sum, node) => sum + node.querySelectorAll(`button[aria-label="${name}"]`).length,
      0,
    );
  const header = Array.from(container.querySelectorAll('section[data-record-kind="typed"] > header'));
  const headerCount = (name) => header.reduce((sum, node) => sum + node.querySelectorAll(`button[aria-label="${name}"]`).length, 0);
  return {
    referralEdit: headerCount(CARD.editReferral),
    referralCancel: headerCount(CARD.cancelReferral),
    noteEdit: inside('[data-section="consultantNotes"]', CARD.editReferral),
    noteCancel: inside('[data-section="consultantNotes"]', CARD.cancelReferral),
    add: container.querySelectorAll('[data-action="add-consultant-notes"]').length,
    awaiting: container.textContent.includes(CARD.awaiting),
    cancelledTag: !!container.querySelector('[data-status="cancelled"]'),
    noteSections: container.querySelectorAll('[data-section="consultantNotes"]').length,
  };
}

const SCENARIOS = [
  ["referring doctor, no notes", typedReferral(), {}],
  ["referring doctor, with a note (referral no longer editable)", typedReferral({ notes: [consultantNote(1)] }), {}],
  ["referring doctor, view-only (legacy keeps referral Edit / Cancel)", typedReferral(), { viewOnly: true }],
  ["referred doctor, no consultantNotes key", typedReferral({ referee: true }), {}],
  ["referred doctor, empty consultantNotes array", typedReferral({ referee: true, notes: [] }), {}],
  ["referred doctor, two notes", typedReferral({ referee: true, notes: [consultantNote(1), consultantNote(2)] }), {}],
  ["referred doctor, two notes, view-only", typedReferral({ referee: true, notes: [consultantNote(1), consultantNote(2)] }), { viewOnly: true }],
  ["cancelled referral (referring doctor)", typedReferral({ cancel: true }), {}],
  ["cancelled referral (referred doctor, with note)", typedReferral({ referee: true, cancel: true, notes: [consultantNote(1)] }), {}],
  [
    "empty referral information",
    typedReferral({ info: { referringDepartment: "", referringTo: { id: "doc-other" }, reasonForReferral: [], relativesInformed: {} } }),
    {},
  ],
];

describe("Cross Referral: legacy timeline and v2 preview show the same actions and states", () => {
  test.each(SCENARIOS)("%s", (_, row, opts) => {
    const legacy = renderWithStore(<CrossReferralTimeline />, { rows: [row], ...opts });
    const expected = legacyFacts(legacy.container);
    legacy.unmount();
    const v2 = renderWithStore(<CrossReferralPreviewV2 toolbar={null} />, { rows: [row], ...opts });
    expect(v2Facts(v2.container)).toEqual(expected);
  });
});

describe("Legacy view after the controller extraction (legacy mode smoke test)", () => {
  test("renders header values, Referral Information, stepper toolbar label and the date filter", () => {
    const { container } = renderWithStore(<CrossReferralTimeline />, { rows: [typedReferral()] });
    expect(container.querySelector(".ipdot-readonly-ot-header-title").textContent).toContain("Referred To: Dr. Vikram Shah");
    expect(container.textContent).toContain("4 Dec 2026");
    expect(container.textContent).toContain("2:05 PM");
    expect(container.textContent).toContain("Referral Information");
    expect(screen.getByTestId("stepper-toolbar")).toHaveTextContent("All dates");
    expect(container.querySelector(".ipdot-date-range-filter-container")).toBeTruthy();
  });

  test("legacy Edit on the referral still navigates through the shared referral controller", () => {
    const { container } = renderWithStore(<CrossReferralTimeline />, { rows: [typedReferral()] });
    fireEvent.click(container.querySelector('.ipdcrt-section-container img[alt="Edit"]'));
    expect(probe(screen).path).toBe("/ipd/patient-details/cross-referral");
    expect(probe(screen).state.activeCrossReferralId).toBe("cr-1");
  });

  test("legacy Cancel opens the unchanged legacy confirmation popup", () => {
    const { container } = renderWithStore(<CrossReferralTimeline />, { rows: [typedReferral()] });
    fireEvent.click(container.querySelector('.ipdcrt-section-container img[alt="Cancel"]'));
    expect(screen.getByText("Confirm Cancel Cross Referral")).toBeInTheDocument();
    expect(screen.getByText("Yes, Cancel Cross Referral")).toBeInTheDocument();
    expect(screen.getByText("No, Go Back")).toBeInTheDocument();
  });

  test("shared groupBy / sortGroups keep the legacy day keys", () => {
    expect(crossReferralTimelineGroupBy({ date: "2026-12-04" })).toBe("2026-12-04");
    expect(crossReferralTimelineGroupBy({ timestamp: "2026-12-03T10:00:00" })).toBe("2026-12-03");
    expect(crossReferralTimelineGroupBy({})).toBe("Unknown");
    expect(["2026-12-02", "2026-12-04"].sort(crossReferralTimelineSortGroups)).toEqual(["2026-12-04", "2026-12-02"]);
  });
});
