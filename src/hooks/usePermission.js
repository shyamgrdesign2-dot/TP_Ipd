import { useMemo } from "react";
import { useSelector } from "react-redux";
import { isMaheIpd } from "../utils/utils";
import { isKnownPrivilege } from "../utils/genxPrivileges";
import { GENX_SESSION } from "../redux/permissions/permissionsSlice";

export const useIsMaheIpd = () => isMaheIpd();

export const usePermissionsState = () =>
  useSelector(
    (state) =>
      state.permissions || {
        permissions: [],
        roles: [],
        rbacEnabled: false,
        session: GENX_SESSION.NOT_APPLICABLE,
      }
  );

export const useGenxSession = () => {
  const { rbacEnabled, session, loading, error } = usePermissionsState();

  return useMemo(
    () => ({
      rbacEnabled,
      session,
      loading,
      error,
      blocked:
        rbacEnabled &&
        [GENX_SESSION.MISSING, GENX_SESSION.EXPIRED, GENX_SESSION.UNAVAILABLE].includes(
          session
        ),
      missing:
        rbacEnabled &&
        [GENX_SESSION.MISSING, GENX_SESSION.EXPIRED].includes(session),
      unavailable: rbacEnabled && session === GENX_SESSION.UNAVAILABLE,
    }),
    [rbacEnabled, session, loading, error]
  );
};

export const usePermission = (privilegeCode) => {
  const { rbacEnabled, permissions } = usePermissionsState();

  if (process.env.NODE_ENV !== "production" && !isKnownPrivilege(privilegeCode)) {
    console.warn(`[usePermission] Unknown privilege: ${privilegeCode}`);
  }

  if (!rbacEnabled) return true;
  return permissions.includes(privilegeCode);
};

export const useAnyPermission = (privilegeCodes = []) => {
  const { rbacEnabled, permissions } = usePermissionsState();
  if (!rbacEnabled) return true;
  return privilegeCodes.some((code) => permissions.includes(code));
};

export const Can = ({ privilege, fallback = null, children }) => {
  const allowed = usePermission(privilege);
  return allowed ? children : fallback;
};

export default usePermission;
