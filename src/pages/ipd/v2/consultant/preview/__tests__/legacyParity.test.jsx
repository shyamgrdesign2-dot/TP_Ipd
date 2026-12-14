/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/**
 * Legacy mode after the controller extraction: ConsultantNotesTimeline (through
 * useConsultantNotesTimelineController) and ConsultantNotesPreview (through
 * consultantNotesPreviewHelpers) still render and act as at git HEAD 69d3d75dc, and the v2 view
 * reads the very same per-record header model (so the two UIs cannot drift).
 */
import "./jestPolyfills";
import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { renderV2 } from "../../../__tests__/testUtils";
import ConsultantNotesTimeline from "../../../../consultantNotes/ConsultantNotesTimeline";
import ConsultantNotesPreview from "../../../../consultantNotes/ConsultantNotesPreview";
import MedicationReadonlyTable from "../../../../components/MedicationReadonlyTable";
import ConsultantNotesPreviewV2 from "../ConsultantNotesPreviewV2";
import { printModule } from "../../../../utils/printDownload";
import { formatNoteTime } from "../../../../consultantNotes/consultantNotesTimelineHelpers";
import { formatVitalsItems, hasVitalValues } from "../../../../consultantNotes/consultantNotesPreviewHelpers";
import { toLabInvestigationRow } from "../../../../consultantNotes/components/labInvestigationHelpers";
import { filledByModel, readOnlyExaminationRows } from "../noteDisplayRules";
import { formatDose, formatDuration, getMedicationFrequencyLines, groupMedicationsForPreview } from "../medicationRows";
import { IPD } from "../../../../../../utils/locale";

jest.mock("axios", () => jest.requireActual("axios/dist/node/axios.cjs"));
jest.mock("../../../../../../firebase", () => ({ __esModule: true, db: {}, storage: {}, default: {} }));
jest.mock("@dhspl-tatvacare/tesseract-ui/styles.css", () => ({}), { virtual: true });
jest.mock("html2pdf.js", () => ({ __esModule: true, default: () => ({}) }));
jest.mock("../../../../utils/printDownload", () => ({
  __esModule: true,
  printModule: jest.fn(() => Promise.resolve()),
  downloadModule: jest.fn(() => Promise.resolve()),
}));
jest.mock("../../../../tabRx/components/TabRxEntryCard", () => ({ __esModule: true, default: () => null }));
// v2 previews render TabRxEntryCardV2 (same props); stub it the same way.
jest.mock("../../../handwritten/TabRxEntryCardV2", () => ({ __esModule: true, default: () => null }));
/* Remote components: the stepper renders each group's header through the legacy renderer. */
jest.mock("../../../../../../shared/remoteComponents", () => {
  const base = require("../../../__tests__/testUtils").remoteComponentsMock();
  const ReactLib = require("react");
  const make = base.createRemoteComponent;
  return {
    ...base,
    createRemoteComponent: (name) =>
      name === "ReusableStepper"
        ? function StepperStub({ data, groupBy, renderGroupHeader, toolbar }) {
            const groups = [];
            data.forEach((item) => {
              const key = groupBy(item);
              const found = groups.find((g) => g.key === key);
              if (found) found.items.push(item);
              else groups.push({ key, items: [item] });
            });
            return ReactLib.createElement(
              "div",
              { "data-testid": "stepper" },
              ReactLib.createElement("span", null, toolbar?.label),
              groups.map((g) =>
                ReactLib.createElement(
                  "section",
                  { key: g.key, "data-testid": "stepper-group" },
                  renderGroupHeader(g.key, g.items),
                  g.items.map((item, i) => ReactLib.createElement(ReactLib.Fragment, { key: i }, item.renderStepItem?.())),
                ),
              ),
            );
          }
        : make(name),
  };
});

const slate = (text) => [{ type: "paragraph", children: [{ text }] }];
const PATIENT_DETAILS = { details: { id: "pat-1" }, admissionId: "adm-9" };

const note = {
  _id: "cn-1",
  createdByName: "Dr. Asha Rao",
  createdByRole: "Consultant",
  createdAt: "2026-12-04T09:05:00",
  updates: [],
  consultationNotes: {
    date: "2026-12-04T00:00:00",
    time: "14:05:00",
    clinicalAssessmentPlan: slate("Stable."),
    vitals: { pulse: "72", bloodPressure: "120/80", temperature: "" },
    medication: [
      { tmm_id: 1, tmm_medicine_name: "Pan 40", tmm_generic: "Pantoprazole", tmm_dosage: "1", tmm_unit_name: "Tablet", tmm_freq_type_name: "OD", tmm_time_name: "Before Food", tmm_days: 7, tmm_duration_type: "Days" },
      { tmm_id: 1, tmm_medicine_name: "Pan 40", tmm_dosage_unit_name: "2 Tablet", tmm_freq_type_name: "BD", tmm_time_name: "None", tmm_duration_type: "Continue" },
    ],
    labInvestigation: [{ investigation: "HbA1c", instructions: "Fasting" }],
  },
};

const preloaded = (notes) => ({
  consultantNotes: { consultantNotes: notes, filteredConsultantNotes: [] },
  printSettings: { printSettings: { consultationNotes: {} } },
  doctors: { frequencyList: [], timingList: [] },
  dischargeSummary: {},
});

beforeEach(() => printModule.mockClear());

