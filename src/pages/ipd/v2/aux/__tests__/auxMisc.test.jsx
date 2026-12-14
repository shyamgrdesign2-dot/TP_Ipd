/** @jest-environment ./src/pages/ipd/v2/__testenv__/jsdomNoCanvas.js */
/* eslint-disable testing-library/no-container, testing-library/no-node-access -- test reads data-* markers, DS portals and legacy DOM directly (integrator: v2 test lint) */
/**
 * Medical Records wrapper and area icons: the VisitMedicalRecords bridge receives exactly the
 * legacy props inside a v2 ScopeRoot; every AUX_ICONS name exists in the installed library; the
 * route placeholder stays inert.
 */
import React from "react";
import fs from "fs";
import path from "path";
import { screen } from "@testing-library/react";
import { renderV2 } from "../../__tests__/testUtils";

jest.mock("../../../../medicalRecords/components/visitMedicalRecords/VisitMedicalRecords", () => ({
  __esModule: true,
  default: function VisitMedicalRecordsStub(props) {
    const keys = Object.keys(props).sort().join(",");
    return <div data-testid="visit-records" data-keys={keys} data-flow={String(props.isIPDFlow)} data-count={props.ipdRecords.length} />;
  },
}));

/* eslint-disable import/first */
import MedicalRecordsV2 from "../MedicalRecordsV2";
import MedicalRecordsPageV2 from "../MedicalRecordsPageV2";
import { AUX_ICONS } from "../auxIcons";
/* eslint-enable import/first */

describe("MedicalRecordsV2", () => {
  test("forwards the legacy props to the shared records bridge inside a ScopeRoot", () => {
    const records = [{ id: 1 }, { id: 2 }];
    const noop = () => {};
    const { container } = renderV2(
      <MedicalRecordsV2
        medicalRecords={records}
        setUploadDocDrawer={noop}
        setFilesData={noop}
        handleUploadDocPopup={noop}
        setIsEditDocument={noop}
        handleDrawerUploadDoc={noop}
        patientId="P1"
        admissionId="A1"
      />,
    );
    expect(container.querySelector('[data-ipd-v2="medical-records-preview"]')).not.toBeNull();
    const bridge = screen.getByTestId("visit-records");
    expect(bridge).toHaveAttribute(
      "data-keys",
      "admissionId,filesData,handleDrawerUploadDoc,handleUploadDocPopup,ipdRecords,isIPDFlow,patientId,setFilesData,setIsEditDocument,setUploadDocDrawer",
    );
    expect(bridge).toHaveAttribute("data-flow", "true");
    expect(bridge).toHaveAttribute("data-count", "2");
  });

  test("the unrouted page placeholder renders nothing", () => {
    const { container } = renderV2(<MedicalRecordsPageV2 />);
    expect(container.innerHTML).toBe("");
  });
});

describe("AUX_ICONS", () => {
  test("every name exists in the installed Tesseract icon library", () => {
    const dist = path.resolve(__dirname, "../../../../../../node_modules/@dhspl-tatvacare/tesseract-ui/dist/tesseract-ui.cjs");
    const src = fs.readFileSync(dist, "utf8");
    const at = src.indexOf("3-dots-circle,3-dots-more");
    const installed = new Set(src.slice(src.lastIndexOf("`", at) + 1, src.indexOf("`", at)).split(/[,\s]+/).filter(Boolean));
    const aliases = new Set(["chevron-down", "chevron-up"]);
    const missing = Object.values(AUX_ICONS).filter((name) => !installed.has(name) && !aliases.has(name));
    expect(missing).toEqual([]);
  });
});
