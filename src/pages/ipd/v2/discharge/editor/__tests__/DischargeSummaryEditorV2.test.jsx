/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-node-access, testing-library/no-unnecessary-act -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/* global globalThis */
/**
 * Discharge Summary editor (v2) tests: parity with the legacy editor (DischargeSummary.jsx and
 * its section components at HEAD), save payload identity (legacy view vs v2 view, same
 * controller, plus a fixture of the request), the draft-revision save path, field glue (the
 * same redux actions with the same arguments the antd controls produced), gates (legal hold,
 * loading), keyboard flow and icons.
 *
 * Remote shared_ui components are stubbed. The legacy remote LayoutWithMenu stub exposes
 * mainCta.handler as a button so the legacy save is driven exactly like the v2 one. Clinical
 * parts that v2 bridges unchanged are stubbed to tagged divs.
 */
import "../__testSupport__/textEncoderPolyfill";
import React from "react";
import fs from "fs";
import path from "path";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import DischargeSummaryEditorV2 from "../DischargeSummaryEditorV2";
import DischargeSummary from "../../../../dischargeSummary/DischargeSummary";
import { ALL_EDITOR_ICON_NAMES } from "../editorIcons";
import {
  BACK_DIALOG,
  CUSTOMISE_DRAWER,
  CUSTOMISE_LABEL,
  EDITOR_TITLE,
  LABELS,
  LINKED_DRAWER,
  antdDateString,
  doctorOptionsArg,
  filledByOf,
  patientLineOf,
  visibleSections,
} from "../dischargeEditorV2Helpers";
import { formatDateTime12 } from "../../../kit";
import { normalizeDate } from "../../../../dischargeSummary/utils/dischargeEditorHelpers";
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
          props.renderBody ? props.renderBody() : null,
          ReactLib.createElement("button", { type: "button", onClick: () => props.onErase?.() }, `erase ${props.title || "item"}`),
        );
      };
    }
    if (name === "CollapsibleWrapper") {
      return function CollapsibleStub(props) {
        return ReactLib.createElement("div", { "data-remote": "CollapsibleWrapper", "data-title": props.title || "" }, props.children);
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

jest.mock("../../../../../../utils/utils", () => {
  const actual = jest.requireActual("../../../../../../utils/utils");
  return {
    __esModule: true,
    ...actual,
    isMaheIpd: () => Boolean(globalThis.__dsMahe),
    isGenxIntegratedIpdHospital: () => false,
    errorMessage: () => {},
  };
});
jest.mock("../../../../../../utils/genxToken", () => ({ __esModule: true, getGenxAccessToken: () => globalThis.__dsGenxToken || null }));
jest.mock("../../../../../../api/services/ipd/ApiDischargeSummary", () => ({
  __esModule: true,
  default: { getMrdLegalHold: () => Promise.resolve({ legalHold: Boolean(globalThis.__dsLegalHold) }) },
}));

/* CRA's Jest config resets jest.fn implementations before every test (resetMocks), so the redux
   mocks below are plain functions that record their calls on globalThis.__dsCalls. */
jest.mock("../../../../../../redux/ipd/dischargeSummarySlice", () => {
  const actual = jest.requireActual("../../../../../../redux/ipd/dischargeSummarySlice");
  const record = (name, args) => {
    (globalThis.__dsCalls[name] = globalThis.__dsCalls[name] || []).push(args);
  };
  const thunk = (name, result) => (args) => {
    record(name, args);
    const outcome = typeof result === "function" ? result() : result;
    const action = { type: `${name}/fulfilled`, meta: { arg: args, requestStatus: "fulfilled" }, payload: outcome };
    const promise = Promise.resolve(action);
    return () => Object.assign(promise, { unwrap: () => Promise.resolve(outcome) });
  };
  const plain = (name) => (args) => {
    record(name, args);
    return { type: `ds/${name}`, payload: args };
  };
  return {
    __esModule: true,
    ...actual,
    getDischargeSummaryData: thunk("getDischargeSummaryData", null),
    updateDischargeSummaryData: thunk("updateDischargeSummaryData", () => globalThis.__dsSaveResult || {}),
    updateDraftRevision: thunk("updateDraftRevision", {}),
    resetActualDischargeSummaryData: plain("resetActualDischargeSummaryData"),
    resetDischargeSummaryData: plain("resetDischargeSummaryData"),
    resetDischargeSummaryForm: plain("resetDischargeSummaryForm"),
    setSurgeriesPerformed: plain("setSurgeriesPerformed"),
    setDischargeSummaryDataViaPatch: plain("setDischargeSummaryDataViaPatch"),
    setDischargeDate: plain("setDischargeDate"),
    setFollowUps: plain("setFollowUps"),
    addFollowUp: plain("addFollowUp"),
    updateFollowUp: plain("updateFollowUp"),
    removeFollowUp: plain("removeFollowUp"),
    setFinalDiagnosis: plain("setFinalDiagnosis"),
    setProvisionalDiagnosis: plain("setProvisionalDiagnosis"),
    setPatientCondition: plain("setPatientCondition"),
    setDiet: plain("setDiet"),
    setPhysicalActivities: plain("setPhysicalActivities"),
    setDischargeSummaryData: plain("setDischargeSummaryData"),
    setCourseInHospital: plain("setCourseInHospital"),
    setChronologicalSummary: plain("setChronologicalSummary"),
  };
});

jest.mock("../../../../../../redux/ipd/assessmentsFormSlice", () => {
  const actual = jest.requireActual("../../../../../../redux/ipd/assessmentsFormSlice");
  const thunk = (name) => (args) => {
    (globalThis.__dsCalls[name] = globalThis.__dsCalls[name] || []).push(args);
    return () => Promise.resolve({ type: `${name}/fulfilled`, payload: null });
  };
  return { __esModule: true, ...actual, getLastPrescriptionDate: thunk("getLastPrescriptionDate"), lastPrescriptionData: thunk("lastPrescriptionData") };
});

jest.mock("../../../../../../redux/ipd/ipdSlice", () => {
  const plain = (name) => (args) => {
    (globalThis.__dsCalls[name] = globalThis.__dsCalls[name] || []).push(args);
    return { type: `ipd/${name}`, payload: args };
  };
  return { __esModule: true, getCustomization: plain("getCustomization"), updateCustomization: plain("updateCustomization") };
});

jest.mock("../../../../../../redux/ipd/otNotesSlice", () => {
  const plain = (name) => (args) => {
    (globalThis.__dsCalls[name] = globalThis.__dsCalls[name] || []).push(args);
    return { type: `ot/${name}`, payload: args };
  };
  return { __esModule: true, getOtNotesData: plain("getOtNotesData"), resetOtNotesForm: plain("resetOtNotesForm") };
});

jest.mock("../../../../../../redux/ipd/inPatientsSlice", () => ({
  __esModule: true,
  fetchFilters: (args) => {
    (globalThis.__dsCalls.fetchFilters = globalThis.__dsCalls.fetchFilters || []).push(args);
    return { type: "mock/fetchFilters", payload: args };
  },
}));
jest.mock("../../../../../../redux/ipd/consultantNotesSlice", () => ({
  __esModule: true,
  placeZydusIpdOrderMedicineAndInvestigation: (args) => ({ type: "mock/placeZydus", payload: args }),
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
    rawTemplates: [1],
    templatesLoading: false,
    handleTemplateSelected: () => {},
    handleAddTemplate: () => {},
    handleUpdateTemplate: () => {},
    handleDeleteTemplate: () => {},
    refreshTemplates: () => {},
  }),
}));
jest.mock("../../../../doctorAgent/stores/patientContext", () => ({ __esModule: true, default: (select) => select({ copyTrigger: 0 }) }));
jest.mock("../../../../components/voiceNotes/ipdVoiceNotesUtils", () => ({ __esModule: true, parseIpdVoiceRxResponse: (r) => r }));

