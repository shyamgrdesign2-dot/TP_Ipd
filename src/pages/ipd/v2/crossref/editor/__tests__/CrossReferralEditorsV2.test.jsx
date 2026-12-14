/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-container, testing-library/no-node-access, testing-library/no-unnecessary-act, testing-library/prefer-presence-queries, testing-library/render-result-naming-convention -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/**
 * Cross Referral editors (v2) tests: parity with the legacy request form (CrossReferral.jsx +
 * ReferralInformation.jsx at HEAD) and the legacy consultant response form
 * (CrossReferralConsultantNotes.jsx at HEAD), save payload identity (legacy view vs v2 view, same
 * controller), toasts, back confirmation, customisation, read-only and loading states, value
 * conversions, the doctor search bridge, accessible names and icons.
 *
 * Remote shared_ui components are stubbed. The legacy remote LayoutWithMenu stub exposes its
 * mainCta.handler as a button so the legacy save can be driven exactly like the v2 one.
 */
import "../__testSupport__/textEncoderPolyfill";
import React from "react";
import fs from "fs";
import path from "path";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import CrossReferralEditorV2 from "../CrossReferralEditorV2";
import CrossReferralResponseEditorV2 from "../CrossReferralResponseEditorV2";
import LegacySelectField from "../LegacySelectField";
import { BACK_DIALOG, patientLineOf } from "../editorShared";
import { ALL_EDITOR_ICON_NAMES } from "../editorIcons";
import { visibleSections } from "../editorSections";
import { legacyDateToDate, legacyTimeToHHmm, hhmmToDayjs, dateToDayjs } from "../ReferralInformationSectionV2";
import { followUpToDate } from "../ResponseSectionsV2";
import { timeOnBase } from "../FilledBySectionV2";
import { informedSentenceParts } from "../ReferralSummaryV2";
import CrossReferral from "../../../../crossReferral/CrossReferral";
import CrossReferralConsultantNotes from "../../../../crossReferral/CrossReferralConsultantNotes";
import { getDoctorOptions, getRelativeOptions, normalizeFollowUpDate } from "../../../../crossReferral/crossReferralFormHelpers";
import { renderV2 } from "../../../__tests__/testUtils";
import {
  updateCrossReferralData,
  getCrossReferralData,
  resetCrossReferralForm,
  setCrossReferralInformationDetails,
  __install as installCrossReferralSlice,
  __setSaveResult as setSaveResult,
} from "../../../../../../redux/ipd/crossReferralSlice";
import { updateCustomization, __install as installIpdSlice } from "../../../../../../redux/ipd/ipdSlice";
import { fetchFilters, __install as installInPatientsSlice } from "../../../../../../redux/ipd/inPatientsSlice";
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
  return { ...actual, message: { success: jest.fn(), warning: jest.fn(), error: jest.fn(), open: jest.fn(), destroy: jest.fn() } };
});

// CRA runs Jest with resetMocks: true, so every implementation is (re)installed in beforeEach.
jest.mock("../../../../../../redux/ipd/crossReferralSlice", () => {
  const plains = {
    setCrossReferralFormDetails: "crossReferral/setForm",
    setCrossReferralInformationDetails: "crossReferral/setInfo",
    setCrossReferralConsultantNoteDetails: "crossReferral/setNote",
    resetCrossReferralForm: "crossReferral/reset",
    setCurrentCrossReferralId: "crossReferral/setCurrentId",
    setSingleCrossReferralData: "crossReferral/setSingle",
  };
  const mod = { __esModule: true, getCrossReferralData: jest.fn(), updateCrossReferralData: jest.fn() };
  Object.keys(plains).forEach((key) => {
    mod[key] = jest.fn();
  });
  let saveResult = {};
  mod.__setSaveResult = (next) => {
    saveResult = next;
  };
  mod.__install = () => {
    saveResult = {};
    mod.getCrossReferralData.mockImplementation((args) => () => Promise.resolve({ type: "crossReferral/get/fulfilled", meta: { arg: args, requestStatus: "fulfilled" } }));
    mod.updateCrossReferralData.mockImplementation((args) => () =>
      Promise.resolve({ type: "crossReferral/update/fulfilled", meta: { arg: args, requestStatus: "fulfilled" }, payload: saveResult }),
    );
    Object.entries(plains).forEach(([key, type]) => mod[key].mockImplementation((payload) => ({ type, payload })));
  };
  return mod;
});

