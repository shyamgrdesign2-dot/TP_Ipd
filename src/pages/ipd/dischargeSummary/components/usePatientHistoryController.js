/**
 * usePatientHistoryController: behaviour of the Discharge Summary "Patient History" section,
 * shared by the legacy view (PatientHistory.jsx) and the v2 view
 * (v2/discharge/editor/sections/PatientHistorySectionV2.jsx).
 * Moved VERBATIM from PatientHistory.jsx lines 17-32 (git HEAD 69d3d75dc): redux reads, the
 * Presenting Complaints drawer state and its open / close / save handlers.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useState } from "react";
import { useSelector } from "react-redux";

export default function usePatientHistoryController(props) {
  const { isEditable = true, sectionData } = props || {};
  const { chiefComplaint } = useSelector((state) => state.assessment);
  const [
    showAddEditPresentingComplaintsDrawer,
    setShowAddEditPresentingComplaintsDrawer,
  ] = useState(false);
  const { medicalHistoryData } = useSelector((state) => state.prescription);
  const [sectionItemData, setSectionItemData] = useState(null);
  const handleAddEditPresentingComplaints = (data) => {
    setSectionItemData(data);
    setShowAddEditPresentingComplaintsDrawer((prev) => !prev);
  };
  const handleSavePresentingComplaints = (data) => {
    handleAddEditPresentingComplaints({});
    setSectionItemData({});
  };

  return {
    isEditable,
    sectionData,
    chiefComplaint,
    showAddEditPresentingComplaintsDrawer,
    setShowAddEditPresentingComplaintsDrawer,
    medicalHistoryData,
    sectionItemData,
    setSectionItemData,
    handleAddEditPresentingComplaints,
    handleSavePresentingComplaints,
  };
}