function mockStub(testId) {
  return {
    __esModule: true,
    default: ({ sectionData, children }) =>
      require("react").createElement("div", { "data-testid": testId }, sectionData?.title || testId, children || null),
  };
}
jest.mock("../../../../assessmentForm/ChiefComplaint", () => mockStub("bridge-presentingComplaints"));
jest.mock("../../../../assessmentForm/PastMedicalHistory", () => mockStub("bridge-pastMedicalHistory"));
jest.mock("../../../../assessmentForm/GynecHistory", () => mockStub("bridge-gynecHistory"));
jest.mock("../../../../assessmentForm/ObstetricHistory", () => mockStub("bridge-obstetricHistory"));
jest.mock("../../../../assessmentForm/PhysicalExamination", () => mockStub("bridge-physicalExamination"));
jest.mock("../../../../assessmentForm/FunctionalAssessment", () => mockStub("bridge-functionalAssessment"));
jest.mock("../../../../assessmentForm/Vitals", () => mockStub("bridge-dischargeVitals"));
jest.mock("../../../../assessmentForm/CurrentMedications", () => mockStub("bridge-dischargeMedications"));
jest.mock("../../../../otNotes/OtNotesTimeline", () => mockStub("bridge-otNotesTimeline"));
jest.mock("../../../../components/DiagnosisPickerTable/DiagnosisPickerTable", () => {
  const ReactLib = require("react");
  return { __esModule: true, default: ReactLib.forwardRef(({ itemId }, ref) => ReactLib.createElement("div", { "data-testid": `picker-${itemId}`, ref })) };
});
jest.mock("../../../../../../components/DynamicPickerTable/TreatmentGiven", () => mockStub("bridge-treatmentsGiven"));
jest.mock("../../../../../../components/DynamicPickerTable/DietPickerTable", () => mockStub("bridge-diet"));
jest.mock("../../../../../../components/DynamicPickerTable/PhysicalActivitiesPickerTable", () => mockStub("bridge-physicalActivities"));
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
  default: ({ onClose, schemaKey }) => require("react").createElement("button", { type: "button", onClick: onClose, "data-schema": schemaKey }, "snaprx panel"),
}));
jest.mock("../../../../../../components/BackConfirmationModal.js", () => ({ __esModule: true, default: () => null }));
jest.mock("../../../../../vaccination/components/Loader.js", () => ({
  __esModule: true,
  default: () => require("react").createElement("div", { "data-testid": "legacy-loader" }),
}));
jest.mock("../../../../components/DrawerWrapper/DrawerWrapper.jsx", () => ({ __esModule: true, default: () => null }));

