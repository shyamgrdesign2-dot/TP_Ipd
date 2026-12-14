import React, { useEffect } from "react";
import { useLocation } from "react-router-dom";
import usePanelStore from "./stores/panelStore";
import useWorkspaceStore from "./stores/workspaceStore";
import usePatientContext from "./stores/patientContext";
import { WORKSPACE } from "./constants";
import DoctorAgentFab from "./DoctorAgentFab";
import { isReceptionistDashboard } from "../../../utils/receptionistDashboard";
import DoctorAgentPanel from "./DoctorAgentPanel";
import "./styles/doctorAgent.css";

const PATIENT_DETAIL_PATH = "/ipd/patient-details";

function extractPatientParams(location) {
  const state = location.state || {};
  const pd = state.patientDetails || {};
  const details = pd.details || {};

  return {
    patientId: details.id || pd.patient_unique_id || null,
    admissionId: pd.admissionId || null,
    admissionNo:
      pd.admissionNo ||
      details.admissionNo ||
      pd.displayAdmissionId ||
      null,
    patientName: details.name || "",
    bed: pd.room?.title || "",
    ward: pd.ward?.title || "",
    uhid: details.pm_pid || pd.displayAdmissionId || "",
    gender: details.gender || "",
    age: details.age ? `${details.age}y` : "",
    consultant: pd.doctor?.name || "",
    admissionDate: pd.admittedOn || null,
  };
}

const DoctorAgentMount = () => {
  const location = useLocation();
  const isOpen = usePanelStore((s) => s.isOpen);
  const setMode = useWorkspaceStore((s) => s.setMode);
  const setPatient = usePatientContext((s) => s.setPatient);
  const clearPatient = usePatientContext((s) => s.clearPatient);

  const isIpdRoute = location.pathname.startsWith("/ipd");
  const isPatientRoute = location.pathname.startsWith(PATIENT_DETAIL_PATH);

  useEffect(() => {
    setMode(isPatientRoute ? WORKSPACE.PATIENT : WORKSPACE.WARD);
  }, [isPatientRoute, setMode]);

  useEffect(() => {
    if (isPatientRoute) {
      const info = extractPatientParams(location);
      if (info.patientId || info.admissionId) {
        setPatient(info);
      }
    } else {
      clearPatient();
    }
  }, [isPatientRoute, location.search, location.state, setPatient, clearPatient]);

  useEffect(() => {
    if (isOpen) {
      document.body.classList.add("da-panel-docked");
    } else {
      document.body.classList.remove("da-panel-docked");
    }
    return () => document.body.classList.remove("da-panel-docked");
  }, [isOpen]);

  // Dr. Agent is a doctor-facing surface and is never shown inside the Kea
  // receptionist iframe.
  if (!isIpdRoute || isReceptionistDashboard()) return null;

  return (
    <>
      <DoctorAgentFab />
      <DoctorAgentPanel />
    </>
  );
};

export default DoctorAgentMount;