describe("legacy views after the extraction", () => {
  test("legacy timeline: empty state text", () => {
    renderV2(<ConsultantNotesTimeline />, { state: { patientDetails: PATIENT_DETAILS }, preloadedState: preloaded([]) });
    expect(screen.getByText("No Consultant Notes available for the selected date range")).toBeInTheDocument();
  });

  test("legacy timeline: header Print sends the same printModule arguments as v2", async () => {
    const view = renderV2(<ConsultantNotesTimeline />, {
      state: { patientDetails: PATIENT_DETAILS },
      preloadedState: preloaded([note]),
    });
    expect(screen.getByText("All dates")).toBeInTheDocument();
    const group = screen.getByTestId("stepper-group");
    expect(within(group).getByText("02:05 PM")).toBeInTheDocument();
    fireEvent.click(within(group).getByAltText("Print"));
    await waitFor(() => expect(printModule).toHaveBeenCalledTimes(1));
    const legacyArgs = printModule.mock.calls[0];
    view.unmount();

    printModule.mockClear();
    renderV2(<ConsultantNotesPreviewV2 toolbar={null} />, {
      state: { patientDetails: PATIENT_DETAILS },
      preloadedState: preloaded([note]),
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Print" })[0]);
    await waitFor(() => expect(printModule).toHaveBeenCalledTimes(1));
    expect(printModule.mock.calls[0]).toEqual(legacyArgs);
  });

  test("legacy note preview still renders vitals, meds and labs through the helpers", () => {
    renderV2(<ConsultantNotesPreview entry={note} />, { preloadedState: preloaded([]) });
    expect(screen.getByText("Pulse:")).toBeInTheDocument();
    expect(screen.getByText("72/min", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("Meds (Rx)")).toBeInTheDocument();
    expect(screen.getByText("HbA1c")).toBeInTheDocument();
    expect(screen.getByText("Fasting")).toBeInTheDocument();
  });
});

describe("ported rules match their legacy sources", () => {
  test("medicationRows: legacy MedicationReadonlyTable cells equal the v2 rules", () => {
    const { container } = render(<MedicationReadonlyTable medications={note.consultationNotes.medication} variant="consultant" />);
    // Cell-for-cell comparison against the legacy table needs its raw rows.
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    const legacyRows = Array.from(container.querySelectorAll("tbody tr")).map((tr) =>
      // eslint-disable-next-line testing-library/no-node-access
      Array.from(tr.querySelectorAll("td")).map((td) => td.textContent),
    );
    const groups = groupMedicationsForPreview(note.consultationNotes.medication);
    const v2Rows = [];
    groups.forEach((group, gi) =>
      group.items.forEach((item, ii) => {
        const tail = [formatDose(item), getMedicationFrequencyLines(item).join(""), formatDuration(item), item.tmm_remarks ? item.tmm_remarks : "-"];
        v2Rows.push(ii === 0 ? [String(gi + 1), `${group.medicine.tmm_medicine_name}${group.medicine.tmm_generic || ""}`, ...tail] : tail);
      }),
    );
    expect(v2Rows).toEqual(legacyRows);
  });

  test("formatNoteTime keeps the typed clock and full timestamp rules", () => {
    expect(formatNoteTime("14:05:00")).toBe("02:05 PM");
    expect(formatNoteTime("")).toBe("");
    expect(formatNoteTime(null)).toBe("");
    expect(formatNoteTime("2026-11-26T09:15:00")).toBe("09:15 AM");
  });

  test("vitals and lab helpers", () => {
    expect(hasVitalValues({ pulse: "", spo2: null })).toBe(false);
    expect(formatVitalsItems({ pulse: "72", temperature: "98.6", custom: "x" }, true)).toEqual([
      { label: "Pulse", value: "72/min" },
      { label: "Temperature", value: "98.6°F" },
      { label: "custom", value: "x" },
    ]);
    expect(toLabInvestigationRow({ testName: "LFT", remarks: "AM" }, 3)).toEqual({
      key: 3,
      investigation: "LFT",
      recurringDetails: null,
      notes: "AM",
    });
    expect(toLabInvestigationRow({ id: "x", name: "CBC", recurring: { enabled: true, intervalValue: 2, intervalUnitLabel: "Days", duration: "5 days" } }, 0)).toEqual({
      key: "x",
      investigation: "CBC",
      recurringDetails: { intervalValue: 2, intervalUnit: "Days", duration: "5 days" },
      notes: "",
    });
  });

  test("examination rows: enabled answered items only, notes kept", () => {
    const rows = readOnlyExaminationRows(IPD.DEFAULT_CONSULTANT_NOTES_FORM_STRUCTURE[3], {
      pallor: { title: "Present" },
      clubbing: { value: 0, notes: slate("") },
      cynosis: { notes: slate("Peripheral") },
    });
    expect(rows.map((r) => [r.id, r.label, r.value, !!r.notes])).toEqual([
      ["pallor", "Pallor", "Present", false],
      ["cynosis", "Cyanosis", undefined, true],
    ]);
  });

  test("filled-by model: null when nothing to show, updates before Created By", () => {
    expect(filledByModel({ updates: [] })).toBeNull();
    const model = filledByModel({
      updates: [{ updatedBy: "u1", updatedByName: "Dr. B", updatedAt: "2026-12-04T10:00:00" }, { updatedByName: "Dr. C" }],
      createdByName: "Dr. A",
      createdByRole: "Consultant",
      createdAt: "2026-12-04T09:00:00",
    });
    expect(model.updates).toEqual([
      { name: "Dr. B", at: "2026-12-04T10:00:00", role: "Consultant" },
      { name: "Dr. C", at: null, role: "Consultant" },
    ]);
    expect(model.created).toEqual({ name: "Dr. A", at: "2026-12-04T09:00:00", role: "Consultant" });
  });
});
