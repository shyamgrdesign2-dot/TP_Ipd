/**
 * Cyclic package visits. One pre-auth, many visits, one claim.
 * The claim request itself does not carry the cycles.
 */

export function isCyclicPackage(pkg) {
  const raw = pkg?.cyclic_procedure ?? pkg?.condition?.cyclic_procedure;
  return String(raw || "").trim().toUpperCase() === "Y";
}

export function maxCyclesAllowed(pkg) {
  const raw = pkg?.max_cycles_allowed ?? pkg?.condition?.max_cycles_allowed;
  const max = Number(raw);
  return Number.isFinite(max) && max > 0 ? max : null;
}

/** Cycles typed for a cyclic package: a whole number from 1 to the plan maximum. */
export function cycleCount(value, max) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 1) return 1;
  const limit = Number(max);
  return Number.isFinite(limit) && limit > 0 ? Math.min(n, limit) : n;
}

/** Cycles asked on a cart / package row (1 when not chosen yet). */
export function cyclesOfRow(row) {
  const n = Number(row?.cycles);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

/** select-patient-package-plan entry with the cycles of a cyclic row. */
export function withCycles(wire, row) {
  return isCyclicPackage(row) ? { ...wire, cycles: cyclesOfRow(row) } : wire;
}

/**
 * Cycles the pre-auth page may set on a package_statuses row: at least the
 * approved cycles (more go as an enhancement), at most the plan maximum.
 */
export function cycleInputRange(row) {
  const approved = Number(row?.approved_cycles);
  const max = Number(row?.max_cycles_allowed);
  return {
    min: Number.isFinite(approved) && approved > 0 ? approved : 1,
    max: Number.isFinite(max) && max > 0 ? max : null,
  };
}

/** Calendar date as written on the wire. The offset is not applied. */
export function cycleCalendarDate(value) {
  if (value && typeof value.format === "function") return value.format("YYYY-MM-DD");
  const match = String(value || "").match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : "";
}

export function cycleClock(value) {
  const match = String(value || "").match(/T(\d{2}:\d{2})/);
  return match ? match[1] : "";
}

/** `YYYY-MM-DDTHH:mm:ss+05:30`. The date is the picker's date, not a UTC shift. */
export function cycleWire(day, clock) {
  const date = cycleCalendarDate(day);
  const time = clock && typeof clock.format === "function"
    ? clock.format("HH:mm")
    : cycleClock(clock) || (String(clock || "").match(/^(\d{2}:\d{2})$/) || [])[1] || "";
  if (!date || !/^\d{2}:\d{2}$/.test(time)) return "";
  return `${date}T${time}:00+05:30`;
}

export function cyclicPackages(selected = [], plans = [], conditions = {}) {
  const rows = (Array.isArray(selected) && selected.length ? selected : plans) || [];
  return rows.filter((row) => row?.package_code).map((row) => {
    const plan = (plans || []).find((pkg) => pkg?.package_code === row.package_code) || {};
    const flags = conditions?.[row.package_code] || {};
    return {
      ...plan,
      ...row,
      ...flags,
      package_code: row.package_code,
      package_name: row.package_name || plan.package_name || plan.package_display || row.package_code,
      condition: { ...(plan.condition || {}), ...(row.condition || {}), ...flags },
    };
  }).filter(isCyclicPackage);
}

/**
 * Cyclic packages that have cycles to record: the approved ones. Uses the
 * pre-auth page statuses (package_statuses) when known, else the packages of
 * steps.cyclic_session (the backend lists only approved ones). With neither,
 * the list is left as it is.
 */
export function approvedCyclicPackages(packages = [], { packageStatuses = [], cyclicStep = null } = {}) {
  const rows = Array.isArray(packageStatuses) ? packageStatuses : [];
  const approved = new Set(
    rows
      .filter((row) => ["approved", "partially_approved"].includes(String(row?.package_status || "").toLowerCase()))
      .map((row) => row.package_code),
  );
  if (rows.length) return (packages || []).filter((pkg) => approved.has(pkg?.package_code));
  const stepRows = cyclicStep?.is_cyclic === true && Array.isArray(cyclicStep.packages) ? cyclicStep.packages : null;
  if (stepRows) {
    const codes = new Set(stepRows.map((row) => row.package_code));
    return (packages || []).filter((pkg) => codes.has(pkg?.package_code));
  }
  return packages || [];
}

/** Read steps.cyclic_session / progress.cyclic_session from patientDetails. */
export function readCyclicSessionStep(progress = {}) {
  const step = progress?.steps?.cyclic_session;
  const fromProgress = progress?.progress?.cyclic_session;
  const bag = (step && typeof step === "object" && !Array.isArray(step) && Object.keys(step).length)
    ? step
    : (fromProgress && typeof fromProgress === "object" && !Array.isArray(fromProgress) && Object.keys(fromProgress).length
      ? fromProgress
      : null);
  if (!bag || bag.is_cyclic !== true) return null;
  return bag;
}

/**
 * A cyclic package with no cycle yet is left out of the claim when another
 * cyclic package has cycles (the server also marks it left_out_of_claim when
 * a non-cyclic package can be claimed). It does not block the claim.
 */
function leftOutOfClaim(pkg, packages) {
  if (pkg?.left_out_of_claim === true) return true;
  if (Number(pkg?.total_cycles) > 0) return false;
  return (packages || []).some((other) => other !== pkg && Number(other?.total_cycles) > 0);
}

export function cyclicClaimReady(step) {
  if (!step || step.is_cyclic !== true) return true;
  const packages = Array.isArray(step.packages) ? step.packages : [];
  if (!packages.length) return false;
  return packages.every((pkg) => pkg.claim_ready === true || leftOutOfClaim(pkg, packages));
}

export function cyclicClaimBlockers(step) {
  if (!step || step.is_cyclic !== true) return [];
  const lines = [];
  const packages = Array.isArray(step.packages) ? step.packages : [];
  packages.filter((pkg) => !leftOutOfClaim(pkg, packages)).forEach((pkg) => {
    (Array.isArray(pkg.blockers) ? pkg.blockers : []).forEach((text) => {
      const line = String(text || "").trim();
      if (line && !lines.includes(line)) lines.push(line);
    });
  });
  return lines;
}

function sessionHasEnd(row) {
  return Boolean(row?.end_time) || String(row?.status || "").toLowerCase() === "completed"
    || String(row?.status || "").toLowerCase() === "ended";
}

/**
 * Local checks when adding or completing a cycle.
 * `endTime` may be empty when the nurse will set it later.
 */
export function cycleSessionError({
  packageCode = "",
  startTime,
  endTime,
  sessions = [],
  maxCycles,
  admissionAt,
  dischargeAt,
  now,
  requireEnd = true,
} = {}) {
  const startDate = cycleCalendarDate(startTime);
  if (!startTime || !startDate) return "Enter the cycle start";
  const clock = now != null ? Date.parse(now) : Date.now();
  const start = Date.parse(startTime);
  if (!Number.isFinite(start)) return "Enter the cycle start";
  if (Number.isFinite(clock) && start > clock) return "Cycle start cannot be in the future";
  const admissionDate = cycleCalendarDate(admissionAt);
  const dischargeDate = cycleCalendarDate(dischargeAt);
  if ((admissionDate && startDate < admissionDate) || (dischargeDate && startDate > dischargeDate)) {
    return `Cycle on ${startDate} is outside the admission and discharge dates`;
  }
  if (endTime) {
    const endDate = cycleCalendarDate(endTime);
    if (!endDate) return "Enter the cycle end";
    if (startDate !== endDate) return "A cycle must start and end on the same day.";
    const end = Date.parse(endTime);
    if (!Number.isFinite(end) || end <= start) return "Cycle end must be after the start";
  } else if (requireEnd) {
    return "Enter the cycle start and end";
  }
  const sameDay = (sessions || []).some((row) => cycleCalendarDate(row?.session_date || row?.start_time) === startDate);
  if (sameDay) return `A cycle for ${startDate} is already added. Only one cycle per day.`;
  const limit = Number(maxCycles);
  if (Number.isFinite(limit) && limit > 0 && (sessions || []).length >= limit) {
    return `Package ${packageCode} allows at most ${limit} cycles`;
  }
  return "";
}

/**
 * Block claim submit. Prefer server claim_ready / blockers when present.
 * An empty string means the saved cycles can stay as they are.
 */
export function cyclicClaimError({
  packages = [],
  sessionsByCode = {},
  admissionAt,
  dischargeAt,
  cyclicStep = null,
} = {}) {
  if (cyclicStep && cyclicStep.is_cyclic === true) {
    if (cyclicClaimReady(cyclicStep)) return "";
    const blockers = cyclicClaimBlockers(cyclicStep);
    if (blockers.length) return blockers.join(" · ");
    return "Finish the cycles before submitting the claim";
  }
  const cyclic = (packages || []).filter(isCyclicPackage);
  const sessionsOf = (code) => (Array.isArray(sessionsByCode?.[code]?.sessions) ? sessionsByCode[code].sessions : []);
  // A package with no cycle is left out of the claim while another can be claimed.
  const somethingToClaim = (packages || []).some((pkg) => !isCyclicPackage(pkg))
    || cyclic.some((pkg) => sessionsOf(pkg.package_code).length > 0);
  for (let index = 0; index < cyclic.length; index += 1) {
    const pkg = cyclic[index];
    const code = pkg.package_code;
    const bag = sessionsByCode?.[code];
    if (!bag?.loaded) return `Load the cycles for ${code} before submitting the claim`;
    const sessions = Array.isArray(bag.sessions) ? bag.sessions : [];
    if (!sessions.length) {
      if (somethingToClaim) continue;
      return `Add at least one cycle for ${code} before submitting the claim`;
    }
    const open = sessions.find((row) => !sessionHasEnd(row));
    if (open) {
      const date = cycleCalendarDate(open.session_date || open.start_time) || "this date";
      return `Cycle on ${date} of ${code} still open - add end time before claim`;
    }
    const max = bag.maxCycles != null ? bag.maxCycles : maxCyclesAllowed(pkg);
    if (max != null && sessions.length > max) return `Package ${code} allows at most ${max} cycles`;
    const admissionDate = cycleCalendarDate(admissionAt);
    const dischargeDate = cycleCalendarDate(dischargeAt);
    const outside = sessions.find((row) => {
      const date = cycleCalendarDate(row?.session_date || row?.start_time);
      if (!date) return true;
      if (admissionDate && date < admissionDate) return true;
      if (dischargeDate && date > dischargeDate) return true;
      return false;
    });
    if (outside) {
      const date = cycleCalendarDate(outside.session_date || outside.start_time) || "this date";
      return `Cycle on ${date} is outside the admission and discharge dates`;
    }
  }
  return "";
}

/** Continue from the Cycles step when every package is claim-ready (or local fallback). */
export function cyclesStepReady({ cyclicStep = null, packages = [], sessionsByCode = {} } = {}) {
  if (cyclicStep && cyclicStep.is_cyclic === true) return cyclicClaimReady(cyclicStep);
  const cyclic = (packages || []).filter(isCyclicPackage);
  if (!cyclic.length) return true;
  const sessionsOf = (code) => (Array.isArray(sessionsByCode?.[code]?.sessions) ? sessionsByCode[code].sessions : []);
  const somethingToClaim = (packages || []).some((pkg) => !isCyclicPackage(pkg))
    || cyclic.some((pkg) => sessionsOf(pkg.package_code).length > 0);
  return cyclic.every((pkg) => {
    const bag = sessionsByCode?.[pkg.package_code];
    if (!bag?.loaded) return false;
    const sessions = Array.isArray(bag.sessions) ? bag.sessions : [];
    if (!sessions.length) return somethingToClaim;
    return sessions.every(sessionHasEnd);
  });
}

/** A cycle needs a biometric from the same calendar day. A scan with no timestamp is left to the server. */
export function cycleBioIsToday(bio, now = new Date()) {
  if (!bio || bio.verified !== true) return false;
  const at = bio.verified_at || bio.verifiedAt;
  if (!at) return true;
  const when = new Date(at);
  if (Number.isNaN(when.getTime())) return true;
  const day = (date) => new Date(date.getTime() + 330 * 60000).toISOString().slice(0, 10);
  return day(when) === day(now);
}
