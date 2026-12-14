/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-node-access, testing-library/no-unnecessary-act -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/* global globalThis */
/**
 * Admission Assessment editor (v2) tests: parity with the legacy editor (AssessmentsForm.jsx at
 * HEAD), save payload identity (legacy view vs v2 view, same controller), field glue (the same
 * redux actions with the same arguments as the legacy controls), keyboard flow and icons.
 *
 * Remote shared_ui components are stubbed. The legacy remote LayoutWithMenu stub renders its
 * sections and exposes mainCta.handler as a button so the legacy save can be driven exactly like
 * the v2 one. Clinical sub-editors that v2 bridges unchanged are stubbed to tagged divs.
 */
import "../__testSupport__/textEncoderPolyfill";
import React from "react";
import fs from "fs";
import path from "path";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import AssessmentEditorV2 from "../AssessmentEditorV2";
import AssessmentsForm from "../../../../assessmentForm/AssessmentsForm";
import ExaminationSection from "../../../../assessmentForm/ExaminationSection";
import ExaminationPartV2 from "../sections/ExaminationPartV2";
import { ALL_EDITOR_ICON_NAMES } from "../editorIcons";
import {
  BACK_DIALOG,
  CUSTOMISE_DRAWER,
  dateOnBase,
  patientLineOf,
  timeOnBase,
  timePeriodOf,
  visibleSections,
} from "../assessmentEditorHelpers";
import { renderV2 } from "../../../__tests__/testUtils";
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
    if (name === "RichTextEditWrapper") {
      return function RichStub(props) {
        return ReactLib.createElement(
          "div",
          { "data-remote": "RichTextEditWrapper", "data-title": props.title || "" },
          props.children || null,
          props.renderBody ? props.renderBody() : null,
          ReactLib.createElement("button", { type: "button", onClick: () => props.onErase?.() }, `erase ${props.title || "item"}`),
        );
      };
    }
    return base.createRemoteComponent(name);
  };
  return { ...base, createRemoteComponent: make };
});

jest.mock("axios", () => jest.requireActual("axios/dist/node/axios.cjs"));
jest.mock("html2pdf.js", () => ({ __esModule: true, default: () => ({}) }));
jest.mock("../../../../../../firebase.js", () => ({ __esModule: true, app: {}, db: {}, storage: {} }));

jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useNavigate: () => mockNavigate,
}));

jest.mock("antd", () => {
  const actual = jest.requireActual("antd");
  return { ...actual, message: { success: jest.fn(), warning: jest.fn(), error: jest.fn(), open: jest.fn(), destroy: jest.fn() } };
});

/* CRA's Jest config resets jest.fn implementations before every test (resetMocks), so the
   redux mocks below are plain functions that record their calls on globalThis.__aaCalls. */
jest.mock("../../../../../../redux/ipd/assessmentsFormSlice", () => {
  const actual = jest.requireActual("../../../../../../redux/ipd/assessmentsFormSlice");
  const thunk = (name, result = {}) => (args) => {
    (globalThis.__aaCalls[name] = globalThis.__aaCalls[name] || []).push(args);
    return () => Promise.resolve({ type: `${name}/fulfilled`, meta: { arg: args, requestStatus: "fulfilled" }, payload: result });
  };
  return {
    __esModule: true,
    ...actual,
    getAssessmentsData: thunk("getAssessmentsData", { assessment: {} }),
    updateAssessmentsData: thunk("updateAssessmentsData", {}),
    getLastPrescriptionDate: thunk("getLastPrescriptionDate", null),
    lastPrescriptionData: thunk("lastPrescriptionData", {}),
  };
});

jest.mock("../../../../../../redux/ipd/ipdSlice", () => {
  const plain = (name) => (args) => {
    (globalThis.__aaCalls[name] = globalThis.__aaCalls[name] || []).push(args);
    return { type: `ipd/${name}`, payload: args };
  };
  return { __esModule: true, getCustomization: plain("getCustomization"), updateCustomization: plain("updateCustomization") };
});

