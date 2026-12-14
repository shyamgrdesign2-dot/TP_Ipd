/**
 * useVitalsController: behaviour of the Progress Notes "Vitals" section, shared by the legacy view
 * (Vitals.jsx) and the v2 view (v2/progress/editor/sections/VitalsSectionV2.jsx).
 * Moved VERBATIM from Vitals.jsx lines 10-27 (git HEAD 69d3d75dc): redux read, autofill hook,
 * "any vital has a value" check, per-vital change handler.
 * Do not edit behaviour here. Presentation lives in the views.
 */
import { useSelector, useDispatch } from "react-redux";
import { setVitals } from "../../../redux/ipd/progressNotesSlice";

export default function useVitalsController(props) {
  const { isEditable = true, onAutofill, sectionData } = props || {};
  const { vitals = {} } = useSelector((state) => state.progressNotes);
  const dispatch = useDispatch();

  const handleAutofill = () => {
    if (onAutofill) {
      onAutofill();
    }
  };

  // Check if at least one vital value exists
  const hasAnyVitalValue = Object.values(vitals).some(
    (value) => value !== null && value !== undefined && value !== ""
  );

  const handleVitalsValue = (value, key) => {
    dispatch(setVitals({ ...vitals, [key]: value }));
  };

  return {
    isEditable,
    onAutofill,
    sectionData,
    vitals,
    dispatch,
    handleAutofill,
    hasAnyVitalValue,
    handleVitalsValue,
  };
}