/* ---- Fixtures ------------------------------------------------------------------------------ */

const IPD_LOCALE = jest.requireActual("../../../../../../utils/locale").IPD;
const STRUCTURE = IPD_LOCALE.DEFAULT_DISCHARGE_SUMMARY_FORM_STRUCTURE;
const SLICE_INITIAL = jest.requireActual("../../../../../../redux/ipd/dischargeSummarySlice").initialState;

const patientDetails = {
  admissionId: "ADM-1",
  patient_unique_id: "U1",
  doctor: { id: "DOC-1" },
  details: { id: "PAT-1", name: "Asha Rao", gender: "Female", age: 18 },
};
const patient_data = { pm_fullname: "Asha Rao", pm_gender: "F", patient_unique_id: "U1" };
const richText = (text) => [{ type: "paragraph", children: [{ text }] }];

const DOCTORS = [
  { id: "D1", name: "Dr. Meera Iyer", speciality: "Cardiology" },
  { id: "D2", name: "Dr. Arjun Rao" },
];

const dischargeSummaryData = (over = {}) => ({
  ...SLICE_INITIAL.dischargeSummaryData,
  _id: "DS-7",
  patientInformation: {
    patientName: "Asha Rao",
    age: "18",
    gender: "F",
    contactNumber: "9876543210",
    wardBedNo: "W2 / B14",
    patientId: "PAT-1",
    admissionId: "ADM-1",
    primaryConsultant: { id: "DOC-1", name: "Dr. Meera Iyer", speciality: "Cardiology" },
    address: "",
    dateOfDischarge: "8 Dec 2026",
  },
  diagnosisAndSurgery: { finalDiagnosis: richText("Dengue"), provisionalDiagnosis: [] },
  surgeriesPerformed: [{ procedureName: "Appendectomy", surgeryDate: "2 Dec 2026", otNoteId: "OT-1" }],
  patientCondition: richText("Stable"),
  followUps: [
    { id: "F1", followUpInput: "", date: null, doctor: [], dateOptions: [{ value: "2", unit: "day", label: "2 Days" }, { value: "2", unit: "week", label: "2 Weeks" }, { value: "2", unit: "month", label: "2 Months" }] },
    { id: "F2", followUpInput: "1 Week", date: "15 Dec 2026", doctor: [{ id: "D1", name: "Dr. Meera Iyer", speciality: "Cardiology" }], dateOptions: [] },
  ],
  additionalNotes: richText("Review with reports"),
  ...over,
});

const baseState = ({ ds = {}, dsData = {}, ipd = {} } = {}) => ({
  dischargeSummary: {
    ...SLICE_INITIAL,
    dischargeSummaryData: dischargeSummaryData(dsData),
    actualDischargeSummaryData: { _id: "DS-7", date: "2026-12-04T08:30:15.250Z" },
    currentDischargeSummaryFilledByDetails: { createdByName: "Dr. Meera Iyer", createdByRole: "Consultant", createdAt: "2026-12-04T08:30:15.250Z" },
    ...ds,
  },
  ipd: { customization: { dischargeSummary: STRUCTURE }, ...ipd },
  assessment: { chiefComplaint: richText("Fever"), vitalsData: {}, physicalExaminationBasicData: {}, physicalExaminationOthersData: [], functionalAssessmentData: {} },
  prescription: { medicalHistoryData: [] },
  obstetric: { obstetricDetails: {} },
  otNotes: { otNotesData: [] },
  inPatients: { filters: { doctor: DOCTORS } },
});

const routeState = (over = {}) => ({ patient_data, patientDetails, fromTab: "dischargeSummary", isEditable: true, ...over });
const ROUTE = "/ipd/patient-details/discharge-summary";

const renderWith = (ui, opts = {}) =>
  renderV2(ui, { route: ROUTE, state: routeState(opts.state), preloadedState: baseState(opts), ipdUi: "v2" });
const renderEditor = (opts) => renderWith(<DischargeSummaryEditorV2 />, opts);

