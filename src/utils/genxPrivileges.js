export const IPD_PRIVILEGES = Object.freeze({
  DS_VIEW: "IPD_DS_VIEW",
  DS_WORKLIST_VIEW: "IPD_DS_WORKLIST_VIEW",
  DS_EDIT: "IPD_DS_EDIT",
  DS_SEND: "IPD_DS_SEND",
  DS_APPROVE: "IPD_DS_APPROVE",
  DS_REVOKE: "IPD_DS_REVOKE",
  DS_CANCEL: "IPD_DS_CANCEL",
  DS_REASON_MODIFY: "IPD_DS_REASON_MODIFY",
  DS_PRINT: "IPD_DS_PRINT",
  // #38 — Pm-IPD gates `PUT /patients/mark-discharged` on this (patients.route.ts). Needed to
  // decide whether the "Discharge Patient" row action may be offered at all.
  DISCHARGE_FINALIZE: "IPD_DISCHARGE_FINALIZE",
  DS_HISTORY_VIEW: "IPD_DS_HISTORY_VIEW",
  ACTIVITY_LOG_VIEW: "IPD_ACTIVITY_LOG_VIEW",
  MASTERS_READ: "IPD_MASTERS_READ",
  LOOKUP_EDIT: "IPD_MASTERS_EDIT",
});

export const IPD_PRIVILEGE_CODES = Object.freeze(Object.values(IPD_PRIVILEGES));

export const isKnownPrivilege = (code) => IPD_PRIVILEGE_CODES.includes(code);

export const AUTHZ_REASONS = Object.freeze({
  PRIVILEGE_DENIED: "privilege_denied",
  NOT_PRIMARY_CONSULTANT: "not_primary_consultant",
  SENIORITY_INSUFFICIENT: "seniority_insufficient",
  AUTHZ_UNAVAILABLE: "authz_unavailable",
  GENX_TOKEN_MISSING: "genx_token_missing",
  GENX_TOKEN_INVALID: "genx_token_invalid",
  GENX_TOKEN_EXPIRED: "genx_token_expired",
  GENX_TOKEN_INACTIVE: "genx_token_inactive",
});

export const GENX_TOKEN_REASONS = Object.freeze([
  AUTHZ_REASONS.GENX_TOKEN_MISSING,
  AUTHZ_REASONS.GENX_TOKEN_INVALID,
  AUTHZ_REASONS.GENX_TOKEN_EXPIRED,
  AUTHZ_REASONS.GENX_TOKEN_INACTIVE,
]);

export const isGenxTokenReason = (reason) => GENX_TOKEN_REASONS.includes(reason);

export const AUTHZ_REASON_MESSAGES = Object.freeze({
  [AUTHZ_REASONS.PRIVILEGE_DENIED]: "You do not have permission for this action.",
  [AUTHZ_REASONS.NOT_PRIMARY_CONSULTANT]:
    "Only the admission's primary consultant can do this.",
  [AUTHZ_REASONS.SENIORITY_INSUFFICIENT]:
    "You are not senior enough for this action.",
  [AUTHZ_REASONS.AUTHZ_UNAVAILABLE]:
    "Permissions are temporarily unavailable. Please retry.",
  [AUTHZ_REASONS.GENX_TOKEN_MISSING]:
    "Your GenX session is missing. Please log in again.",
  [AUTHZ_REASONS.GENX_TOKEN_INVALID]:
    "Your GenX session is invalid. Please log in again.",
  [AUTHZ_REASONS.GENX_TOKEN_EXPIRED]:
    "Your GenX session has expired. Please log in again.",
  [AUTHZ_REASONS.GENX_TOKEN_INACTIVE]:
    "Your GenX account is inactive. Contact your administrator.",
});

export const authzMessageFor = (reason, fallback = "Action not permitted.") =>
  AUTHZ_REASON_MESSAGES[reason] || fallback;
