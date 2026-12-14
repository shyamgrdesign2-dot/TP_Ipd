/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-container, testing-library/no-node-access -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/**
 * Admission Assessment preview, v2 (owner: assessment-preview). Parity, states, gates and
 * bridge-prop identity against the legacy read-only mount (git HEAD 69d3d75dc).
 */
import React from "react";
import { screen, within } from "@testing-library/react";

/* src/utils/utils pulls html2pdf / firebase, which need TextEncoder (missing in this jsdom).
   Modules under test are required AFTER the polyfill (imports would be hoisted above it). */
const { TextEncoder, TextDecoder } = require("util");
if (!global.TextEncoder) global.TextEncoder = TextEncoder;
if (!global.TextDecoder) global.TextDecoder = TextDecoder;
const { renderV2 } = require("../../../__tests__/testUtils");
const AssessmentPreviewV2 = require("../AssessmentPreviewV2").default;
const AssessmentDigitalPreviewV2 = require("../AssessmentDigitalPreviewV2").default;
const {
  filledByModel,
  labResultsGrid,
  medicationTableRows,
} = require("../assessmentPreviewModel");

jest.mock("../../../../../../firebase", () => ({ __esModule: true, db: {}, storage: {}, default: {} }));
const mockToastError = jest.fn();
jest.mock("../../../../tabRx/components/tabRxToast", () => ({
  __esModule: true,
  default: { error: (...args) => mockToastError(...args), success: () => {}, info: () => {} },
}));
jest.mock("axios", () => jest.requireActual("axios/dist/node/axios.cjs"));
jest.mock("../../../../tabRx/components/VersionChoiceMenu", () => ({
  __esModule: true,
  versionChoicesFor: (rows, formKey) => ({ mockChoices: formKey, count: rows.length }),
}));
jest.mock("../../../../../../shared/remoteComponents", () =>
  require("../../../__tests__/testUtils").remoteComponentsMock()
);

/* Shared AssessmentsForm controller: its read-side output is the fixture (the controller itself
   belongs to assessment-editor and is covered there). */
let mockFormController = {};
jest.mock("../../../../assessmentForm/useAssessmentsFormController", () => ({
  __esModule: true,
  default: () => mockFormController,
}));

