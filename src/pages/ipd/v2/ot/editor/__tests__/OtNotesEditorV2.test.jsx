/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-container, testing-library/no-node-access, testing-library/no-unnecessary-act, testing-library/render-result-naming-convention -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/**
 * OT Notes editor (v2) tests: parity with the legacy editor (OtNotes.jsx and its sections at
 * HEAD), save payload identity (legacy view vs v2 view, same controllers), required-field gate,
 * pickers handing the legacy handlers the legacy values, keyboard, glue helpers and icons.
 *
 * Remote shared_ui components are stubbed. The legacy remote LayoutWithMenu stub exposes its
 * mainCta.handler as a button so the legacy save can be driven exactly like the v2 one.
 */
import "../__testSupport__/textEncoderPolyfill";
import React from "react";
import fs from "fs";
import path from "path";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import OtNotesEditorV2, { BACK_DIALOG, patientLineOf } from "../OtNotesEditorV2";
import OtNotes from "../../../../otNotes/OtNotes";
import { ALL_OT_EDITOR_ICON_NAMES } from "../otEditorIcons";
import { dateToLegacyPick, parseSurgeryDate, parseSurgeryTime, pickedTimeOnBase, timeToLegacyPick } from "../otEditorFormat";
import { getOtAutoFillTitle } from "../../../../otNotes/otNotesHelpers";
import { createLegacyOptionCache } from "../sections/SearchPickers";
import { renderV2 } from "../../../__tests__/testUtils";
import {
  updateOtNotesData,
  getOtNotesData,
  resetOtNotesForm,
  setSingleOtNotesData,
  setSurgeryTeam,
  setIntraOperativeNotes,
  setSurgeryProcedureName,
  setSurgeryDate,
  setSurgeryStartTime,
  searchSurgeryProcedures,
  __install as installOtSlice,
} from "../../../../../../redux/ipd/otNotesSlice";
import { updateCustomization, __install as installIpdSlice } from "../../../../../../redux/ipd/ipdSlice";
import { fetchFilters, __install as installInPatients } from "../../../../../../redux/ipd/inPatientsSlice";
import { createSurgery, __install as installSurgical } from "../../../../../../redux/surgicalSlice";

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
  return { ...actual, message: { open: jest.fn(), destroy: jest.fn(), warning: jest.fn(), error: jest.fn(), success: jest.fn() } };
});

// The GenX hospital flag is read at import time by locale.js, so it lives on global.
global.mockOtGenx = false;
jest.mock("../../../../../../utils/utils", () => {
  const actual = jest.requireActual("../../../../../../utils/utils");
  return {
    ...actual,
    isGenxIntegratedIpdHospital: () => Boolean(global.mockOtGenx),
    getGenxAccessTokenData: () => null,
    errorMessage: () => {},
  };
});

