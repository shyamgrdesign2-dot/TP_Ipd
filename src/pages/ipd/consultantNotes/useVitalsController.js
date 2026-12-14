/**
 * useVitalsController: behaviour of the Consultant Notes Vitals section, shared by the legacy view
 * (Vitals.jsx) and the v2 view (v2/consultant/editor/sections/VitalsSectionV2.jsx).
 * Moved VERBATIM from Vitals.jsx lines 10-16 (git HEAD 69d3d75dc).
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useSelector, useDispatch } from "react-redux";
import { setVitals } from "../../../redux/ipd/consultantNotesSlice";

export default function useVitalsController(props) {
  const { sectionData } = props || {};
  const { vitals = {} } = useSelector((state) => state.consultantNotes);
  const dispatch = useDispatch();

  const handleVitalsValue = (value, key) => {
    dispatch(setVitals({ ...vitals, [key]: value }));
  };

  return { sectionData, vitals, dispatch, handleVitalsValue };
}
