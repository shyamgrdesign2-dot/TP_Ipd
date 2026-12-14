/**
 * @file nhcxLm100.js
 * @description LAMA / DAMA "Before surgery" claim (LM100). The claim carries only the days stayed,
 *   priced at the ward tier rate. Pure helpers: no React, no network.
 *   The backend owns the final amount. The totals here are a preview.
 * @module Features/NHCX/integration
 */

import dayjs from "dayjs";
import { toIstWire } from "./nhcxHelpers";

export const LM100_PACKAGE_CODE = "LM100";
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** True only for LAMA / DAMA before surgery. Every other case keeps the normal claim. */
export function isLm100Case(disposition, stage) {
  const code = String(disposition || "").toUpperCase();
  if (code !== "LAMA" && code !== "DAMA") return false;
  return String(stage || "").trim().toLowerCase().startsWith("before");
}

/**
 * Reads `rules.lama_before_surgery` from get-claim-requirements.
 * `allowMultiple` stays false until the backend accepts `lm100.stays[]` and says so.
 */
export function readLm100Rules(rules) {
  const block = rules?.lama_before_surgery;
  const lm100 = block?.lm100 || {};
  const options = (Array.isArray(lm100.stratification_options) ? lm100.stratification_options : [])
    .filter((row) => row?.code)
    .map((row) => ({
      code: String(row.code),
      name: row.name || String(row.code),
      amount: Number(row.amount) || 0,
      currency: row.currency || "INR",
    }));
  return {
    present: Boolean(block),
    options,
    allowMultiple: lm100.allow_multiple_stays === true || block?.allow_multiple_stays === true,
  };
}

/** days = max(1, ceil((end - start) / 24h)). Returns 0 when a date is missing or invalid. */
export function lm100Days(start, end) {
  const a = start ? dayjs(start) : null;
  const b = end ? dayjs(end) : null;
  if (!a?.isValid() || !b?.isValid()) return 0;
  const ms = b.valueOf() - a.valueOf();
  if (ms <= 0) return 0;
  return Math.max(1, Math.ceil(ms / DAY_MS));
}

let stayCounter = 0;
export function newLm100Stay(seed = {}) {
  stayCounter += 1;
  return {
    key: `stay-${Date.now()}-${stayCounter}`,
    code: seed.code || "",
    start: seed.start || null,
    end: seed.end || null,
    days: seed.days || 0,
  };
}

/** First stay covers admission to discharge. Later stays begin where the previous one ended. */
export function nextLm100Stay(stays, admissionAt, dischargeAt, options = []) {
  const last = stays[stays.length - 1];
  const start = last?.end || admissionAt || null;
  const end = dischargeAt && (!start || dayjs(dischargeAt).isAfter(dayjs(start))) ? dischargeAt : null;
  return newLm100Stay({
    code: options.length === 1 ? options[0].code : "",
    start,
    end,
    days: lm100Days(start, end),
  });
}

export function lm100Option(options, code) {
  return (options || []).find((row) => row.code === code) || null;
}

export function lm100StayAmount(stay, options) {
  const rate = lm100Option(options, stay?.code)?.amount || 0;
  return rate * (Number(stay?.days) || 0);
}

export function lm100Total(stays, options) {
  return (stays || []).reduce((sum, stay) => sum + lm100StayAmount(stay, options), 0);
}

export function lm100TotalDays(stays) {
  return (stays || []).reduce((sum, stay) => sum + (Number(stay?.days) || 0), 0);
}

/** Client-side mirror of the backend checks. Returns the first problem, or "". */
export function lm100Error({ stays, options, admissionAt, dischargeAt, allowMultiple } = {}) {
  const rows = Array.isArray(stays) ? stays : [];
  if (!(options || []).length) {
    return "Ward tier rates are not available for this patient's plan. Please contact support.";
  }
  if (!rows.length) return "Add at least one room / ward stay.";
  if (rows.length > 1 && !allowMultiple) return "Only one room / ward stay is accepted for this claim.";
  for (let i = 0; i < rows.length; i += 1) {
    const stay = rows[i];
    const label = rows.length > 1 ? `Stay #${i + 1}: ` : "";
    if (!lm100Option(options, stay.code)) return `${label}Select the ward tier.`;
    const start = stay.start ? dayjs(stay.start) : null;
    const end = stay.end ? dayjs(stay.end) : null;
    if (!start?.isValid() || !end?.isValid()) return `${label}Select the stay period.`;
    if (!start.isBefore(end)) return `${label}Stay start must be before stay end.`;
    if (admissionAt && start.isBefore(dayjs(admissionAt), "day")) return `${label}Stay cannot start before admission.`;
    if (dischargeAt && end.isAfter(dayjs(dischargeAt), "day")) return `${label}Stay cannot end after discharge.`;
    const max = lm100Days(start, end);
    const days = Number(stay.days);
    if (!Number.isInteger(days) || days < 1 || days > max) {
      return `${label}Days must be between 1 and ${max}.`;
    }
  }
  const sorted = [...rows].sort((a, b) => dayjs(a.start).valueOf() - dayjs(b.start).valueOf());
  for (let i = 1; i < sorted.length; i += 1) {
    if (dayjs(sorted[i].start).valueOf() < dayjs(sorted[i - 1].end).valueOf()) {
      return "Room / ward stays cannot overlap.";
    }
  }
  return "";
}

function wireStay(stay) {
  return {
    stratification: { code: stay.code },
    startDate: toIstWire(stay.start),
    endDate: toIstWire(stay.end),
    days: Number(stay.days),
  };
}

/**
 * Wire block. One stay uses the contract the backend accepts today
 * (`stratification`, `startDate`, `endDate`, `days`). More than one sends `stays[]`.
 */
export function wireLm100(stays) {
  const rows = (Array.isArray(stays) ? stays : []).filter((row) => row.code && row.start && row.end);
  if (!rows.length) return null;
  if (rows.length === 1) return wireStay(rows[0]);
  return { stays: rows.map(wireStay) };
}

/** Claim fields that follow from the stays: bill = total, length of stay = total days. */
export function lm100ClaimFields(stays, options) {
  return {
    finalBillAmount: lm100Total(stays, options),
    actualLengthOfStayDays: lm100TotalDays(stays),
  };
}

/** Rebuilds the stay rows from a saved draft (`values.lm100`), flat or `stays[]`. */
export function restoreLm100(saved) {
  if (!saved || typeof saved !== "object") return [];
  const rows = Array.isArray(saved.stays) ? saved.stays : [saved];
  return rows
    .filter((row) => row && (row.stratification?.code || row.startDate || row.endDate))
    .map((row) => newLm100Stay({
      code: row.stratification?.code || "",
      start: row.startDate ? dayjs(row.startDate) : null,
      end: row.endDate ? dayjs(row.endDate) : null,
      days: Number(row.days) || lm100Days(row.startDate, row.endDate),
    }));
}

/** Drops a saved tier that the plan no longer offers, so the user must pick again. */
export function pruneLm100Tiers(stays, options) {
  return (stays || []).map((stay) => (lm100Option(options, stay.code) ? stay : { ...stay, code: "" }));
}

/** Option of the questionnaire stage question that matches "Before surgery". */
export const LM100_STAGE_ANSWER = "Before Surgery/Treatment";