jest.mock("../../../../../../redux/ipd/ipdSlice", () => {
  const mod = { __esModule: true, getCustomization: jest.fn(), updateCustomization: jest.fn(), doctorDepartmentRoles: jest.fn() };
  mod.__install = () => {
    mod.getCustomization.mockImplementation((args) => ({ type: "ipd/getCustomization", payload: args }));
    mod.updateCustomization.mockImplementation((args) => ({ type: "ipd/updateCustomization", payload: args }));
    mod.doctorDepartmentRoles.mockImplementation(() => ({ type: "ipd/doctorDepartmentRoles" }));
  };
  return mod;
});

jest.mock("../../../../../../redux/ipd/inPatientsSlice", () => {
  const mod = { __esModule: true, fetchFilters: jest.fn() };
  mod.__install = () => {
    mod.fetchFilters.mockImplementation((args) => ({ type: "inPatients/fetchFilters", payload: args }));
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
jest.mock("../../../../components/MemberChip", () => ({
  __esModule: true,
  default: ({ label, value }) => require("react").createElement("div", null, `${label}: ${value || ""}`),
}));
jest.mock("../../../../../../components/BackConfirmationModal.js", () => ({ __esModule: true, default: () => null }));
jest.mock("../../../../../vaccination/components/Loader.js", () => ({ __esModule: true, default: () => null }));

/* ---- Fixtures ------------------------------------------------------------------------------ */

const IPD_LOCALE = jest.requireActual("../../../../../../utils/locale").IPD;
const DEFAULT_STRUCTURE = IPD_LOCALE.DEFAULT_CROSS_REFERRAL_FORM_STRUCTURE;

const richText = (text) => [{ type: "paragraph", children: [{ text }] }];

const patientDetails = {
  admissionId: "ADM-1",
  doctor: { id: "DOC-1" },
  details: { id: "PAT-1", name: "Asha Rao", gender: "Female", age: 18 },
};
const patient_data = { pm_fullname: "Asha Rao", pm_gender: "F", patient_unique_id: "U1" };

const referralInformation = {
  referringDepartment: "Cardiology",
  referringTo: { id: "DOC-2", name: "Dr. Ravi Menon", role: "Consultant", speciality: "Cardiology" },
  referralDate: "4 Dec 2026",
  reasonForReferral: richText("Chest pain on exertion"),
  relativesInformed: {
    informedByDoctor: { id: "DOC-1", name: "Dr. Meera Iyer", speciality: "General Medicine" },
    informedTo: "Mother",
    informedOnDate: "4 Dec 2026",
    informedOnTime: "2:05 PM",
  },
};

const departments = [
  {
    departmentId: "DEP-1",
    department: "Cardiology",
    doctors: [
      { doctorId: "DOC-2", doctorName: "Dr. Ravi Menon", role: "Consultant", speciality: "Cardiology" },
      { doctorId: "DOC-1", doctorName: "Dr. Meera Iyer", role: "Consultant", speciality: "General Medicine" },
    ],
  },
  { departmentId: "DEP-2", department: "Neurology", doctors: [] },
];

const baseState = (over = {}) => ({
  crossReferral: {
    crossReferralFormDetails: {
      referralInformation,
      consultantNotesData: [
        {
          clinicalAssessment: richText("Stable angina"),
          impression: richText("Start beta blocker"),
          additionalRemarks: richText("Review ECG"),
          followUp: "10 Dec 2026",
        },
      ],
    },
    currentCrossReferralId: "CR-1",
    currentCrossReferralFilledByDetails: null,
    selectedConsultantNoteId: 0,
    ...over,
  },
  ipd: { customization: {}, doctorDepartmentRoles: departments },
  inPatients: { filters: { doctor: [{ id: "DOC-1", name: "Dr. Meera Iyer" }, { id: "DOC-3", name: "Dr. Kiran Rao" }] } },
  doctors: { profile: { um_name: "Dr. Meera Iyer" } },
});

const requestState = (over = {}) => ({ patientDetails, patient_data, fromTab: "inpatients", isEditable: true, ...over });
const responseState = (over = {}) => ({
  patientDetails,
  patient_data,
  fromTab: "inpatients",
  isEditable: true,
  fullData: { referralInformationData: referralInformation, id: "CR-1" },
  ...over,
});

const renderRequest = (ui = <CrossReferralEditorV2 />, { state = requestState(), preloadedState = baseState() } = {}) =>
  renderV2(ui, { route: "/ipd/patient-details/cross-referral", state, preloadedState, ipdUi: "v2" });
const renderResponse = (ui = <CrossReferralResponseEditorV2 />, { state = responseState(), preloadedState = baseState() } = {}) =>
  renderV2(ui, { route: "/ipd/patient-details/cross-referral/consultant-notes", state, preloadedState, ipdUi: "v2" });

/* EditorShell frame: the DS Header (title, back, CTAs), the section rail, the FilledByStrip. */
const editorHeader = (container) => container.querySelector("header");
const sectionRailLabels = () =>
  within(screen.getByRole("navigation", { name: "Form sections" }))
    .getAllByRole("button")
    .map((button) => button.textContent.trim());
const infoStrip = (container) => container.querySelector('[data-kit="info-strip"]');

/* The primary CTA sits in the header, last of the visible actions, after Customise (legacy mainCta). */
const expectHeaderPrimary = (container, label = "Add Referral") => {
  const header = editorHeader(container);
  const primary = within(header).getByRole("button", { name: label });
  const customise = within(header).getByRole("button", { name: "Customise" });
  expect(primary.parentElement.lastElementChild).toBe(primary);
  expect(customise.compareDocumentPosition(primary) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  return primary;
};

beforeEach(() => {
  installCrossReferralSlice();
  installIpdSlice();
  installInPatientsSlice();
});

/* ---- Request form: parity ----------------------------------------------------------------- */

describe("CrossReferralEditorV2 (request) parity", () => {
  test("renders inside a v2 ScopeRoot with the legacy title and the patient line", () => {
    const { container } = renderRequest();
    expect(container.querySelector('[data-ipd-v2="crossref-editor"]')).not.toBeNull();
    const header = editorHeader(container);
    expect(within(header).getByText("Cross Referral")).toBeInTheDocument();
    expect(within(header).getByText("Asha Rao (F, 18Y)")).toBeInTheDocument();
  });

  test("no section rail: the request draws only Referral Information (owner, 09-Dec-2026)", () => {
    const { container } = renderRequest();
    // Response-only sections stay as empty anchors (legacy parity) but get no rail entry, and a
    // one-section form shows no rail at all.
    expect(container.querySelector('nav[aria-label="Form sections"]')).toBeNull();
    DEFAULT_STRUCTURE.forEach((s) => expect(container.querySelector(`[data-cr-section="${s.id}"]`)).not.toBeNull());
  });

  test("header primary CTA: Add Referral, last after Customise, enabled; no bottom action bar", () => {
    const { container } = renderRequest();
    const primary = expectHeaderPrimary(container);
    expect(primary).toBeEnabled();
    expect(screen.getAllByRole("button", { name: "Add Referral" })).toHaveLength(1);
    expect(container.querySelector('[data-kit="form-actions"]')).toBeNull();
  });

  test("Referral Information: every legacy field label, the relatives group title and the reason editor", () => {
    const { container } = renderRequest();
    [
      "Referral Information",
      "Referring Department",
      "Referring To",
      "Referral Date",
      "Reason for Referral",
      "Relatives Informed Regarding Cross Reference",
      "Informed By (Doctor Name)",
      "Informed To (Parents/Relatives)",
      "Informed On Date",
      "Informed On Time",
    ].forEach((label) => expect(screen.getAllByText(label).length).toBeGreaterThan(0));
    const remote = container.querySelector('[data-remote="RichTextEditWrapper"]');
    expect(remote.textContent).toContain("Chest pain on exertion");
    expect(remote.closest('[data-field-flow="off"]')).not.toBeNull();
  });

  test("Referral Information keeps the legacy collapse toggle while editable, open by default", () => {
    const { container } = renderRequest();
    const section = container.querySelector('[data-cr-section="referralInformation"]');
    const toggle = within(section).getByRole("button", { name: "Collapse section" });
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    // Filled By is the kit strip now, not a collapsible section.
    expect(container.querySelector('[data-cr-section="filledBy"]')).toBeNull();
    expect(within(infoStrip(container)).queryByRole("button", { name: /(Collapse|Expand) section/ })).toBeNull();
  });

  test("selects show the saved values (department, doctor, relation)", () => {
    renderRequest();
    expect(within(screen.getByTestId("cr-field-referringDepartment")).getByText("Cardiology")).toBeInTheDocument();
    expect(within(screen.getByTestId("cr-field-referringTo")).getByText("Dr. Ravi Menon")).toBeInTheDocument();
    expect(within(screen.getByTestId("cr-field-informedBy")).getByText("Dr. Meera Iyer")).toBeInTheDocument();
    expect(within(screen.getByTestId("cr-field-informedTo")).getByText("Mother")).toBeInTheDocument();
  });

  test("Referring To stays disabled until a department is picked in this session (legacy)", () => {
    renderRequest();
    const trigger = within(screen.getByTestId("cr-field-referringTo")).getAllByRole("button")[0] || null;
    const disabled = screen.getByTestId("cr-field-referringTo").querySelector("button:disabled, [aria-disabled='true'], input:disabled");
    expect(trigger || disabled).not.toBeNull();
    expect(disabled).not.toBeNull();
  });

  test("picking a department dispatches the legacy payload and enables Referring To", async () => {
    renderRequest();
    fireEvent.click(within(screen.getByTestId("cr-field-referringDepartment")).getAllByRole("button")[0]);
    fireEvent.click(await screen.findByRole("option", { name: /Neurology/ }));
    expect(setCrossReferralInformationDetails).toHaveBeenLastCalledWith({ ...referralInformation, referringDepartment: "Neurology", referringTo: "" });
    await waitFor(() => expect(screen.getByTestId("cr-field-referringTo").querySelector("button:disabled")).toBeNull());
  });

  test("a hidden relatives field stays hidden (Customise Your Form)", () => {
    const custom = DEFAULT_STRUCTURE.map((s) =>
      s.id === "referralInformation"
        ? {
            ...s,
            children: s.children.map((c) =>
              c.id === "relativesInformed" ? { ...c, children: c.children.map((g) => (g.id === "informedOnTime" ? { ...g, enabled: false } : g)) } : c,
            ),
          }
        : s,
    );
    renderRequest(undefined, { preloadedState: { ...baseState(), ipd: { customization: { crossReferral: custom }, doctorDepartmentRoles: departments } } });
    expect(screen.queryByText("Informed On Time")).toBeNull();
    expect(screen.getByText("Informed On Date")).toBeInTheDocument();
  });

  test("Filled By (new referral): strip with doctor, role, Date, Time and the four time periods", async () => {
    const { container } = renderRequest();
    const strip = infoStrip(container);
    expect(strip).not.toBeNull();
    expect(within(strip).getByText("Being filled by")).toBeInTheDocument();
    expect(within(strip).getByText("Dr. Meera Iyer")).toBeInTheDocument();
    expect(within(strip).getByText("Doctor")).toBeInTheDocument();
    ["Date", "Time"].forEach((label) => expect(within(strip).getByText(label)).toBeInTheDocument());
    // The period control is the kit select in the thin strip: the four legacy options, in order.
    fireEvent.click(within(strip).getByRole("button", { name: "Time period" }));
    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent.trim())).toEqual(["Morning", "Afternoon", "Evening", "Night"]);
  });

  test("Filled By (saved referral): read-only author and role", () => {
    renderRequest(undefined, {
      preloadedState: baseState({ currentCrossReferralFilledByDetails: { createdByName: "Dr. Kiran Rao", createdByRole: "Resident", createdAt: "2026-12-04T08:35:00.000Z" } }),
    });
    const strip = infoStrip(document.body);
    expect(within(strip).getByText("Dr. Kiran Rao")).toBeInTheDocument();
    expect(within(strip).getByText("Resident")).toBeInTheDocument();
    expect(within(strip).getByText("Filled On:")).toBeInTheDocument();
    expect(screen.queryByText("Morning")).toBeNull();
  });

  test("the admitting doctor prefill keeps working (Informed By empty -> admitting doctor)", () => {
    const empty = { ...referralInformation, relativesInformed: { informedByDoctor: null, informedTo: "", informedOnDate: "", informedOnTime: "" } };
    renderRequest(undefined, { preloadedState: baseState({ crossReferralFormDetails: { referralInformation: empty, consultantNotesData: [] } }) });
    expect(setCrossReferralInformationDetails).toHaveBeenCalledWith({
      ...empty,
      relativesInformed: { ...empty.relativesInformed, informedByDoctor: { id: "DOC-1", name: "Dr. Meera Iyer" } },
    });
    expect(fetchFilters).toHaveBeenCalledWith({ field: "doctor" });
  });

  test("Voice AI launcher swaps to the voice / Snap Rx panels (schema CROSS_REFERRAL)", () => {
    renderRequest();
    fireEvent.click(screen.getByRole("button", { name: "Snap Rx" }));
    expect(screen.getByRole("button", { name: "snaprx panel CROSS_REFERRAL" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "snaprx panel CROSS_REFERRAL" }));
    fireEvent.click(screen.getByRole("button", { name: "Voice AI" }));
    expect(screen.getByRole("button", { name: "voice panel" })).toBeInTheDocument();
  });
});

/* ---- Request form: actions, save ---------------------------------------------------------- */

describe("CrossReferralEditorV2 (request) actions", () => {
  test("payload identity: v2 Add Referral sends exactly what the legacy Add Referral sends", async () => {
    const legacy = renderRequest(<CrossReferral />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "legacy Add Referral" }));
    });
    await waitFor(() => expect(updateCrossReferralData).toHaveBeenCalledTimes(1));
    const legacyArgs = updateCrossReferralData.mock.calls[0][0];
    const legacyNav = mockNavigate.mock.calls[0];
    const legacyRefetch = getCrossReferralData.mock.calls.slice(-1)[0];
    legacy.unmount();
    [updateCrossReferralData, getCrossReferralData, mockNavigate, message.success].forEach((fn) => fn.mockClear());

    renderRequest();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Add Referral" }));
    });
    await waitFor(() => expect(updateCrossReferralData).toHaveBeenCalledTimes(1));
    expect(updateCrossReferralData.mock.calls[0][0]).toEqual(legacyArgs);
    expect(legacyArgs).toEqual({
      data: { referralInformation, consultantNotes: baseState().crossReferral.crossReferralFormDetails.consultantNotesData, customModules: [] },
      patientId: "PAT-1",
      admissionId: "ADM-1",
      _id: "CR-1",
    });
    expect(getCrossReferralData.mock.calls.slice(-1)[0]).toEqual(legacyRefetch);
    expect(message.success).toHaveBeenCalledWith("Cross Referral Added Successfully");
    expect(mockNavigate.mock.calls[0]).toEqual(legacyNav);
    expect(mockNavigate).toHaveBeenCalledWith("/ipd/patient-details", {
      state: { isEditable: false, patient_data, patientDetails, activeTab: "crossReferral", fromTab: "inpatients" },
      replace: true,
    });
  });

  test("a rejected save keeps the legacy warning toasts and stays on the form", async () => {
    setSaveResult({ error: "Bad Request", message: "referringTo must be an object" });
    renderRequest();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Add Referral" }));
    });
    await waitFor(() => expect(message.warning).toHaveBeenCalledWith("Please fill all the fields before saving"));
    expect(mockNavigate).not.toHaveBeenCalled();

    message.warning.mockClear();
    setSaveResult({ error: "Bad Request", message: "" });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Add Referral" }));
    });
    await waitFor(() => expect(message.warning).toHaveBeenCalledWith("Something went wrong, Please try again."));
  });

  test("Back asks the legacy question and leaves only on Yes Leave", async () => {
    renderRequest();
    fireEvent.click(screen.getByRole("button", { name: "Go back" }));
    expect(await screen.findByText(BACK_DIALOG.title)).toBeInTheDocument();
    expect(screen.getByText(BACK_DIALOG.description)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "No, Stay" }));
    expect(mockNavigate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Go back" }));
    fireEvent.click(await screen.findByRole("button", { name: "Yes Leave" }));
    expect(resetCrossReferralForm).toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith("/ipd/patient-details", {
      state: { ...requestState(), activeTab: "crossReferral", isEditable: false, fromTab: "inpatients" },
      replace: true,
    });
  });

  test("Customise opens Customise Your Form; Default Settings saves the default structure", async () => {
    renderRequest();
    fireEvent.click(screen.getAllByRole("button", { name: "Customise" })[0]);
    expect(await screen.findByText("Customise Your Form")).toBeInTheDocument();
    expect(document.querySelector('[data-remote="Customization"]')).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Default Settings" }));
    expect(updateCustomization).toHaveBeenCalledWith({ doctorId: "DOC-1", customization: { crossReferral: [...DEFAULT_STRUCTURE] } });
  });

  test("narrow headers keep Customise in a More actions menu", async () => {
    const { container } = renderRequest();
    fireEvent.click(within(editorHeader(container)).getByRole("button", { name: "More actions" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Customise" }));
    expect(await screen.findByText("Customise Your Form")).toBeInTheDocument();
  });
});

/* ---- Request form: states ----------------------------------------------------------------- */

describe("CrossReferralEditorV2 (request) states", () => {
  test("loading: no patient details while editable shows the skeleton with the real section titles", () => {
    renderRequest(undefined, { state: { isEditable: true } });
    expect(screen.getByRole("status")).toHaveTextContent("Loading Cross Referral");
    expect(screen.getByText("Referral Information")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add Referral" })).toBeNull();
  });

  test("read-only (isEditable false): the saved sections without the page chrome or save bar", () => {
    renderRequest(undefined, {
      state: requestState({ isEditable: false }),
      preloadedState: { ...baseState(), ipd: { customization: { crossReferral: DEFAULT_STRUCTURE }, doctorDepartmentRoles: departments } },
    });
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    expect(screen.queryByRole("button", { name: "Add Referral" })).toBeNull();
    expect(screen.getByText("Referral Information")).toBeInTheDocument();
  });

  test("read-only with no saved customisation renders no sections (legacy)", () => {
    const { container } = renderRequest(undefined, { state: requestState({ isEditable: false }) });
    expect(container.querySelector("[data-cr-section]")).toBeNull();
  });
});

/* ---- Response form ------------------------------------------------------------------------ */

describe("CrossReferralResponseEditorV2 parity", () => {
  test("title, patient line, section rail and the read-only referral summary", () => {
    const { container } = renderResponse();
    expect(container.querySelector('[data-ipd-v2="crossref-response-editor"]')).not.toBeNull();
    const header = editorHeader(container);
    expect(within(header).getByText("Cross Referral")).toBeInTheDocument();
    expect(within(header).getByText("Asha Rao (F, 18Y)")).toBeInTheDocument();
    expect(sectionRailLabels()).toEqual(DEFAULT_STRUCTURE.map((s) => s.title));
    ["Referred By", "Referred To", "Referring Department"].forEach((label) => expect(screen.getByText(label)).toBeInTheDocument());
    expect(screen.getByText("Dr. Ravi Menon")).toBeInTheDocument();
    expect(screen.getAllByText("Cardiology").length).toBeGreaterThan(0);
    expect(screen.getByText(/regarding the cross reference/)).toHaveTextContent(
      "Dr. Meera Iyer informed patient’s Mother regarding the cross reference on 4 Dec 2026 at 2:05 PM.",
    );
  });

  test("response sections: Clinical Assessment, Impression & Advise, Additional Remarks & Follow Up", () => {
    const { container } = renderResponse();
    ["Clinical Assessment", "Impression & Advise", "Additional Remarks & Follow Up", "Follow up"].forEach((label) =>
      expect(screen.getAllByText(label).length).toBeGreaterThan(0),
    );
    const remotes = Array.from(container.querySelectorAll('[data-remote="RichTextEditWrapper"]')).map((n) => n.textContent);
    expect(remotes.some((t) => t.includes("Stable angina"))).toBe(true);
    expect(remotes.some((t) => t.includes("Start beta blocker"))).toBe(true);
    expect(remotes.some((t) => t.includes("Review ECG"))).toBe(true);
    expect(screen.getByTestId("custom-footer")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Referral" })).toBeEnabled();
  });

  test("header primary CTA: Add Referral, last after Customise; no bottom action bar", () => {
    const { container } = renderResponse();
    expect(expectHeaderPrimary(container)).toBeEnabled();
    expect(screen.getAllByRole("button", { name: "Add Referral" })).toHaveLength(1);
    expect(container.querySelector('[data-kit="form-actions"]')).toBeNull();
  });

  test("Filled By shows only for a saved referral (legacy)", () => {
    const first = renderResponse();
    expect(infoStrip(first.container)).toBeNull();
    first.unmount();
    const { container } = renderResponse(undefined, {
      preloadedState: baseState({ currentCrossReferralFilledByDetails: { createdByName: "Dr. Kiran Rao", createdByRole: "Resident" } }),
    });
    const strip = infoStrip(container);
    expect(within(strip).getByText("Dr. Kiran Rao")).toBeInTheDocument();
    expect(within(strip).getByText("Resident")).toBeInTheDocument();
    // No createdAt: legacy showBeing, no date and no editable controls.
    expect(within(strip).getByText("Being filled by")).toBeInTheDocument();
    expect(within(strip).queryByText("Morning")).toBeNull();
  });

  test("custom modules render through the shared custom module renderer", () => {
    const customization = { crossReferral: [...DEFAULT_STRUCTURE, { id: "cm-1", title: "Diet Plan", enabled: true, isCustomModule: true }] };
    renderResponse(undefined, { preloadedState: { ...baseState(), ipd: { customization, doctorDepartmentRoles: departments } } });
    expect(screen.getByTestId("custom-cm-1")).toHaveTextContent("Diet Plan");
  });

  test("the referral summary hides when the referral is empty (legacy)", () => {
    renderResponse(undefined, { state: responseState({ fullData: { referralInformationData: {}, id: "CR-1" } }) });
    expect(screen.queryByText("Referred By")).toBeNull();
  });

  test("loading: keeps the legacy text as the status label", () => {
    renderResponse(undefined, { state: { isEditable: true } });
    expect(screen.getByRole("status")).toHaveTextContent("Loading patient details...");
  });
});

describe("CrossReferralResponseEditorV2 save", () => {
  test("payload identity: v2 Add Referral sends exactly what the legacy response form sends", async () => {
    const legacy = renderResponse(<CrossReferralConsultantNotes />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "legacy Add Referral" }));
    });
    await waitFor(() => expect(message.success).toHaveBeenCalled());
    const legacyArgs = updateCrossReferralData.mock.calls[0][0];
    const legacyNav = mockNavigate.mock.calls[0];
    legacy.unmount();
    [updateCrossReferralData, mockNavigate, message.success].forEach((fn) => fn.mockClear());

    renderResponse();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Add Referral" }));
    });
    await waitFor(() => expect(message.success).toHaveBeenCalledWith("Cross Referral Consultant Notes Added Successfully"));
    expect(updateCrossReferralData.mock.calls[0][0]).toEqual(legacyArgs);
    expect(legacyArgs._id).toBe("CR-1");
    expect(legacyArgs.data.consultantNotes).toEqual(baseState().crossReferral.crossReferralFormDetails.consultantNotesData);
    expect(mockNavigate.mock.calls[0]).toEqual(legacyNav);
  });

  test("a rejected save keeps the legacy warning text", async () => {
    setSaveResult({ error: "Bad Request", message: "impression must be an array" });
    renderResponse();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Add Referral" }));
    });
    await waitFor(() => expect(message.warning).toHaveBeenCalledWith("Bad Request - impression  missing"));
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});

