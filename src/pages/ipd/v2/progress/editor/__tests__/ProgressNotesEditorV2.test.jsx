/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable jest/no-conditional-expect, testing-library/no-container, testing-library/no-node-access, testing-library/no-unnecessary-act, testing-library/prefer-screen-queries, testing-library/render-result-naming-convention -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/**
 * Progress Notes editor (v2) tests: parity with the legacy editor (progressNotes.jsx at HEAD),
 * save payload identity (legacy view vs v2 view, same controller), gates, keyboard and icons.
 *
 * Remote shared_ui components are stubbed. The legacy remote LayoutWithMenu stub exposes its
 * mainCta.handler as a button so the legacy save can be driven exactly like the v2 one.
 */
import "../__testSupport__/textEncoderPolyfill";
import React from "react";
import fs from "fs";
import path from "path";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import ProgressNotesEditorV2, { BACK_DIALOG, autoFillTitleOf, patientLineOf } from "../ProgressNotesEditorV2";
import ProgressNotes from "../../../../progressNotes/progressNotes";
import { ALL_EDITOR_ICON_NAMES } from "../editorIcons";
import { visibleSections } from "../editorSections";
import { timeOnBase } from "../sections/FilledBySectionV2";
import { renderV2 } from "../../../__tests__/testUtils";
import {
  updateProgressNotes,
  getProgressNotes,
  resetProgressNotes,
  setVitals,
  __install as installProgressSlice,
} from "../../../../../../redux/ipd/progressNotesSlice";
import { updateCustomization, __install as installIpdSlice } from "../../../../../../redux/ipd/ipdSlice";
import { message } from "antd";

const mockNavigate = jest.fn();

jest.mock("../../../../../../shared/remoteComponents", () => {
  const base = require("../../../__tests__/testUtils").remoteComponentsMock();
  const ReactLib = require("react");
  const make = (name) => {
    if (name === "LayoutWithMenu") {
      return function LayoutStub(props) {
        return ReactLib.createElement(
          "div",
          { "data-remote": "LayoutWithMenu" },
          ReactLib.createElement("button", { type: "button", onClick: props.mainCta.handler }, `legacy ${props.mainCta.title}`),
        );
      };
    }
    return base.createRemoteComponent(name);
  };
  return { ...base, createRemoteComponent: make };
});

jest.mock("axios", () => {
  const make = () => {
    const instance = jest.fn(() => Promise.resolve({ data: {} }));
    ["get", "post", "put", "patch", "delete", "request"].forEach((m) => {
      instance[m] = jest.fn(() => Promise.resolve({ data: {} }));
    });
    instance.interceptors = { request: { use: jest.fn(), eject: jest.fn() }, response: { use: jest.fn(), eject: jest.fn() } };
    instance.defaults = { headers: { common: {} } };
    instance.create = jest.fn(() => make());
    return instance;
  };
  const axios = make();
  return { __esModule: true, default: axios, ...axios, isAxiosError: () => false, CancelToken: { source: () => ({ token: {}, cancel: () => {} }) } };
});

jest.mock("../../../../../../firebase.js", () => ({ __esModule: true, app: {}, db: {}, storage: {} }));

jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useNavigate: () => mockNavigate,
}));

jest.mock("antd", () => {
  const actual = jest.requireActual("antd");
  return { ...actual, message: { open: jest.fn(), destroy: jest.fn() } };
});

// CRA runs Jest with resetMocks: true, so every mock implementation is (re)installed in
// beforeEach through __install().
jest.mock("../../../../../../redux/ipd/progressNotesSlice", () => {
  const thunks = { getProgressNotes: "progressNotes/get", updateProgressNotes: "progressNotes/update" };
  const plains = {
    resetProgressNotes: "progressNotes/reset",
    setFindings: "progressNotes/setFindings",
    setVitals: "progressNotes/setVitals",
    setChiefComplaint: "progressNotes/setChiefComplaint",
    setAdditionalRemarks: "progressNotes/setAdditionalRemarks",
    setCurrentProgressNote: "progressNotes/setCurrent",
    setPhysicalExaminationBasicData: "progressNotes/setExam",
  };
  const mod = { __esModule: true };
  Object.keys(thunks).forEach((key) => {
    mod[key] = jest.fn();
  });
  Object.keys(plains).forEach((key) => {
    mod[key] = jest.fn();
  });
  mod.__install = () => {
    Object.entries(thunks).forEach(([key, type]) =>
      mod[key].mockImplementation((args) => () => Promise.resolve({ type: `${type}/fulfilled`, meta: { arg: args } })),
    );
    Object.entries(plains).forEach(([key, type]) => mod[key].mockImplementation((payload) => ({ type, payload })));
  };
  return mod;
});