// CRA runs Jest with resetMocks: true, so mock implementations are (re)installed in beforeEach.
jest.mock("../../../../../../redux/ipd/otNotesSlice", () => {
  const thunks = {
    getOtNotesData: "otNotes/get",
    updateOtNotesData: "otNotes/update",
    searchSurgeryProcedures: "otNotes/searchSurgeryProcedures",
    getSurgeryClassificationOptions: "otNotes/classification",
    getSurgeryGradeOptions: "otNotes/grade",
    getGenxSurgeonOptions: "otNotes/genxSurgeons",
  };
  const plains = [
    "resetOtNotesForm",
    "setCurrentOtNoteId",
    "setSingleOtNotesData",
    "setSurgeryProcedureName",
    "setAnaesthesiaType",
    "setSurgeryDate",
    "setSurgeryStartTime",
    "setSurgeryEndTime",
    "setDiagnosis",
    "setSurgeryTeam",
    "setOperativeNotes",
    "setIntraOperativeNotes",
    "setPostOperativeNotes",
    "setSurgeryClassification",
    "setSurgeryGrade",
    "setGenxSurgeryService",
  ];
  const mod = { __esModule: true };
  Object.keys(thunks).forEach((key) => {
    mod[key] = jest.fn();
  });
  plains.forEach((key) => {
    mod[key] = jest.fn();
  });
  mod.__install = () => {
    Object.entries(thunks).forEach(([key, type]) =>
      mod[key].mockImplementation((args) => () =>
        Promise.resolve({ type: `${type}/fulfilled`, meta: { arg: args, requestStatus: "fulfilled" }, payload: {} }),
      ),
    );
    plains.forEach((key) => mod[key].mockImplementation((payload) => ({ type: `otNotes/${key}`, payload })));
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

jest.mock("../../../../../../redux/ipd/inPatientsSlice", () => {
  const mod = { __esModule: true, fetchFilters: jest.fn() };
  mod.__install = () => mod.fetchFilters.mockImplementation((args) => ({ type: "inPatients/fetchFilters", payload: args }));
  return mod;
});

jest.mock("../../../../../../redux/surgicalSlice", () => {
  const mod = { __esModule: true, createSurgery: jest.fn() };
  mod.__install = () => mod.createSurgery.mockImplementation(() => Promise.resolve("MASTER-1"));
  return mod;
});

jest.mock("../../../../../../api/services/ipd/ipdService.js", () => ({
  __esModule: true,
  default: { createGenxOtRequest: () => Promise.resolve({}) },
  normalizeRemarksToPlainText: () => "",
}));

jest.mock("../../../../../../hooks/useIpdCustomModules", () => {
  const noop = () => {};
  return {
    __esModule: true,
    default: () => ({
      customModuleContents: [],
      isCustomModuleSection: (data) => Boolean(data?.isCustomModule),
      renderCustomModuleSection: (data) => require("react").createElement("div", { "data-testid": `custom-${data.id}` }, data.title),
      renderCustomModulesFooter: () => require("react").createElement("div", { "data-testid": "custom-footer" }, "Add Custom Module"),
      hydrateFromSavedModules: noop,
      serializeCustomModules: (contents) => contents,
      handleCustomModuleRenamed: noop,
      handleCustomModuleDeleted: noop,
      defaultCustomModulesForCustomization: [],
      sanitizeModelData: (data) => data,
    }),
  };
});

jest.mock("../../../../../../hooks/useVoiceAiRecordingComplete", () => ({
  __esModule: true,
  useVoiceAiRecordingComplete: () => ({ submitVoiceAiRecording: () => {} }),
}));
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
jest.mock("../../../../tabRx/services/writtenEntriesApi", () => ({ __esModule: true, isWrittenOtNote: (row) => row?.mode === "written" }));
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
const DEFAULT_STRUCTURE = IPD_LOCALE.DEFAULT_OT_NOTES_FORM_STRUCTURE;

const patientDetails = {
  admissionId: "ADM-1",
  doctor: { id: "DOC-1" },
  details: { id: "PAT-1", name: "Asha Rao", gender: "Female", age: 18 },
};
const patient_data = { pm_fullname: "Asha Rao", pm_gender: "F" };
const richText = (text) => [{ type: "paragraph", children: [{ text }] }];

const doctors = [
  { id: 11, name: "Dr. Meera Iyer", role: "Doctor" },
  { id: 12, name: "Dr. Kiran Rao", role: "Doctor" },
  { id: 12, name: "Dr. Kiran Rao", role: "Doctor" },
  { id: 21, name: "Nurse Lata", role: "Nurse" },
];

const previousNote = {
  _id: "OT-OLD",
  createdAt: "2026-12-03T09:05:00.000Z",
  otNotes: { surgeryDetails: { procedureName: ["Appendectomy"] } },
};

const completeOtState = (over = {}) => ({
  otNotesData: [previousNote],
  currentOtNoteId: "OT-7",
  surgeryDetails: {
    procedureName: ["Appendectomy"],
    anaesthesiaType: "General",
    surgeryDate: "4 Dec 2026",
    surgeryStartTime: "9:00 AM",
    surgeryEndTime: "10:30 AM",
    diagnosis: richText("Acute appendicitis"),
    surgeryClassification: null,
    surgeryGrade: null,
    genxService: null,
  },
  surgeryTeam: {
    primarySurgeon: [{ id: 11, name: "Dr. Meera Iyer", role: "Doctor" }],
    secondarySurgeon: [],
    assistant: [],
    anaesthesiologist: "Dr. Sen",
    scrubNurse: [],
    floorCirculatingNurse: [],
  },
  operativeNotes: { operativeFindings: { value: richText("Inflamed appendix") } },
  intraOperativeNotes: {
    complicationsSeverity: { value: [] },
    specimensSent: { value: richText("Appendix") },
    implantsUsed: { value: [] },
    additionalUnits: { estimatedBloodLoss: "50", swabCount: "4", fluidCount: "0", sutureType: "" },
  },
  postOperativeNotes: { postOpDestination: { value: "Ward A" }, additionalInstructions: { value: richText("NPO 6 hours") } },
  surgeryProcedureOptions: [{ id: 1, name: "Appendectomy" }, { id: 2, name: "Hernia Repair" }],
  surgeryClassificationOptions: [],
  surgeryGradeOptions: [],
  genxSurgeonOptions: [],
  ...over,
});

const baseState = (over = {}, root = {}) => ({
  otNotes: completeOtState(over),
  ipd: { customization: {} },
  doctors: { profile: { um_name: "Dr. Meera Iyer" } },
  inPatients: { filters: { doctor: doctors, ward: [{ id: 1, title: "Ward A" }, { id: 2, title: "ICU" }] } },
  ...root,
});

const routeState = (over = {}) => ({ patientDetails, patient_data, fromTab: "inpatients", isEditable: true, activeOtNoteId: "OT-7", ...over });

const renderEditor = (ui = <OtNotesEditorV2 />, { state = routeState(), preloadedState = baseState() } = {}) =>
  renderV2(ui, { route: "/ipd/patient-details/ot-notes", state, preloadedState, ipdUi: "v2" });

const sectionIds = (container) => Array.from(container.querySelectorAll("[data-ot-section]")).map((n) => n.getAttribute("data-ot-section"));

beforeEach(() => {
  global.mockOtGenx = false;
  installOtSlice();
  installIpdSlice();
  installInPatients();
  installSurgical();
});

/* ---- Parity -------------------------------------------------------------------------------- */

describe("OtNotesEditorV2 parity", () => {
  test("renders inside the kit EditorShell with the legacy title and the patient line", () => {
    const { container } = renderEditor();
    expect(container.querySelector('[data-ipd-v2="ot-editor"]')).not.toBeNull();
    expect(container.querySelector("[data-shell-scroll]")).not.toBeNull();
    expect(screen.getByText("OT Notes")).toBeInTheDocument();
    expect(screen.getByText("Asha Rao (F, 18Y)")).toBeInTheDocument();
  });

  test("every legacy section renders in legacy order with its legacy title, plus the custom module footer", () => {
    const { container } = renderEditor();
    expect(sectionIds(container)).toEqual(DEFAULT_STRUCTURE.map((s) => s.id));
    DEFAULT_STRUCTURE.forEach((s) => expect(screen.getAllByText(s.title).length).toBeGreaterThan(0));
    expect(screen.getByTestId("custom-footer")).toBeInTheDocument();
  });

  test("the section rail lists the visible sections (legacy menu rail) and jumps to one", () => {
    renderEditor();
    const nav = screen.getByRole("navigation", { name: "Form sections" });
    const items = within(nav).getAllByRole("button");
    expect(items.map((item) => item.textContent)).toEqual(DEFAULT_STRUCTURE.map((s) => s.title));
    expect(items[0]).toHaveAttribute("aria-current", "page");
    fireEvent.click(items[2]);
    expect(items[2]).toHaveAttribute("aria-current", "page");
  });

  test("Surgery Details: every legacy field label, the selected procedure and the required marks", () => {
    const { container } = renderEditor();
    const section = container.querySelector('[data-ot-section="surgeryDetails"]');
    ["Surgery/Procedure Name", "Anaesthesia Type", "Surgery Date", "Surgery Start Time", "Surgery End Time", "Diagnosis"].forEach((label) =>
      expect(within(section).getAllByText(label).length).toBeGreaterThan(0),
    );
    expect(within(section).getAllByText("Appendectomy").length).toBeGreaterThan(0);
    expect(within(section).getByText("General")).toBeInTheDocument();
    const diagnosis = section.querySelector('[data-ot-field="diagnosis"] [data-remote="RichTextEditWrapper"]');
    expect(diagnosis.textContent).toContain("Acute appendicitis");
    const withMark = (text) => Array.from(section.querySelectorAll("span, label")).some((el) => el.textContent === `${text}*`);
    ["Surgery/Procedure Name", "Surgery Date", "Surgery Start Time", "Surgery End Time"].forEach((label) => expect(withMark(label)).toBe(true));
    expect(withMark("Anaesthesia Type")).toBe(false);
    // GenX-only lookups stay hidden for other hospitals.
    expect(within(section).queryByText("Surgery Classification")).toBeNull();
  });

  test("Surgery Details: GenX hospitals add Surgery Classification and Surgery Grade", () => {
    global.mockOtGenx = true;
    const { container } = renderEditor();
    const section = container.querySelector('[data-ot-section="surgeryDetails"]');
    expect(within(section).getAllByText("Surgery Classification").length).toBeGreaterThan(0);
    expect(within(section).getAllByText("Surgery Grade").length).toBeGreaterThan(0);
  });

  test("Surgery Team: every enabled role with its legacy label; anaesthesiologist is free text", () => {
    const { container } = renderEditor();
    const section = container.querySelector('[data-ot-section="surgeryTeam"]');
    DEFAULT_STRUCTURE.find((s) => s.id === "surgeryTeam").children.forEach((role) =>
      expect(within(section).getAllByText(role.name).length).toBeGreaterThan(0),
    );
    expect(Array.from(section.querySelectorAll("span, label")).some((el) => el.textContent === "Primary Surgeon*")).toBe(true);
    expect(screen.getByTestId("ot-team-anaesthesiologist")).toHaveValue("Dr. Sen");
    expect(screen.getByTestId("ot-team-anaesthesiologist")).toHaveAttribute("placeholder", "Select Anaesthesiologist");
  });

  test("Operative, Intra Operative and Post Operative: legacy rich text fields, metrics with units, destination", () => {
    const { container } = renderEditor();
    const operative = container.querySelector('[data-ot-section="operativeNotes"]');
    expect(operative.querySelectorAll('[data-remote="RichTextEditWrapper"]')).toHaveLength(3);
    expect(operative.querySelector('[data-ot-field="operativeFindings"]').textContent).toContain("Inflamed appendix");
    ["Operative Findings", "Procedures", "Additional Notes"].forEach((t) => expect(within(operative).getAllByText(t).length).toBeGreaterThan(0));

    const intra = container.querySelector('[data-ot-section="intraOperativeNotes"]');
    expect(intra.querySelectorAll('[data-remote="RichTextEditWrapper"]')).toHaveLength(3);
    const metrics = DEFAULT_STRUCTURE.find((s) => s.id === "intraOperativeNotes").children.find((c) => c.id === "additionalUnits").children;
    metrics.forEach((m) => {
      expect(screen.getByTestId(`ot-metric-${m.id}`)).toHaveAttribute("placeholder", m.placeholder);
      expect(within(intra).getAllByText(m.title).length).toBeGreaterThan(0);
    });
    expect(within(intra).getByText("ml")).toBeInTheDocument();
    expect(within(intra).getByText("Swabs")).toBeInTheDocument();
    expect(screen.getByTestId("ot-metric-estimatedBloodLoss")).toHaveValue("50");

    const post = container.querySelector('[data-ot-section="postOperativeNotes"]');
    expect(within(post).getAllByText("Post-op Destination").length).toBeGreaterThan(0);
    expect(within(post).getByText("Ward A")).toBeInTheDocument();
    expect(post.querySelector('[data-ot-field="additionalInstructions"]').textContent).toContain("NPO 6 hours");
  });

  test("a section hidden in Customise Your Form stays hidden", () => {
    const custom = DEFAULT_STRUCTURE.map((s) => (s.id === "operativeNotes" ? { ...s, enabled: false } : s));
    const { container } = renderEditor(undefined, { preloadedState: baseState({}, { ipd: { customization: { otNotes: custom } } }) });
    expect(sectionIds(container)).not.toContain("operativeNotes");
    expect(sectionIds(container)).toContain("surgeryTeam");
  });

  test("custom modules render through the shared custom module renderer", () => {
    const customization = { otNotes: [...DEFAULT_STRUCTURE, { id: "cm-1", title: "Implant Log", enabled: true, isCustomModule: true }] };
    renderEditor(undefined, { preloadedState: baseState({}, { ipd: { customization } }) });
    expect(screen.getByTestId("custom-cm-1")).toHaveTextContent("Implant Log");
  });

  test("Filled By strip: doctor name, role, Date, Time and the four time periods", async () => {
    const { container } = renderEditor();
    const strip = container.querySelector('[data-kit="info-strip"]');
    expect(strip).not.toBeNull();
    expect(within(strip).getByText("Being filled by")).toBeInTheDocument();
    expect(within(strip).getByText("Dr. Meera Iyer")).toBeInTheDocument();
    expect(within(strip).getByText("Doctor")).toBeInTheDocument();
    ["Date", "Time"].forEach((label) => expect(within(strip).getAllByText(label).length).toBeGreaterThan(0));
    fireEvent.click(within(strip).getByRole("button", { name: "Time period" }));
    const periods = await screen.findAllByRole("option");
    expect(periods.map((option) => option.textContent)).toEqual(["Morning", "Afternoon", "Evening", "Night"]);
    // The strip replaces the old Filled By section card.
    expect(container.querySelector('[data-ot-section="filledBy"]')).toBeNull();
  });

  test("route isEditable false renders the saved-customisation sections only (legacy renderAllSections)", () => {
    const { container } = renderEditor(undefined, {
      state: routeState({ isEditable: false }),
      preloadedState: baseState({}, { ipd: { customization: { otNotes: DEFAULT_STRUCTURE } } }),
    });
    expect(container.querySelector('[data-ot-branch="read-only"]')).not.toBeNull();
    expect(container.querySelector("[data-shell-scroll]")).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Form sections" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Go back" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    expect(sectionIds(container)).toEqual(DEFAULT_STRUCTURE.map((s) => s.id));
  });
});

/* ---- Field changes reach the legacy handlers with legacy values ---------------------------- */

describe("field changes", () => {
  test("typing a metric dispatches setIntraOperativeNotes with the additionalUnits parent", () => {
    renderEditor();
    fireEvent.change(screen.getByTestId("ot-metric-swabCount"), { target: { value: "6" } });
    expect(setIntraOperativeNotes).toHaveBeenLastCalledWith({ key: "swabCount", value: "6", parentId: "additionalUnits" });
  });

  test("typing the anaesthesiologist dispatches setSurgeryTeam with the typed text", () => {
    renderEditor();
    fireEvent.change(screen.getByTestId("ot-team-anaesthesiologist"), { target: { value: "Dr. Bose" } });
    expect(setSurgeryTeam).toHaveBeenLastCalledWith({ roleId: "anaesthesiologist", value: "Dr. Bose" });
  });

  test("picking a team member hands the controller the doctor object from the option key", async () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Secondary Surgeon" }));
    const option = await screen.findByRole("option", { name: "Dr. Kiran Rao" });
    fireEvent.click(option);
    expect(setSurgeryTeam).toHaveBeenLastCalledWith({ roleId: "secondarySurgeon", value: [{ id: 12, name: "Dr. Kiran Rao", role: "Doctor" }] });
    // Nurse roles list non-doctor staff only (legacy role filter).
    fireEvent.click(screen.getByRole("button", { name: "Scrub Nurse" }));
    expect(await screen.findByRole("option", { name: "Nurse Lata" })).toBeInTheDocument();
  });

  test("searching a team role re-queries the doctor list (legacy onSearch)", async () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Assistant" }));
    const search = await screen.findByRole("textbox", { name: "Select Assistant" });
    fireEvent.change(search, { target: { value: "kir" } });
    expect(fetchFilters).toHaveBeenLastCalledWith({ field: "doctor", search: "kir" });
  });

  test("procedure search re-queries the server and offers Add Custom, which creates the surgery", async () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Surgery/Procedure Name" }));
    const search = await screen.findByRole("textbox", { name: "Search and select Surgery/Procedure" });
    fireEvent.change(search, { target: { value: "Cholecystectomy" } });
    expect(searchSurgeryProcedures).toHaveBeenLastCalledWith("Cholecystectomy");
    const custom = await screen.findByRole("option", { name: /Cholecystectomy.*Add Custom/ });
    await act(async () => {
      fireEvent.click(custom);
    });
    expect(createSurgery).toHaveBeenCalledWith({ name: "Cholecystectomy" });
    expect(setSurgeryProcedureName).toHaveBeenLastCalledWith(["Appendectomy", "Cholecystectomy"]);
  });
});

