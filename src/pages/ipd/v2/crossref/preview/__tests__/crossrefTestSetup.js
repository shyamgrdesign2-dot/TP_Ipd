/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/**
 * Shared fixtures and render helpers for the Cross Referral preview tests (not a test file; it
 * registers a check only when Jest runs this file itself). Fixtures mirror real crossReferral
 * rows from getCrossReferral: typed rows carry crossReferral.referralInformation /
 * consultantNotes / customModules; written rows carry smartIpdFiles.
 */
import React from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { renderV2 } from "../../../__tests__/testUtils";

export const ME = "doc-me";
export const OTHER = "doc-other";

export const slate = (text) => [{ type: "paragraph", children: [{ text }] }];

export const PATIENT_DETAILS = { details: { id: "pat-1" }, admissionId: "adm-9", doctor: { id: 77 }, isDischarged: false };
export const PRINT_SETTINGS = { crossReferral: { header: true } };

/** A typed referral. `referee` decides whether the logged-in doctor is the referred-to doctor. */
export const typedReferral = ({ id = "cr-1", referee = false, notes, cancel = false, createdAt = "2026-12-04T09:05:00", info = {}, extra = {} } = {}) => ({
  _id: id,
  createdAt,
  cancel,
  crossReferral: {
    referralInformation: {
      referringDepartment: "Cardiology",
      referringTo: { id: referee ? ME : OTHER, name: "Dr. Vikram Shah", speciality: "Cardiologist" },
      referralDate: "4 Dec 2026",
      reasonForReferral: slate("Chest pain on exertion, ECG changes."),
      relativesInformed: {
        informedByDoctor: { id: "d-1", name: "Dr. Asha Rao", speciality: "Physician" },
        informedTo: "Wife",
        informedOnDate: "4 Dec 2026",
        informedOnTime: "2:05 PM",
      },
      ...info,
    },
    ...(notes !== undefined ? { consultantNotes: notes } : {}),
    ...extra,
  },
});

export const consultantNote = (n = 1) => ({
  clinicalAssessment: slate(`Assessment ${n}: stable angina.`),
  impression: slate(`Impression ${n}: start beta blocker.`),
  additionalRemarks: slate(`Remarks ${n}: review echo.`),
  followUp: `Follow up ${n} in 1 week`,
});

export const writtenReferral = {
  _id: "cr-w1",
  createdAt: "2026-12-03T10:00:00",
  crossReferral: {
    date: "2026-12-03T10:00:00",
    smartIpdFiles: ["presco/uuid-1/page-1.png"],
    timePeriod: "Morning",
  },
};

export function LocationProbe() {
  const location = useLocation();
  return <pre data-testid="location">{JSON.stringify({ path: location.pathname, state: location.state })}</pre>;
}

/** Renders `element` at /ipd/patient-details with the cross referral store and a location probe. */
export function renderWithStore(element, { rows = [], loading = false, viewOnly = false, writeNotes = false, state } = {}) {
  const actions = [];
  const view = renderV2(
    <Routes>
      <Route path="/ipd/patient-details" element={element} />
      <Route path="*" element={<LocationProbe />} />
    </Routes>,
    {
      route: "/ipd/patient-details",
      state: state || {
        patientDetails: { ...PATIENT_DETAILS, isDischarged: viewOnly },
        patient_data: { id: "pd" },
        fromTab: "inPatients",
      },
      preloadedState: {
        crossReferral: { crossReferralData: rows, loading },
        ipd: { customization: {} },
        printSettings: { printSettings: PRINT_SETTINGS },
        dischargeSummary: {},
      },
      reducers: {
        __actions: (s = [], action) => {
          actions.push(action);
          return s;
        },
      },
      features: writeNotes ? { "ipd-enable-presco": true } : {},
    },
  );
  return { ...view, actions };
}

/** Location probe content after a navigation. */
export const probe = (screen) => JSON.parse(screen.getByTestId("location").textContent);

const ownPath = typeof expect !== "undefined" && expect.getState ? String(expect.getState().testPath || "") : "";
if (/__tests__[\\/]crossrefTestSetup\.js$/.test(ownPath)) {
  test("fixtures: a referee referral points referringTo at the logged-in doctor", () => {
    expect(typedReferral({ referee: true }).crossReferral.referralInformation.referringTo.id).toBe(ME);
    expect(typedReferral().crossReferral.referralInformation.referringTo.id).toBe(OTHER);
  });
}