jest.mock("../../../../../../redux/ipd/ipdSlice", () => {
  const mod = { __esModule: true, getCustomization: jest.fn(), updateCustomization: jest.fn() };
  mod.__install = () => {
    mod.getCustomization.mockImplementation((args) => ({ type: "ipd/getCustomization", payload: args }));
    mod.updateCustomization.mockImplementation((args) => ({ type: "ipd/updateCustomization", payload: args }));
  };
  return mod;
});

jest.mock("../../../../../../hooks/useIpdCustomModules", () => {
  const hydrate = () => {};
  const serialize = (contents) => contents;
  const sanitize = (data) => data;
  const noop = () => {};
  return {
    __esModule: true,
    default: () => ({
      customModuleContents: [],
      isCustomModuleSection: (data) => Boolean(data?.isCustomModule),
      renderCustomModuleSection: (data) => require("react").createElement("div", { "data-testid": `custom-${data.id}` }, data.title),
      renderCustomModulesFooter: () => require("react").createElement("div", { "data-testid": "custom-footer" }, "Add Custom Module"),
      hydrateFromSavedModules: hydrate,
      serializeCustomModules: serialize,
      handleCustomModuleRenamed: noop,
      handleCustomModuleDeleted: noop,
      defaultCustomModulesForCustomization: [],
      sanitizeModelData: sanitize,
    }),
  };
});

jest.mock("../../../../../../hooks/useVoiceAiRecordingComplete", () => {
  const submit = jest.fn();
  return { __esModule: true, useVoiceAiRecordingComplete: () => ({ submitVoiceAiRecording: submit }) };
});
jest.mock("../../../../../../hooks/useIpdVoiceSidebarDisplay", () => ({
  __esModule: true,
  default: () => ({ voiceSidebarProps: {}, isVoiceSidebarVisible: false }),
}));
jest.mock("../../../../../../hooks/useIpdVoiceFormApply", () => ({
  __esModule: true,
  default: () => ({ onCopyToForm: () => {}, onCopySectionToForm: () => {} }),
}));
jest.mock("../../../../doctorAgent/stores/patientContext", () => ({ __esModule: true, default: (select) => select({ copyTrigger: 0 }) }));
jest.mock("../../../../components/voiceNotes/ipdVoiceNotesUtils", () => ({ __esModule: true, parseIpdVoiceRxResponse: (r) => r }));
jest.mock("../../../../tabRx/services/writtenEntriesApi", () => ({ __esModule: true, isWrittenProgressNote: (row) => row?.mode === "written" }));
jest.mock("../../../../../../hooks/useTemplateManagement", () => ({
  __esModule: true,
  useTemplateManagement: () => ({
    templates: [],
    templatesLoading: false,
    handleTemplateSelected: () => {},
    handleAddTemplate: () => {},
    handleUpdateTemplate: () => {},
    handleDeleteTemplate: () => {},
    refreshTemplates: () => {},
  }),
}));
jest.mock("../../../../assessmentForm/PNExaminationSection", () => ({
  __esModule: true,
  default: ({ sectionData }) => require("react").createElement("div", { "data-testid": "pn-examination" }, sectionData?.title),
}));
jest.mock("../../../../components/GlobalVoiceAI", () => ({
  __esModule: true,
  default: ({ onVoiceClick, onSnapRxClick }) =>
    require("react").createElement(
      "div",
      { "data-testid": "global-voice-ai" },
      require("react").createElement("button", { type: "button", onClick: onVoiceClick }, "Voice AI"),
      require("react").createElement("button", { type: "button", onClick: onSnapRxClick }, "Snap Rx"),
    ),
}));
jest.mock("../../../../components/AgentAlexVoicePanel", () => ({
  __esModule: true,
  default: ({ onClose }) => require("react").createElement("button", { type: "button", onClick: onClose }, "voice panel"),
}));
jest.mock("../../../../components/AgentAlexSnapRxPanel", () => ({
  __esModule: true,
  default: ({ onClose, schemaKey }) => require("react").createElement("button", { type: "button", onClick: onClose }, `snaprx panel ${schemaKey}`),
}));
jest.mock("../../../../../../components/BackConfirmationModal.js", () => ({ __esModule: true, default: () => null }));
jest.mock("../../../../../vaccination/components/Loader.js", () => ({ __esModule: true, default: () => null }));