/* ---- Header actions ------------------------------------------------------------------------ */

describe("header actions", () => {
  test("Autofill shows for a new note with a previous typed note and loads it", () => {
    renderEditor(undefined, { state: routeState({ isNew: true, activeOtNoteId: undefined }) });
    const label = getOtAutoFillTitle(previousNote);
    expect(label).toMatch(/^Autofill From Prev\. OT Notes \(/);
    fireEvent.click(screen.getAllByRole("button", { name: label })[0]);
    expect(setSingleOtNotesData).toHaveBeenCalledWith({ _id: "OT-OLD" });
  });

  test("Autofill is hidden when editing an existing note or when only written notes exist", () => {
    renderEditor();
    expect(screen.queryByRole("button", { name: /Autofill From Prev/ })).toBeNull();
    renderEditor(undefined, {
      state: routeState({ isNew: true }),
      preloadedState: baseState({ otNotesData: [{ ...previousNote, mode: "written" }] }),
    });
    expect(screen.queryByRole("button", { name: /Autofill From Prev/ })).toBeNull();
  });

  test("Customise opens Customise Your Form with Default Settings and Save (legacy handlers)", async () => {
    renderEditor();
    fireEvent.click(screen.getAllByRole("button", { name: "Customise" })[0]);
    expect(await screen.findByText("Customise Your Form")).toBeInTheDocument();
    expect(document.querySelector('[data-remote="Customization"]')).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Default Settings" }));
    expect(updateCustomization).toHaveBeenCalledWith({ doctorId: "DOC-1", customization: { otNotes: [...DEFAULT_STRUCTURE] } });
  });

  test("header CTAs: Autofill and Customise as secondary, Save last as the primary", () => {
    renderEditor(undefined, { state: routeState({ isNew: true, activeOtNoteId: undefined }) });
    const save = screen.getByRole("button", { name: "Save" });
    const group = save.parentElement;
    const ctas = within(group).getAllByRole("button");
    expect(ctas.map((button) => button.getAttribute("aria-label") || button.textContent)).toEqual([getOtAutoFillTitle(previousNote), "Customise", "Save"]);
    expect(ctas[0]).toHaveTextContent("Autofill");
    expect(group.lastElementChild).toBe(save);
    // Save sits in the header, above the scroll owner (no bottom action bar).
    expect(save.closest("[data-shell-scroll]")).toBeNull();
  });

  test("narrow headers keep Autofill and Customise in a More actions menu, Save stays", async () => {
    renderEditor(undefined, { state: routeState({ isNew: true, activeOtNoteId: undefined }) });
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    const menu = await screen.findByRole("menu");
    expect(within(menu).getAllByRole("menuitem").map((item) => item.textContent)).toEqual([getOtAutoFillTitle(previousNote), "Customise"]);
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
    expect(resetOtNotesForm).toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith("/ipd/patient-details", {
      state: { ...routeState(), activeTab: "otNotes", isEditable: false, fromTab: "inpatients" },
      replace: true,
    });
  });

  test("Voice AI launcher swaps to the voice / Snap Rx panels and back", () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Snap Rx" }));
    fireEvent.click(screen.getByRole("button", { name: "snaprx panel OT_NOTES" }));
    fireEvent.click(screen.getByRole("button", { name: "Voice AI" }));
    expect(screen.getByRole("button", { name: "voice panel" })).toBeInTheDocument();
  });

  test("every button has an accessible name", () => {
    const { container } = renderEditor();
    container.querySelectorAll("button").forEach((button) => {
      const name = button.getAttribute("aria-label") || button.getAttribute("aria-labelledby") || button.textContent.trim();
      expect(name).not.toBe("");
    });
  });
});