beforeAll(() => {
  window.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView = jest.fn();
  window.scrollTo = () => {};
});

beforeEach(() => {
  globalThis.__dsCalls = {};
  globalThis.__dsMahe = false;
  globalThis.__dsGenxToken = null;
  globalThis.__dsLegalHold = false;
  globalThis.__dsSaveResult = {};
  mockNavigate.mockReset();
});

const callsOf = (name) => globalThis.__dsCalls[name] || [];
const section = (id) => document.querySelector(`[data-ds-section="${id}"]`);

/* ---- Parity -------------------------------------------------------------------------------- */

describe("DischargeSummaryEditorV2 parity", () => {
  test("renders the v2 surface with title, patient, filled by, Customise, Back and Save", () => {
    renderEditor();
    const shell = document.querySelector('[data-ipd-v2="discharge-editor"]');
    expect(shell).toBeInTheDocument();
    const header = shell.querySelector("header");
    expect(within(header).getByText(EDITOR_TITLE)).toBeInTheDocument();
    expect(within(header).getByText("Asha Rao (F, 18Y)")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Customise/ }).length).toBeGreaterThan(0);
    expect(within(header).getByRole("button", { name: "Go back" })).toBeInTheDocument();
    expect(within(header).getByRole("button", { name: "Save" })).toBeInTheDocument();
    expect(document.querySelector('[data-remote="LayoutWithMenu"]')).toBeNull();
    expect(screen.getByTestId("global-voice-ai")).toBeInTheDocument();
    expect(screen.getByTestId("custom-footer")).toBeInTheDocument();
  });

  test("the filled-by strip shows the doctor, role and filled-on time (legacy FilledByCard values)", () => {
    renderEditor();
    const filled = screen.getByTestId("ds-filled-by");
    expect(filled.querySelector('[data-kit="info-strip"]')).not.toBeNull();
    expect(within(filled).getByText("Filled By")).toBeInTheDocument();
    expect(within(filled).getByText("Dr. Meera Iyer")).toBeInTheDocument();
    expect(within(filled).getByText("Consultant")).toBeInTheDocument();
    expect(within(filled).getByText(formatDateTime12("2026-12-04T08:30:15.250Z"))).toBeInTheDocument();
    // The strip sits in the EditorShell scroll area, above the first section, not in the header.
    expect(document.querySelector("header").contains(filled)).toBe(false);
  });

  test("the strip says Being Filled By until the record has a created date, and hides without a name", () => {
    renderEditor({ ds: { currentDischargeSummaryFilledByDetails: { createdByName: "Dr. Meera Iyer", createdByRole: "Consultant" } } });
    expect(within(screen.getByTestId("ds-filled-by")).getByText("Being Filled By")).toBeInTheDocument();
    document.body.innerHTML = "";
    renderEditor({ ds: { currentDischargeSummaryFilledByDetails: {} } });
    expect(screen.queryByTestId("ds-filled-by")).toBeNull();
  });

  test("every legacy section shows in order with its title and a rail item", () => {
    renderEditor();
    const sections = visibleSections(STRUCTURE);
    const nav = screen.getByRole("navigation", { name: "Form sections" });
    expect(within(nav).getAllByRole("button").map((b) => b.textContent)).toEqual(sections.map((s) => s.title));
    const rendered = Array.from(document.querySelectorAll("[data-ds-section]")).map((n) => n.getAttribute("data-ds-section"));
    expect(rendered).toEqual(sections.map((s) => s.id));
    sections.forEach((s) => expect(within(section(s.id)).getAllByText(s.title).length).toBeGreaterThan(0));
  });

  test("Patient Information: enabled children with a value, legacy labels, and Date of Discharge", () => {
    renderEditor();
    const box = section("patientInformation");
    ["Patient Name", "Age/Gender", "Contact No", "Ward/ Bed no", "Patient ID", "Admission ID", "Primary Consultant", "Admit Speciality"].forEach((label) =>
      expect(within(box).getByText(label)).toBeInTheDocument(),
    );
    expect(within(box).getByText("18 / F")).toBeInTheDocument();
    expect(within(box).queryByText("Address")).toBeNull(); // empty value: legacy MemberChip hid it
    expect(within(box).getByText(LABELS.dateOfDischarge)).toBeInTheDocument();
  });

  test("Diagnosis & Surgery: final and provisional pickers, surgeries list in legacy text", () => {
    renderEditor();
    const box = section("diagnosisAndSurgery");
    expect(within(box).getByTestId("picker-finalDiagnosis")).toBeInTheDocument();
    expect(within(box).getByTestId("picker-provisionalDiagnosis")).toBeInTheDocument();
    expect(within(box).getByText("Appendectomy (2 Dec 2026)")).toBeInTheDocument();
  });

  test("Surgeries Performed empty hint is the legacy copy", () => {
    renderEditor({ dsData: { surgeriesPerformed: [] } });
    expect(section("diagnosisAndSurgery").textContent).toContain("-No  OT notes  available. Once you  start adding OT notes , the surgery name & date");
  });

  test("Patient History, Course in Hospital, OT Notes, Discharge Notes and Advice keep every part", () => {
    renderEditor();
    ["presentingComplaints", "pastMedicalHistory", "gynecHistory", "obstetricHistory"].forEach((id) => expect(screen.getByTestId(`bridge-${id}`)).toBeInTheDocument());
    expect(within(section("patientHistory")).getByRole("button", { name: LABELS.addEditPresentingComplaints })).toBeInTheDocument();
    expect(within(section("physicalExamination")).getByRole("button", { name: LABELS.addEditPhysicalExamination })).toBeInTheDocument();
    expect(within(section("functionalAssessment")).getByRole("button", { name: "Add/Edit Functional Assessment" })).toBeInTheDocument();
    expect(within(section("courseInHospital")).getByTestId("bridge-treatmentsGiven")).toBeInTheDocument();
    expect(within(section("courseInHospital")).getByText(/^erase Chronological Summary/)).toBeInTheDocument();
    expect(within(section("otNotes")).getByTestId("bridge-otNotesTimeline")).toBeInTheDocument();
    expect(within(section("otNotes")).getByRole("button", { name: LABELS.addNewOtNotes })).toBeInTheDocument();
    expect(within(section("dischargeNotes")).getByTestId("bridge-dischargeVitals")).toBeInTheDocument();
    expect(within(section("dischargeNotes")).getByTestId("bridge-dischargeMedications")).toBeInTheDocument();
    expect(within(section("dischargeNotes")).getByText("erase Patient Condition During Discharge")).toBeInTheDocument();
    const advice = section("dischargeAdvice");
    expect(within(advice).getByTestId("bridge-diet")).toBeInTheDocument();
    expect(within(advice).getByTestId("bridge-physicalActivities")).toBeInTheDocument();
    STRUCTURE.find((s) => s.id === "dischargeAdvice")
      .children.filter((c) => !["diet", "physicalActivities"].includes(c.id))
      .forEach((c) => expect(advice.querySelector(`[data-ds-bridge="${c.id}"]`)).toBeInTheDocument());
  });

  test("Follow Up: one row per follow-up, labels, options, add on the first row, remove on each row", () => {
    renderEditor();
    const box = section("followUp");
    const row1 = within(box).getByTestId("follow-up-row-1");
    const row2 = within(box).getByTestId("follow-up-row-2");
    expect(within(row1).getByText(LABELS.followUp)).toBeInTheDocument();
    expect(within(row1).getByText(LABELS.followUpDoctor)).toBeInTheDocument();
    ["2 Days", "2 Weeks", "2 Months"].forEach((label) => expect(within(row1).getByRole("button", { name: label })).toBeInTheDocument());
    expect(within(row1).getByRole("button", { name: "Add follow-up" })).toBeInTheDocument();
    expect(within(row2).queryByRole("button", { name: "Add follow-up" })).toBeNull();
    expect(within(row1).getByRole("button", { name: "Remove follow-up 1" })).toBeInTheDocument();
    expect(within(row2).getByRole("button", { name: "Remove follow-up 2" })).toBeInTheDocument();
    expect(within(row2).getByText("Tuesday, 15th December 2026")).toBeInTheDocument();
    expect(within(row2).getByRole("button", { name: "Clear follow-up" })).toBeInTheDocument();
    expect(within(box).getByText("erase Additional Notes")).toBeInTheDocument();
  });

  test("a single follow-up row has no Remove (legacy: remove only from two rows)", () => {
    renderEditor({ dsData: { followUps: [dischargeSummaryData().followUps[0]] } });
    expect(within(section("followUp")).queryByRole("button", { name: /Remove follow-up/ })).toBeNull();
  });
});