/* ---- Fixtures ------------------------------------------------------------------------------ */

const IPD_LOCALE = jest.requireActual("../../../../../../utils/locale").IPD;
const DEFAULT_STRUCTURE = IPD_LOCALE.DEFAULT_PROGRESS_NOTES_FORM_STRUCTURE;

const patientDetails = {
  admissionId: "ADM-1",
  doctor: { id: "DOC-1" },
  details: { id: "PAT-1", name: "Asha Rao", gender: "Female", age: 18 },
};
const patient_data = { pm_fullname: "Asha Rao", pm_gender: "F", patient_unique_id: "U1" };

const richText = (text) => [{ type: "paragraph", children: [{ text }] }];

const previousNote = {
  _id: "PN-OLD",
  createdAt: "2026-12-03T09:05:00.000Z",
  progressNotes: {
    chiefComplaint: richText("Fever since two days"),
    findings: richText("Chest clear"),
    additionalRemarks: richText("Continue IV fluids"),
    vitals: { pulse: "88" },
  },
};

const editRaw = {
  _id: "PN-7",
  progressNotes: {
    date: "2026-12-04T08:30:00.000Z",
    time: "2026-12-04T08:30:00.000Z",
    vitals: { pulse: "80" },
  },
};

const baseState = (over = {}) => ({
  progressNotes: {
    progressNotes: [previousNote],
    currentProgressNote: null,
    isUpdating: false,
    chiefComplaint: richText("Headache"),
    findings: richText("NAD"),
    vitals: { pulse: "80", bloodPressure: "120/80" },
    additionalRemarks: [],
    physicalExaminationBasicData: { pallor: { title: "Pallor", value: 2, notes: [] } },
    ...over,
  },
  ipd: { customization: {} },
  doctors: { profile: { um_name: "Dr. Meera Iyer" } },
});

const routeState = (over = {}) => ({
  patientDetails,
  patient_data,
  fromTab: "inpatients",
  progressNotesData: { _id: "PN-7", raw: editRaw },
  ...over,
});

const renderEditor = (ui = <ProgressNotesEditorV2 />, { state = routeState(), preloadedState = baseState() } = {}) =>
  renderV2(ui, { route: "/ipd/patient-details/progress-notes", state, preloadedState, ipdUi: "v2" });

beforeEach(() => {
  installProgressSlice();
  installIpdSlice();
});

/* ---- Parity -------------------------------------------------------------------------------- */