function mockPlainModule(names) {
  const out = { __esModule: true };
  names.forEach((name) => {
    out[name] = (args) => ({ type: `mock/${name}`, payload: args });
  });
  return out;
}
jest.mock("../../../../../../redux/medicationSlice", () => mockPlainModule(["getAllDoses", "getMedicationTemplates"]));
jest.mock("../../../../../../redux/examinationSlice", () => mockPlainModule(["getExaminationTemplates"]));
jest.mock("../../../../../../redux/diagnosisSlice", () => mockPlainModule(["getDiagnosisTemplates"]));
jest.mock("../../../../../../redux/symptomsSlice", () => mockPlainModule(["getSymptomsTemplates"]));
jest.mock("../../../../../../redux/investigationSlice", () => mockPlainModule(["getInvestigationTemplates"]));
jest.mock("../../../../../../redux/adviceSlice", () => mockPlainModule(["getAdviceTemplates"]));
jest.mock("../../../../../../redux/medicalhistorySlice", () => mockPlainModule(["listSectionwithTag"]));
jest.mock("../../../../../../redux/ipd/consultantNotesSlice", () => mockPlainModule(["placeZydusIpdOrderMedicineAndInvestigation"]));
jest.mock("../../../../../../redux/ipd/inPatientsSlice", () => mockPlainModule(["fetchFilters"]));
jest.mock("../../../../../../redux/ipd/tempaltesSlice", () => ({
  __esModule: true,
  getTemplatesByModuleName: (args) => ({ type: "mock/getTemplatesByModuleName", payload: args }),
  updateTemplate: (args) => ({ type: "mock/updateTemplate", payload: args }),
  deleteTemplate: (args) => ({ type: "mock/deleteTemplate", payload: args }),
  makeSelectTemplatesByModule: () => () => [],
  selectTemplatesLoading: () => false,
}));

jest.mock("../../../../../../hooks/useIpdCustomModules", () => {
  const noop = () => {};
  return {
    __esModule: true,
    default: () => ({
      customModuleContents: [],
      isCustomModuleSection: (data) => Boolean(data?.isCustom),
      renderCustomModuleSection: (data) => require("react").createElement("div", { "data-testid": `custom-${data.id}` }, data.title),
      renderCustomModulesFooter: () => require("react").createElement("div", { "data-testid": "custom-footer" }, "Add Custom Module"),
      hydrateFromSavedModules: noop,
      serializeCustomModules: (c) => c,
      handleCustomModuleRenamed: noop,
      handleCustomModuleDeleted: noop,
      defaultCustomModulesForCustomization: [],
      sanitizeModelData: (d) => d,
    }),
  };
});
jest.mock("../../../../../../hooks/useVoiceAiRecordingComplete", () => {
  const submit = () => {};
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
jest.mock("../../../../doctorAgent/stores/patientContext", () => ({ __esModule: true, default: (select) => select({ copyTrigger: 0 }) }));
jest.mock("../../../../components/voiceNotes/ipdVoiceNotesUtils", () => ({
  __esModule: true,
  ...jest.requireActual("../../../../components/voiceNotes/ipdVoiceNotesUtils"),
  parseIpdVoiceRxResponse: (r) => r,
}));

function mockStub(testId) {
  return {
    __esModule: true,
    default: ({ sectionData }) => require("react").createElement("div", { "data-testid": testId }, sectionData?.title || testId),
  };
}
jest.mock("../../../../assessmentForm/ChiefComplaint", () => mockStub("bridge-presentingComplaints"));
jest.mock("../../../../assessmentForm/HistoryOfPresentIllness", () => mockStub("bridge-historyPresentIllness"));
jest.mock("../../../../assessmentForm/CurrentMedications", () => mockStub("bridge-currentMedications"));
jest.mock("../../../../assessmentForm/LabResults", () => mockStub("bridge-investigations"));
jest.mock("../../../../assessmentForm/PastMedicalHistory", () => mockStub("bridge-pastMedicalHistory"));
jest.mock("../../../../assessmentForm/GynecHistory", () => mockStub("bridge-gynecHistory"));
jest.mock("../../../../assessmentForm/ObstetricHistory", () => mockStub("bridge-obstetricHistory"));
jest.mock("../../../../dischargeSummary/components/ProvisionalDiagnosis", () => mockStub("bridge-provisionalDiagnosis"));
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
  default: ({ onClose }) => require("react").createElement("button", { type: "button", onClick: onClose }, "snaprx panel"),
}));
jest.mock("../../../../../../components/BackConfirmationModal.js", () => ({ __esModule: true, default: () => null }));
jest.mock("../../../../../vaccination/components/Loader.js", () => ({ __esModule: true, default: () => null }));
jest.mock("../../../../snapRx/SnapRx", () => ({ __esModule: true, default: () => null }));
jest.mock("../../../../otNotes/components/FilledByCards", () => ({ __esModule: true, default: () => null }));

