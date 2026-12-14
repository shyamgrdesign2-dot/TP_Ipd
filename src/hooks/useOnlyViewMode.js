
import { useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { isGenxIntegratedIpdHospital } from '../utils/utils';

/**
 * View-only mode for a patient's clinical record: no add, edit or delete surfaces.
 *
 * Two triggers:
 *  - the patient is discharged (route state) — every hospital, unchanged behaviour;
 *  - contract v0.6 §2.1, GenX-integrated hospitals only — the discharge-summary workflow
 *    reports BILLING/CLEARED or a final discharge. GenX closes its CPOE at billing-clear, so
 *    the whole clinical record freezes there, not just the discharge summary.
 *
 * The workflow is populated by the discharge-summary GET, which patientDetails fires on mount
 * for GenX hospitals so this is accurate on every tab, not only the discharge-summary one.
 */
const useOnlyViewMode = () => {
  const { state } = useLocation();
  const { patientDetails } = state || {};
  const workflow = useSelector((store) => store?.dischargeSummary?.workflow);

  const genxRecordLocked =
    isGenxIntegratedIpdHospital() &&
    !!(workflow?.billingCleared || workflow?.finallyDischarged);

  return Boolean(patientDetails?.isDischarged) || genxRecordLocked;
};

export default useOnlyViewMode;
