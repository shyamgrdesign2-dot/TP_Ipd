import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useFeatureIsOn, useGrowthBook } from "@growthbook/growthbook-react";
import { GB_IPD_ENABLE_WRITE_NOTES } from "../../../utils/constants";
import FullPageLoader from "../../vaccination/components/Loader";

export const useWriteNotesEnabled = () =>
  useFeatureIsOn(GB_IPD_ENABLE_WRITE_NOTES);

const hasPatientContext = (patientDetails) =>
  !!(
    patientDetails?.details?.id &&
    (patientDetails?.admissionId || patientDetails?.admission_id)
  );

/** Blocks the write editor until GrowthBook has loaded, then only if the flag is on. */
export default function WriteNotesGate({ children }) {
  const gb = useGrowthBook();
  const enabled = useWriteNotesEnabled();
  const navigate = useNavigate();
  const { state } = useLocation();
  const ready = !!gb?.ready;
  const redirectedRef = useRef(false);
  const patientDetails = state?.patientDetails;

  useEffect(() => {
    if (!ready || enabled || redirectedRef.current) return;
    redirectedRef.current = true;
    if (!hasPatientContext(patientDetails)) {
      navigate("/ipd/inPatients", { replace: true });
      return;
    }
    navigate("/ipd/patient-details", { replace: true, state });
  }, [ready, enabled, navigate, patientDetails, state]);

  if (!ready || !enabled) return <FullPageLoader />;
  return children;
}
