/** Package combination rules from plan `condition` flags (NHA Oct 2026). */

function rawFlag(pkg, key) {
  if (!pkg || typeof pkg !== "object") return "";
  const direct = pkg[key];
  const nested = pkg.condition?.[key];
  const value = direct != null && String(direct).trim() !== "" ? direct : nested;
  return value == null ? "" : String(value).trim();
}

export function readPackageFlag(pkg, key) {
  return rawFlag(pkg, key);
}

/**
 * Medical / Conservative / Surgical are distinct.
 * Missing procedure_type → "" (no combination rule for that package).
 */
export function procedureKind(pkg) {
  const raw = rawFlag(pkg, "procedure_type").toLowerCase();
  if (raw.includes("surg")) return "surgical";
  if (raw.includes("conserv")) return "conservative";
  if (raw.includes("medic")) return "medical";
  return "";
}

/** Flags kept on the cart and in case meta. They are not sent on the wire. */
export function packageRuleSnapshot(pkg) {
  const snapshot = {};
  ["standalone", "govt_reserved", "approval_not_required", "enhancement_allowed", "procedure_type", "implant_applicable", "multiple_implants_allowed", "max_implants_allowed", "cyclic_procedure", "max_cycles_allowed"].forEach((key) => {
    const value = rawFlag(pkg, key);
    if (value) snapshot[key] = value;
  });
  const parents = parentProcedureCodes(pkg);
  if (parents.length) snapshot.parent_procedures = parents;
  return snapshot;
}

/**
 * All plan `condition` key/value pairs for display (info popover).
 * Prefers nested `condition`; falls back to snapshot flags on the row.
 */
export function packageConditionEntries(pkg) {
  if (!pkg || typeof pkg !== "object") return [];
  const nested = pkg.condition;
  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    return Object.keys(nested)
      .sort((a, b) => a.localeCompare(b))
      .map((key) => [key, nested[key] == null ? "" : String(nested[key])]);
  }
  const snapshot = packageRuleSnapshot(pkg);
  return Object.keys(snapshot)
    .filter((key) => key !== "parent_procedures")
    .sort((a, b) => a.localeCompare(b))
    .map((key) => [key, String(snapshot[key])]);
}

export const STANDALONE_PACKAGE_ERROR = "A standalone package cannot be combined with another package";
/** @deprecated Old FAQ Q28 — medical + surgical is now allowed. Kept for older tests/imports. */
export const MIXED_PROCEDURE_ERROR = "A medical package cannot be combined with a surgical package";
/** @deprecated Old FAQ Q28 — multiple medical allowed when base allows enhancement. */
export const ONE_MEDICAL_ERROR = "Only one medical package can be added";
export const ONE_CONSERVATIVE_ERROR = "Only one conservative package can be added.";
export const CONSERVATIVE_MEDICAL_ERROR = "Conservative and medical packages cannot be combined.";
export const MEDICAL_ENHANCEMENT_ERROR = "More than one medical package is allowed only when the first medical package allows enhancement.";
export const ENHANCEMENT_BLOCKED_ERROR = "This package cannot be added as an enhancement";
export const PREVIOUS_ENHANCEMENT_BLOCKED_ERROR = "Previous package does not allow enhancement";
export const RESERVED_PACKAGE_NOTE = "Reserved package, may need state approval";
export const APPROVAL_NOT_REQUIRED_NOTE = "No pre-auth approval needed";

function yes(pkg, key) {
  return rawFlag(pkg, key).toUpperCase() === "Y";
}

/** Parent package codes from plan `parent_procedures` (array of codes or { package_code }). */
export function parentProcedureCodes(pkg) {
  const list = pkg?.parent_procedures ?? pkg?.condition?.parent_procedures;
  if (!Array.isArray(list)) return [];
  return list
    .map((row) => {
      if (typeof row === "string" || typeof row === "number") return String(row).trim();
      return String(row?.package_code || row?.code || "").trim();
    })
    .filter(Boolean);
}

export function isChildPackage(pkg) {
  return parentProcedureCodes(pkg).length > 0;
}