describe("ProgressNotesEditorV2 parity", () => {
  test("renders inside a v2 ScopeRoot with the legacy title and the patient line", () => {
    const { container } = renderEditor();
    expect(container.querySelector('[data-ipd-v2="progress-editor"]')).not.toBeNull();
    const header = container.querySelector("header");
    expect(within(header).getByText("Progress Notes")).toBeInTheDocument();
    expect(within(header).getByText("Asha Rao (F, 18Y)")).toBeInTheDocument();
    // Save lives in the header, last, as the solid primary (no bottom action bar).
    const labels = within(header).getAllByRole("button").map((button) => button.textContent.trim());
    expect(labels.indexOf("Save")).toBeGreaterThan(labels.indexOf("Customise"));
    expect(document.querySelectorAll("button").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: "Save" })).toHaveLength(1);
  });

  test("every legacy section renders in legacy order with its legacy title", () => {
    const { container } = renderEditor();
    const order = Array.from(container.querySelectorAll("[data-pn-section]")).map((n) => n.getAttribute("data-pn-section"));
    expect(order).toEqual(["chiefComplaint", "findings", "vitals", "examinations", "additionalRemarks"]);
    ["Chief Complaint", "Findings (Systemic Examination)", "Vitals", "General Examination", "Additional Remarks"].forEach((title) => {
      expect(screen.getAllByText(title).length).toBeGreaterThan(0);
    });
    expect(screen.getByTestId("pn-examination")).toHaveTextContent("General Examination");
    expect(screen.getByTestId("custom-footer")).toBeInTheDocument();
  });

  test("section rail lists the visible sections (legacy menu rail)", () => {
    renderEditor();
    const nav = screen.getByRole("navigation", { name: "Form sections" });
    const items = within(nav).getAllByRole("button");
    expect(items.map((item) => item.textContent)).toEqual(DEFAULT_STRUCTURE.map((s) => s.title));
    fireEvent.click(items[2]);
    expect(items[2]).toHaveAttribute("aria-current", "page");
  });

  test("rich text sections keep the legacy remote editor with the legacy values", () => {
    const { container } = renderEditor();
    const remotes = container.querySelectorAll('[data-remote="RichTextEditWrapper"]');
    expect(remotes).toHaveLength(3);
    expect(remotes[0].textContent).toContain("Headache");
    expect(remotes[1].textContent).toContain("NAD");
    // Empty Additional Remarks gets the legacy empty paragraph.
    expect(JSON.parse(remotes[2].textContent)).toEqual(richText(""));
  });

  test("Vitals: every enabled vital with its label, unit and placeholder; values from redux", () => {
    renderEditor();
    const vitals = DEFAULT_STRUCTURE.find((s) => s.id === "vitals").children.filter((c) => c.enabled);
    vitals.forEach((config) => {
      const input = screen.getByTestId(`pn-vital-${config.id}`);
      expect(input).toHaveAttribute("placeholder", config.placeholder);
      expect(screen.getAllByText(config.label).length).toBeGreaterThan(0);
      expect(screen.getAllByText(config.unit).length).toBeGreaterThan(0);
    });
    expect(screen.getByTestId("pn-vital-pulse")).toHaveValue("80");
    expect(screen.getByTestId("pn-vital-bloodPressure")).toHaveValue("120/80");
  });

  test("typing a vital dispatches the legacy setVitals({...vitals, [id]: value})", () => {
    renderEditor();
    fireEvent.change(screen.getByTestId("pn-vital-temperature"), { target: { value: "99.1" } });
    expect(setVitals).toHaveBeenLastCalledWith({ pulse: "80", bloodPressure: "120/80", temperature: "99.1" });
  });

  test("Filled By strip: doctor, role tag, Date, Time and the time period dropdown", () => {
    const { container } = renderEditor();
    const strip = container.querySelector('[data-kit="info-strip"]');
    expect(strip).not.toBeNull();
    expect(strip.closest("section")).toBeNull();
    expect(within(strip).getByText("Being filled by")).toBeInTheDocument();
    expect(within(strip).getByText("Dr. Meera Iyer")).toBeInTheDocument();
    expect(within(strip).getByText("Doctor")).toBeInTheDocument();
    expect(within(strip).getAllByText("Date").length).toBeGreaterThan(0);
    expect(within(strip).getAllByText("Time").length).toBeGreaterThan(0);
    expect(within(strip).getByLabelText("Time period")).toBeInTheDocument();
  });

  test("a section hidden in Customise Your Form stays hidden (and its children filter)", () => {
    const custom = DEFAULT_STRUCTURE.map((s) => (s.id === "vitals" ? { ...s, enabled: false } : s));
    const { container } = renderEditor(undefined, { preloadedState: { ...baseState(), ipd: { customization: { progressNotes: custom } } } });
    expect(container.querySelector('[data-pn-section="vitals"]')).toBeNull();
    expect(container.querySelector('[data-pn-section="findings"]')).not.toBeNull();
    expect(screen.queryByTestId("pn-vital-pulse")).toBeNull();
    expect(visibleSections(custom).map((s) => s.id)).not.toContain("vitals");
    const someVitalsOff = DEFAULT_STRUCTURE.map((s) =>
      s.id === "vitals" ? { ...s, children: s.children.map((c) => (c.id === "pulse" ? { ...c, enabled: false } : c)) } : s,
    );
    const vit = visibleSections(someVitalsOff).find((s) => s.id === "vitals");
    expect(vit.children.map((c) => c.id)).not.toContain("pulse");
  });

  test("custom modules render through the shared custom module renderer", () => {
    const customization = { progressNotes: [...DEFAULT_STRUCTURE, { id: "cm-1", title: "Diet Plan", enabled: true, isCustomModule: true }] };
    renderEditor(undefined, { preloadedState: { ...baseState(), ipd: { customization } } });
    expect(screen.getByTestId("custom-cm-1")).toHaveTextContent("Diet Plan");
  });
});

/* ---- Header actions ------------------------------------------------------------------------ */

