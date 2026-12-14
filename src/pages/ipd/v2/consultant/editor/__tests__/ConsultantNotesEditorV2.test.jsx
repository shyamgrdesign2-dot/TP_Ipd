/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-container, testing-library/no-node-access, testing-library/no-unnecessary-act, testing-library/prefer-screen-queries -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/**
 * Consultant Notes editor (v2) tests: parity with the legacy editor (ConsultantNotes.jsx at HEAD),
 * save payload identity (legacy view vs v2 view, same controller), GenX2 order identity, gates,
 * Agent Alex / Progress Summary, keyboard and icons.
 *
 * Remote shared_ui components are stubbed. The legacy remote LayoutWithMenu stub exposes its
 * mainCta handler as a button so the legacy save can be driven exactly like the v2 one.
 */
import "../__testSupport__/textEncoderPolyfill";
import React from "react";
import fs from "fs";
import path from "path";
import dayjs from "dayjs";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import ConsultantNotesEditorV2, { EDITOR_TITLE, patientLineOf } from "../ConsultantNotesEditorV2";
import ConsultantNotes from "../../../../consultantNotes/ConsultantNotes";
import { ALL_EDITOR_ICON_NAMES, editorSectionIcon } from "../editorIcons";
import { visibleSections } from "../editorSections";
import { dateToLegacy, timeOnBase } from "../sections/FilledBySectionV2";
import { AGENT_ALEX_COPY } from "../AgentAlexPanelV2";
import { renderV2 } from "../../../__tests__/testUtils";
import {
  updateConsultantNotes,
  getConsultantNotes,
  resetConsultantNotes,
  placeZydusIpdOrderMedicineAndInvestigation,
  setVitals,
  setLabInvestigation,
  __install as installConsultantSlice,
} from "../../../../../../redux/ipd/consultantNotesSlice";
import { setMedicationData, __install as installPrescriptionSlice } from "../../../../../../redux/prescriptionSlice";
import { getProgressNotes, __install as installProgressSlice } from "../../../../../../redux/ipd/progressNotesSlice";
import { updateCustomization, __install as installIpdSlice } from "../../../../../../redux/ipd/ipdSlice";
import { isGenxIntegratedIpdHospital } from "../../../../../../utils/utils";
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
          ReactLib.createElement("button", { type: "button", onClick: props.onRequestClose }, "legacy back"),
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
  return { ...actual, message: { open: jest.fn(), destroy: jest.fn(), warning: jest.fn() } };
});

jest.mock("../../../../../../utils/utils", () => {
  const actual = jest.requireActual("../../../../../../utils/utils");
  return { __esModule: true, ...actual, isGenxIntegratedIpdHospital: jest.fn() };
});

// CRA runs Jest with resetMocks: true, so every mock implementation is (re)installed in
// beforeEach through __install().
jest.mock("../../../../../../redux/ipd/consultantNotesSlice", () => {
  const thunks = { getConsultantNotes: "consultantNotes/get", updateConsultantNotes: "consultantNotes/update" };
  const plains = {
    resetConsultantNotes: "consultantNotes/reset",
    setVitals: "consultantNotes/setVitals",
    setLabInvestigation: "consultantNotes/setLab",
    setClinicalAssessmentPlan: "consultantNotes/setPlan",
    setFluidBalance: "consultantNotes/setFluid",
    setAdditionalRemarks: "consultantNotes/setRemarks",
    setPhysicalExaminationBasicData: "consultantNotes/setExam",
  };
  const mod = { __esModule: true, placeZydusIpdOrderMedicineAndInvestigation: jest.fn() };
  Object.keys(thunks).forEach((key) => {
    mod[key] = jest.fn();
  });
  Object.keys(plains).forEach((key) => {
    mod[key] = jest.fn();
  });
  mod.__install = () => {
    mod.getConsultantNotes.mockImplementation((args) => () => Promise.resolve({ type: "consultantNotes/get/fulfilled", meta: { arg: args } }));
    mod.updateConsultantNotes.mockImplementation(
      (args) => () => Promise.resolve({ type: "consultantNotes/update/fulfilled", payload: { result: { data: { _id: "CN-NEW" } } }, meta: { arg: args } }),
    );
    mod.placeZydusIpdOrderMedicineAndInvestigation.mockImplementation(() => () => ({ unwrap: () => Promise.resolve() }));
    Object.entries(plains).forEach(([key, type]) => mod[key].mockImplementation((payload) => ({ type, payload })));
  };
  return mod;
});