/* Hooks the section controllers call; network-free stand-ins. */
jest.mock("../../../../../../hooks/useTemplateManagement", () => ({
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
jest.mock("../../../../../../hooks/useVoiceAiRecordingComplete", () => ({
  useVoiceAiRecordingComplete: () => ({ submitVoiceAiRecording: () => {} }),
}));
jest.mock("../../../../../../redux/ipd/inPatientsSlice", () => ({
  __esModule: true,
  fetchFilters: (arg) => ({ type: "test/fetchFilters", meta: { arg } }),
}));
jest.mock("../../../../../../redux/diagnosisSlice", () => ({
  __esModule: true,
  getDiagnosisTemplates: () => ({ type: "test/getDiagnosisTemplates" }),
  getFrequentlySearchedDiagnosis: () => ({ type: "test/getFrequentlySearchedDiagnosis" }),
}));

/* Glass toolbar + written-entry card: legacy bridges, asserted by the props they receive. */
const mockToolbarProps = [];
jest.mock("../../../../components/ToolbarActions/ToolbarActions", () => ({
  __esModule: true,
  default: (props) => {
    mockToolbarProps.push(props);
    return <div data-testid="toolbar-actions" />;
  },
}));
const mockEntryCardProps = [];
jest.mock("../../../../tabRx/components/TabRxEntryCard", () => ({
  __esModule: true,
  default: (props) => {
    mockEntryCardProps.push(props);
    return <div data-testid="tabrx-entry-card" />;
  },
}));
// v2 previews render TabRxEntryCardV2 (same props); stub it the same way.
jest.mock("../../../handwritten/TabRxEntryCardV2", () => ({
  __esModule: true,
  default: (props) => {
    mockEntryCardProps.push(props);
    return <div data-testid="tabrx-entry-card" />;
  },
}));
let mockListRows = [];
jest.mock("../../../../tabRx/services/writtenEntriesApi", () => ({
  isWrittenAssessment: (bag) => !!bag?.isWritten,
  listTabRxEntries: () => Promise.resolve(mockListRows),
  subscribeTabRx: () => () => {},
  unwrapRowToTabRx: (row) => ({ id: row._id, smartIpdFiles: row.assessment?.smartIpdFiles || [] }),
}));

/* ---- Fixtures ----------------------------------------------------------------------------- */
const rich = (text) => [{ type: "paragraph", children: [{ text }] }];

const CONFIG = [
  {
    id: "basicInfo",
    title: "Basic Info",
    children: [
      { id: "topInformant", title: "Informant" },
      { id: "presentingComplaints", title: "Presenting Complaints" },
      { id: "historyPresentIllness", title: "History of Present Illness" },
      { id: "currentMedications", title: "Current Medications (Rx)" },
      { id: "investigations", title: "Lab Results" },
      { id: "pastMedicalHistory", title: "Past Medical History" },
      { id: "obstetricHistory", title: "Obstetric History" },
      { id: "gynecHistory", title: "Gynaec History" },
    ],
  },
  {
    id: "physicalExamination",
    title: "Physical Examination",
    children: [
      {
        id: "vitals",
        title: "Vitals",
        children: [
          { id: "pulse", label: "Pulse", unit: "/min", enabled: true },
          { id: "bp", title: "BP", suffix: "mmHg", enabled: true },
          { id: "spo2", title: "SpO2", enabled: false },
        ],
      },
      {
        id: "examinations",
        title: "General Examination",
        children: [
          { id: "pallor", title: "Pallor", enabled: true },
          { id: "cvs", title: "CVS", enabled: true },
          { id: "back", title: "Back", enabled: true },
        ],
      },
      { id: "others", title: "Others" },
    ],
  },
  {
    id: "functionalAssessment",
    title: "Functional Assessment",
    children: [
      { id: "assessment", title: "Assessment" },
      { id: "others", title: "Others" },
      { id: "referredToPhysiotherapy", title: "Referred to Physiotherapy" },
    ],
  },
  {
    id: "provisionalDiagnosis",
    title: "Provisional Diagnosis",
    children: [{ id: "provisionalDiagnosis", title: "Provisional Diagnosis" }],
  },
  {
    id: "treatmentPlan",
    title: "Treatment Plan",
    children: [
      { id: "immediateManagement", title: "Immediate Management" },
      { id: "desiredOutcome", title: "Desired Outcome" },
      { id: "preventiveActions", title: "Preventive Actions" },
    ],
  },
  {
    id: "additionalNotes",
    title: "Notes",
    children: [
      { id: "specialInstructions", title: "Special Instructions" },
      { id: "dischargeCriteria", title: "Discharge Criteria" },
    ],
  },
  { id: "cm-1", title: "Nutrition Plan", isCustom: true },
];

const LONG_NAME = "Dr. Venkataraghavan Subramaniam Iyer Krishnamurthy";

const assessmentSlice = (over = {}) => ({
  loading: false,
  assessmentId: "a1",
  topInformant: "Daughter",
  chiefComplaint: rich("Fever for 3 days"),
  historyOfPresentIllness: rich("Onset sudden, high grade"),
  labResults: [
    {
      date: "2026-12-01",
      inputs: [
        { reportName: "CBC", testName: "Hb", value: "9.1", units: "g/dL", arrowDirection: "down" },
        { reportName: "CBC", testName: "Remarks", value: "Repeat in 2 days", units: "" },
      ],
    },
    {
      date: "2026-12-03",
      inputs: [{ reportName: "CBC", testName: "Hb", value: "10.4", units: "g/dL" }],
    },
  ],
  gynecHistoryData: { lmp: "2026-11-20", cycle: "Regular", intervalOfCycle: 28 },
  vitalsData: { pulse: "88", bp: "120/80", spo2: "97" },
  physicalExaminationBasicData: {
    pallor: { title: "Present", value: 1 },
    cvs: { title: "Abnormal", value: 2, notes: rich("Soft systolic murmur") },
    back: { value: 0 },
  },
  physicalExaminationOthersData: rich("Mild pedal oedema"),
  physicalExaminationProvisionalDiagnosisData: [],
  functionalAssessmentData: { bedActivity: "Independent", sitting: "Needs Assistance", others: rich("Uses walker") },
  referredDocForReview: "Dr. Physio",
  treatmentPlanData: {
    immediateManagement: rich("IV fluids"),
    desiredOutcome: rich("Afebrile in 48 hours"),
    preventiveActions: rich(""),
  },
  additionalNotesData: { specialInstructions: rich("Fall precautions"), dischargeCriteria: rich("") },
  assessmentsData: { date: "2026-12-04T09:00:00", time: "2026-12-04T14:05:00" },
  assessmentsFilledByData: {
    createdByName: LONG_NAME,
    createdByRole: "Consultant",
    createdAt: "2026-12-04T09:30:00",
    updates: [
      { updatedByName: "Dr. First", updatedBy: "u1", updatedAt: "2026-12-04T10:00:00" },
      { updatedByName: "Dr. Latest", updatedBy: "u2", updatedAt: "2026-12-05T16:45:00" },
    ],
  },
  ...over,
});

const preloaded = (over = {}) => ({
  assessment: assessmentSlice(over.assessment),
  prescription: {
    medicationData: [
      { tmm_id: 11, tmm_medicine_name: "Paracetamol 500", tmm_generic: "Acetaminophen", tmm_dosage_unit_name: "1 Tab", tmm_freq_type_name: "TDS", tmm_days: 5, tmm_duration_type: "Days", tmm_remarks: "After food" },
      { tmm_id: 11, tmm_medicine_name: "Paracetamol 500", tmm_dosage_unit_name: "2 Tab", tmm_freq_type_name: "SOS" },
      { tmm_id: 12, tmm_medicine_name: "Pantoprazole", tmm_dosage_unit_name: "1 Tab", tmm_freq_type_name: "OD" },
    ],
    medicalHistoryData: [
      {
        title: "Medical Condition",
        tmmhs_id: 2,
        tags: [
          { title: "Diabetes", enable: "Y", since: "5 years", status: "Active", medication: "Metformin" },
          { title: "Asthma", enable: "N" },
        ],
        medical_history_remarks: "Family history of CAD",
      },
      { title: "Allergies", tmmhs_id: 4, no_know_history: true, tags: [] },
    ],
    gynecHistoryData: null,
    ...(over.prescription || {}),
  },
  obstetric: {
    obstetricDetails: {
      currentPregnancy: { lmp: "2026-05-01", gravidity: 2, parity: 1, blood: "B+", diagnosisNotes: "Low risk" },
      pregnancyHistory: [{ outcome: "Live birth", deliveryMode: "LSCS", gender: "F", babysWeight: 3.1 }],
    },
  },
  dischargeSummary: {
    dischargeSummaryData: {
      diagnosisAndSurgery: {
        provisionalDiagnosis: [{ key: "d1", tds_name: "Dengue fever", icd_code: "A90", notes: "NS1 positive" }],
      },
    },
  },
  inPatients: { filters: {} },
  doctors: { profile: { dp_id: 8 } },
  ...(over.root || {}),
});

const customElement = (section) =>
  section.id === "cm-1" ? (
    <div module={{ module_id: "cm-1", moduleName: "Nutrition Plan" }} value={rich("High protein diet")} />
  ) : null;

const controllerFor = (store, over = {}) => ({
  hasAnyData: true,
  isEditable: false,
  patientDetails: { details: { id: "p1" }, admissionId: "ad1" },
  assessmentData: store.assessment,
  assessments: CONFIG,
  isCustomModuleSection: (item) => !!item?.isCustom,
  renderCustomModuleComponent: customElement,
  ...over,
});

const HOST_PROPS = {
  patientDetails: { details: { id: "p1" }, admissionId: "ad1" },
  patient_data: { patient_unique_id: "u1" },
  fromTab: "inPatients",
  isEditable: false,
  isOnlyViewMode: false,
  isWriteNotesEnabled: false,
  assessmentsData: {},
  lockState: { locked: false, discharged: false, recordLabel: "the assessment form" },
  printChoices: null,
};

const renderPreview = ({ props = {}, store = preloaded(), controller = {}, actions } = {}) => {
  mockFormController = controllerFor(store, controller);
  const handlers = {
    onPrintPreview: jest.fn(),
    onPrint: jest.fn(),
    onSettings: jest.fn(),
    onDownload: jest.fn(),
    onEditTyped: jest.fn(),
  };
  const view = renderV2(
    <AssessmentPreviewV2
      {...HOST_PROPS}
      {...handlers}
      toolbar={<div data-testid="host-toolbar" />}
      lockedBanner={null}
      {...props}
    />,
    {
      preloadedState: store,
      state: { patientDetails: HOST_PROPS.patientDetails, patient_data: HOST_PROPS.patient_data, isEditable: false },
      ipdUi: "v2",
      reducers: actions,
    }
  );
  return { ...view, handlers };
};

beforeEach(() => {
  mockToolbarProps.length = 0;
  mockEntryCardProps.length = 0;
  mockListRows = [];
});

/* ---- Parity ------------------------------------------------------------------------------- */
describe("AssessmentPreviewV2 typed parity", () => {
  test("renders every configured section, in order, with no outer record card", () => {
    const { container } = renderPreview();
    expect(container.querySelector('[data-ipd-v2="assessment-preview"]')).toBeTruthy();
    expect(screen.getByRole("region", { name: "Admission Assessment" })).toBeInTheDocument();
    const sectionIds = Array.from(container.querySelectorAll("[data-section]")).map((el) => el.getAttribute("data-section"));
    expect(sectionIds).toEqual([
      "basicInfo",
      "physicalExamination",
      "functionalAssessment",
      "provisionalDiagnosis",
      "treatmentPlan",
      "additionalNotes",
      "cm-1",
    ]);
    expect(container.querySelectorAll('[data-kit="preview-card"]')).toHaveLength(0);
  });

  test.each([
    // Section and part titles (legacy wording)
    "Basic Info",
    "Informant",
    "Presenting Complaints",
    "History of Present Illness",
    "Meds (Rx)",
    "Lab Results",
    "Past Medical History",
    "Obstetric History",
    "Gynaec History",
    "Physical Examination",
    "Vitals",
    "General Examination",
    "Others",
    "Functional Assessment",
    "Basic",
    "Referred to Physiotherapy",
    "Provisional Diagnosis",
    "Treatment Plan",
    "Immediate Management",
    "Desired Outcome",
    "Notes",
    "Special Instructions",
    "Nutrition Plan",
    // Values
    "Daughter",
    "Paracetamol 500",
    "Acetaminophen",
    "After food",
    "Pantoprazole",
    "Present",
    "Abnormal",
    "Independent",
    "Needs Assistance",
    "Dr. Physio",
    "Dengue fever",
    "A90",
    "NS1 positive",
    "Diabetes",
    "No Asthma",
    "No known history",
    "Family history of CAD",
    "Regular",
    "28 days",
    "Low risk",
    "Live birth",
    "LSCS",
    "Repeat in 2 days",
    "Bed Activity",
    "Sitting",
    "Pallor",
    "CVS",
  ])("shows %s", (text) => {
    const { container } = renderPreview();
    expect(container.textContent).toContain(text);
  });

  test("rich text reaches the read-only renderer bridge", () => {
    const { container } = renderPreview();
    const remotes = Array.from(container.querySelectorAll('[data-remote="RichTextEditor"]')).map((el) => el.textContent);
    ["Fever for 3 days", "Onset sudden", "Mild pedal oedema", "Uses walker", "IV fluids", "Afebrile in 48 hours", "Fall precautions", "High protein diet"].forEach((text) =>
      expect(remotes.some((value) => value.includes(text))).toBe(true)
    );
    // General Examination notes read inline after their finding, in brackets (owner, 07-Dec-2026).
    const exam = container.querySelector('[data-kit="inline-facts"]:has([class*="examNote"])') || container;
    ["Soft systolic murmur"].forEach((text) => expect(exam.textContent).toContain(`(${text})`));
    // Empty rich text parts stay hidden, as legacy.
    expect(screen.queryByText("Preventive Actions")).not.toBeInTheDocument();
    expect(screen.queryByText("Discharge Criteria")).not.toBeInTheDocument();
  });

  test("vitals: enabled configs with a value only, label and unit as legacy", () => {
    renderPreview();
    expect(screen.getByText("Pulse:")).toBeInTheDocument();
    expect(screen.getByText("BP:")).toBeInTheDocument();
    expect(screen.queryByText("SpO2:")).not.toBeInTheDocument();
    expect(screen.getByText("/min")).toBeInTheDocument();
    expect(screen.getByText("mmHg")).toBeInTheDocument();
  });

  test("examination skips items with no title, value and notes (Back)", () => {
    renderPreview();
    expect(screen.queryByText("Back")).not.toBeInTheDocument();
  });

  test("medicines read as inline Rx lines (owner, 07-Dec-2026): one line per dose, generic in brackets", () => {
    renderPreview();
    const list = screen.getByRole("list", { name: "Meds (Rx)" });
    const lines = within(list).getAllByRole("listitem").map((li) => li.textContent);
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain("Paracetamol 500 (Acetaminophen)");
    expect(lines[0]).toContain("After food");
    expect(screen.queryByRole("table", { name: "Meds (Rx)" })).not.toBeInTheDocument();
  });

  test("labs read as 'Test: value' lines per report, dated when there are several dates, flags marked", () => {
    const { container } = renderPreview();
    expect(screen.queryByRole("table", { name: "Lab Results" })).not.toBeInTheDocument();
    const labs = container.querySelector('[aria-label="Lab Results"]');
    expect(labs).not.toBeNull();
    expect(labs.textContent).toMatch(/\(01-Dec-2026\)/);
    expect(labs.textContent).toMatch(/[\u2191\u2193]/);
  });

  test("Created by leads, Last filled by closes (12-hour, no em dash)", () => {
    const { container } = renderPreview();
    const strips = Array.from(container.querySelectorAll('[data-kit="info-strip"]')).map((el) => el.textContent);
    expect(strips[0]).toContain("Created by");
    expect(strips[0]).toContain(LONG_NAME);
    expect(strips[strips.length - 1]).toContain("Last filled by");
    expect(strips[strips.length - 1]).toContain("Dr. Latest");
    expect(strips[strips.length - 1]).toContain("05-Dec-2026, 4:45 PM");
    expect(screen.queryByText("Dr. First")).not.toBeInTheDocument();
    expect(container.textContent).not.toMatch(/—/);
  });

  test("menstrual details in past medical history follow the gynaec access gate", () => {
    const withGynec = preloaded({ prescription: { gynecHistoryData: { cycle: "Irregular" } } });
    renderPreview({ store: withGynec });
    expect(screen.getByText("Menstrual Details")).toBeInTheDocument();
  });

  test("type hierarchy: no sub group inside a sub group; obstetric parts are label-level titles", () => {
    const { container } = renderPreview();
    expect(
      container.querySelector('[data-kit="sub-group"] [data-kit="sub-group"]')
    ).toBeNull();
    const obstetricTitles = Array.from(
      container.querySelectorAll('[data-part="obstetric-section"] > h6')
    ).map((node) => node.textContent);
    expect(obstetricTitles).toEqual(
      expect.arrayContaining(["Patient Information", "GPLAE", "Pregnancy history"])
    );
  });

  test("menstrual details hidden without gynaec access", () => {
    const noAccess = preloaded({
      prescription: { gynecHistoryData: { cycle: "Irregular" } },
      root: { doctors: { profile: { dp_id: 1 } } },
    });
    renderPreview({ store: noAccess });
    expect(screen.queryByText("Menstrual Details")).not.toBeInTheDocument();
  });

  test("the host toolbar node renders once, after the content", () => {
    const { container } = renderPreview();
    const root = container.querySelector('[data-ipd-v2="assessment-preview"]');
    expect(screen.getAllByTestId("host-toolbar")).toHaveLength(1);
    expect(root.lastElementChild).toBe(screen.getByTestId("host-toolbar"));
  });

  test("the host locked notice renders as given", () => {
    renderPreview({ props: { lockedBanner: <div data-testid="locked">Locked</div> } });
    expect(screen.getByTestId("locked")).toBeInTheDocument();
  });
});

/* ---- Section effects (same as the legacy mount) ------------------------------------------- */
describe("AssessmentPreviewV2 section effects", () => {
  const recorder = () => {
    const seen = [];
    return { seen, reducers: { __actions: (state = null, action) => (seen.push(action), state) } };
  };

  test("functional section loads the doctor filters; diagnosis list loads its lists", () => {
    const { seen, reducers } = recorder();
    renderPreview({ actions: reducers });
    const types = seen.map((a) => a.type);
    expect(seen.find((a) => a.type === "test/fetchFilters")?.meta.arg).toEqual({ field: "doctor" });
    expect(types).toContain("test/getDiagnosisTemplates");
    expect(types).toContain("test/getFrequentlySearchedDiagnosis");
  });

  test("no diagnosis: the diagnosis lists are not loaded and the section is hidden", () => {
    const { seen, reducers } = recorder();
    const store = preloaded({ root: { dischargeSummary: { dischargeSummaryData: { diagnosisAndSurgery: { provisionalDiagnosis: [] } } } } });
    const { container } = renderPreview({ store, actions: reducers });
    expect(seen.map((a) => a.type)).not.toContain("test/getDiagnosisTemplates");
    expect(container.querySelector('[data-section="provisionalDiagnosis"]')).toBeNull();
  });
});

/* ---- States -------------------------------------------------------------------------------- */
describe("AssessmentPreviewV2 states", () => {
  test("empty: an empty state instead of a blank tab", () => {
    renderPreview({ controller: { hasAnyData: false } });
    expect(screen.getByText("No admission assessment recorded")).toBeInTheDocument();
  });

  test("loading: skeleton with the real section titles", () => {
    const store = preloaded({ assessment: { loading: true } });
    renderPreview({ store, controller: { hasAnyData: false } });
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.getByText("Physical Examination")).toBeInTheDocument();
  });

  test("one section only: other sections hidden (legacy empty rules)", () => {
    const store = preloaded({
      assessment: {
        topInformant: "",
        chiefComplaint: [],
        historyOfPresentIllness: [],
        labResults: [],
        gynecHistoryData: {},
        functionalAssessmentData: {},
        referredDocForReview: "",
        treatmentPlanData: {},
        additionalNotesData: {},
        physicalExaminationBasicData: {},
        physicalExaminationOthersData: [],
        vitalsData: { pulse: "72" },
      },
      prescription: { medicationData: [], medicalHistoryData: [] },
      root: {
        obstetric: { obstetricDetails: { currentPregnancy: {}, pregnancyHistory: [] } },
        dischargeSummary: { dischargeSummaryData: { diagnosisAndSurgery: { provisionalDiagnosis: [] } } },
      },
    });
    const { container } = renderPreview({ store, controller: { renderCustomModuleComponent: () => null } });
    const ids = Array.from(container.querySelectorAll("[data-section]")).map((el) => el.getAttribute("data-section"));
    expect(ids).toEqual(["physicalExamination"]);
    expect(screen.getByText("Pulse:")).toBeInTheDocument();
  });
});

/* ---- Write Notes branch -------------------------------------------------------------------- */
describe("AssessmentPreviewV2 with Write Notes", () => {
  test("no written entry: typed preview + the legacy page toolbar with the legacy props", async () => {
    const { handlers } = renderPreview({ props: { isWriteNotesEnabled: true, toolbar: null } });
    expect(screen.getByRole("region", { name: "Admission Assessment" })).toBeInTheDocument();
    const props = mockToolbarProps[mockToolbarProps.length - 1];
    expect(props).toEqual({
      showEditForm: true,
      onEdit: handlers.onEditTyped,
      onPrintPreview: handlers.onPrintPreview,
      onPrint: handlers.onPrint,
      onSettings: handlers.onSettings,
      onDownload: handlers.onDownload,
    });
  });

  test("view-only: the page toolbar hides Edit (showEditForm false)", () => {
    renderPreview({ props: { isWriteNotesEnabled: true, toolbar: null, isOnlyViewMode: true } });
    expect(mockToolbarProps[mockToolbarProps.length - 1].showEditForm).toBe(false);
  });

  test("written entry: TabRxEntryCard with the legacy props", async () => {
    const store = preloaded({ assessment: { assessmentsData: { isWritten: true, smartIpdFiles: ["p1.png"] } } });
    renderPreview({ store, props: { isWriteNotesEnabled: true, toolbar: null } });
    expect(await screen.findByTestId("tabrx-entry-card")).toBeInTheDocument();
    const props = mockEntryCardProps[mockEntryCardProps.length - 1];
    expect(props).toMatchObject({
      canDelete: false,
      showTitle: false,
      fillPage: true,
      floatingToolbar: true,
      digitalFallback: null,
      showAuthorDate: false,
    });
    expect(props.entry).toMatchObject({ id: "a1" });
    expect(props.fallbackActions.onEdit).toBeNull();
    expect(typeof props.onDigitize).toBe("function");
  });
});

/* ---- Digital (digitized) preview ----------------------------------------------------------- */
describe("AssessmentDigitalPreviewV2", () => {
  test("shows each digitized section as labelled facts", () => {
    renderV2(
      <AssessmentDigitalPreviewV2
        data={{
          date: "2026-12-04",
          basicInfo: { presentingComplaints: "Fever", topInformant: "Self" },
          physicalExamination: { vitals: { pulse: 90 }, others: "Pedal oedema" },
          functionalAssessment: { bedActivity: "Independent" },
        }}
      />,
      { ipdUi: "v2" }
    );
    ["Physical Examination", "Vitals", "Others", "Functional Assessment", "Assessment", "Basic Info"].forEach((title) =>
      expect(screen.getAllByText(title).length).toBeGreaterThan(0)
    );
    expect(screen.getByText("Pulse")).toBeInTheDocument();
    expect(screen.getByText("Independent")).toBeInTheDocument();
    expect(screen.getByText("Fever")).toBeInTheDocument();
  });

  test("nothing digitized: renders nothing (as legacy)", () => {
    const { container } = renderV2(<AssessmentDigitalPreviewV2 data={{}} />, { ipdUi: "v2" });
    expect(container.querySelector('[data-part="digital-assessment"]')).toBeNull();
  });
});

/* ---- Pure model ---------------------------------------------------------------------------- */
describe("assessment preview model", () => {
  test("medication rows group consecutive lines of the same medicine", () => {
    const rows = medicationTableRows(preloaded().prescription.medicationData);
    expect(rows.map((r) => [r.serial, r.first, r.span])).toEqual([
      [1, true, 2],
      [1, false, 2],
      [2, true, 1],
    ]);
  });

  test("lab grid groups by report then test", () => {
    const { columns, groups } = labResultsGrid(assessmentSlice().labResults);
    expect(columns).toHaveLength(2);
    expect(groups[0].tests.map((t) => t.testName)).toEqual(["Hb", "Remarks"]);
    expect(groups[0].tests[0].cells.map((c) => c.flag)).toEqual(["down", null]);
  });

  test("filled-by keeps only the last update and the '-' fallbacks", () => {
    const model = filledByModel({ assessmentsFilledByData: { updates: [{ updatedByName: "X" }] } });
    expect(model.lastUpdate).toEqual({ name: "X", at: null });
    expect(model.showFooter).toBe(true);
    expect(filledByModel({}).showFooter).toBe(false);
  });
});

/* ---- Legacy switch point (tabRx/components/AssessmentDigitalPreview.jsx) ------------------- */
describe("AssessmentDigitalPreview switch", () => {
  const AssessmentDigitalPreview = require("../../../../tabRx/components/AssessmentDigitalPreview").default;
  const DATA = { functionalAssessment: { bedActivity: "Independent" } };

  test("flag off: the legacy markup (unchanged run-on rows)", () => {
    const { container } = renderV2(<AssessmentDigitalPreview data={DATA} />, { ipdUi: "legacy" });
    expect(container.querySelector(".assessment-digital-preview")).toBeTruthy();
    expect(container.querySelector('[data-ipd-v2="assessment-digital"]')).toBeNull();
  });

  test("flag on: the v2 rebuild", async () => {
    const { container } = renderV2(<AssessmentDigitalPreview data={DATA} />, { ipdUi: "v2" });
    expect(await screen.findByText("Independent", undefined, { timeout: 10000 })).toBeInTheDocument();
    expect(container.querySelector('[data-ipd-v2="assessment-digital"]')).toBeTruthy();
    expect(container.querySelector(".assessment-digital-preview")).toBeNull();
  });
});