/**
 * Parent suggestions for a child from the plan catalog.
 * Includes implant_applicable parents even when implants[] is empty.
 */
export function findParentPackageSuggestions(child, catalog = []) {
  const wanted = new Set(parentProcedureCodes(child));
  if (!wanted.size) return [];
  const seen = new Set();
  const out = [];
  (catalog || []).forEach((row) => {
    const code = String(row?.package_code || "").trim();
    if (!code || !wanted.has(code) || seen.has(code)) return;
    seen.add(code);
    out.push(row);
  });
  wanted.forEach((code) => {
    if (seen.has(code)) return;
    out.push({ package_code: code, package_name: code });
  });
  return out;
}

export function parentMissingError(child, cart = []) {
  const parents = parentProcedureCodes(child);
  if (!parents.length) return "";
  const selected = new Set((cart || []).map((row) => String(row?.package_code || "").trim()).filter(Boolean));
  if (parents.some((code) => selected.has(code))) return "";
  return `Package ${child.package_code || "child"} needs its parent package selected first (one of: ${parents.join(", ")})`;
}

export function childrenDependingOnParent(parentCode, cart = []) {
  const code = String(parentCode || "").trim();
  if (!code) return [];
  return (cart || []).filter((row) => parentProcedureCodes(row).includes(code));
}

/** Blocking error for adding `incoming` beside the other cart rows. Replacing the same code is allowed. */
export function packageCombineError(incoming, cart = []) {
  if (!incoming) return "";
  const others = (cart || []).filter((row) => row && row.package_code !== incoming.package_code);
  if (!others.length) return "";
  if (yes(incoming, "standalone") || others.some((row) => yes(row, "standalone"))) {
    return STANDALONE_PACKAGE_ERROR;
  }

  const incomingKind = procedureKind(incoming);
  const otherKinds = others.map(procedureKind);
  const hasConservative = incomingKind === "conservative" || otherKinds.includes("conservative");
  const hasMedical = incomingKind === "medical" || otherKinds.includes("medical");

  if (incomingKind === "conservative" && otherKinds.includes("conservative")) {
    return ONE_CONSERVATIVE_ERROR;
  }
  if (hasConservative && hasMedical) {
    return CONSERVATIVE_MEDICAL_ERROR;
  }

  // Any next package: previous cart package must allow enhancement.
  const previous = others[others.length - 1];
  if (previous && !yes(previous, "enhancement_allowed")) {
    return PREVIOUS_ENHANCEMENT_BLOCKED_ERROR;
  }

  // Multiple medical: first (base) medical must allow enhancement.
  if (incomingKind === "medical") {
    const baseMedical = others.find((row) => procedureKind(row) === "medical");
    if (baseMedical && !yes(baseMedical, "enhancement_allowed")) {
      return MEDICAL_ENHANCEMENT_ERROR;
    }
  }

  return "";
}

export function packageCartError(cart = []) {
  const rows = cart || [];
  for (let index = 1; index < rows.length; index += 1) {
    const error = packageCombineError(rows[index], rows.slice(0, index));
    if (error) return error;
  }
  for (let index = 0; index < rows.length; index += 1) {
    const parentErr = parentMissingError(rows[index], rows);
    if (parentErr) return parentErr;
  }
  return "";
}

export function reservedPackageNote(packages = []) {
  return (packages || []).some((pkg) => yes(pkg, "govt_reserved")) ? RESERVED_PACKAGE_NOTE : "";
}

export function approvalNotRequiredNote(packages = []) {
  return (packages || []).some((pkg) => yes(pkg, "approval_not_required")) ? APPROVAL_NOT_REQUIRED_NOTE : "";
}

export function enhancementBlocked(pkg) {
  return rawFlag(pkg, "enhancement_allowed").toUpperCase() === "N";
}

export function enhancementHidden(packages = []) {
  return (packages || []).some(enhancementBlocked);
}

export function implantApplicable(pkg) {
  return yes(pkg, "implant_applicable");
}