/* ---- Save ---------------------------------------------------------------------------------- */

const stripClock = ({ data: { date, time, ...data }, ...rest }) => ({ ...rest, data });

describe("save", () => {
  test("Save is disabled while a required field is missing, with no 'Required to save' line", () => {
    renderEditor(undefined, {
      preloadedState: baseState({
        surgeryDetails: { ...completeOtState().surgeryDetails, surgeryDate: "", procedureName: "" },
        surgeryTeam: { ...completeOtState().surgeryTeam, primarySurgeon: [] },
      }),
    });
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    // Owner, 09-Dec-2026: the line listing missing fields was removed (asterisks mark them).
    expect(screen.queryByText(/Required to save/)).not.toBeInTheDocument();
  });

  test("payload identity: v2 Save sends exactly what the legacy Save sends", async () => {
    const legacy = renderEditor(<OtNotes />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "legacy Save" }));
    });
    await waitFor(() => expect(updateOtNotesData).toHaveBeenCalledTimes(1));
    const legacyArgs = updateOtNotesData.mock.calls[0][0];
    const legacyNav = mockNavigate.mock.calls[0];
    legacy.unmount();
    [updateOtNotesData, getOtNotesData, mockNavigate].forEach((fn) => fn.mockClear());

    renderEditor();
    const save = screen.getByRole("button", { name: "Save" });
    expect(save).not.toBeDisabled();
    await act(async () => {
      fireEvent.click(save);
    });
    await waitFor(() => expect(updateOtNotesData).toHaveBeenCalledTimes(1));
    const v2Args = updateOtNotesData.mock.calls[0][0];

    // filledDate / filledAtTime start at `new Date()` on each mount: same shape, compared apart.
    expect(v2Args.data.date).toBeInstanceOf(Date);
    expect(Math.abs(v2Args.data.time - legacyArgs.data.time)).toBeLessThan(60000);
    expect(stripClock(v2Args)).toEqual(stripClock(legacyArgs));
    expect(stripClock(v2Args)).toEqual({
      patientId: "PAT-1",
      admissionId: "ADM-1",
      _id: "OT-7",
      data: {
        surgeryDetails: { ...completeOtState().surgeryDetails },
        surgeryTeam: { ...completeOtState().surgeryTeam },
        operativeNotes: { operativeFindings: richText("Inflamed appendix") },
        intraOperativeNotes: {
          complicationsSeverity: [],
          specimensSent: richText("Appendix"),
          implantsUsed: [],
          estimatedBloodLoss: 50,
          swabCount: 4,
          fluidCount: 0,
          sutureType: null,
        },
        postOperativeNotes: { postOpDestination: "Ward A", additionalInstructions: richText("NPO 6 hours") },
        customModules: [],
      },
    });
    expect(getOtNotesData).toHaveBeenCalledWith({ patientId: "PAT-1", admissionId: "ADM-1", _id: "OT-7" });
    expect(mockNavigate.mock.calls[0]).toEqual(legacyNav);
    expect(mockNavigate).toHaveBeenCalledWith("/ipd/patient-details", {
      state: { isEditable: false, patient_data, patientDetails, fromTab: "inpatients", activeTab: "otNotes" },
      replace: true,
    });
  });
});

