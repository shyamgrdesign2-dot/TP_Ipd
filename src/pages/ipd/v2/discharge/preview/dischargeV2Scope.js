/**
 * dischargeV2Scope: where the v2 discharge drawers apply.
 *
 * DischargeConfirmationModal and DischargeConfirmationPopup are rendered by two hosts: the
 * patient workspace (patientDetails.jsx, in the v2 scope) and the InPatients list
 * (PatientsTable.js, OUT of the v2 scope: owner rule 4). Their legacy files switch to the v2
 * view only when the flag is on AND the current route is the patient workspace, so the
 * InPatients list keeps its production drawers in both modes.
 */
export const DISCHARGE_V2_WORKSPACE_PATH = "/ipd/patient-details";

/** True when `pathname` is the patient workspace (or one of its sub routes). */
export const isDischargeV2Workspace = (pathname) =>
  typeof pathname === "string" && pathname.startsWith(DISCHARGE_V2_WORKSPACE_PATH);

export default isDischargeV2Workspace;
