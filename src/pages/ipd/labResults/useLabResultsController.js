/**
 * useLabResultsController: behaviour of the Lab Results page tabs (Pathology Results / Scan
 * Results), shared by the legacy view (LabResults.jsx) and the v2 view
 * (v2/aux/LabResultsPageV2.jsx).
 * Moved VERBATIM from LabResults.jsx lines 17-18 (git HEAD 69d3d75dc); the tab change handler
 * is the legacy inline `(key) => dispatch(setActiveTab(key))`.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useSelector, useDispatch } from "react-redux";
import {
  setActiveTab,
  selectActiveTab,
} from "../../../redux/ipd/labResultsSlice";

export default function useLabResultsController() {
  const activeTab = useSelector(selectActiveTab);
  const dispatch = useDispatch();

  const onTabChange = (key) => dispatch(setActiveTab(key));

  return { activeTab, dispatch, onTabChange };
}
