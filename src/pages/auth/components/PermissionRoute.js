import React from "react";
import { Navigate } from "react-router-dom";
import usePermission from "../../../hooks/usePermission";

const PermissionRoute = ({ privilege, children, redirectTo = "/ipd/inPatients" }) => {
  const allowed = usePermission(privilege);
  return allowed ? children : <Navigate to={redirectTo} replace />;
};

export default PermissionRoute;