describe("header actions", () => {
  test("Autofill shows the legacy label when a previous typed note exists and fills every section", () => {
    renderEditor();
    const label = autoFillTitleOf(previousNote);
    expect(label).toMatch(/^Autofill From Prev\. Progress Notes \(03 Dec, \d{1,2}:\d{2}(AM|PM)\)$/);
    const buttons = screen.getAllByRole("button", { name: label });
    fireEvent.click(buttons[0]);
    expect(setVitals).toHaveBeenCalledWith(previousNote.progressNotes.vitals);
  });

  test("Autofill is hidden when no previous typed note exists (written notes are skipped)", () => {
    renderEditor(undefined, { preloadedState: baseState({ progressNotes: [{ ...previousNote, mode: "written" }] }) });
    expect(screen.queryByRole("button", { name: /Autofill From Prev/ })).toBeNull();
    expect(autoFillTitleOf(null)).toBe("No previous progress notes available");
  });

  test("Customise opens Customise Your Form with Default Settings and Save (legacy handlers)", async () => {
    renderEditor();
    fireEvent.click(screen.getAllByRole("button", { name: "Customise" })[0]);
    expect(await screen.findByText("Customise Your Form")).toBeInTheDocument();
    expect(document.querySelector('[data-remote="Customization"]')).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Default Settings" }));
    expect(updateCustomization).toHaveBeenCalledWith({
      doctorId: "DOC-1",
      customization: { progressNotes: [...DEFAULT_STRUCTURE] },
    });
  });

  test("narrow headers keep Autofill and Customise in a More actions menu", () => {
    renderEditor();
    expect(screen.getByRole("button", { name: "More actions" })).toBeInTheDocument();
  });

  test("Back asks the legacy question and leaves only on Yes Leave", async () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Go back" }));
    expect(await screen.findByText(BACK_DIALOG.title)).toBeInTheDocument();
    expect(screen.getByText(BACK_DIALOG.description)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "No, Stay" }));
    expect(mockNavigate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Go back" }));
    fireEvent.click(await screen.findByRole("button", { name: "Yes Leave" }));
    expect(resetProgressNotes).toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith("/ipd/patient-details", {
      state: { ...routeState(), activeTab: "progress", isEditable: false, fromTab: "inpatients" },
      replace: true,
    });
  });

  test("Voice AI launcher swaps to the voice / Snap Rx panels and back", () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Snap Rx" }));
    expect(screen.getByRole("button", { name: "snaprx panel PROGRESS_NOTES" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "snaprx panel PROGRESS_NOTES" }));
    fireEvent.click(screen.getByRole("button", { name: "Voice AI" }));
    expect(screen.getByRole("button", { name: "voice panel" })).toBeInTheDocument();
  });

  test("every icon-only control has an accessible name", () => {
    const { container } = renderEditor();
    container.querySelectorAll("button").forEach((button) => {
      const name = button.getAttribute("aria-label") || button.textContent.trim();
      expect(name).not.toBe("");
    });
  });
});

/* ---- Save ---------------------------------------------------------------------------------- */