/* ---- Bridges, conversions, helpers, icons ------------------------------------------------- */

describe("LegacySelectField bridge", () => {
  test("hands the legacy (value, option) pair to the handler, undefined on clear, and forwards search", async () => {
    const onChange = jest.fn();
    const onSearch = jest.fn();
    const options = getRelativeOptions();
    renderV2(<LegacySelectField label="Informed To" options={options} value="" onChange={onChange} onSearch={onSearch} testId="sel" />);
    const trigger = within(screen.getByTestId("sel")).getAllByRole("button")[0];
    fireEvent.click(trigger);
    const search = await screen.findByRole("textbox", { name: /search/i });
    fireEvent.change(search, { target: { value: "Mo" } });
    expect(onSearch).toHaveBeenCalledWith("Mo");
    fireEvent.click(screen.getByRole("option", { name: /Mother/ }));
    expect(onChange).toHaveBeenCalledWith("Mother", options.find((o) => o.value === "Mother"));
    expect(JSON.parse(onChange.mock.calls[0][1].key)).toEqual({ id: 2, role: "Mother" });
  });
});

describe("conversions and helpers", () => {
  test("legacy strings <-> DS picker values round-trip to the legacy formats", () => {
    expect(dateToDayjs(legacyDateToDate("4 Dec 2026")).format("D MMM YYYY")).toBe("4 Dec 2026");
    expect(legacyDateToDate("")).toBeNull();
    expect(legacyTimeToHHmm("2:05 PM")).toBe("14:05");
    expect(hhmmToDayjs("14:05").format("h:mm A")).toBe("2:05 PM");
    expect(hhmmToDayjs(null)).toBeNull();
    expect(dateToDayjs(null)).toBeNull();
    expect(dateToDayjs(followUpToDate("10-12-2026")).format("D MMM YYYY")).toBe("10 Dec 2026");
    expect(normalizeFollowUpDate("2026-12-10")).toBe("10 Dec 2026");
    expect(followUpToDate("")).toBeNull();
  });

  test("doctor options drop the admitting doctor from Referring To (legacy)", () => {
    const options = getDoctorOptions({ role: { id: "referringTo" }, selectedDepartment: departments[0], admittingDoctorId: "DOC-1", doctorsList: [] });
    expect(options.map((o) => o.value)).toEqual(["Dr. Ravi Menon"]);
    expect(JSON.parse(options[0].key)).toEqual({ id: "DOC-2", name: "Dr. Ravi Menon", role: "Consultant", speciality: "Cardiology" });
  });

  test("informed sentence parts follow the legacy wording rules", () => {
    expect(informedSentenceParts({ informedByDoctor: null })).toBeNull();
    expect(informedSentenceParts({ informedByDoctor: { name: "Dr. A" } })).toEqual({ by: "Dr. A", to: "visitors", on: null, at: null });
  });

  test("timeOnBase keeps the base date and places the picked time", () => {
    const base = new Date(2026, 11, 4, 8, 30, 15, 0);
    const next = timeOnBase("14:05", base);
    expect([next.getHours(), next.getMinutes(), next.getSeconds(), next.getDate()]).toEqual([14, 5, 15, 4]);
    expect(timeOnBase("", base)).toBeNull();
  });

  test("visibleSections drops disabled sections and children", () => {
    const custom = DEFAULT_STRUCTURE.map((s) => (s.id === "impression" ? { ...s, enabled: false } : s));
    expect(visibleSections(custom).map((s) => s.id)).not.toContain("impression");
  });

  test("patientLineOf formats Name (F, 18Y) and returns null without a name", () => {
    expect(patientLineOf(patientDetails, patient_data)).toBe("Asha Rao (F, 18Y)");
    expect(patientLineOf({}, {})).toBeNull();
  });

  test("every button has an accessible name", () => {
    const { container } = renderRequest();
    container.querySelectorAll("button").forEach((button) => {
      const name = button.getAttribute("aria-label") || button.getAttribute("aria-labelledby") || button.textContent.trim();
      expect(name).not.toBe("");
    });
  });

  test("editor icon names exist in the installed Tesseract library", () => {
    const dist = path.resolve(__dirname, "../../../../../../../node_modules/@dhspl-tatvacare/tesseract-ui/dist/tesseract-ui.cjs");
    const src = fs.readFileSync(dist, "utf8");
    const at = src.indexOf("3-dots-circle,3-dots-more");
    const names = new Set(src.slice(src.lastIndexOf("`", at) + 1, src.indexOf("`", at)).split(/[,\s]+/));
    ALL_EDITOR_ICON_NAMES.forEach((name) => expect(names.has(name)).toBe(true));

    // Section rail icons (both forms, plus a custom module): installed, never the org-chart "user" glyph.
    const customization = { crossReferral: [...DEFAULT_STRUCTURE, { id: "cm-1", title: "Diet Plan", enabled: true, isCustomModule: true }] };
    const { container } = renderResponse(undefined, { preloadedState: { ...baseState(), ipd: { customization, doctorDepartmentRoles: departments } } });
    const nav = container.querySelector('nav[aria-label="Form sections"]');
    const railIcons = Array.from(nav.querySelectorAll("[data-tp-icon]")).map((node) => node.getAttribute("data-tp-icon").split("/")[0]);
    expect(railIcons).toHaveLength(DEFAULT_STRUCTURE.length + 1);
    railIcons.forEach((name) => {
      expect(name).not.toBe("user");
      expect(names.has(name)).toBe(true);
    });
  });
});