/* ---- Save payload identity ------------------------------------------------------------------ */

describe("save payload identity", () => {
  const save = async (ui, buttonName) => {
    renderWith(ui);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: buttonName }));
    });
    await waitFor(() => expect(callsOf("updateDischargeSummaryData").length).toBe(1));
    return callsOf("updateDischargeSummaryData")[0];
  };

  test("v2 Save sends exactly what the legacy Save sends, then navigates the same way", async () => {
    const legacyArgs = await save(<DischargeSummary />, "legacy Save");
    const legacyNav = mockNavigate.mock.calls.slice();
    document.body.innerHTML = "";
    globalThis.__dsCalls = {};
    mockNavigate.mockReset();
    const v2Args = await save(<DischargeSummaryEditorV2 />, "Save");
    // reqData stamps `date: new Date()` when it is built; everything else is identical.
    expect(v2Args.data.date).toBeInstanceOf(Date);
    const withoutStamp = (args) => ({ ...args, data: { ...args.data, date: "stamp" } });
    expect(withoutStamp(v2Args)).toEqual(withoutStamp(legacyArgs));
    await waitFor(() => expect(mockNavigate).toHaveBeenCalled());
    expect(mockNavigate.mock.calls).toEqual(legacyNav);
  });

  test("the request fixture: data = reqData, ids from patientDetails, _id from the loaded summary", async () => {
    const args = await save(<DischargeSummaryEditorV2 />, "Save");
    expect(args).toEqual(expect.objectContaining({ patientId: "PAT-1", admissionId: "ADM-1", _id: "DS-7" }));
    expect(args.data.followUp).toEqual(dischargeSummaryData().followUps.map((f) => expect.objectContaining({ id: f.id })));
    expect(mockNavigate).toHaveBeenCalledWith("/ipd/patient-details", {
      state: { isEditable: false, patient_data, patientDetails, fromTab: "dischargeSummary", activeTab: "dischargeSummary" },
      replace: true,
    });
  });

  test("a server validation error keeps the legacy toast text and does not navigate", async () => {
    globalThis.__dsSaveResult = { error: true, message: "followUps must be an array" };
    await save(<DischargeSummaryEditorV2 />, "Save");
    expect(message.warning).toHaveBeenCalledWith("Please fill all the fields before saving");
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  test("an active draft revision (MAHE) saves through updateDraftRevision with the legacy toast", async () => {
    globalThis.__dsMahe = true;
    renderEditor({ ds: { versionsMeta: { ...SLICE_INITIAL.versionsMeta, draft: { id: "R2" } } } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
    });
    await waitFor(() => expect(callsOf("updateDraftRevision").length).toBe(1));
    expect(callsOf("updateDischargeSummaryData")).toEqual([]);
    expect(callsOf("updateDraftRevision")[0]).toEqual(expect.objectContaining({ patientId: "PAT-1", admissionId: "ADM-1" }));
    await waitFor(() => expect(message.success).toHaveBeenCalledWith("New version draft saved"));
  });
});