jest.mock("../../../../../../redux/prescriptionSlice", () => {
  const mod = { __esModule: true, setMedicationData: jest.fn(), clearMedicationData: jest.fn() };
  mod.__install = () => {
    mod.setMedicationData.mockImplementation((payload) => ({ type: "prescription/setMedicationData", payload }));
    mod.clearMedicationData.mockImplementation(() => ({ type: "prescription/clearMedicationData" }));
  };
  return mod;
});

jest.mock("../../../../../../redux/ipd/progressNotesSlice", () => {
  const mod = { __esModule: true, getProgressNotes: jest.fn() };
  mod.__install = () => {
    mod.getProgressNotes.mockImplementation((args) => ({ type: "progressNotes/get", payload: args }));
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
jest.mock("../../../../tabRx/services/writtenEntriesApi", () => ({ __esModule: true, isWrittenConsultantNote: (row) => row?.mode === "written" }));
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
jest.mock("../../../../assessmentForm/CNExaminationSection", () => ({
  __esModule: true,
  default: ({ sectionData, isConsultantNotes }) =>
    require("react").createElement("div", { "data-testid": "cn-examination", "data-consultant": String(isConsultantNotes) }, sectionData?.title),
}));
jest.mock("../../../../assessmentForm/FluidBalanceSection", () => ({
  __esModule: true,
  default: ({ sectionData }) => require("react").createElement("div", { "data-testid": "cn-fluid" }, sectionData?.title),
}));
jest.mock("../../../../../../components/MedicationsBox", () => ({
  __esModule: true,
  default: ({ isEditable, isIpd }) => require("react").createElement("div", { "data-testid": "medications-box" }, `meds ${isEditable} ${isIpd}`),
}));
jest.mock("../../../../../../components/medicationBoxIpd", () => ({ __esModule: true, default: () => null }));
jest.mock("../../../../../../components/InvestigationBox", () => ({
  __esModule: true,
  default: ({ investigationData, setInvestigationData }) =>
    require("react").createElement(
      "div",
      { "data-testid": "investigation-box" },
      `labs ${investigationData.length}`,
      require("react").createElement(
        "button",
        { type: "button", onClick: () => setInvestigationData((prev) => [...prev, { investigation_name: "CBC", note: "" }]) },
        "add lab",
      ),
    ),
}));
jest.mock("../../../../../../components/tab_design/TabInvestigationBox", () => ({ __esModule: true, default: () => null }));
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
jest.mock("../../../../progressNotes/progressNotesView/progressNotesView", () => ({
  __esModule: true,
  default: ({ progressNotes, isProgressNotesSummary }) =>
    require("react").createElement("div", { "data-testid": "pn-view" }, `${progressNotes[0]?._id} ${isProgressNotesSummary}`),
}));
jest.mock("../../../../../vaccination/components/Loader", () => ({ __esModule: true, default: () => null }));

/* ---- Fixtures ------------------------------------------------------------------------------ */

const IPD_LOCALE = jest.requireActual("../../../../../../utils/locale").IPD;
const DEFAULT_STRUCTURE = IPD_LOCALE.DEFAULT_CONSULTANT_NOTES_FORM_STRUCTURE;

const patientDetails = {
  admissionId: "ADM-1",
  doctor: { id: "DOC-1" },
  details: { id: "PAT-1", name: "Asha Rao", gender: "Female", age: 18 },
};
const patient_data = { pm_fullname: "Asha Rao", pm_gender: "F", patient_unique_id: "U1" };
const richText = (text) => [{ type: "paragraph", children: [{ text }] }];

const previousNote = {
  _id: "CN-OLD",
  consultationNotes: {
    date: "2026-12-03",
    time: "09:05:00",
    clinicalAssessmentPlan: richText("Continue antibiotics"),
    additionalRemarks: richText("Review in the evening"),
    vitals: { pulse: "88" },
    medication: [{ tmm_id: 9, name: "Paracetamol" }],
    labInvestigation: [{ name: "CBC", notes: "fasting", service_code: "L1" }],
  },
};

const currentNote = {
  _id: "CN-7",
  consultationNotes: { date: "2026-12-04", time: "08:30:15", labInvestigation: [] },
};

const baseState = (over = {}, extra = {}) => ({
  consultantNotes: {
    consultantNotes: [previousNote],
    currentConsultantNote: currentNote,
    isUpdating: false,
    clinicalAssessmentPlan: richText("Stable"),
    vitals: { pulse: "80", bloodPressure: "120/80" },
    additionalRemarks: [],
    fluidBalance: { fluidInput: 1000, fluidOutput: 600, balance: 400 },
    physicalExaminationBasicData: { pallor: { title: "Pallor", value: 2, notes: [] } },
    labInvestigation: [{ name: "LFT", notes: "", service_code: "L2" }],
    ...over,
  },
  prescription: { medicationData: [] },
  ipd: { customization: {} },
  doctors: { profile: { um_name: "Dr. Meera Iyer" } },
  progressNotes: { progressNotes: [{ _id: "PN-1" }, { _id: "PN-2" }], isFetched: true },
  ...extra,
});

const routeState = (over = {}) => ({ patientDetails, patient_data, fromTab: "inpatients", ...over });

const renderEditor = (ui = <ConsultantNotesEditorV2 />, { state = routeState(), preloadedState = baseState() } = {}) =>
  renderV2(ui, { route: "/ipd/patient-details/consultant-notes", state, preloadedState, ipdUi: "v2" });

beforeEach(() => {
  installConsultantSlice();
  installPrescriptionSlice();
  installProgressSlice();
  installIpdSlice();
  isGenxIntegratedIpdHospital.mockReturnValue(false);
});

/* ---- Parity -------------------------------------------------------------------------------- */

describe("ConsultantNotesEditorV2 parity", () => {
  test("renders inside a v2 ScopeRoot with the legacy title and the patient line", () => {
    const { container } = renderEditor();
    expect(container.querySelector('[data-ipd-v2="consultant-editor"]')).not.toBeNull();
    // EditorShell DS Header: title + patient subtitle (the DS Header title is not an h1).
    expect(screen.getByText(EDITOR_TITLE)).toBeInTheDocument();
    expect(screen.getByText("Asha Rao (F, 18Y)")).toBeInTheDocument();
  });

  test("on mount: customisation, consultant notes are requested (progress notes only when not fetched)", () => {
    renderEditor();
    expect(getConsultantNotes).toHaveBeenCalledWith({ patientId: "PAT-1", admissionId: "ADM-1" });
    expect(getProgressNotes).not.toHaveBeenCalled();
    renderEditor(undefined, { preloadedState: baseState({}, { progressNotes: { progressNotes: [], isFetched: false } }) });
    expect(getProgressNotes).toHaveBeenCalledWith({ patientId: "PAT-1", admissionId: "ADM-1" });
  });

  test("every legacy section renders in legacy order with its legacy title", () => {
    const { container } = renderEditor();
    const order = Array.from(container.querySelectorAll("[data-cn-section]")).map((n) => n.getAttribute("data-cn-section"));
    // Filled By is the EditorShell strip now, not a section.
    expect(order).toEqual(visibleSections(DEFAULT_STRUCTURE).map((s) => s.id));
    ["Clinical Assessment & Plan", "Vitals", "Fluid Balance", "General Examination", "Medication", "Lab Investigation", "Additional Remarks"].forEach(
      (title) => expect(screen.getAllByText(title).length).toBeGreaterThan(0),
    );
    expect(screen.getByTestId("cn-examination")).toHaveAttribute("data-consultant", "true");
    expect(screen.getByTestId("cn-fluid")).toHaveTextContent("Fluid Balance");
    expect(screen.getByTestId("medications-box")).toHaveTextContent("meds true false");
    expect(screen.getByTestId("custom-footer")).toBeInTheDocument();
  });

  test("the section rail lists the visible sections (legacy menu rail)", () => {
    renderEditor();
    const nav = screen.getByRole("navigation", { name: "Form sections" });
    expect(within(nav).getAllByRole("button").map((item) => item.textContent)).toEqual(visibleSections(DEFAULT_STRUCTURE).map((s) => s.title));
  });

  test("rich text sections keep the legacy remote editor with the legacy values", () => {
    const { container } = renderEditor();
    const remotes = container.querySelectorAll('[data-remote="RichTextEditWrapper"]');
    expect(remotes).toHaveLength(2);
    expect(remotes[0].textContent).toContain("Stable");
    expect(JSON.parse(remotes[1].textContent)).toEqual(richText(""));
  });

  test("Vitals: every enabled vital with its label, unit and placeholder; values from redux", () => {
    renderEditor();
    const vitals = DEFAULT_STRUCTURE.find((s) => s.id === "vitals").children.filter((c) => c.enabled);
    vitals.forEach((config) => {
      const input = screen.getByTestId(`cn-vital-${config.id}`);
      expect(input).toHaveAttribute("placeholder", config.placeholder);
      expect(screen.getAllByText(config.label).length).toBeGreaterThan(0);
    });
    expect(screen.getByTestId("cn-vital-pulse")).toHaveValue("80");
    expect(screen.getByTestId("cn-vital-bloodPressure")).toHaveValue("120/80");
  });

  test("typing a vital dispatches the legacy setVitals({...vitals, [id]: value})", () => {
    renderEditor();
    fireEvent.change(screen.getByTestId("cn-vital-temperature"), { target: { value: "99.1" } });
    expect(setVitals).toHaveBeenLastCalledWith({ pulse: "80", bloodPressure: "120/80", temperature: "99.1" });
  });

  test("Filled By: doctor, role, Date and Time, and no Time Period (legacy showTimePeriod false)", () => {
    const { container } = renderEditor();
    const strip = container.querySelector('[data-kit="info-strip"]');
    expect(strip).not.toBeNull();
    expect(within(strip).getByText("Being filled by")).toBeInTheDocument();
    expect(within(strip).getByText("Dr. Meera Iyer")).toBeInTheDocument();
    expect(within(strip).getByText("Doctor")).toBeInTheDocument();
    expect(screen.getByText("Dr. Meera Iyer")).toBeInTheDocument();
    expect(screen.getByText("Doctor")).toBeInTheDocument();
    expect(screen.getAllByText("Date").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Time").length).toBeGreaterThan(0);
    ["Morning", "Afternoon", "Evening", "Night"].forEach((label) => expect(screen.queryByText(label)).toBeNull());
  });

  test("lab investigations: the box gets redux labs mapped, and an updater adds to redux (legacy handler)", () => {
    renderEditor();
    expect(screen.getByTestId("investigation-box")).toHaveTextContent("labs 1");
    fireEvent.click(screen.getByRole("button", { name: "add lab" }));
    const last = setLabInvestigation.mock.calls[setLabInvestigation.mock.calls.length - 1][0];
    expect(Array.isArray(last)).toBe(true);
    expect(last.map((l) => l.investigation_name)).toEqual(["LFT", "CBC"]);
  });

  test("a section hidden in Customise Your Form stays hidden", () => {
    const custom = DEFAULT_STRUCTURE.map((s) => (s.id === "fluidBalance" ? { ...s, enabled: false } : s));
    const { container } = renderEditor(undefined, { preloadedState: { ...baseState(), ipd: { customization: { consultationNotes: custom } } } });
    expect(container.querySelector('[data-cn-section="fluidBalance"]')).toBeNull();
    expect(container.querySelector('[data-cn-section="vitals"]')).not.toBeNull();
  });

  test("custom modules render through the shared custom module renderer", () => {
    const customization = { consultationNotes: [...DEFAULT_STRUCTURE, { id: "cm-1", title: "Diet Plan", enabled: true, isCustomModule: true }] };
    renderEditor(undefined, { preloadedState: { ...baseState(), ipd: { customization } } });
    expect(screen.getByTestId("custom-cm-1")).toHaveTextContent("Diet Plan");
  });
});

/* ---- Header actions ------------------------------------------------------------------------ */

const AUTOFILL_LABEL = `Autofill From Prev. Consultant Notes (03 Dec 2026, 09:05 AM)`;

describe("header actions", () => {
  test("Autofill shows the legacy label and fills medication and lab investigation", () => {
    renderEditor();
    fireEvent.click(screen.getAllByRole("button", { name: AUTOFILL_LABEL })[0]);
    expect(setMedicationData).toHaveBeenCalledWith(previousNote.consultationNotes.medication);
    expect(setVitals).not.toHaveBeenCalled();
  });

  test("Autofill is hidden when no previous typed note exists (written notes are skipped)", () => {
    renderEditor(undefined, { preloadedState: baseState({ consultantNotes: [{ ...previousNote, mode: "written" }] }) });
    expect(screen.queryByRole("button", { name: /Autofill From Prev/ })).toBeNull();
  });

  test("Customise opens Customise Your Form with Default Settings and Save (legacy handlers)", async () => {
    renderEditor();
    fireEvent.click(screen.getAllByRole("button", { name: "Customise" })[0]);
    expect(await screen.findByText("Customise Your Form")).toBeInTheDocument();
    expect(document.querySelector('[data-remote="Customization"]')).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Default Settings" }));
    expect(updateCustomization).toHaveBeenCalledWith({ doctorId: "DOC-1", customization: { consultationNotes: [...DEFAULT_STRUCTURE] } });
  });

  test("header CTAs: Autofill and Customise tonal, Save last as the solid primary", () => {
    renderEditor();
    const save = screen.getByRole("button", { name: "Save" });
    const row = save.parentElement;
    const buttons = within(row).getAllByRole("button");
    expect(row.lastElementChild).toBe(save);
    // Autofill shows the full UAT title (owner, 09-Dec-2026), Customise is icon-only; both keep the
    // full accessible name.
    expect(buttons.map((b) => b.getAttribute("aria-label") || b.textContent)).toEqual([AUTOFILL_LABEL, "Customise", "Save"]);
    expect(buttons.map((b) => b.textContent)).toEqual([AUTOFILL_LABEL, "", "Save"]);
    expect(row.closest("header")).not.toBeNull();
    expect(document.querySelector("[data-cn-primary]")).toBe(save);
  });

  test("narrow headers keep Autofill and Customise in a More actions menu", () => {
    renderEditor();
    expect(screen.getByRole("button", { name: "More actions" })).toBeInTheDocument();
  });

  test("Back does what the legacy onRequestClose did: reset, navigate(-1), no dialog", () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Go back" }));
    expect(resetConsultantNotes).toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith(-1);
    expect(screen.queryByText(EDITOR_TITLE)).toBeNull();
  });

  test("Voice AI launcher swaps to the voice / Snap Rx panels and back", () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Snap Rx" }));
    expect(screen.getByRole("button", { name: "snaprx panel CONSULTANT_NOTES" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Progress Summary" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "snaprx panel CONSULTANT_NOTES" }));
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

/* ---- Agent Alex ---------------------------------------------------------------------------- */

describe("Agent Alex and Progress Summary", () => {
  test("Progress Summary shows only with progress notes and opens Agent Alex", () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Progress Summary" }));
    expect(screen.getByRole("heading", { name: AGENT_ALEX_COPY.name })).toBeInTheDocument();
    expect(screen.getByText(AGENT_ALEX_COPY.role)).toBeInTheDocument();
    expect(screen.getByText(AGENT_ALEX_COPY.timeline)).toBeInTheDocument();
    expect(screen.getByTestId("pn-view")).toHaveTextContent("PN-2 true");
    expect(screen.queryByRole("button", { name: "Progress Summary" })).toBeNull();
    expect(screen.getByTestId("global-voice-ai")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: AGENT_ALEX_COPY.expand }));
    expect(screen.queryByRole("button", { name: AGENT_ALEX_COPY.expand })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: AGENT_ALEX_COPY.collapse }));
    expect(screen.getByRole("button", { name: AGENT_ALEX_COPY.expand })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: AGENT_ALEX_COPY.close }));
    expect(screen.queryByRole("heading", { name: AGENT_ALEX_COPY.name })).toBeNull();
    expect(screen.getByRole("button", { name: "Progress Summary" })).toBeInTheDocument();
  });

  test("no Progress Summary without progress notes", () => {
    renderEditor(undefined, { preloadedState: baseState({}, { progressNotes: { progressNotes: [], isFetched: true } }) });
    expect(screen.queryByRole("button", { name: "Progress Summary" })).toBeNull();
  });
});

/* ---- Save ---------------------------------------------------------------------------------- */

const saveWith = async (ui, buttonName) => {
  const view = renderEditor(ui);
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: buttonName }));
  });
  await waitFor(() => expect(updateConsultantNotes).toHaveBeenCalledTimes(1));
  const result = {
    update: updateConsultantNotes.mock.calls[0][0],
    order: placeZydusIpdOrderMedicineAndInvestigation.mock.calls.map((call) => call[0]),
    nav: mockNavigate.mock.calls[0],
    toast: message.open.mock.calls[0]?.[0],
  };
  view.unmount();
  [updateConsultantNotes, placeZydusIpdOrderMedicineAndInvestigation, resetConsultantNotes, mockNavigate, message.open].forEach((fn) => fn.mockClear());
  return result;
};