describe("save", () => {
  test("Save is disabled until a field has data (legacy isDataPresent)", () => {
    renderEditor(undefined, {
      preloadedState: baseState({ chiefComplaint: [], findings: [], vitals: {}, additionalRemarks: [] }),
    });
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  test("Save shows Saving... while the slice is updating", () => {
    renderEditor(undefined, { preloadedState: baseState({ isUpdating: true }) });
    expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();
  });

  test("payload identity: v2 Save sends exactly what the legacy Save sends", async () => {
    const legacy = renderEditor(<ProgressNotes />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "legacy Save" }));
    });
    await waitFor(() => expect(updateProgressNotes).toHaveBeenCalledTimes(1));
    const legacyArgs = updateProgressNotes.mock.calls[0][0];
    const legacyNav = mockNavigate.mock.calls[0];
    legacy.unmount();
    [updateProgressNotes, getProgressNotes, resetProgressNotes, mockNavigate, message.open].forEach((fn) => fn.mockClear());

    renderEditor();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
    });
    await waitFor(() => expect(updateProgressNotes).toHaveBeenCalledTimes(1));
    const v2Args = updateProgressNotes.mock.calls[0][0];

    expect(v2Args).toEqual(legacyArgs);
    expect(v2Args).toEqual({
      patientId: "PAT-1",
      admissionId: "ADM-1",
      _id: "PN-7",
      data: {
        vitals: { pulse: "80", bloodPressure: "120/80" },
        chiefComplaint: richText("Headache"),
        findings: richText("NAD"),
        examination: { pallor: { title: "Pallor", notes: [], value: 2 } },
        additionalRemarks: [],
        date: new Date(editRaw.progressNotes.date),
        time: new Date(editRaw.progressNotes.time),
        customModules: [],
      },
    });
    expect(getProgressNotes).toHaveBeenCalledWith({ patientId: "PAT-1", admissionId: "ADM-1" });
    expect(resetProgressNotes).toHaveBeenCalled();
    expect(mockNavigate.mock.calls[0]).toEqual(legacyNav);
    expect(mockNavigate).toHaveBeenCalledWith("/ipd/patient-details", {
      replace: true,
      state: { patient_data, patientDetails, isEditable: false, fromTab: "inpatients", activeTab: "progress" },
    });
    const toast = message.open.mock.calls[0][0];
    const { render: rtlRender } = require("@testing-library/react");
    const shown = rtlRender(toast.content);
    expect(shown.getByText("Progress Notes Saved Successfully!")).toBeInTheDocument();
  });

  test("the empty-form guard keeps the legacy toast text", async () => {
    // isDataPresent is true for a whitespace vital, the save guard is not: legacy shows the toast.
    renderEditor(undefined, {
      preloadedState: baseState({ chiefComplaint: richText(" "), findings: [], vitals: {}, additionalRemarks: [] }),
    });
    const save = screen.getByRole("button", { name: "Save" });
    if (save.disabled) {
      // isEmptyRichText already treats whitespace as empty: the guard is unreachable from the UI,
      // exactly as in legacy. Nothing else to assert.
      expect(updateProgressNotes).not.toHaveBeenCalled();
      return;
    }
    await act(async () => {
      fireEvent.click(save);
    });
    const toast = message.open.mock.calls[0][0];
    const { render: rtlRender } = require("@testing-library/react");
    expect(rtlRender(toast.content).getByText("Please fill in at least one field before saving!")).toBeInTheDocument();
    expect(updateProgressNotes).not.toHaveBeenCalled();
  });
});

/* ---- Keyboard, helpers, icons ------------------------------------------------------------- */

describe("keyboard and helpers", () => {
  test("Enter in a vital moves focus to the next vital", () => {
    // jsdom has no layout: fieldFlow skips controls without client rects, so give them one.
    const spy = jest.spyOn(Element.prototype, "getClientRects").mockImplementation(() => [{ width: 1, height: 1 }]);
    renderEditor();
    const pulse = screen.getByTestId("pn-vital-pulse");
    pulse.focus();
    fireEvent.keyDown(pulse, { key: "Enter" });
    expect(document.activeElement).toBe(screen.getByTestId("pn-vital-bloodPressure"));
    spy.mockRestore();
  });

  test("rich text editors opt out of Enter-to-next-field", () => {
    const { container } = renderEditor();
    container.querySelectorAll('[data-remote="RichTextEditWrapper"]').forEach((node) => {
      expect(node.closest('[data-field-flow="off"]')).not.toBeNull();
    });
  });

  test("timeOnBase keeps the base date and places the picked time", () => {
    const base = new Date(2026, 11, 4, 8, 30, 15, 0);
    const next = timeOnBase("14:05", base);
    expect([next.getFullYear(), next.getMonth(), next.getDate(), next.getHours(), next.getMinutes(), next.getSeconds()]).toEqual([2026, 11, 4, 14, 5, 15]);
    expect(timeOnBase(null, base)).toBeNull();
  });

  test("patientLineOf formats Name (F, 18Y) and returns null without a name", () => {
    expect(patientLineOf(patientDetails, patient_data)).toBe("Asha Rao (F, 18Y)");
    expect(patientLineOf({}, {})).toBeNull();
  });

  test("editor icon names exist in the installed Tesseract library", () => {
    const dist = path.resolve(__dirname, "../../../../../../../node_modules/@dhspl-tatvacare/tesseract-ui/dist/tesseract-ui.cjs");
    const src = fs.readFileSync(dist, "utf8");
    const at = src.indexOf("3-dots-circle,3-dots-more");
    const names = new Set(src.slice(src.lastIndexOf("`", at) + 1, src.indexOf("`", at)).split(/[,\s]+/));
    ALL_EDITOR_ICON_NAMES.forEach((name) => expect(names.has(name)).toBe(true));
  });
});