/* ---- Field glue: same actions, same arguments as the antd controls ------------------------- */

describe("field glue", () => {
  test("follow-up quick option, add, remove and clear call the legacy handlers", () => {
    renderEditor();
    const row1 = screen.getByTestId("follow-up-row-1");
    fireEvent.click(within(row1).getByRole("button", { name: "2 Weeks" }));
    const update = callsOf("updateFollowUp")[0];
    expect(update.id).toBe("F1");
    expect(update.updates.followUpInput).toBe("2 Weeks");
    expect(update.updates.dateOptions).toEqual([]);
    expect(update.updates.date).toMatch(/^\d{1,2} [A-Z][a-z]{2} \d{4}$/);

    fireEvent.click(within(row1).getByRole("button", { name: "Add follow-up" }));
    expect(callsOf("addFollowUp")[0]).toEqual(expect.objectContaining({ followUpInput: "", date: null, doctor: [] }));

    fireEvent.click(within(row1).getByRole("button", { name: "Remove follow-up 1" }));
    expect(callsOf("removeFollowUp")[0]).toBe("F1");

    fireEvent.click(within(screen.getByTestId("follow-up-row-2")).getByRole("button", { name: "Clear follow-up" }));
    expect(callsOf("updateFollowUp")[1]).toEqual({
      id: "F2",
      updates: {
        followUpInput: "",
        date: null,
        dateOptions: [
          { value: "2", unit: "day", label: "2 Days" },
          { value: "2", unit: "week", label: "2 Weeks" },
          { value: "2", unit: "month", label: "2 Months" },
        ],
      },
    });
  });

  test("typing the interval goes through onChangeFollowUpInput with the input event", () => {
    renderEditor();
    const input = within(screen.getByTestId("follow-up-row-1")).getByPlaceholderText(LABELS.followUpPlaceholder);
    fireEvent.change(input, { target: { value: "3" } });
    const update = callsOf("updateFollowUp")[0];
    expect(update).toEqual({
      id: "F1",
      updates: {
        followUpInput: "3",
        date: null,
        dateOptions: [
          { value: "3", unit: "day", label: "3 Days" },
          { value: "3", unit: "week", label: "3 Weeks" },
          { value: "3", unit: "month", label: "3 Months" },
        ],
      },
    });
  });

  test("doctor options arg matches the antd Select option shape (key = JSON of the doctor)", () => {
    expect(doctorOptionsArg(["Dr. Meera Iyer", "Unknown"], DOCTORS)).toEqual([
      { key: JSON.stringify(DOCTORS[0]), value: "Dr. Meera Iyer", label: "Dr. Meera Iyer (Cardiology)" },
      {},
    ]);
  });

  test("date glue: antd dateString and the discharge date normaliser", () => {
    expect(antdDateString(new Date(2026, 11, 8))).toBe("2026-12-08");
    expect(antdDateString(null)).toBe("");
    expect(normalizeDate("08/12/2026")).toBe("8 Dec 2026");
    expect(normalizeDate("")).toBe("");
  });

  test("erasing a diagnosis dispatches the legacy action", () => {
    renderEditor();
    fireEvent.click(within(section("diagnosisAndSurgery")).getByText("erase Final Diagnosis"));
    expect(callsOf("setFinalDiagnosis")).toEqual([[]]);
  });

  test("Add New OT Notes resets the OT form and opens the OT editor with legacy router state", () => {
    renderEditor();
    fireEvent.click(within(section("otNotes")).getByRole("button", { name: LABELS.addNewOtNotes }));
    expect(callsOf("resetOtNotesForm").length).toBe(1);
    expect(mockNavigate).toHaveBeenCalledWith("/ipd/patient-details/ot-notes", {
      state: { patient_data, patientDetails, isEditable: true, isNew: true, fromDischargeSummary: true, fromTab: "dischargeSummary" },
    });
  });

  test("linked drawer: Add/Edit Physical Examination opens the drawer with the legacy disclaimer", async () => {
    renderEditor();
    fireEvent.click(within(section("physicalExamination")).getByRole("button", { name: LABELS.addEditPhysicalExamination }));
    expect(await screen.findByText(LINKED_DRAWER.titleOf("Physical Examination"))).toBeInTheDocument();
    expect(screen.getByText(LINKED_DRAWER.disclaimerOf("Physical Examination"))).toBeInTheDocument();
  });

  test("Back asks with the legacy dialog and leaves with the legacy router state", async () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Go back" }));
    expect(await screen.findByText(BACK_DIALOG.title)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: BACK_DIALOG.confirmLabel }));
    expect(mockNavigate).toHaveBeenCalledWith("/ipd/patient-details", {
      state: { ...routeState(), activeTab: "dischargeSummary", isEditable: false, fromTab: "dischargeSummary" },
      replace: true,
    });
    expect(callsOf("resetDischargeSummaryForm").length).toBe(1);
  });

  test("Customise opens the legacy drawer; closing it saves the customisation as legacy did", async () => {
    renderEditor();
    fireEvent.click(screen.getAllByRole("button", { name: /Customise/ })[0]);
    expect(await screen.findByText(CUSTOMISE_DRAWER.title)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: CUSTOMISE_DRAWER.defaultLabel })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(callsOf("updateCustomization")[0]).toEqual({ doctorId: "DOC-1", customization: { dischargeSummary: STRUCTURE } });
  });

  test("Snap Rx opens with the legacy schema key", () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Snap Rx" }));
    expect(screen.getByText("snaprx panel")).toHaveAttribute("data-schema", "DISCHARGED_SUMMARY");
  });
});