/* ---- Fixtures ------------------------------------------------------------------------------ */

const IPD_LOCALE = jest.requireActual("../../../../../../utils/locale").IPD;
const STRUCTURE = IPD_LOCALE.DEFAULT_ASSESSMENTS_FORM_STRUCTURE;

const patientDetails = {
  admissionId: "ADM-1",
  patient_unique_id: "U1",
  doctor: { id: "DOC-1" },
  details: { id: "PAT-1", name: "Asha Rao", gender: "Female", age: 18 },
};
const patient_data = { pm_fullname: "Asha Rao", pm_gender: "F", patient_unique_id: "U1" };
const richText = (text) => [{ type: "paragraph", children: [{ text }] }];

const baseState = (assessmentOver = {}, ipdOver = {}) => ({
  assessment: {
    assessmentId: "AS-9",
    assessmentsData: { date: "2026-12-04T08:30:15.250Z", time: "2026-12-04T08:30:15.250Z" },
    assessmentsFilledByData: { createdByName: "Dr. Meera Iyer", createdByRole: "Doctor", updates: [] },
    topInformant: "Mother",
    chiefComplaint: richText("Fever for two days"),
    historyOfPresentIllness: richText("Gradual onset"),
    labResults: [],
    gynecHistoryData: {},
    lastPrescriptionDate: {},
    lastPrescriptionDataForAssessment: {},
    vitalsData: { pulse: "88", bloodPressure: "120/80" },
    physicalExaminationBasicData: { pallor: { title: "Absent", value: 2, notes: [] } },
    physicalExaminationOthersData: [],
    physicalExaminationProvisionalDiagnosisData: [],
    functionalAssessmentData: { bedActivity: "Independent" },
    referredDocForReview: "Dr. Rao",
    treatmentPlanData: { immediateManagement: richText("IV fluids") },
    additionalNotesData: {},
    ...assessmentOver,
  },
  prescription: { medicationData: [], medicalHistoryData: [] },
  obstetric: { obstetricDetails: {} },
  dischargeSummary: { dischargeSummaryData: { diagnosisAndSurgery: { provisionalDiagnosis: [] } } },
  ipd: { customization: { assessments: STRUCTURE }, ...ipdOver },
  doctors: { profile: { um_name: "Dr. Meera Iyer" } },
  inPatients: { filters: {} },
  medicalhistory: { defaultList: [] },
});

const routeState = (over = {}) => ({ patient_data, patientDetails, fromTab: "assessment", isEditable: true, ...over });

const actionLog = { __log: (state = [], action) => [...state, action] };
const ROUTE = "/ipd/patient-details/assessment-form";

const renderEditor = (opts = {}) =>
  renderV2(<AssessmentEditorV2 />, {
    route: ROUTE,
    state: routeState(opts.state),
    preloadedState: baseState(opts.assessment, opts.ipd),
    reducers: actionLog,
    ipdUi: "v2",
  });

beforeAll(() => {
  window.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView = jest.fn();
});

beforeEach(() => {
  globalThis.__aaCalls = {};
});

const callsOf = (name) => globalThis.__aaCalls[name] || [];

/** The EditorShell DS Header (the form header, not the section card headers). */
const formHeader = () => document.querySelector('[data-ipd-v2="assessment-editor"] > header');

const logged = (store, type) => store.getState().__log.filter((a) => a.type === type);

/* ---- Parity -------------------------------------------------------------------------------- */