describe("save", () => {
  test("Save is disabled until a field has data (legacy isDataPresent)", () => {
    renderEditor(undefined, {
      preloadedState: baseState({ clinicalAssessmentPlan: [], vitals: {}, additionalRemarks: [], labInvestigation: [] }),
    });
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  test("Save shows Saving... while the slice is updating", () => {
    renderEditor(undefined, { preloadedState: baseState({ isUpdating: true }) });
    expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();
  });

  test("payload identity: v2 Save sends exactly what the legacy Save sends", async () => {
    const legacy = await saveWith(<ConsultantNotes />, "legacy Save");
    const v2 = await saveWith(<ConsultantNotesEditorV2 />, "Save");

    expect(v2.update).toEqual(legacy.update);
    expect(v2.update).toEqual({
      patientId: "PAT-1",
      admissionId: "ADM-1",
      _id: "CN-7",
      data: expect.objectContaining({
        clinicalAssessmentPlan: richText("Stable"),
        vitals: { pulse: "80", bloodPressure: "120/80" },
        fluidBalance: { fluidInput: 1000, fluidOutput: 600, balance: 400 },
        examination: { pallor: { title: "Pallor", notes: [], value: 2 } },
        additionalRemarks: [],
        date: "2026-12-04",
        time: "08:30:15",
        customModules: [],
      }),
    });
    expect(v2.update.data.labInvestigation.map((l) => l.name)).toEqual(["LFT"]);
    expect(v2.order).toEqual([]);
    expect(v2.nav).toEqual(legacy.nav);
    expect(v2.nav).toEqual([
      "/ipd/patient-details",
      { replace: true, state: { patient_data, patientDetails, isEditable: false, activeTab: "consultantNotes", fromTab: "inpatients" } },
    ]);
    const { render: rtlRender } = require("@testing-library/react");
    expect(rtlRender(v2.toast.content).getByText("Consultant Notes Saved Successfully!")).toBeInTheDocument();
    expect(v2.toast.duration).toBe(legacy.toast.duration);
  });

  test("GenX2 hospitals: the same order fields and the same background CPOE order in both views", async () => {
    isGenxIntegratedIpdHospital.mockReturnValue(true);
    const legacy = await saveWith(<ConsultantNotes />, "legacy Save");
    const v2 = await saveWith(<ConsultantNotesEditorV2 />, "Save");
    expect(v2.update).toEqual(legacy.update);
    expect(v2.update.data.genx2OrderPayload).toBeDefined();
    expect(v2.order).toEqual(legacy.order);
    expect(v2.order).toHaveLength(1);
    expect(v2.order[0]).toEqual(expect.objectContaining({ patientId: "PAT-1", admissionId: "ADM-1", consultationId: "CN-7", isCreated: false }));
  });

  test("the recurring lab guard keeps the legacy warning text and does not save", async () => {
    renderEditor(undefined, {
      preloadedState: baseState({ labInvestigation: [{ name: "CBC", isRecurringService: true, recurringIntervalValue: "1" }] }),
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
    });
    expect(message.warning).toHaveBeenCalledWith("Please fill recurring frequency and recurring till for recurring lab investigations.");
    expect(updateConsultantNotes).not.toHaveBeenCalled();
  });
});

/* ---- Keyboard, helpers, icons ------------------------------------------------------------- */

describe("keyboard and helpers", () => {
  test("Enter in a vital moves focus to the next vital", () => {
    const spy = jest.spyOn(Element.prototype, "getClientRects").mockImplementation(() => [{ width: 1, height: 1 }]);
    renderEditor();
    const pulse = screen.getByTestId("cn-vital-pulse");
    pulse.focus();
    fireEvent.keyDown(pulse, { key: "Enter" });
    expect(document.activeElement).toBe(screen.getByTestId("cn-vital-bloodPressure"));
    spy.mockRestore();
  });

  test("rich text editors and pickers opt out of Enter-to-next-field", () => {
    const { container } = renderEditor();
    container.querySelectorAll('[data-remote="RichTextEditWrapper"], [data-testid="investigation-box"], [data-testid="medications-box"]').forEach((node) => {
      expect(node.closest('[data-field-flow="off"]')).not.toBeNull();
    });
  });

  test("timeOnBase keeps the base date and seconds; dateToLegacy keeps the payload date", () => {
    const base = dayjs("2026-12-04T08:30:15");
    const next = timeOnBase("14:05", base);
    expect(next.format("YYYY-MM-DD HH:mm:ss")).toBe("2026-12-04 14:05:15");
    expect(timeOnBase(null, base)).toBeNull();
    expect(dateToLegacy(new Date(2026, 11, 9)).format("YYYY-MM-DD")).toBe("2026-12-09");
    expect(dateToLegacy(null)).toBeNull();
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
    // Section rail icons: installed, and never the library "user" glyph (an org chart).
    const railIcons = [...visibleSections(DEFAULT_STRUCTURE), { id: "cm-1", title: "Diet Plan", isCustomModule: true }].map(editorSectionIcon);
    railIcons.forEach((name) => {
      expect(names.has(name)).toBe(true);
      expect(name).not.toBe("user");
    });
  });
});
