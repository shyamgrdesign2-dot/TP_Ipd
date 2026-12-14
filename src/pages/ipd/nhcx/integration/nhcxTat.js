/**
 * NHCX TAT helpers (TC-31). Backend owns date math — FE only reads server fields.
 */

function nhcxErrorParts(err) {
  const data = err?.response?.data;
  const nested = data?.data && typeof data.data === "object" && !Array.isArray(data.data) ? data.data : null;
  return {
    code: String(data?.code || nested?.code || ""),
    message: String(data?.message || nested?.message || err?.message || ""),
  };
}

/** Ant Tag color from server `flag`. */
export function tatFlagColor(flag) {
  const key = String(flag || "").toLowerCase();
  if (key === "overdue") return "red";
  if (key === "due_soon") return "gold";
  if (key === "done") return "default";
  if (key === "ok") return "green";
  return "blue";
}

const SEC_UNITS = [
  { label: "month", secs: 30 * 24 * 3600 }, // 1 month = 30 days
  { label: "day", secs: 24 * 3600 }, // 1 day = 24 hours
  { label: "hour", secs: 3600 }, // 1 hour = 60 min
  { label: "min", secs: 60, fixed: true }, // 1 min = 60 sec
  { label: "sec", secs: 1, fixed: true },
];

/**
 * Split a duration into its two largest non-zero units, e.g. "15 days 8 hours",
 * "34 min 10 sec", "45 sec". Months are 30 days.
 */
export function formatTatDuration(totalSeconds) {
  let left = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const parts = [];
  for (const unit of SEC_UNITS) {
    const count = Math.floor(left / unit.secs);
    left -= count * unit.secs;
    if (count > 0) {
      const plural = !unit.fixed && count !== 1 ? "s" : "";
      parts.push(`${count} ${unit.label}${plural}`);
    }
    if (parts.length === 2) break;
  }
  return parts.join(" ") || "0 sec";
}

/** Human label from server `remaining_minutes` (negative = overdue; decimals carry seconds). */
export function tatRemainingLabel(remainingMinutes) {
  if (remainingMinutes == null || remainingMinutes === "") return "";
  const n = Number(remainingMinutes);
  if (!Number.isFinite(n)) return "";
  const secs = Math.round(Math.abs(n) * 60);
  if (secs === 0) return "due now";
  return n < 0 ? `overdue by ${formatTatDuration(secs)}` : `due in ${formatTatDuration(secs)}`;
}

export function tatEntityLabel(entityType) {
  const key = String(entityType || "").toUpperCase();
  if (key === "PREAUTH_QUERY") return "Pre-auth query";
  if (key === "CLAIM_QUERY") return "Claim query";
  if (key === "CLAIM_SUBMISSION") return "Claim submit";
  return key.replace(/_/g, " ") || "TAT";
}

/** First timer to show on a dashboard row (backend sorts most-urgent first). */
export function primaryTat(timersOrRow) {
  const list = Array.isArray(timersOrRow)
    ? timersOrRow
    : (Array.isArray(timersOrRow?.tat) ? timersOrRow.tat : []);
  return list[0] || null;
}

/**
 * Claim submit gate from `/tat/status` → `claim_submission`.
 * Null / missing → no gate (existing claim flow unchanged).
 */
export function claimTatGate(claimSubmission) {
  if (!claimSubmission || typeof claimSubmission !== "object") {
    return {
      disableSubmit: false,
      message: "",
      needJustification: false,
      suspicious: false,
    };
  }
  const reason = String(claimSubmission.blocked_reason || "").toLowerCase();
  const needJustification = claimSubmission.justification_required === true;
  const suspicious = claimSubmission.suspicious === true;
  if (claimSubmission.allowed === false) {
    if (reason === "invalid_date") {
      return {
        disableSubmit: true,
        message: "Discharge date is invalid (cannot be in the future).",
        needJustification,
        suspicious,
      };
    }
    return {
      disableSubmit: true,
      message: reason === "expired"
        ? "Claim is time-barred (more than 45 days after discharge)."
        : (claimSubmission.blocked_reason
          ? String(claimSubmission.blocked_reason)
          : "Claim cannot be submitted under the current TAT rules."),
      needJustification,
      suspicious,
    };
  }
  return {
    disableSubmit: false,
    message: "",
    needJustification,
    suspicious,
  };
}

/** Open query timers for badges (never used to disable pre-auth respond). */
export function queryTatTimers(tatStatus) {
  const timers = Array.isArray(tatStatus?.timers) ? tatStatus.timers : [];
  return timers.filter((row) => {
    const type = String(row?.entity_type || "").toUpperCase();
    return type === "PREAUTH_QUERY" || type === "CLAIM_QUERY";
  });
}

/** Map claim submit TAT error codes to a short UI message. */
export function readClaimTatError(err) {
  const { code, message } = nhcxErrorParts(err);
  const key = String(code || "").toUpperCase();
  if (key === "CLAIM_DISCHARGE_DATE_INVALID") {
    return { field: "discharge", message: message || "Discharge date is invalid." };
  }
  if (key === "CLAIM_LATE_JUSTIFICATION_REQUIRED") {
    return { field: "justification", message: message || "Late justification is required." };
  }
  if (key === "CLAIM_SUBMISSION_EXPIRED") {
    return { field: "submit", message: message || "Claim is time-barred." };
  }
  if (key === "CLAIM_QUERY_TAT_EXPIRED") {
    return { field: "submit", message: message || "Query response window has closed." };
  }
  return null;
}
