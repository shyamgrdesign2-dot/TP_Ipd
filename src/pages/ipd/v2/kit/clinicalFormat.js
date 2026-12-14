/**
 * Clinical display conventions for read-only notes (owner, 07-Dec-2026: "is there a defined
 * clinical formatting? follow that"). Presentation only: values are shown exactly as entered,
 * nothing is inferred, added or interpreted.
 *
 *   - Vitals first, in the charting order Temp, Pulse, Resp, BP, SpO2 (TPR + BP + SpO2), the
 *     rest in their recorded order.
 *   - A recorded allergy is a safety item: it is flagged (icon + colour). "No", "Nil", "None",
 *     "NKDA", "N/A" and "-" are not flagged.
 */
const VITAL_RULES = [
  /^temp(erature)?\b/i,
  /^(pulse|heart\s*rate|hr)\b/i,
  /^(rr|resp(iratory)?(\s*rate)?)\b/i,
  /^(bp|blood\s*pressure)\b/i,
  /^(spo2|sp\s*o2|oxygen\s*saturation)\b/i,
];

const vitalRank = (label) => {
  const text = String(label || "").trim();
  const index = VITAL_RULES.findIndex((rule) => rule.test(text));
  return index === -1 ? null : index;
};

/** Lines with vitals moved to the front in charting order; every other line keeps its order. */
export function orderClinicalLines(lines = [], getLabel = (line) => line?.label) {
  const vitals = [];
  const rest = [];
  lines.forEach((line, index) => {
    const rank = vitalRank(getLabel(line));
    if (rank === null) rest.push(line);
    else vitals.push({ line, rank, index });
  });
  vitals.sort((a, b) => a.rank - b.rank || a.index - b.index);
  return [...vitals.map((v) => v.line), ...rest];
}

const NO_ALLERGY = /^\s*(no\b|nil\b|none\b|nkda\b|nkma\b|n\/?a\b|not\s+known|-+\s*$)/i;

/** True for an allergy field that records an actual allergy. */
export function isRecordedAllergy(label, value) {
  if (!/allerg/i.test(String(label || ""))) return false;
  const text = typeof value === "string" ? value : "";
  return text.trim() !== "" && !NO_ALLERGY.test(text);
}
