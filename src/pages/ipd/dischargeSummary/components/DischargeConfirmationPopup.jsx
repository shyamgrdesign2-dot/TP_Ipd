import React, { Suspense, lazy } from "react";
import { Button } from "antd";
import { useLocation } from "react-router-dom";
import CommonModal from "../../../../common/CommonModal";
import { defaultIcons } from "../../../../assets/images/icons/index.js";
import { isDischargeV2Workspace } from "../../v2/discharge/preview/dischargeV2Scope";
import { getDischargeConfirmationCopy } from "./dischargeConfirmationPopupHelpers";

// Plain lazy + an empty fallback: the closed dialog must not flash a skeleton in the workspace.
const DischargeConfirmationPopupV2 = lazy(() =>
  import("../../v2/discharge/preview/DischargeConfirmationPopupV2")
);

/**
 * DischargeConfirmationPopup Component
 *
 * A confirmation modal that appears after user clicks "Discharge" button in the drawer.
 * Shows a warning message about inability to edit after discharge.
 *
 * @param {Object} props
 * @param {boolean} props.isModalOpen - Controls modal visibility
 * @param {Function} props.onCancel - Callback when "No, Go Back" is clicked
 * @param {Function} props.onConfirm - Callback when "Yes, Discharge Patient" is clicked
 * @returns {JSX.Element}
 */
const DischargeConfirmationPopupLegacy = ({
  isModalOpen,
  onCancel,
  onConfirm,
  apiToCall,
  isConfirmLoading = false,
}) => {
  // Copy per apiToCall lives in the shared helper (moved verbatim).
  const { confirmTitle, confirmButtonLabel, warningBody } =
    getDischargeConfirmationCopy(apiToCall);

  return (
    <CommonModal
      isModalOpen={isModalOpen}
      onCancel={onCancel}
      modalWidth={600}
      title={confirmTitle}
      modalBody={
        <>
          <div className="alert-warning rounded-10px p-3 patient-details">
            <div className="d-flex align-items-start">
              <img
                className="me-3 mt-1"
                src={defaultIcons.infoIconWarningColoured}
                alt="Warning"
                style={{ width: "24px", height: "24px" }}
              />
              <span style={{ fontSize: "14px", lineHeight: "20px" }}>
                {warningBody}
              </span>
            </div>
          </div>
          <div className="mt-4">
            <div className="d-flex align-items-center mt-2 justify-content-end">
              <div
                onClick={isConfirmLoading ? undefined : onCancel}
                className="me-4 text-decoration-underline btn p-0 text-main"
                style={{
                  cursor: isConfirmLoading ? "not-allowed" : "pointer",
                  fontSize: "14px",
                  opacity: isConfirmLoading ? 0.6 : 1,
                  pointerEvents: isConfirmLoading ? "none" : "auto",
                }}
              >
                No, Go Back
              </div>
              <Button
                onClick={onConfirm}
                className="lh-lg btn btn-primary3 btn-41 px-4"
                loading={isConfirmLoading}
                disabled={isConfirmLoading}
              >
                <span>{confirmButtonLabel}</span>
              </Button>
            </div>
          </div>
        </>
      }
    />
  );
};

/**
 * The v2 dialog in the patient workspace (owner, 14-Dec-2026: v2 only there); the legacy popup only
 * where it is opened outside it (the InPatients list also renders it and is out of the v2
 * scope). Same props, same copy helper.
 */
const DischargeConfirmationPopup = (props) => {
  const { pathname } = useLocation();
  if (isDischargeV2Workspace(pathname)) {
    return (
      <Suspense fallback={null}>
        <DischargeConfirmationPopupV2 {...props} />
      </Suspense>
    );
  }
  return <DischargeConfirmationPopupLegacy {...props} />;
};

export default DischargeConfirmationPopup;