describe("AssessmentEditorV2 parity", () => {
  test("renders the v2 surface with title, patient, Customise, Back and Save", () => {
    renderEditor();
    expect(document.querySelector('[data-ipd-v2="assessment-editor"]')).toBeInTheDocument();
    const header = formHeader();
    expect(within(header).getByText("Admission Assessment")).toBeInTheDocument();
    expect(within(header).getByText("Asha Rao (F, 18Y)")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Customise/ }).length).toBeGreaterThan(0);
    expect(within(header).getByRole("button", { name: "Go back" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
    expect(document.querySelector('[data-remote="LayoutWithMenu"]')).toBeNull();
  });

  test("the header carries Customise then the primary Save last; no bottom action bar", () => {
    renderEditor();
    const header = formHeader();
    const save = within(header).getByRole("button", { name: "Save" });
    expect(save).toHaveAttribute("data-theme", "primary");
    expect(save).not.toBeDisabled();
    const headerButtons = within(header)
      .getAllByRole("button")
      .filter((btn) => btn.closest(".actionsWide"));
    expect(headerButtons.map((btn) => btn.getAttribute("aria-label") || btn.textContent)).toEqual(["Customise", "Save"]);
    expect(screen.getAllByRole("button", { name: "Save" })).toHaveLength(1);
  });

  test("Save in the header drives the shared controller save", async () => {
    renderEditor();
    await act(async () => {
      fireEvent.click(within(formHeader()).getByRole("button", { name: "Save" }));
    });
    await waitFor(() => expect(callsOf("updateAssessmentsData").length).toBe(1));
  });

  test("every legacy section shows in order with its title and a rail item", () => {
    renderEditor();
    const titles = visibleSections(STRUCTURE).map((s) => s.title);
    const nav = screen.getByRole("navigation", { name: "Form sections" });
    expect(within(nav).getAllByRole("button").map((btn) => btn.textContent)).toEqual(titles);
    const order = visibleSections(STRUCTURE).map((s) => s.id);
    const rendered = Array.from(document.querySelectorAll("[data-aa-section]")).map((n) => n.getAttribute("data-aa-section"));
    expect(rendered).toEqual(order);
  });

  test("Basic Info keeps every child: Informant field and every clinical sub-editor", () => {
    renderEditor();
    const informant = screen.getByTestId("aa-top-informant");
    expect(informant).toHaveValue("Mother");
    const children = STRUCTURE.find((section) => section.id === "basicInfo").children.map((child) => child.id);
    expect(children).not.toContain("historyPresentIllness"); // not in the default structure
    [
      "presentingComplaints",
      "currentMedications",
      "investigations",
      "pastMedicalHistory",
      "obstetricHistory",
      "gynecHistory",
    ].forEach((id) => expect(screen.getByTestId(`bridge-${id}`)).toBeInTheDocument());
  });

  test("Physical Examination: vitals fields, every finding choice, Others editor", () => {
    renderEditor();
    const vitals = STRUCTURE.find((s) => s.id === "physicalExamination").children.find((c) => c.id === "vitals").children;
    vitals.forEach((v) => expect(screen.getByTestId(`aa-vital-${v.id}`)).toBeInTheDocument());
    expect(screen.getByTestId("aa-vital-pulse")).toHaveValue("88");
    const findings = STRUCTURE.find((s) => s.id === "physicalExamination").children.find((c) => c.id === "examinations").children;
    findings.forEach((f) => expect(screen.getByTestId(`examination-radio-${f.id}`)).toBeInTheDocument());
    const pallor = within(screen.getByTestId("examination-radio-pallor"));
    expect(pallor.getByRole("radio", { name: "Absent" })).toHaveAttribute("aria-checked", "true");
    expect(document.querySelector('[data-remote="RichTextEditWrapper"][data-title="Others"]')).toBeInTheDocument();
  });

  test("Functional Assessment: one choice per item, referral field, Others editor", () => {
    renderEditor();
    const items = STRUCTURE.find((s) => s.id === "functionalAssessment").children.find((c) => c.id === "assessment").children;
    const group = screen.getByTestId("aa-functional-assessment");
    items.forEach((item) => expect(within(group).getByText(item.title)).toBeInTheDocument());
    expect(within(group).getAllByRole("radio", { name: "Independent" })[0]).toHaveAttribute("aria-checked", "true");
    expect(screen.getByTestId("aa-referred-to-physiotherapy")).toHaveValue("Dr. Rao");
  });

  test("Provisional Diagnosis, Treatment Plan and Additional Notes keep their editors", () => {
    renderEditor();
    expect(screen.getByTestId("bridge-provisionalDiagnosis")).toBeInTheDocument();
    ["Immediate Management", "Desired Outcome", "Preventive Actions", "Special Instructions", "Discharge Criteria"].forEach((title) =>
      expect(document.querySelector(`[data-remote="RichTextEditWrapper"][data-title="${title}"]`)).toBeInTheDocument(),
    );
    // Monitoring Plan rendered nothing in legacy; it still renders nothing.
    expect(document.querySelector('[data-remote="RichTextEditWrapper"][data-title="Monitoring Plan"]')).toBeNull();
  });

  test("filled-by strip: author, role, date, time and the derived (read-only) time period", () => {
    renderEditor();
    const strip = document.querySelector('[data-kit="info-strip"]');
    expect(strip).toBeInTheDocument();
    // The strip sits in the shell, outside the section cards.
    expect(strip.closest("[data-aa-section]")).toBeNull();
    expect(within(strip).getByText("Dr. Meera Iyer")).toBeInTheDocument();
    expect(within(strip).getByText("Doctor")).toBeInTheDocument();
    expect(within(strip).getByText("Date")).toBeInTheDocument();
    expect(within(strip).getByText("Time")).toBeInTheDocument();
    const period = timePeriodOf(new Date("2026-12-04T08:30:15.250Z"));
    expect(within(strip).getByText(period)).toBeInTheDocument();
    // Legacy FilledByCard derived the period; it shows as the period dropdown, disabled.
    const periodControl = within(strip).getByRole("button", { name: "Time period" });
    expect(periodControl).toBeDisabled();
  });

  test("sections hidden in Customise Your Form stay hidden", () => {
    const hidden = STRUCTURE.map((s) => (s.id === "treatmentPlan" ? { ...s, enabled: false } : s));
    renderEditor({ ipd: { customization: { assessments: hidden } } });
    expect(document.querySelector('[data-aa-section="treatmentPlan"]')).toBeNull();
    expect(document.querySelector('[data-aa-section="additionalNotes"]')).toBeInTheDocument();
  });

  test("custom modules and the custom module footer render through the shared hook", () => {
    const withCustom = [...STRUCTURE, { id: "cm-1", title: "Wound Care", isCustom: true, enabled: true }];
    renderEditor({ ipd: { customization: { assessments: withCustom } } });
    expect(screen.getByTestId("custom-cm-1")).toHaveTextContent("Wound Care");
    expect(screen.getByTestId("custom-footer")).toBeInTheDocument();
  });

  test("read-only router state falls back to the legacy read view", () => {
    renderEditor({ state: { isEditable: false } });
    expect(document.querySelector('[data-ipd-v2="assessment-editor"]')).toBeNull();
  });

  test("Voice AI launcher opens the voice and Snap Rx panels and closes them", () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Voice AI" }));
    fireEvent.click(screen.getByRole("button", { name: "voice panel" }));
    fireEvent.click(screen.getByRole("button", { name: "Snap Rx" }));
    expect(screen.getByRole("button", { name: "snaprx panel" })).toBeInTheDocument();
  });
});