/* ---- Keyboard, helpers, icons ------------------------------------------------------------- */

describe("keyboard and helpers", () => {
  test("Enter in a metric moves focus to the next metric", () => {
    const spy = jest.spyOn(Element.prototype, "getClientRects").mockImplementation(() => [{ width: 1, height: 1 }]);
    renderEditor();
    const blood = screen.getByTestId("ot-metric-estimatedBloodLoss");
    blood.focus();
    fireEvent.keyDown(blood, { key: "Enter" });
    expect(document.activeElement).toBe(screen.getByTestId("ot-metric-swabCount"));
    spy.mockRestore();
  });

  test("rich text editors opt out of Enter-to-next-field", () => {
    const { container } = renderEditor();
    const remotes = container.querySelectorAll('[data-remote="RichTextEditWrapper"]');
    expect(remotes.length).toBe(8);
    remotes.forEach((node) => expect(node.closest('[data-field-flow="off"]')).not.toBeNull());
  });

  test("date and time glue keeps the legacy storage formats", () => {
    const date = parseSurgeryDate("4 Dec 2026");
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 11, 4]);
    expect(parseSurgeryDate("")).toBeNull();
    expect(dateToLegacyPick(date).format("D MMM YYYY")).toBe("4 Dec 2026");
    expect(parseSurgeryTime("9:05 AM")).toBe("09:05");
    expect(parseSurgeryTime("12:30 PM")).toBe("12:30");
    expect(parseSurgeryTime("12:10 AM")).toBe("00:10");
    expect(timeToLegacyPick("14:05").format("h:mm A")).toBe("2:05 PM");
    expect(timeToLegacyPick(null)).toBeNull();
    const base = new Date(2026, 11, 4, 8, 30, 15);
    const next = pickedTimeOnBase("14:05", base).toDate();
    expect([next.getDate(), next.getHours(), next.getMinutes(), next.getSeconds()]).toEqual([4, 14, 5, 15]);
  });

  test("mounting never rewrites the stored surgery date or times", () => {
    renderEditor();
    expect(setSurgeryDate).not.toHaveBeenCalled();
    expect(setSurgeryStartTime).not.toHaveBeenCalled();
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
    ALL_OT_EDITOR_ICON_NAMES.forEach((name) => expect(names.has(name)).toBe(true));
  });
});

