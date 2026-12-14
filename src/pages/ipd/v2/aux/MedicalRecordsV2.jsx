/**
 * MedicalRecordsV2: the Medical Records workspace tab, v2.
 * Rendered by patientDetails.jsx renderContentV2 case "records".
 *
 * Props contract (all forwarded to VisitMedicalRecords exactly as legacy):
 *   medicalRecords, setUploadDocDrawer, setFilesData, handleUploadDocPopup, setIsEditDocument,
 *   handleDrawerUploadDoc, patientId, admissionId
 *
 * The record grid, its upload / edit / delete / preview flows and their API calls belong to the
 * SHARED OPD component VisitMedicalRecords (src/pages/medicalRecords, outside src/pages/ipd and
 * outside this area's ownership). It stays a legacy bridge (category c: shared content renderer;
 * rebuilding it would fork the OPD records flows). v2 owns only the IPD wrapper: the ScopeRoot
 * (v2 fonts and scale), full width as the legacy `ipd-adm-assess-container-readable` wrapper, and
 * the same props. The host shows the empty state (isDataPresent) before this tab renders.
 */
import React from "react";
import VisitMedicalRecords from "../../../medicalRecords/components/visitMedicalRecords/VisitMedicalRecords";
import { ScopeRoot } from "../kit";
import styles from "./MedicalRecordsV2.module.css";

export default function MedicalRecordsV2({
  medicalRecords,
  setUploadDocDrawer,
  setFilesData,
  handleUploadDocPopup,
  setIsEditDocument,
  handleDrawerUploadDoc,
  patientId,
  admissionId,
}) {
  return (
    <ScopeRoot surface="medical-records-preview" className={styles.root}>
      <div className={styles.bridge} data-bridge="VisitMedicalRecords">
        <VisitMedicalRecords
          isIPDFlow={true}
          ipdRecords={medicalRecords}
          filesData={medicalRecords}
          setUploadDocDrawer={setUploadDocDrawer}
          setFilesData={setFilesData}
          handleUploadDocPopup={handleUploadDocPopup}
          setIsEditDocument={setIsEditDocument}
          handleDrawerUploadDoc={handleDrawerUploadDoc}
          patientId={patientId}
          admissionId={admissionId}
        />
      </div>
    </ScopeRoot>
  );
}
