import React, { useState } from "react";
import { Alert, Button } from "antd";
import { useDispatch } from "react-redux";
import { useGenxSession } from "../../../hooks/usePermission";
import { loadPermissionMatrix } from "../../../redux/permissions/permissionsSlice";

const GenxSessionBanner = () => {
  const dispatch = useDispatch();
  const { blocked, missing, unavailable, loading, error } = useGenxSession();
  const [retrying, setRetrying] = useState(false);

  if (!blocked || loading) return null;

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await dispatch(loadPermissionMatrix({ maheHint: true }));
    } finally {
      setRetrying(false);
    }
  };

  return (
    <Alert
      type={unavailable ? "warning" : "error"}
      showIcon
      banner
      message={
        unavailable
          ? "IPD permissions are temporarily unavailable"
          : "Your GenX session is missing"
      }
      description={
        unavailable
          ? `Discharge actions are hidden until permissions load${
              error?.message ? ` (${error.message})` : ""
            }.`
          : "Please log in again. If this repeats, your GenX user mapping is missing."
      }
      action={
        <div style={{ display: "flex", gap: 8 }}>
          <Button size="small" loading={retrying} onClick={handleRetry}>
            Retry
          </Button>
          {missing && (
            <Button size="small" type="primary" onClick={() => { window.location.href = "/login"; }}>
              Re-login
            </Button>
          )}
        </div>
      }
    />
  );
};

export default GenxSessionBanner;