/* ---- Behaviour through the shared controllers ----------------------------------------------- */

describe("AssessmentEditorV2 field glue (same actions as the legacy controls)", () => {
  test("Informant and referral fields dispatch the typed string", () => {
    const { store } = renderEditor();
    fireEvent.change(screen.getByTestId("aa-top-informant"), { target: { value: "Father" } });
    expect(logged(store, "assessment/setTopInformant").pop().payload).toBe("Father");
    fireEvent.change(screen.getByTestId("aa-referred-to-physiotherapy"), { target: { value: "Dr. Shah" } });
    expect(logged(store, "assessment/setReferredDocForReview").pop().payload).toBe("Dr. Shah");
  });

  test("a vital change goes through handleVitalsValue with the typed string", () => {
    const { store } = renderEditor();
    fireEvent.change(screen.getByTestId("aa-vital-temperature"), { target: { value: "99.1" } });
    expect(logged(store, "assessment/setVitalsData").pop().payload).toEqual({ pulse: "88", bloodPressure: "120/80", temperature: "99.1" });
  });

  test("a finding choice stores { value, title } exactly as the antd radio did", () => {
    const { store } = renderEditor();
    fireEvent.click(within(screen.getByTestId("examination-radio-clubbing")).getByRole("radio", { name: "Present" }));
    const payload = logged(store, "assessment/setPhysicalExaminationBasicData").pop().payload;
    expect(payload.clubbing).toEqual({ value: 1, title: "Present" });
    expect(payload.pallor).toEqual({ title: "Absent", value: 2, notes: [] });
  });

  test("a functional choice stores the option label exactly as the antd radio did", () => {
    const { store } = renderEditor();
    const group = screen.getByTestId("aa-functional-assessment");
    fireEvent.click(within(group).getAllByRole("radio", { name: "Needs Assistance" })[1]);
    expect(logged(store, "assessment/setFunctionalAssessmentData").pop().payload).toEqual({
      bedActivity: "Independent",
      sitting: "Needs Assistance",
    });
  });

  test("Clear on General Examination empties the findings, as legacy", () => {
    const { store } = renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "erase General Examination" }));
    expect(logged(store, "assessment/setPhysicalExaminationBasicData").pop().payload).toEqual({});
  });
});

