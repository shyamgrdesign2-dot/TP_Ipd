/**
 * useSurgeriesPerformedController: reads of the Discharge Summary "Surgeries Performed" part,
 * shared by the legacy view (SurgeriesPerformed.jsx) and the v2 view
 * (v2/discharge/editor/sections/DiagnosisSurgerySectionV2.jsx).
 * Moved VERBATIM from SurgeriesPerformed.jsx lines 9-11 (git HEAD 69d3d75dc).
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useSelector } from "react-redux";

export default function useSurgeriesPerformedController(props) {
  const { isEditable = true, sectionData } = props || {};
  const { dischargeSummaryData } = useSelector((state) => state.dischargeSummary);
  const surgeriesPerformed = dischargeSummaryData?.surgeriesPerformed || [];

  return {
    isEditable,
    sectionData,
    dischargeSummaryData,
    surgeriesPerformed,
  };
}
