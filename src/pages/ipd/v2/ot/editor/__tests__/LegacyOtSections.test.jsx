/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-container, testing-library/no-node-access -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/**
 * Legacy smoke tests after the controller extraction (ot-editor): the legacy section views still
 * render and dispatch exactly as at HEAD, in the editable form AND in the read-only mode the OT
 * timeline (OtNotesTimeline.jsx) uses with saved data passed as props.
 */
import "../__testSupport__/textEncoderPolyfill";
import React from "react";
import { screen } from "@testing-library/react";
import SurgeryTeam from "../../../../otNotes/SurgeryTeam";
import OperativeNotes from "../../../../otNotes/OperativeNotes";
import IntraOperativeNotes from "../../../../otNotes/IntraOperativeNotes";
import PostOperativeNotes from "../../../../otNotes/PostOperativeNotes";
import SurgeryDetails from "../../../../otNotes/SurgeryDetails";
import { renderV2 } from "../../../__tests__/testUtils";
import {
  searchSurgeryProcedures,
  setSurgeryTeam,
  __install as installOtSlice,
} from "../../../../../../redux/ipd/otNotesSlice";
import { __install as installIpdSlice } from "../../../../../../redux/ipd/ipdSlice";
import { fetchFilters, __install as installInPatients } from "../../../../../../redux/ipd/inPatientsSlice";
import { __install as installSurgical } from "../../../../../../redux/surgicalSlice";

const mockNavigate = jest.fn();

jest.mock("../../../../../../shared/remoteComponents", () => {
  const base = require("../../../__tests__/testUtils").remoteComponentsMock();
  const ReactLib = require("react");
  const make = (name) => {
    if (name === "CollapsibleWrapper") {
      return function CollapsibleStub(props) {
        return ReactLib.createElement("div", { "data-remote": "CollapsibleWrapper", "data-title": props.title }, props.children);
      };
    }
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
const section = (id) => IPD_LOCALE.DEFAULT_OT_NOTES_FORM_STRUCTURE.find((s) => s.id === id);
const richText = (text) => [{ type: "paragraph", children: [{ text }] }];
const patientDetails = { admissionId: "ADM-1", doctor: { id: "DOC-1" }, details: { id: "PAT-1" } };

const state = {
  otNotes: {
    surgeryDetails: { procedureName: ["Appendectomy"], surgeryDate: "4 Dec 2026", surgeryStartTime: "9:00 AM", surgeryEndTime: "", diagnosis: null },
    surgeryTeam: { primarySurgeon: [], secondarySurgeon: [], assistant: [], anaesthesiologist: "", scrubNurse: [], floorCirculatingNurse: [] },
    operativeNotes: {},
    intraOperativeNotes: {},
    postOperativeNotes: {},
    surgeryProcedureOptions: [{ id: 1, name: "Appendectomy" }],
    surgeryClassificationOptions: [],
    surgeryGradeOptions: [],
    genxSurgeonOptions: [],
  },
  doctors: { profile: {} },
  inPatients: { filters: { doctor: [{ id: 11, name: "Dr. Meera Iyer", role: "Doctor" }], ward: [] } },
};

const renderLegacy = (ui) => renderV2(ui, { route: "/ipd/patient-details/ot-notes", state: { patientDetails }, preloadedState: state, ipdUi: "legacy" });

beforeEach(() => {
  global.mockOtGenx = false;
  installOtSlice();
  installIpdSlice();
  installInPatients();
  installSurgical();
});

describe("legacy OT sections after the controller extraction", () => {
  test("SurgeryDetails (editable) renders the legacy labels and fetches the procedure list", () => {
    renderLegacy(<SurgeryDetails sectionData={section("surgeryDetails")} patientDetails={patientDetails} />);
    expect(screen.getByText("Surgery/Procedure Name*")).toBeInTheDocument();
    expect(screen.getByText("Surgery Date*")).toBeInTheDocument();
    expect(searchSurgeryProcedures).toHaveBeenCalledWith("");
  });

  test("SurgeryTeam (editable) renders every role and the anaesthesiologist input", () => {
    renderLegacy(<SurgeryTeam sectionData={section("surgeryTeam")} />);
    expect(screen.getByText("Primary Surgeon*")).toBeInTheDocument();
    expect(fetchFilters).toHaveBeenCalledWith({ field: "doctor" });
    const anaesthesia = document.querySelector('[data-remote="UnitInput"]');
    expect(anaesthesia).not.toBeNull();
    expect(setSurgeryTeam).not.toHaveBeenCalled();
  });

  test("read-only Operative Notes (timeline mode) shows only recorded fields", () => {
    const { container } = renderLegacy(
      <OperativeNotes isEditable={false} sectionData={section("operativeNotes")} operativeNotes={{ operativeFindings: richText("Inflamed appendix") }} />,
    );
    const remotes = container.querySelectorAll('[data-remote="RichTextEditWrapper"]');
    expect(remotes).toHaveLength(1);
    expect(remotes[0].textContent).toContain("Inflamed appendix");
  });

  test("read-only Intra Operative Notes (timeline mode) shows the Metrics list", () => {
    renderLegacy(
      <IntraOperativeNotes
        isEditable={false}
        sectionData={section("intraOperativeNotes")}
        intraOperativeNotes={{ specimensSent: richText("Appendix"), estimatedBloodLoss: 50, swabCount: 4 }}
      />,
    );
    expect(screen.getByText("Metrics")).toBeInTheDocument();
    expect(screen.getByText("Estimated Blood Loss")).toBeInTheDocument();
    expect(screen.getByText("50")).toBeInTheDocument();
  });

  test("read-only Post Operative Notes (timeline mode) shows the destination", () => {
    renderLegacy(
      <PostOperativeNotes
        isEditable={false}
        sectionData={section("postOperativeNotes")}
        postOperativeNotes={{ postOpDestination: "Ward A", additionalInstructions: richText("NPO") }}
      />,
    );
    expect(screen.getByText("Post-op Destination")).toBeInTheDocument();
    expect(screen.getByText("Ward A")).toBeInTheDocument();
  });

  test("hidden when nothing is recorded (read-only)", () => {
    const { container } = renderLegacy(<OperativeNotes isEditable={false} sectionData={section("operativeNotes")} operativeNotes={{}} />);
    expect(container.querySelector('[data-remote="CollapsibleWrapper"]')).toBeNull();
  });
});