describe("legacy option cache (rc-select onChange options)", () => {
  const opt = (id, name) => ({ key: JSON.stringify({ id, name, role: "Doctor" }), value: name, label: name });

  test("a doctor picked from an earlier search keeps its option after the next search replaces the list", () => {
    const cache = createLegacyOptionCache();
    const meera = opt(11, "Dr. Meera Iyer");
    cache.sync([meera], []);
    cache.sync([meera], ["Dr. Meera Iyer"]);
    // A new server search replaces the doctor list; Meera stays selected.
    const kiran = opt(12, "Dr. Kiran Rao");
    cache.sync([kiran], ["Dr. Meera Iyer"]);
    expect(cache.get("Dr. Meera Iyer")).toBe(meera);
    expect(cache.get("Dr. Kiran Rao")).toBe(kiran);
  });

  test("a deselected value is dropped from the cache and an unknown value has no option", () => {
    const cache = createLegacyOptionCache();
    const meera = opt(11, "Dr. Meera Iyer");
    cache.sync([meera], ["Dr. Meera Iyer"]);
    cache.sync([], []);
    expect(cache.get("Dr. Meera Iyer")).toBeUndefined();
    expect(cache.get("Saved Only")).toBeUndefined();
  });

  test("two options with the same value resolve to the last one (rc-select value map)", () => {
    const cache = createLegacyOptionCache();
    const first = opt(31, "Dr. Same Name");
    const last = opt(32, "Dr. Same Name");
    cache.sync([first, last], []);
    expect(cache.get("Dr. Same Name")).toBe(last);
  });
});