/* ---- Save payload identity ------------------------------------------------------------------ */

describe("save payload identity (legacy view vs v2 view)", () => {
  const saveArgs = async (ui, buttonName) => {
    const view = renderV2(ui, { route: ROUTE, state: routeState(), preloadedState: baseState(), reducers: actionLog, ipdUi: "v2" });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: buttonName }));
    });
    await waitFor(() => expect(callsOf("updateAssessmentsData").length).toBe(1));
    const args = JSON.parse(JSON.stringify(callsOf("updateAssessmentsData")[0]));
    const nav = mockNavigate.mock.calls.slice();
    const toast = message.success.mock.calls.map((c) => c[0]?.content?.props?.children?.props?.children);
    view.unmount();
    globalThis.__aaCalls = {};
    mockNavigate.mockClear();
    message.success.mockClear();
    return { args, nav, toast };
  };

  test("Save sends the same payload, navigation and toast from both views", async () => {
    const legacy = await saveArgs(<AssessmentsForm />, "legacy Save");
    const v2 = await saveArgs(<AssessmentEditorV2 />, "Save");
    expect(v2.args).toEqual(legacy.args);
    expect(v2.args.patientId).toBe("PAT-1");
    expect(v2.args._id).toBe("AS-9");
    expect(v2.args.data.basicInfo.topInformant).toBe("Mother");
    expect(v2.nav).toEqual(legacy.nav);
    expect(v2.toast).toEqual(["Admission Assessment Form Saved Successfully"]);
  });
});

/* ---- Customise, back, keyboard, helpers, icons --------------------------------------------- */

describe("customise drawer and back confirmation", () => {
  test("Customise opens the drawer with the legacy title and actions; Save stores the model", () => {
    renderEditor();
    fireEvent.click(screen.getAllByRole("button", { name: /Customise/ })[0]);
    expect(screen.getByText(CUSTOMISE_DRAWER.title)).toBeInTheDocument();
    expect(screen.getByTestId("aa-customise-body")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: CUSTOMISE_DRAWER.defaultLabel })).toBeInTheDocument();
    const drawerSave = screen
      .getAllByRole("button", { name: CUSTOMISE_DRAWER.saveLabel })
      .find((btn) => btn.closest('[data-ipd-v2="assessment-editor-customise-header"]'));
    fireEvent.click(drawerSave);
    expect(callsOf("updateCustomization").pop()).toEqual({ doctorId: "DOC-1", customization: { assessments: STRUCTURE } });
  });

  test("Back asks with the legacy copy", () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Go back" }));
    expect(screen.getByText(BACK_DIALOG.title)).toBeInTheDocument();
    expect(screen.getByText(BACK_DIALOG.description)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: BACK_DIALOG.confirmLabel })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: BACK_DIALOG.cancelLabel })).toBeInTheDocument();
  });
});

describe("keyboard", () => {
  test("Enter in the Informant field moves focus to the next field", () => {
    renderEditor();
    const informant = screen.getByTestId("aa-top-informant");
    informant.getClientRects = () => [{ width: 10, height: 10 }];
    document.querySelectorAll("input").forEach((el) => {
      el.getClientRects = () => [{ width: 10, height: 10 }];
    });
    informant.focus();
    fireEvent.keyDown(informant, { key: "Enter" });
    expect(document.activeElement).not.toBe(informant);
    expect(document.activeElement.tagName.toLowerCase()).toBe("input");
  });

  test("bridged rich text editors are opted out of Enter-to-advance", () => {
    renderEditor();
    document.querySelectorAll('[data-aa-bridge]').forEach((frame) => expect(frame).toHaveAttribute("data-field-flow", "off"));
  });
});