export function implantCatalog(pkg) {
  const list = Array.isArray(pkg?.implants) ? pkg.implants : pkg?.condition?.implants;
  if (!Array.isArray(list)) return [];
  return list.filter((row) => row && String(row.code || "").trim()).map((row) => ({
    code: String(row.code).trim(),
    name: String(row.name || row.code).trim(),
    unit_cost: Number(row.unit_cost),
    currency: row.currency || "INR",
  }));
}

/** The section is shown only when the package allows implants and lists a price. */
export function implantSectionVisible(pkg) {
  return implantApplicable(pkg) && implantCatalog(pkg).length > 0;
}

/** Null when there is no numeric cap. Multiple-not-allowed locks the count at 1. */
export function implantCountLimit(pkg) {
  if (!implantApplicable(pkg)) return null;
  if (rawFlag(pkg, "multiple_implants_allowed").toUpperCase() === "N") return 1;
  const max = Number(rawFlag(pkg, "max_implants_allowed"));
  return Number.isFinite(max) && max > 0 ? max : null;
}

export const IMPLANT_COUNT_ERROR = "Implant count must be at least 1";
export const IMPLANT_LIMIT_ERROR = "Implant count exceeds permissible limit";

export function implantLines(draft) {
  const rows = Array.isArray(draft) ? draft : [];
  return rows
    .filter((row) => row && String(row.code || "").trim())
    .map((row) => ({ code: String(row.code).trim(), quantity: Number(row.quantity) }));
}

export function defaultImplantSelection(pkg) {
  const catalog = implantCatalog(pkg);
  if (!implantSectionVisible(pkg) || catalog.length !== 1) return [];
  return [{ code: catalog[0].code, quantity: 1 }];
}

export function implantReviewError(pkg, draft) {
  if (!implantSectionVisible(pkg)) return "";
  const lines = implantLines(draft);
  if (!lines.length) return "Select an implant";
  const known = new Set(implantCatalog(pkg).map((row) => row.code));
  if (lines.some((row) => !known.has(row.code))) return "Implant is not available for this package";
  if (lines.some((row) => !Number.isInteger(row.quantity) || row.quantity < 1)) return IMPLANT_COUNT_ERROR;
  const total = lines.reduce((sum, row) => sum + row.quantity, 0);
  const limit = implantCountLimit(pkg);
  if (limit != null && total > limit) return IMPLANT_LIMIT_ERROR;
  return "";
}

/** Live total from the plan price. The pre-auth sends code and quantity only. */
export function implantLiveTotal(pkg, draft) {
  const catalog = implantCatalog(pkg);
  return implantLines(draft).reduce((sum, line) => {
    const item = catalog.find((row) => row.code === line.code);
    const cost = Number(item?.unit_cost);
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || !Number.isFinite(cost) || cost <= 0) return sum;
    return sum + (line.quantity * cost);
  }, 0);
}

export function wireImplantLines(draft) {
  return implantLines(draft)
    .filter((row) => Number.isInteger(row.quantity) && row.quantity >= 1)
    .map((row) => ({ code: row.code, quantity: row.quantity }));
}

/**
 * Adds `implants: [{ code, quantity }]` to each package for the coverage-eligibility
 * (auth-requirements) call. Lines come from the saved reviews, else the package itself.
 */
export function withImplantLines(packages, reviews = {}) {
  return (Array.isArray(packages) ? packages : []).map((sp) => {
    const lines = wireImplantLines(reviews?.[sp?.package_code] || sp?.implants);
    return lines.length ? { ...sp, implants: lines } : sp;
  });
}

/** Display only. LM100 replacement and the 75% figure are not sent on the claim. */
export function dischargeSettlementEstimate({ disposition, stage, approvedAmount } = {}) {
  const code = String(disposition || "").toUpperCase();
  if (code !== "LAMA" && code !== "DAMA") return null;
  const when = String(stage || "").toLowerCase();
  if (when.startsWith("before")) return { kind: "lm100" };
  if (when.startsWith("after")) {
    const approved = Number(approvedAmount);
    return {
      kind: "percent",
      percent: 75,
      estimate: Number.isFinite(approved) && approved > 0 ? Math.round(approved * 0.75) : null,
    };
  }
  return null;
}