/* ---- Lifecycle CTAs in the EditorShell header ------------------------------------------------ */

describe("lifecycle CTAs", () => {
  const headerActions = () => document.querySelector('[data-ipd-v2="discharge-editor"] header');

  test("the header shows Customise (secondary) then Save (the one primary, last); nothing else", () => {
    renderEditor();
    const header = headerActions();
    const save = within(header).getByRole("button", { name: "Save" });
    const customise = within(header).getByRole("button", { name: CUSTOMISE_LABEL });
    expect(customise.compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(save.parentElement.lastElementChild).toBe(save);
    expect(save).not.toBeDisabled();
    const labels = within(header)
      .getAllByRole("button")
      .map((b) => b.getAttribute("aria-label") || b.textContent.trim());
    expect(labels).toEqual(["Go back", CUSTOMISE_LABEL, "Save", "More actions"]);
  });

  test("Save shows Saving... and is disabled while the save runs (legacy mainCta rule), then saves once", async () => {
    renderEditor();
    fireEvent.click(within(headerActions()).getByRole("button", { name: "Save" }));
    const saving = within(headerActions()).getByRole("button", { name: "Saving..." });
    expect(saving).toBeDisabled();
    await waitFor(() => expect(callsOf("updateDischargeSummaryData").length).toBe(1));
    await waitFor(() => expect(mockNavigate).toHaveBeenCalled());
  });

  test("Customise stays reachable from the More actions menu (narrow headers) and opens the drawer", async () => {
    renderEditor();
    fireEvent.click(within(headerActions()).getByRole("button", { name: "More actions" }));
    const menu = screen.getByRole("menu", { name: "More actions" });
    expect(within(menu).getAllByRole("menuitem").map((i) => i.textContent)).toEqual([CUSTOMISE_LABEL]);
    fireEvent.click(within(menu).getByRole("menuitem", { name: CUSTOMISE_LABEL }));
    expect(await screen.findByText(CUSTOMISE_DRAWER.title)).toBeInTheDocument();
  });
});

/* ---- Gates and states ------------------------------------------------------------------------ */

describe("gates and states", () => {
  test("loading: a skeleton until the summary loads (legacy full-page loader)", () => {
    renderEditor({ ds: { actualDischargeSummaryData: {} } });
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
  });

  test("MRD legal hold: read-only, no Save, Back or Customise (legacy hid the menu chrome)", async () => {
    globalThis.__dsMahe = true;
    globalThis.__dsGenxToken = "token";
    globalThis.__dsLegalHold = true;
    renderEditor();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Save" })).toBeNull(), { timeout: 8000 }); // legal hold resolves async; generous under CI load
    expect(screen.queryByRole("button", { name: /back/i })).toBeNull();
    expect(screen.queryByRole("button", { name: "More actions" })).toBeNull();
    expect(screen.queryByTestId("ds-filled-by")).toBeNull();
    expect(screen.queryByRole("button", { name: /Customise/ })).toBeNull();
    expect(section("patientInformation")).toBeInTheDocument();
  });

  test("filled by: 'Being Filled By' until the record has a created date", () => {
    expect(filledByOf({ createdByName: "A" }).label).toBe("Being Filled By:");
    expect(filledByOf({ createdByName: "A", createdAt: "x" }).label).toBe("Filled By:");
    expect(filledByOf({})).toBeNull();
    expect(patientLineOf(patientDetails, patient_data)).toBe("Asha Rao (F, 18Y)");
  });
});

/* ---- Legacy view after the controller extraction ------------------------------------------- */

describe("legacy view (flag off) still renders every section on the shared controllers", () => {
  test("legal-hold read view renders the legacy sections, and the legacy follow-up input emits the same action as v2", async () => {
    globalThis.__dsMahe = true;
    globalThis.__dsGenxToken = "token";
    globalThis.__dsLegalHold = true;
    renderWith(<DischargeSummary />);
    await waitFor(() => expect(screen.getAllByText("Follow Up Doctor Name").length).toBeGreaterThan(0));
    expect(document.querySelector('[data-remote="LayoutWithMenu"]')).toBeNull();
    expect(screen.getByTestId("picker-finalDiagnosis")).toBeInTheDocument();
    expect(screen.getByText("Appendectomy (2 Dec 2026)")).toBeInTheDocument();
    ["bridge-presentingComplaints", "bridge-physicalExamination", "bridge-functionalAssessment", "bridge-treatmentsGiven", "bridge-otNotesTimeline", "bridge-dischargeVitals", "bridge-diet"].forEach((id) =>
      expect(screen.getAllByTestId(id).length).toBeGreaterThan(0),
    );
    const legacyInput = screen.getAllByPlaceholderText("e.g. 3 Days")[0];
    fireEvent.change(legacyInput, { target: { value: "3" } });
    const legacyCall = callsOf("updateFollowUp")[0];
    document.body.innerHTML = "";
    globalThis.__dsCalls = {};
    globalThis.__dsLegalHold = false;
    renderEditor();
    fireEvent.change(within(screen.getByTestId("follow-up-row-1")).getByPlaceholderText(LABELS.followUpPlaceholder), { target: { value: "3" } });
    expect(callsOf("updateFollowUp")[0]).toEqual(legacyCall);
  });
});

/* ---- Accessibility, keyboard, icons, copy -------------------------------------------------- */

describe("accessibility and rules", () => {
  test("every icon-only control has an accessible name", () => {
    renderEditor();
    document.querySelectorAll('[data-ipd-v2="discharge-editor"] button').forEach((button) => {
      const name = button.getAttribute("aria-label") || button.textContent.trim();
      expect(name).not.toBe("");
    });
  });

  test("Enter in the follow-up interval moves focus to the next field", () => {
    renderEditor();
    const input = within(screen.getByTestId("follow-up-row-1")).getByPlaceholderText(LABELS.followUpPlaceholder);
    document.querySelectorAll("input, button").forEach((el) => {
      el.getClientRects = () => [{ width: 10, height: 10 }];
    });
    input.focus();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(document.activeElement).not.toBe(input);
  });

  test("literal icon names exist in the installed Tesseract library", () => {
    const bundle = fs.readFileSync(path.resolve(process.cwd(), "node_modules/@dhspl-tatvacare/tesseract-ui/dist/tesseract-ui.js"), "utf8");
    ALL_EDITOR_ICON_NAMES.forEach((name) => expect(bundle.includes(`"${name}"`)).toBe(true));
  });

  test("no em dash in any v2 discharge editor source string", () => {
    const dir = path.resolve(__dirname, "..");
    const walk = (d) =>
      fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === "__tests__" ? [] : walk(path.join(d, e.name))) : [path.join(d, e.name)]));
    walk(dir)
      .filter((f) => /\.(js|jsx)$/.test(f))
      .forEach((f) => expect(fs.readFileSync(f, "utf8").includes("—")).toBe(false));
  });
});