describe("helpers", () => {
  test("timePeriodOf follows the FilledByCard rule", () => {
    expect(timePeriodOf("04:00")).toBe("Morning");
    expect(timePeriodOf("11:59")).toBe("Morning");
    expect(timePeriodOf("12:00")).toBe("Afternoon");
    expect(timePeriodOf("17:00")).toBe("Evening");
    expect(timePeriodOf("21:00")).toBe("Night");
    expect(timePeriodOf("03:59")).toBe("Night");
  });

  test("dateOnBase keeps the time of day; timeOnBase keeps date, seconds and ms", () => {
    const base = new Date(2026, 11, 4, 8, 30, 15, 250);
    const d = dateOnBase(new Date(2026, 11, 6), base).toDate();
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds()]).toEqual([2026, 11, 6, 8, 30, 15, 250]);
    const t = timeOnBase("14:05", base).toDate();
    expect([t.getDate(), t.getHours(), t.getMinutes(), t.getSeconds(), t.getMilliseconds()]).toEqual([4, 14, 5, 15, 250]);
    expect(dateOnBase(null, base)).toBeNull();
    expect(timeOnBase("", base)).toBeNull();
  });

  test("patientLineOf formats Name (F, 18Y)", () => {
    expect(patientLineOf(patientDetails, patient_data)).toBe("Asha Rao (F, 18Y)");
    expect(patientLineOf({}, {})).toBeNull();
  });

  test("visibleSections mirrors LayoutWithMenu (disabled sections and children dropped)", () => {
    const items = [
      { id: "a", enabled: true, children: [{ id: "x", enabled: false }] },
      { id: "b", enabled: false },
      { id: "c", children: [{ id: "y" }, { id: "z", enabled: false }] },
    ];
    expect(visibleSections(items)).toEqual([{ id: "c", children: [{ id: "y" }] }]);
  });
});

describe("icons and copy", () => {
  const installedIcons = () => {
    const bundle = fs.readFileSync(path.resolve(process.cwd(), "node_modules/@dhspl-tatvacare/tesseract-ui/dist/tesseract-ui.js"), "utf8");
    return bundle;
  };

  test("every literal editor icon exists in the installed library", () => {
    const bundle = installedIcons();
    ALL_EDITOR_ICON_NAMES.forEach((name) => expect(bundle.includes(`"${name}"`)).toBe(true));
  });

  test("icon-only controls have accessible names", () => {
    renderEditor();
    document.querySelectorAll("[data-v2-action-icon]").forEach((btn) => expect(btn.getAttribute("aria-label")).toBeTruthy());
  });

  test("no em dash in the rendered v2 editor", () => {
    renderEditor();
    expect(document.querySelector('[data-ipd-v2="assessment-editor"]').textContent).not.toMatch(/—/);
  });
});

/* Last on purpose: the legacy antd Radio leaves injected styles that jsdom's selector engine
   trips over in later role queries. */
describe("General Examination: legacy view and v2 part share the extracted controller", () => {
  const examConfig = STRUCTURE.find((s) => s.id === "physicalExamination").children.find((c) => c.id === "examinations");
  const pick = (ui, choose) => {
    const { store, unmount } = renderV2(ui, { route: ROUTE, state: routeState(), preloadedState: baseState(), reducers: actionLog });
    choose();
    const payloads = logged(store, "assessment/setPhysicalExaminationBasicData").map((a) => a.payload);
    unmount();
    return payloads;
  };

  test("picking Present for Clubbing stores the same object from both views", () => {
    const legacy = pick(<ExaminationSection sectionData={examConfig} patientDetails={patientDetails} />, () =>
      fireEvent.click(within(screen.getByTestId("examination-radio-clubbing")).getByLabelText("Present")),
    );
    const v2 = pick(<ExaminationPartV2 sectionData={examConfig} patientDetails={patientDetails} />, () =>
      fireEvent.click(within(screen.getByTestId("examination-radio-clubbing")).getByRole("radio", { name: "Present" })),
    );
    expect(legacy.length).toBe(1);
    expect(v2).toEqual(legacy);
  });

  test("Clear sends the same empty object from both views", () => {
    const legacy = pick(<ExaminationSection sectionData={examConfig} patientDetails={patientDetails} />, () =>
      fireEvent.click(screen.getByRole("button", { name: "erase General Examination" })),
    );
    const v2 = pick(<ExaminationPartV2 sectionData={examConfig} patientDetails={patientDetails} />, () =>
      fireEvent.click(screen.getByRole("button", { name: "erase General Examination" })),
    );
    expect(legacy).toEqual([{}]);
    expect(v2).toEqual(legacy);
  });
});
