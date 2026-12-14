import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import ApiPermissions from "../../api/services/ipd/ApiPermissions";
import { toIpdError } from "../../api/services/ipd/ipdApiClient";
import { getGenxRoles } from "../../utils/genxToken";
import { AUTHZ_REASONS, isGenxTokenReason } from "../../utils/genxPrivileges";

export const GENX_SESSION = Object.freeze({
  NOT_APPLICABLE: "not_applicable",
  OK: "ok",
  MISSING: "missing",
  EXPIRED: "expired",
  UNAVAILABLE: "unavailable",
});

export const loadPermissionMatrix = createAsyncThunk(
  "permissions/loadMatrix",
  async ({ maheHint = false } = {}, { rejectWithValue }) => {
    try {
      const response = await ApiPermissions.getMatrix();
      return {
        rbacEnabled: !!response?.rbacEnabled,
        permissions: response?.permissions || response?.privileges || [],
        roles: response?.roles || getGenxRoles(),
        roleRank: response?.roleRank ?? null,
        branchId: response?.branchId ?? null,
        orgId: response?.orgId ?? null,
      };
    } catch (error) {
      const ipdError = error?.ipd || toIpdError(error);
      const reason = ipdError.reason;
      const isToken401 = ipdError.status === 401 && isGenxTokenReason(reason);
      const isUnavailable =
        ipdError.status === 403 && reason === AUTHZ_REASONS.AUTHZ_UNAVAILABLE;
      const knownMahe = isToken401 || isUnavailable || maheHint;
      const session =
        reason === AUTHZ_REASONS.GENX_TOKEN_EXPIRED
          ? GENX_SESSION.EXPIRED
          : isToken401
          ? GENX_SESSION.MISSING
          : GENX_SESSION.UNAVAILABLE;

      return rejectWithValue({
        rbacEnabled: knownMahe,
        session: knownMahe ? session : GENX_SESSION.NOT_APPLICABLE,
        reason: reason || AUTHZ_REASONS.AUTHZ_UNAVAILABLE,
        message: ipdError.message,
        status: ipdError.status,
      });
    }
  }
);

const initialState = {
  permissions: [],
  roles: [],
  roleRank: null,
  branchId: null,
  orgId: null,
  rbacEnabled: false,
  session: GENX_SESSION.NOT_APPLICABLE,
  loading: false,
  loaded: false,
  error: null,
};

const permissionsSlice = createSlice({
  name: "permissions",
  initialState,
  reducers: {
    clearPermissions: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadPermissionMatrix.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loadPermissionMatrix.fulfilled, (state, action) => {
        const payload = action.payload || {};
        state.loading = false;
        state.loaded = true;
        state.rbacEnabled = !!payload.rbacEnabled;
        state.permissions = payload.permissions || [];
        state.roles = payload.roles || [];
        state.roleRank = payload.roleRank ?? null;
        state.branchId = payload.branchId ?? null;
        state.orgId = payload.orgId ?? null;
        state.session = payload.rbacEnabled
          ? GENX_SESSION.OK
          : GENX_SESSION.NOT_APPLICABLE;
        state.error = null;
      })
      .addCase(loadPermissionMatrix.rejected, (state, action) => {
        const payload = action.payload || {};
        state.loading = false;
        state.loaded = true;
        state.permissions = [];
        state.roles = [];
        state.roleRank = null;
        state.rbacEnabled = !!payload.rbacEnabled;
        state.session = payload.session || GENX_SESSION.UNAVAILABLE;
        state.error = payload.rbacEnabled ? payload : null;
      });
  },
});

export const { clearPermissions } = permissionsSlice.actions;
export default permissionsSlice.reducer;
