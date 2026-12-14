import { useEffect, useRef } from "react";
import { useDispatch } from "react-redux";
import { useLocation } from "react-router-dom";
import {
  clearPermissions,
  loadPermissionMatrix,
} from "../../../redux/permissions/permissionsSlice";
import { useIsMaheIpd, usePermissionsState } from "../../../hooks/usePermission";
import { PERSISTANT_STORAGE_KEY_AUTH_TOKEN } from "../../../utils/constants";

const IpdPermissionsBootstrap = () => {
  const dispatch = useDispatch();
  const location = useLocation();
  const maheHint = useIsMaheIpd();
  const { loaded, loading } = usePermissionsState();
  const requestedRef = useRef(false);
  const isLoginPage = location.pathname === "/login";
  const hasTpToken = !!localStorage.getItem(PERSISTANT_STORAGE_KEY_AUTH_TOKEN);

  useEffect(() => {
    if (!hasTpToken || isLoginPage || loading || requestedRef.current) return;
    requestedRef.current = true;
    dispatch(loadPermissionMatrix({ maheHint }));
  }, [dispatch, hasTpToken, isLoginPage, loading, maheHint]);

  useEffect(() => {
    if (!hasTpToken && loaded) {
      requestedRef.current = false;
      dispatch(clearPermissions());
    }
  }, [dispatch, hasTpToken, loaded]);

  return null;
};

export default IpdPermissionsBootstrap;
